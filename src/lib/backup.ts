import type { SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_VERSION } from './database';
import { ValidationError } from './data/validation';

export const BACKUP_FORMAT_VERSION = 1;

/** A backup is considered due when the newest one is this many days old. */
export const BACKUP_INTERVAL_DAYS = 30;

const BACKUP_PREFERENCE_KEYS = [
  'water_target_ml',
  'macro_calories',
  'macro_protein',
  'macro_carbs',
  'macro_fat',
  'unit_weight',
  'unit_distance',
  'unit_volume',
] as const;

export type BackupSource = 'manual' | 'pre_restore';

export interface BackupCounts {
  days: number;
  customExercises: number;
  workouts: number;
  workoutSets: number;
  mealItems: number;
  customFoods: number;
  waterEntries: number;
  bodyweightEntries: number;
  notes: number;
}

export interface BackupMetadata {
  source: BackupSource;
  /** Non-cryptographic FNV-1a checksum used to detect truncation or edits. */
  checksum: string;
  counts: BackupCounts;
}

export interface BackupDocument {
  formatVersion: number;
  schemaVersion: number;
  exportedAt: string;
  metadata?: BackupMetadata;
  days: Array<{ id: number; date: string; created_at: string; updated_at: string }>;
  customExercises: Array<{
    id: number;
    name: string;
    category: string;
    created_at: string;
  }>;
  workouts: Array<{
    id: number;
    day_id: number;
    title: string;
    notes: string | null;
    started_at: string | null;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
  }>;
  workoutExercises: Array<{
    id: number;
    workout_id: number;
    exercise_key: string;
    exercise_name: string;
    exercise_category: string;
    sort_order: number;
  }>;
  workoutSets: Array<{
    id: number;
    workout_exercise_id: number;
    set_number: number;
    weight_kg: number | null;
    reps: number | null;
    duration_seconds: number | null;
    distance_meters: number | null;
    completed: number;
    completed_at: string | null;
  }>;
  templates: Array<{
    id: number;
    name: string;
    notes: string | null;
    created_at: string;
    updated_at: string;
  }>;
  templateExercises: Array<{
    id: number;
    template_id: number;
    exercise_key: string;
    exercise_name: string;
    exercise_category: string;
    sort_order: number;
  }>;
  customFoods: Array<{
    id: number;
    name: string;
    serving_basis: string;
    calories_per_serving: number;
    protein_g_per_serving: number;
    carbs_g_per_serving: number;
    fat_g_per_serving: number;
    source_type: 'custom' | 'ai_estimated';
    confidence: number | null;
    notes: string | null;
    created_at: string;
  }>;
  meals: Array<{
    id: number;
    day_id: number;
    name: string;
    sort_order: number;
    created_at: string;
  }>;
  mealItems: Array<{
    id: number;
    meal_id: number;
    food_key: string;
    food_name: string;
    quantity: number;
  }>;
  waterEntries: Array<{
    id: number;
    day_id: number;
    amount_ml: number;
    created_at: string;
  }>;
  bodyweightEntries: Array<{
    id: number;
    day_id: number;
    weight_kg: number;
    created_at: string;
  }>;
  notes: Array<{
    id: number;
    day_id: number;
    content: string;
    created_at: string;
    updated_at: string;
  }>;
  preferences: Record<string, string>;
}

export interface BackupSummary {
  exportedAt: string;
  schemaVersion: number;
  source: BackupSource | 'unknown';
  counts: BackupCounts;
  totalEntries: number;
}

export interface RestoreOptions {
  /**
   * `empty` refuses to restore into a journal that already has data.
   * `replace` removes the current journal rows inside one transaction before
   * inserting the backup, so a failure rolls back to the previous data.
   */
  mode?: 'empty' | 'replace';
}

function assertBackupDocument(value: unknown): asserts value is BackupDocument {
  if (value === null || typeof value !== 'object') {
    throw new ValidationError('Backup must be a JSON object');
  }
  const candidate = value as Partial<BackupDocument>;
  if (candidate.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new ValidationError('Backup format version is not supported');
  }
  if (
    typeof candidate.schemaVersion !== 'number' ||
    candidate.schemaVersion < 1 ||
    candidate.schemaVersion > DATABASE_VERSION
  ) {
    throw new ValidationError('Backup schema version is not supported');
  }
  if (typeof candidate.exportedAt !== 'string' || Number.isNaN(Date.parse(candidate.exportedAt))) {
    throw new ValidationError('Backup export date is invalid');
  }
  for (const collection of [
    'days',
    'customExercises',
    'workouts',
    'workoutExercises',
    'workoutSets',
    'templates',
    'templateExercises',
    'customFoods',
    'meals',
    'mealItems',
    'waterEntries',
    'bodyweightEntries',
    'notes',
  ] as const) {
    if (!Array.isArray(candidate[collection])) {
      throw new ValidationError(`Backup collection ${collection} is invalid`);
    }
  }
  if (candidate.preferences === null || typeof candidate.preferences !== 'object') {
    throw new ValidationError('Backup preferences are invalid');
  }
  if (candidate.metadata !== undefined) {
    const metadata = candidate.metadata as Partial<BackupMetadata> | null;
    if (metadata === null || typeof metadata !== 'object') {
      throw new ValidationError('Backup metadata is invalid');
    }
    if (typeof metadata.checksum !== 'string' || metadata.checksum.length === 0) {
      throw new ValidationError('Backup metadata is invalid');
    }
    if (metadata.source !== 'manual' && metadata.source !== 'pre_restore') {
      throw new ValidationError('Backup metadata is invalid');
    }
    if (metadata.counts === null || typeof metadata.counts !== 'object') {
      throw new ValidationError('Backup metadata is invalid');
    }
  }
}

function checksumPayload(backup: BackupDocument): string {
  // A fixed field order keeps the checksum stable across serialization.
  return JSON.stringify({
    formatVersion: backup.formatVersion,
    schemaVersion: backup.schemaVersion,
    exportedAt: backup.exportedAt,
    days: backup.days,
    customExercises: backup.customExercises,
    workouts: backup.workouts,
    workoutExercises: backup.workoutExercises,
    workoutSets: backup.workoutSets,
    templates: backup.templates,
    templateExercises: backup.templateExercises,
    customFoods: backup.customFoods,
    meals: backup.meals,
    mealItems: backup.mealItems,
    waterEntries: backup.waterEntries,
    bodyweightEntries: backup.bodyweightEntries,
    notes: backup.notes,
    preferences: backup.preferences,
  });
}

/** FNV-1a (32-bit) over the canonical backup payload. Detects corruption only. */
export function computeBackupChecksum(backup: BackupDocument): string {
  const payload = checksumPayload(backup);
  let hash = 0x811c9dc5;
  for (let index = 0; index < payload.length; index += 1) {
    hash ^= payload.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function countBackupEntries(backup: BackupDocument): BackupCounts {
  return {
    days: backup.days.length,
    customExercises: backup.customExercises.length,
    workouts: backup.workouts.length,
    workoutSets: backup.workoutSets.length,
    mealItems: backup.mealItems.length,
    customFoods: backup.customFoods.length,
    waterEntries: backup.waterEntries.length,
    bodyweightEntries: backup.bodyweightEntries.length,
    notes: backup.notes.length,
  };
}

export function summarizeBackup(backup: BackupDocument): BackupSummary {
  const counts = countBackupEntries(backup);
  return {
    exportedAt: backup.exportedAt,
    schemaVersion: backup.schemaVersion,
    source: backup.metadata?.source ?? 'unknown',
    counts,
    totalEntries:
      counts.workouts +
      counts.workoutSets +
      counts.mealItems +
      counts.waterEntries +
      counts.bodyweightEntries +
      counts.notes,
  };
}

/** Throws when a backup carries a checksum that does not match its content. */
export function verifyBackupIntegrity(backup: BackupDocument): void {
  if (!backup.metadata) return;
  const actual = computeBackupChecksum(backup);
  if (actual !== backup.metadata.checksum) {
    throw new ValidationError(
      'Backup integrity check failed: the file is damaged or was modified',
    );
  }
}

export function serializeBackup(backup: BackupDocument): string {
  assertBackupDocument(backup);
  verifyBackupIntegrity(backup);
  return JSON.stringify(backup);
}

export function deserializeBackup(serialized: string): BackupDocument {
  if (serialized.length > 20_000_000) {
    throw new ValidationError('Backup file is too large');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new ValidationError('Backup is not valid JSON');
  }
  assertBackupDocument(parsed);
  verifyBackupIntegrity(parsed);
  return parsed;
}

function exerciseKey(isCustom: number, id: number, name: string): string {
  return isCustom === 1 ? `custom:${id}` : `builtin:${name}`;
}

function foodKey(sourceType: string, id: number, name: string): string {
  return sourceType === 'built_in' ? `builtin:${name}` : `food:${id}`;
}

function withMetadata(
  backup: Omit<BackupDocument, 'metadata'>,
  source: BackupSource,
): BackupDocument {
  const document: BackupDocument = { ...backup };
  document.metadata = {
    source,
    checksum: computeBackupChecksum(document),
    counts: countBackupEntries(document),
  };
  return document;
}

async function readBackupDocument(
  db: SQLiteDatabase,
  source: BackupSource,
): Promise<BackupDocument> {
  const [
    days,
    customExercises,
    workouts,
    workoutExercises,
    workoutSets,
    templates,
    templateExercises,
    customFoods,
    meals,
    mealItems,
    waterEntries,
    bodyweightEntries,
    notes,
  ] = await Promise.all([
    db.getAllAsync<BackupDocument['days'][number]>(
      'SELECT id, date, created_at, updated_at FROM days ORDER BY date',
    ),
    db.getAllAsync<BackupDocument['customExercises'][number]>(
      'SELECT id, name, category, created_at FROM exercises WHERE is_custom = 1 ORDER BY id',
    ),
    db.getAllAsync<BackupDocument['workouts'][number]>(
      'SELECT * FROM workouts ORDER BY id',
    ),
    db.getAllAsync<{
      id: number;
      workout_id: number;
      exercise_id: number;
      exercise_name: string;
      exercise_category: string;
      is_custom: number;
      sort_order: number;
    }>(
      `SELECT we.id, we.workout_id, we.exercise_id, we.sort_order,
              e.name AS exercise_name, e.category AS exercise_category, e.is_custom
       FROM workout_exercises we
       JOIN exercises e ON we.exercise_id = e.id
       ORDER BY we.id`,
    ),
    db.getAllAsync<BackupDocument['workoutSets'][number]>(
      'SELECT * FROM workout_sets ORDER BY id',
    ),
    db.getAllAsync<BackupDocument['templates'][number]>(
      'SELECT * FROM workout_templates ORDER BY id',
    ),
    db.getAllAsync<{
      id: number;
      template_id: number;
      exercise_id: number;
      exercise_name: string;
      exercise_category: string;
      is_custom: number;
      sort_order: number;
    }>(
      `SELECT wte.id, wte.template_id, wte.exercise_id, wte.sort_order,
              e.name AS exercise_name, e.category AS exercise_category, e.is_custom
       FROM workout_template_exercises wte
       JOIN exercises e ON wte.exercise_id = e.id
       ORDER BY wte.id`,
    ),
    db.getAllAsync<BackupDocument['customFoods'][number]>(
      "SELECT * FROM foods WHERE source_type IN ('custom', 'ai_estimated') ORDER BY id",
    ),
    db.getAllAsync<BackupDocument['meals'][number]>('SELECT * FROM meals ORDER BY id'),
    db.getAllAsync<{
      id: number;
      meal_id: number;
      food_id: number;
      food_name: string;
      source_type: string;
      quantity: number;
    }>(
      `SELECT mi.id, mi.meal_id, mi.food_id, mi.quantity,
              f.name AS food_name, f.source_type
       FROM meal_items mi
       JOIN foods f ON mi.food_id = f.id
       ORDER BY mi.id`,
    ),
    db.getAllAsync<BackupDocument['waterEntries'][number]>(
      'SELECT * FROM water_entries ORDER BY id',
    ),
    db.getAllAsync<BackupDocument['bodyweightEntries'][number]>(
      'SELECT * FROM bodyweight_entries ORDER BY id',
    ),
    db.getAllAsync<BackupDocument['notes'][number]>('SELECT * FROM notes ORDER BY id'),
  ]);

  const preferences: Record<string, string> = {};
  for (const key of BACKUP_PREFERENCE_KEYS) {
    const value = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM app_preferences WHERE key = ?',
      [key],
    );
    if (value) preferences[key] = value.value;
  }

  return withMetadata(
    {
      formatVersion: BACKUP_FORMAT_VERSION,
      schemaVersion: DATABASE_VERSION,
      exportedAt: new Date().toISOString(),
      days,
      customExercises,
      workouts,
      workoutExercises: workoutExercises.map((row) => ({
        id: row.id,
        workout_id: row.workout_id,
        exercise_key: exerciseKey(row.is_custom, row.exercise_id, row.exercise_name),
        exercise_name: row.exercise_name,
        exercise_category: row.exercise_category,
        sort_order: row.sort_order,
      })),
      workoutSets,
      templates,
      templateExercises: templateExercises.map((row) => ({
        id: row.id,
        template_id: row.template_id,
        exercise_key: exerciseKey(row.is_custom, row.exercise_id, row.exercise_name),
        exercise_name: row.exercise_name,
        exercise_category: row.exercise_category,
        sort_order: row.sort_order,
      })),
      customFoods,
      meals,
      mealItems: mealItems.map((row) => ({
        id: row.id,
        meal_id: row.meal_id,
        food_key: foodKey(row.source_type, row.food_id, row.food_name),
        food_name: row.food_name,
        quantity: row.quantity,
      })),
      waterEntries,
      bodyweightEntries,
      notes,
      preferences,
    },
    source,
  );
}

/**
 * Run a task inside one SQLite transaction. Uses the exclusive transaction
 * connection when the driver provides it so the snapshot cannot interleave
 * with another screen's writes.
 */
async function runInTransaction<T>(
  db: SQLiteDatabase,
  task: (txn: SQLiteDatabase) => Promise<T>,
): Promise<T> {
  const holder: { completed: boolean; value?: T } = { completed: false };
  if (typeof db.withExclusiveTransactionAsync === 'function') {
    await db.withExclusiveTransactionAsync(async (txn) => {
      holder.value = await task(txn);
      holder.completed = true;
    });
  } else {
    await db.withTransactionAsync(async () => {
      holder.value = await task(db);
      holder.completed = true;
    });
  }
  if (!holder.completed) {
    throw new Error('The database transaction did not complete');
  }
  return holder.value as T;
}

export async function createBackup(
  db: SQLiteDatabase,
  source: BackupSource = 'manual',
): Promise<BackupDocument> {
  return runInTransaction(db, (txn) => readBackupDocument(txn, source));
}

/**
 * Check referential consistency before any destructive work. This turns a
 * malformed file into a clear message instead of relying on a rollback.
 */
export function assertRestoreConsistency(backup: BackupDocument): void {
  const dayIds = new Set<number>();
  const dayDates = new Set<string>();
  for (const day of backup.days) {
    if (dayIds.has(day.id)) {
      throw new ValidationError('Backup is inconsistent: duplicate day id');
    }
    if (dayDates.has(day.date)) {
      throw new ValidationError('Backup is inconsistent: duplicate day date');
    }
    dayIds.add(day.id);
    dayDates.add(day.date);
  }

  const workoutIds = new Set<number>();
  for (const workout of backup.workouts) {
    if (workoutIds.has(workout.id)) {
      throw new ValidationError('Backup is inconsistent: duplicate workout id');
    }
    if (!dayIds.has(workout.day_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a workout references a day that is not in the file',
      );
    }
    workoutIds.add(workout.id);
  }

  const customExerciseIds = new Set(backup.customExercises.map((exercise) => exercise.id));
  const customExerciseNames = new Set<string>();
  for (const exercise of backup.customExercises) {
    if (customExerciseNames.has(exercise.name)) {
      throw new ValidationError('Backup is inconsistent: duplicate custom exercise name');
    }
    customExerciseNames.add(exercise.name);
  }

  const workoutExerciseIds = new Set<number>();
  for (const exercise of backup.workoutExercises) {
    if (workoutExerciseIds.has(exercise.id)) {
      throw new ValidationError('Backup is inconsistent: duplicate workout exercise id');
    }
    if (!workoutIds.has(exercise.workout_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a workout exercise references an unknown workout',
      );
    }
    if (exercise.exercise_key.startsWith('custom:')) {
      const customId = Number(exercise.exercise_key.slice('custom:'.length));
      if (!customExerciseIds.has(customId)) {
        throw new ValidationError(
          'Backup is inconsistent: a workout references a custom exercise that is not in the file',
        );
      }
    } else if (!exercise.exercise_key.startsWith('builtin:')) {
      throw new ValidationError('Backup is inconsistent: unknown exercise reference');
    }
    workoutExerciseIds.add(exercise.id);
  }

  for (const set of backup.workoutSets) {
    if (!workoutExerciseIds.has(set.workout_exercise_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a set references an unknown workout exercise',
      );
    }
  }

  const templateIds = new Set<number>();
  for (const template of backup.templates) {
    if (templateIds.has(template.id)) {
      throw new ValidationError('Backup is inconsistent: duplicate template id');
    }
    templateIds.add(template.id);
  }
  for (const exercise of backup.templateExercises) {
    if (!templateIds.has(exercise.template_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a template exercise references an unknown template',
      );
    }
    if (exercise.exercise_key.startsWith('custom:')) {
      const customId = Number(exercise.exercise_key.slice('custom:'.length));
      if (!customExerciseIds.has(customId)) {
        throw new ValidationError(
          'Backup is inconsistent: a template references a custom exercise that is not in the file',
        );
      }
    } else if (!exercise.exercise_key.startsWith('builtin:')) {
      throw new ValidationError('Backup is inconsistent: unknown exercise reference');
    }
  }

  const customFoodIds = new Set(backup.customFoods.map((food) => food.id));
  const mealIds = new Set<number>();
  const mealKeys = new Set<string>();
  for (const meal of backup.meals) {
    if (mealIds.has(meal.id)) {
      throw new ValidationError('Backup is inconsistent: duplicate meal id');
    }
    if (!dayIds.has(meal.day_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a meal references a day that is not in the file',
      );
    }
    const key = `${meal.day_id}:${meal.name}`;
    if (mealKeys.has(key)) {
      throw new ValidationError('Backup is inconsistent: duplicate meal on one day');
    }
    mealIds.add(meal.id);
    mealKeys.add(key);
  }

  for (const item of backup.mealItems) {
    if (!mealIds.has(item.meal_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a meal entry references an unknown meal',
      );
    }
    if (item.food_key.startsWith('food:')) {
      const customId = Number(item.food_key.slice('food:'.length));
      if (!customFoodIds.has(customId)) {
        throw new ValidationError(
          'Backup is inconsistent: a meal entry references a custom food that is not in the file',
        );
      }
    } else if (!item.food_key.startsWith('builtin:')) {
      throw new ValidationError('Backup is inconsistent: unknown food reference');
    }
  }

  for (const entry of backup.waterEntries) {
    if (!dayIds.has(entry.day_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a water entry references a day that is not in the file',
      );
    }
  }
  for (const entry of backup.bodyweightEntries) {
    if (!dayIds.has(entry.day_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a bodyweight entry references a day that is not in the file',
      );
    }
  }
  const noteDays = new Set<number>();
  for (const note of backup.notes) {
    if (!dayIds.has(note.day_id)) {
      throw new ValidationError(
        'Backup is inconsistent: a note references a day that is not in the file',
      );
    }
    if (noteDays.has(note.day_id)) {
      throw new ValidationError('Backup is inconsistent: duplicate note for one day');
    }
    noteDays.add(note.day_id);
  }
}

async function clearUserData(db: SQLiteDatabase): Promise<void> {
  // Children first so RESTRICT references never block the delete.
  await db.execAsync(`
    DELETE FROM meal_items;
    DELETE FROM meals;
    DELETE FROM workout_sets;
    DELETE FROM workout_exercises;
    DELETE FROM workouts;
    DELETE FROM workout_template_exercises;
    DELETE FROM workout_templates;
    DELETE FROM water_entries;
    DELETE FROM bodyweight_entries;
    DELETE FROM notes;
    DELETE FROM days;
    DELETE FROM exercises WHERE is_custom = 1;
    DELETE FROM foods WHERE source_type IN ('custom', 'ai_estimated');
  `);
}

async function insertBackupRows(
  db: SQLiteDatabase,
  backup: BackupDocument,
): Promise<void> {
  const dayIds = new Map<number, number>();
  for (const day of backup.days) {
    await db.runAsync(
      'INSERT OR IGNORE INTO days (date, created_at, updated_at) VALUES (?, ?, ?)',
      [day.date, day.created_at, day.updated_at],
    );
    const restored = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM days WHERE date = ?',
      [day.date],
    );
    if (!restored) throw new Error(`Could not restore day ${day.date}`);
    dayIds.set(day.id, restored.id);
  }

  const exerciseIds = new Map<string, number>();
  for (const exercise of backup.customExercises) {
    await db.runAsync(
      'INSERT OR IGNORE INTO exercises (name, category, is_custom, created_at) VALUES (?, ?, 1, ?)',
      [exercise.name, exercise.category, exercise.created_at],
    );
    const restored = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM exercises WHERE name = ?',
      [exercise.name],
    );
    if (!restored) throw new Error(`Could not restore exercise ${exercise.name}`);
    exerciseIds.set(`custom:${exercise.id}`, restored.id);
  }

  const resolveExercise = async (key: string, name: string): Promise<number> => {
    const customId = exerciseIds.get(key);
    if (customId) return customId;
    const builtin = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM exercises WHERE name = ? AND is_custom = 0',
      [name],
    );
    if (!builtin) throw new ValidationError(`Bundled exercise is unavailable: ${name}`);
    return builtin.id;
  };

  const workoutIds = new Map<number, number>();
  for (const workout of backup.workouts) {
    const dayId = dayIds.get(workout.day_id);
    if (!dayId) throw new ValidationError('Workout references an unknown day');
    const result = await db.runAsync(
      `INSERT INTO workouts
        (day_id, title, notes, started_at, completed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        dayId,
        workout.title,
        workout.notes,
        workout.started_at,
        workout.completed_at,
        workout.created_at,
        workout.updated_at,
      ],
    );
    workoutIds.set(workout.id, result.lastInsertRowId);
  }

  const workoutExerciseIds = new Map<number, number>();
  for (const exercise of backup.workoutExercises) {
    const workoutId = workoutIds.get(exercise.workout_id);
    if (!workoutId) throw new ValidationError('Workout exercise references an unknown workout');
    const exerciseId = await resolveExercise(exercise.exercise_key, exercise.exercise_name);
    const result = await db.runAsync(
      `INSERT INTO workout_exercises (workout_id, exercise_id, sort_order)
       VALUES (?, ?, ?)`,
      [workoutId, exerciseId, exercise.sort_order],
    );
    workoutExerciseIds.set(exercise.id, result.lastInsertRowId);
  }
  for (const set of backup.workoutSets) {
    const workoutExerciseId = workoutExerciseIds.get(set.workout_exercise_id);
    if (!workoutExerciseId) throw new ValidationError('Workout set references an unknown exercise');
    await db.runAsync(
      `INSERT INTO workout_sets
        (workout_exercise_id, set_number, weight_kg, reps, duration_seconds,
         distance_meters, completed, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        workoutExerciseId,
        set.set_number,
        set.weight_kg,
        set.reps,
        set.duration_seconds,
        set.distance_meters,
        set.completed,
        set.completed_at,
      ],
    );
  }

  const templateIds = new Map<number, number>();
  for (const template of backup.templates) {
    const result = await db.runAsync(
      `INSERT INTO workout_templates (name, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?)`,
      [template.name, template.notes, template.created_at, template.updated_at],
    );
    templateIds.set(template.id, result.lastInsertRowId);
  }
  for (const exercise of backup.templateExercises) {
    const templateId = templateIds.get(exercise.template_id);
    if (!templateId) throw new ValidationError('Template exercise references an unknown template');
    const exerciseId = await resolveExercise(exercise.exercise_key, exercise.exercise_name);
    await db.runAsync(
      `INSERT INTO workout_template_exercises (template_id, exercise_id, sort_order)
       VALUES (?, ?, ?)`,
      [templateId, exerciseId, exercise.sort_order],
    );
  }

  const foodIds = new Map<string, number>();
  for (const food of backup.customFoods) {
    const result = await db.runAsync(
      `INSERT INTO foods
        (name, serving_basis, calories_per_serving, protein_g_per_serving,
         carbs_g_per_serving, fat_g_per_serving, source_type, confidence, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        food.name,
        food.serving_basis,
        food.calories_per_serving,
        food.protein_g_per_serving,
        food.carbs_g_per_serving,
        food.fat_g_per_serving,
        food.source_type,
        food.confidence,
        food.notes,
        food.created_at,
      ],
    );
    foodIds.set(`food:${food.id}`, result.lastInsertRowId);
  }
  const resolveFood = async (key: string, name: string): Promise<number> => {
    const customId = foodIds.get(key);
    if (customId) return customId;
    const builtin = await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM foods WHERE name = ? AND source_type = 'built_in'",
      [name],
    );
    if (!builtin) throw new ValidationError(`Bundled food is unavailable: ${name}`);
    return builtin.id;
  };

  const mealIds = new Map<number, number>();
  for (const meal of backup.meals) {
    const dayId = dayIds.get(meal.day_id);
    if (!dayId) throw new ValidationError('Meal references an unknown day');
    const result = await db.runAsync(
      'INSERT INTO meals (day_id, name, sort_order, created_at) VALUES (?, ?, ?, ?)',
      [dayId, meal.name, meal.sort_order, meal.created_at],
    );
    mealIds.set(meal.id, result.lastInsertRowId);
  }
  for (const item of backup.mealItems) {
    const mealId = mealIds.get(item.meal_id);
    if (!mealId) throw new ValidationError('Meal item references an unknown meal');
    const foodId = await resolveFood(item.food_key, item.food_name);
    await db.runAsync(
      'INSERT INTO meal_items (meal_id, food_id, quantity) VALUES (?, ?, ?)',
      [mealId, foodId, item.quantity],
    );
  }

  for (const entry of backup.waterEntries) {
    const dayId = dayIds.get(entry.day_id);
    if (!dayId) throw new ValidationError('Water entry references an unknown day');
    await db.runAsync(
      'INSERT INTO water_entries (day_id, amount_ml, created_at) VALUES (?, ?, ?)',
      [dayId, entry.amount_ml, entry.created_at],
    );
  }
  for (const entry of backup.bodyweightEntries) {
    const dayId = dayIds.get(entry.day_id);
    if (!dayId) throw new ValidationError('Bodyweight entry references an unknown day');
    await db.runAsync(
      'INSERT INTO bodyweight_entries (day_id, weight_kg, created_at) VALUES (?, ?, ?)',
      [dayId, entry.weight_kg, entry.created_at],
    );
  }
  for (const note of backup.notes) {
    const dayId = dayIds.get(note.day_id);
    if (!dayId) throw new ValidationError('Note references an unknown day');
    await db.runAsync(
      'INSERT INTO notes (day_id, content, created_at, updated_at) VALUES (?, ?, ?, ?)',
      [dayId, note.content, note.created_at, note.updated_at],
    );
  }
  for (const [key, value] of Object.entries(backup.preferences)) {
    if ((BACKUP_PREFERENCE_KEYS as readonly string[]).includes(key)) {
      await db.runAsync(
        `INSERT INTO app_preferences (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [key, value],
      );
    }
  }
}

async function assertForeignKeyIntegrity(db: SQLiteDatabase): Promise<void> {
  const violations = await db.getAllAsync<Record<string, unknown>>(
    'PRAGMA foreign_key_check',
  );
  if (violations.length > 0) {
    throw new ValidationError('Restore would break database relationships');
  }
}

/**
 * Restore a backup. In `empty` mode the journal must have no user data; in
 * `replace` mode the current journal is cleared and rebuilt inside a single
 * transaction, so any failure leaves the previous data untouched.
 */
export async function restoreBackup(
  db: SQLiteDatabase,
  input: string | BackupDocument,
  options: RestoreOptions = {},
): Promise<void> {
  const backup = typeof input === 'string' ? deserializeBackup(input) : input;
  assertBackupDocument(backup);
  verifyBackupIntegrity(backup);
  assertRestoreConsistency(backup);

  const mode = options.mode ?? 'empty';
  if (mode === 'empty') {
    const existing = await db.getFirstAsync<{ count: number }>(
      `SELECT
         (SELECT COUNT(*) FROM workouts) +
         (SELECT COUNT(*) FROM meals) +
         (SELECT COUNT(*) FROM water_entries) +
         (SELECT COUNT(*) FROM bodyweight_entries) +
         (SELECT COUNT(*) FROM notes) AS count`,
    );
    if ((existing?.count ?? 0) > 0) {
      throw new ValidationError('Restore requires an empty journal database');
    }
  }

  await runInTransaction(db, async (txn) => {
    if (mode === 'replace') {
      await clearUserData(txn);
    }
    await insertBackupRows(txn, backup);
    await assertForeignKeyIntegrity(txn);
  });
}

export function isBackupDue(lastBackupAt: string | null, now: Date = new Date()): boolean {
  if (!lastBackupAt) return true;
  const parsed = Date.parse(lastBackupAt);
  if (Number.isNaN(parsed)) return true;
  return (now.getTime() - parsed) / 86_400_000 >= BACKUP_INTERVAL_DAYS;
}

export function describeBackupAge(
  lastBackupAt: string | null,
  now: Date = new Date(),
): string {
  if (!lastBackupAt) return 'No backup yet';
  const parsed = Date.parse(lastBackupAt);
  if (Number.isNaN(parsed)) return 'No backup yet';
  const elapsedDays = Math.floor((now.getTime() - parsed) / 86_400_000);
  if (elapsedDays <= 0) return 'Backed up today';
  if (elapsedDays === 1) return 'Backed up yesterday';
  if (elapsedDays < BACKUP_INTERVAL_DAYS) return `Backed up ${elapsedDays} days ago`;
  return `Backup due · ${elapsedDays} days since last backup`;
}

/** Build a sortable, collision-resistant backup file name. */
export function buildBackupFileName(date: Date, source: BackupSource): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-');
  const time = [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join('');
  const prefix = source === 'pre_restore' ? 'tq-shreds-prerestore' : 'tq-shreds-backup';
  return `${prefix}-${stamp}-${time}.json`;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** Format an ISO timestamp for the backup panel, e.g. `Nov 21, 2026 · 15:30`. */
export function formatBackupTimestamp(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  const pad = (value: number) => String(value).padStart(2, '0');
  const month = SHORT_MONTHS[parsed.getMonth()] ?? '';
  return `${month} ${parsed.getDate()}, ${parsed.getFullYear()} · ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}
