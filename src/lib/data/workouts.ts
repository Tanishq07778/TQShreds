import type { SQLiteDatabase } from 'expo-sqlite';

import {
  assertIsoDate,
  assertNonNegativeNumber,
  assertOptionalText,
  assertPositiveInteger,
  assertPositiveNumber,
  assertText,
  ValidationError,
} from './validation';

export interface Workout {
  id: number;
  day_id: number;
  title: string;
  notes: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutWithExercises extends Workout {
  exercises: WorkoutExercise[];
}

export interface WorkoutExercise {
  id: number;
  workout_id: number;
  exercise_id: number;
  exercise_name: string;
  exercise_category: string;
  sort_order: number;
  sets: WorkoutSet[];
}

export interface WorkoutSet {
  id: number;
  workout_exercise_id: number;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  completed: number;
  completed_at: string | null;
}

export interface WorkoutSetInput {
  set_number: number;
  weight_kg?: number | null;
  reps?: number | null;
  duration_seconds?: number | null;
  distance_meters?: number | null;
  completed?: boolean;
}

export interface WorkoutTemplate {
  id: number;
  name: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutTemplateExercise {
  id: number;
  template_id: number;
  exercise_id: number;
  exercise_name: string;
  exercise_category: string;
  sort_order: number;
}

export interface ExerciseHistoryEntry {
  workout_id: number;
  workout_title: string;
  workout_date: string;
  completed_at: string;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  completed: number;
}

/** A single recorded set inside an exercise history session. */
export interface ExerciseHistorySet {
  id: number;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  completed: number;
}

/** One completed workout containing at least one set of an exercise. */
export interface ExerciseHistorySession {
  workout_id: number;
  workout_title: string;
  workout_date: string;
  completed_at: string;
  sets: ExerciseHistorySet[];
}

/** Aggregate history for one exercise. */
export interface ExerciseHistoryTotals {
  session_count: number;
  completed_set_count: number;
  total_volume: number;
  last_completed_date: string | null;
}

/** Lightweight per-exercise history summary used by the history selector. */
export interface ExerciseHistorySummary {
  exercise_id: number;
  session_count: number;
  last_completed_date: string;
}

interface ExerciseHistoryRow extends ExerciseHistorySet {
  workout_id: number;
  workout_title: string;
  workout_date: string;
  completed_at: string;
}


function validateWorkoutSet(input: WorkoutSetInput): Required<WorkoutSetInput> {
  assertPositiveInteger(input.set_number, 'set_number');

  if (input.weight_kg != null) assertNonNegativeNumber(input.weight_kg, 'weight_kg');
  if (input.reps != null) assertPositiveInteger(input.reps, 'reps');
  if (input.duration_seconds != null) {
    assertPositiveInteger(input.duration_seconds, 'duration_seconds');
  }
  if (input.distance_meters != null) {
    assertPositiveNumber(input.distance_meters, 'distance_meters');
  }

  if (
    input.reps == null &&
    input.duration_seconds == null &&
    input.distance_meters == null
  ) {
    throw new ValidationError('A set must include reps, duration, or distance');
  }

  return {
    set_number: input.set_number,
    weight_kg: input.weight_kg ?? null,
    reps: input.reps ?? null,
    duration_seconds: input.duration_seconds ?? null,
    distance_meters: input.distance_meters ?? null,
    completed: input.completed ?? false,
  };
}

/** Create a free-form workout for a day. */
export async function createWorkout(
  db: SQLiteDatabase,
  dayId: number,
  title = '',
  notes: string | null = null,
): Promise<number> {
  assertPositiveInteger(dayId, 'dayId');
  const normalizedTitle = assertText(title, 'title', 120, true);
  const normalizedNotes = assertOptionalText(notes, 'notes', 2000);
  const result = await db.runAsync(
    'INSERT INTO workouts (day_id, title, notes) VALUES (?, ?, ?)',
    [dayId, normalizedTitle, normalizedNotes],
  );
  return result.lastInsertRowId;
}

export async function getWorkoutById(
  db: SQLiteDatabase,
  workoutId: number,
): Promise<WorkoutWithExercises | null> {
  assertPositiveInteger(workoutId, 'workoutId');
  const workout = await db.getFirstAsync<Workout>(
    'SELECT * FROM workouts WHERE id = ?',
    [workoutId],
  );
  if (!workout) return null;
  return { ...workout, exercises: await getWorkoutExercises(db, workoutId) };
}

export async function getWorkoutsForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<Workout[]> {
  assertPositiveInteger(dayId, 'dayId');
  return db.getAllAsync<Workout>(
    'SELECT * FROM workouts WHERE day_id = ? ORDER BY created_at DESC, id DESC',
    [dayId],
  );
}

export async function getActiveWorkoutForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<Workout | null> {
  assertPositiveInteger(dayId, 'dayId');
  return db.getFirstAsync<Workout>(
    `SELECT * FROM workouts
     WHERE day_id = ? AND completed_at IS NULL
     ORDER BY created_at DESC, id DESC LIMIT 1`,
    [dayId],
  );
}

export async function getCompletedWorkoutsForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<Workout[]> {
  assertPositiveInteger(dayId, 'dayId');
  return db.getAllAsync<Workout>(
    `SELECT * FROM workouts
     WHERE day_id = ? AND completed_at IS NOT NULL
     ORDER BY completed_at DESC, id DESC`,
    [dayId],
  );
}

/**
 * Start a workout for a day, reusing an existing active workout when one exists.
 * This is the single lifecycle entry point used by the workout logger so rapid
 * taps or re-entry cannot create duplicate active sessions.
 */
export async function startWorkoutForDay(
  db: SQLiteDatabase,
  dayId: number,
  title = '',
): Promise<{ workoutId: number; created: boolean }> {
  assertPositiveInteger(dayId, 'dayId');
  const normalizedTitle = assertText(title, 'title', 120, true);

  let workoutId: number | null = null;
  let created = false;

  await db.withTransactionAsync(async () => {
    const day = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM days WHERE id = ?',
      [dayId],
    );
    if (!day) throw new ValidationError('Day was not found');

    const active = await getActiveWorkoutForDay(db, dayId);
    if (active) {
      workoutId = active.id;
      return;
    }

    const result = await db.runAsync(
      "INSERT INTO workouts (day_id, title, started_at) VALUES (?, ?, datetime('now'))",
      [dayId, normalizedTitle],
    );
    workoutId = result.lastInsertRowId;
    created = true;
  });

  if (workoutId === null) throw new Error('Failed to start workout');
  return { workoutId, created };
}

export async function updateWorkout(
  db: SQLiteDatabase,
  workoutId: number,
  input: { title?: string; notes?: string | null },
): Promise<void> {
  assertPositiveInteger(workoutId, 'workoutId');
  const fields: string[] = [];
  const values: Array<string | null | number> = [];

  if (input.title !== undefined) {
    fields.push('title = ?');
    values.push(assertText(input.title, 'title', 120, true));
  }
  if (input.notes !== undefined) {
    fields.push('notes = ?');
    values.push(assertOptionalText(input.notes, 'notes', 2000));
  }
  if (fields.length === 0) {
    throw new ValidationError('At least one workout field is required');
  }

  fields.push("updated_at = datetime('now')");
  values.push(workoutId);
  const result = await db.runAsync(
    `UPDATE workouts SET ${fields.join(', ')} WHERE id = ?`,
    values,
  );
  if (result.changes === 0) throw new ValidationError('Workout was not found');
}

export async function deleteWorkout(db: SQLiteDatabase, workoutId: number): Promise<void> {
  assertPositiveInteger(workoutId, 'workoutId');
  await db.runAsync('DELETE FROM workouts WHERE id = ?', [workoutId]);
}

export async function addExerciseToWorkout(
  db: SQLiteDatabase,
  workoutId: number,
  exerciseId: number,
  sortOrder: number,
): Promise<number> {
  assertPositiveInteger(workoutId, 'workoutId');
  assertPositiveInteger(exerciseId, 'exerciseId');
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    throw new ValidationError('sortOrder must be a non-negative integer');
  }

  const existing = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM workout_exercises WHERE workout_id = ? AND exercise_id = ? LIMIT 1',
    [workoutId, exerciseId],
  );
  if (existing) {
    throw new ValidationError('Exercise is already part of this workout');
  }

  const result = await db.runAsync(
    'INSERT INTO workout_exercises (workout_id, exercise_id, sort_order) VALUES (?, ?, ?)',
    [workoutId, exerciseId, sortOrder],
  );
  return result.lastInsertRowId;
}

/** Return the next exercise sort order for a workout. */
export async function getNextExerciseSortOrder(
  db: SQLiteDatabase,
  workoutId: number,
): Promise<number> {
  assertPositiveInteger(workoutId, 'workoutId');
  const row = await db.getFirstAsync<{ next: number | null }>(
    'SELECT MAX(sort_order) + 1 AS next FROM workout_exercises WHERE workout_id = ?',
    [workoutId],
  );
  return row?.next ?? 0;
}

/**
 * Remove an exercise from a workout, delete its dependent sets, and compact the
 * remaining sort order.
 */
export async function deleteWorkoutExercise(
  db: SQLiteDatabase,
  workoutExerciseId: number,
): Promise<void> {
  assertPositiveInteger(workoutExerciseId, 'workoutExerciseId');

  await db.withTransactionAsync(async () => {
    const entry = await db.getFirstAsync<{ workout_id: number }>(
      'SELECT workout_id FROM workout_exercises WHERE id = ?',
      [workoutExerciseId],
    );
    if (!entry) throw new ValidationError('Workout exercise was not found');

    await db.runAsync('DELETE FROM workout_sets WHERE workout_exercise_id = ?', [
      workoutExerciseId,
    ]);
    await db.runAsync('DELETE FROM workout_exercises WHERE id = ?', [workoutExerciseId]);

    const remaining = await db.getAllAsync<{ id: number }>(
      'SELECT id FROM workout_exercises WHERE workout_id = ? ORDER BY sort_order, id',
      [entry.workout_id],
    );
    for (const [index, exercise] of remaining.entries()) {
      await db.runAsync('UPDATE workout_exercises SET sort_order = ? WHERE id = ?', [
        index,
        exercise.id,
      ]);
    }
  });
}

async function getWorkoutExercises(
  db: SQLiteDatabase,
  workoutId: number,
): Promise<WorkoutExercise[]> {
  const exercises = await db.getAllAsync<WorkoutExercise>(
    `SELECT we.*, e.name AS exercise_name, e.category AS exercise_category
     FROM workout_exercises we
     JOIN exercises e ON we.exercise_id = e.id
     WHERE we.workout_id = ?
     ORDER BY we.sort_order, we.id`,
    [workoutId],
  );

  return Promise.all(
    exercises.map(async (exercise) => ({
      ...exercise,
      sets: await getWorkoutSets(db, exercise.id),
    })),
  );
}

async function getWorkoutSets(
  db: SQLiteDatabase,
  workoutExerciseId: number,
): Promise<WorkoutSet[]> {
  return db.getAllAsync<WorkoutSet>(
    'SELECT * FROM workout_sets WHERE workout_exercise_id = ? ORDER BY set_number, id',
    [workoutExerciseId],
  );
}

/** Return the next set number for an exercise within a workout. */
export async function getNextSetNumber(
  db: SQLiteDatabase,
  workoutExerciseId: number,
): Promise<number> {
  assertPositiveInteger(workoutExerciseId, 'workoutExerciseId');
  const row = await db.getFirstAsync<{ next: number | null }>(
    'SELECT MAX(set_number) + 1 AS next FROM workout_sets WHERE workout_exercise_id = ?',
    [workoutExerciseId],
  );
  return row?.next ?? 1;
}

export async function addWorkoutSet(
  db: SQLiteDatabase,
  workoutExerciseId: number,
  input: WorkoutSetInput,
): Promise<number> {
  assertPositiveInteger(workoutExerciseId, 'workoutExerciseId');
  const set = validateWorkoutSet(input);
  const result = await db.runAsync(
    `INSERT INTO workout_sets
      (workout_exercise_id, set_number, weight_kg, reps, duration_seconds,
       distance_meters, completed, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END)`,
    [
      workoutExerciseId,
      set.set_number,
      set.weight_kg,
      set.reps,
      set.duration_seconds,
      set.distance_meters,
      set.completed ? 1 : 0,
      set.completed ? 1 : 0,
    ],
  );
  return result.lastInsertRowId;
}

export async function updateWorkoutSet(
  db: SQLiteDatabase,
  setId: number,
  input: WorkoutSetInput,
): Promise<void> {
  assertPositiveInteger(setId, 'setId');
  const set = validateWorkoutSet(input);
  const result = await db.runAsync(
    `UPDATE workout_sets SET
      set_number = ?, weight_kg = ?, reps = ?, duration_seconds = ?,
      distance_meters = ?, completed = ?,
      completed_at = CASE WHEN ? = 1 THEN COALESCE(completed_at, datetime('now')) ELSE NULL END
     WHERE id = ?`,
    [
      set.set_number,
      set.weight_kg,
      set.reps,
      set.duration_seconds,
      set.distance_meters,
      set.completed ? 1 : 0,
      set.completed ? 1 : 0,
      setId,
    ],
  );
  if (result.changes === 0) throw new ValidationError('Workout set was not found');
}

/**
 * Remove a set and renumber the remaining sets for the same exercise so the
 * displayed set order stays contiguous.
 */
export async function deleteWorkoutSet(db: SQLiteDatabase, setId: number): Promise<void> {
  assertPositiveInteger(setId, 'setId');

  await db.withTransactionAsync(async () => {
    const entry = await db.getFirstAsync<{ workout_exercise_id: number }>(
      'SELECT workout_exercise_id FROM workout_sets WHERE id = ?',
      [setId],
    );
    if (!entry) throw new ValidationError('Workout set was not found');

    await db.runAsync('DELETE FROM workout_sets WHERE id = ?', [setId]);

    const remaining = await db.getAllAsync<{ id: number }>(
      'SELECT id FROM workout_sets WHERE workout_exercise_id = ? ORDER BY set_number, id',
      [entry.workout_exercise_id],
    );
    for (const [index, set] of remaining.entries()) {
      await db.runAsync('UPDATE workout_sets SET set_number = ? WHERE id = ?', [
        index + 1,
        set.id,
      ]);
    }
  });
}

export async function completeWorkout(db: SQLiteDatabase, workoutId: number): Promise<void> {
  assertPositiveInteger(workoutId, 'workoutId');
  const result = await db.runAsync(
    `UPDATE workouts
     SET completed_at = COALESCE(completed_at, datetime('now')),
         updated_at = datetime('now')
     WHERE id = ?`,
    [workoutId],
  );
  if (result.changes === 0) throw new ValidationError('Workout was not found');
}

export async function getLastWorkoutForExercise(
  db: SQLiteDatabase,
  exerciseId: number,
  beforeDate: string,
): Promise<WorkoutWithExercises | null> {
  assertPositiveInteger(exerciseId, 'exerciseId');
  const normalizedBeforeDate = assertIsoDate(beforeDate);
  const workout = await db.getFirstAsync<Workout>(
    `SELECT w.* FROM workouts w
     JOIN workout_exercises we ON w.id = we.workout_id
     JOIN days d ON w.day_id = d.id
     WHERE we.exercise_id = ? AND w.completed_at IS NOT NULL AND d.date < ?
     ORDER BY d.date DESC, w.completed_at DESC, w.id DESC LIMIT 1`,
    [exerciseId, normalizedBeforeDate],
  );
  return workout ? getWorkoutById(db, workout.id) : null;
}

export async function getExerciseHistory(
  db: SQLiteDatabase,
  exerciseId: number,
  limit = 100,
): Promise<ExerciseHistoryEntry[]> {
  assertPositiveInteger(exerciseId, 'exerciseId');
  if (!Number.isInteger(limit) || limit <= 0 || limit > 1000) {
    throw new ValidationError('limit must be between 1 and 1000');
  }
  return db.getAllAsync<ExerciseHistoryEntry>(
    `SELECT
       w.id AS workout_id,
       w.title AS workout_title,
       d.date AS workout_date,
       w.completed_at,
       ws.set_number,
       ws.weight_kg,
       ws.reps,
       ws.duration_seconds,
       ws.distance_meters,
       ws.completed
     FROM workouts w
     JOIN days d ON w.day_id = d.id
     JOIN workout_exercises we ON w.id = we.workout_id
     JOIN workout_sets ws ON we.id = ws.workout_exercise_id
     WHERE we.exercise_id = ? AND w.completed_at IS NOT NULL
     ORDER BY d.date DESC, ws.set_number, ws.id
     LIMIT ?`,
    [exerciseId, limit],
  );
}

/**
 * Return completed sessions for one exercise, newest first, with their sets
 * grouped under the workout they belong to. Active sessions are excluded and
 * only sessions with at least one logged set are returned.
 */
export async function getExerciseHistorySessions(
  db: SQLiteDatabase,
  exerciseId: number,
  limit = 50,
): Promise<ExerciseHistorySession[]> {
  assertPositiveInteger(exerciseId, 'exerciseId');
  if (!Number.isInteger(limit) || limit <= 0 || limit > 500) {
    throw new ValidationError('limit must be between 1 and 500');
  }

  const rows = await db.getAllAsync<ExerciseHistoryRow>(
    `WITH recent AS (
       SELECT
         w.id AS workout_id,
         MAX(d.date) AS workout_date,
         w.completed_at AS completed_at
       FROM workouts w
       JOIN days d ON w.day_id = d.id
       JOIN workout_exercises we ON we.workout_id = w.id
       WHERE we.exercise_id = ?
         AND w.completed_at IS NOT NULL
         AND EXISTS (
           SELECT 1 FROM workout_sets ws
           WHERE ws.workout_exercise_id = we.id
         )
       GROUP BY w.id
       ORDER BY workout_date DESC, completed_at DESC, workout_id DESC
       LIMIT ?
     )
     SELECT
       r.workout_id,
       w.title AS workout_title,
       r.workout_date,
       r.completed_at,
       ws.id,
       ws.set_number,
       ws.weight_kg,
       ws.reps,
       ws.duration_seconds,
       ws.distance_meters,
       ws.completed
     FROM recent r
     JOIN workouts w ON w.id = r.workout_id
     JOIN workout_exercises we
       ON we.workout_id = r.workout_id AND we.exercise_id = ?
     JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     ORDER BY r.workout_date DESC, r.completed_at DESC, r.workout_id DESC,
              ws.set_number, ws.id`,
    [exerciseId, limit, exerciseId],
  );

  const sessions: ExerciseHistorySession[] = [];
  for (const row of rows) {
    const set: ExerciseHistorySet = {
      id: row.id,
      set_number: row.set_number,
      weight_kg: row.weight_kg,
      reps: row.reps,
      duration_seconds: row.duration_seconds,
      distance_meters: row.distance_meters,
      completed: row.completed,
    };
    const current = sessions[sessions.length - 1];
    if (current && current.workout_id === row.workout_id) {
      current.sets.push(set);
    } else {
      sessions.push({
        workout_id: row.workout_id,
        workout_title: row.workout_title,
        workout_date: row.workout_date,
        completed_at: row.completed_at,
        sets: [set],
      });
    }
  }
  return sessions;
}

/**
 * Aggregate completed-session totals for one exercise. Volume follows the
 * established completed-set policy (weight x reps, completed sets only).
 */
export async function getExerciseHistoryTotals(
  db: SQLiteDatabase,
  exerciseId: number,
): Promise<ExerciseHistoryTotals> {
  assertPositiveInteger(exerciseId, 'exerciseId');
  const row = await db.getFirstAsync<{
    session_count: number | null;
    completed_set_count: number | null;
    total_volume: number | null;
    last_completed_date: string | null;
  }>(
    `SELECT
       COUNT(DISTINCT w.id) AS session_count,
       SUM(CASE WHEN ws.completed = 1 THEN 1 ELSE 0 END) AS completed_set_count,
       SUM(
         CASE WHEN ws.completed = 1
           THEN COALESCE(ws.weight_kg, 0) * COALESCE(ws.reps, 0)
           ELSE 0
         END
       ) AS total_volume,
       MAX(d.date) AS last_completed_date
     FROM workouts w
     JOIN days d ON w.day_id = d.id
     JOIN workout_exercises we ON we.workout_id = w.id
     JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     WHERE we.exercise_id = ? AND w.completed_at IS NOT NULL`,
    [exerciseId],
  );

  return {
    session_count: row?.session_count ?? 0,
    completed_set_count: row?.completed_set_count ?? 0,
    total_volume: row?.total_volume ?? 0,
    last_completed_date: row?.last_completed_date ?? null,
  };
}

/**
 * Summarize completed history for every exercise that has at least one logged
 * set. Used to annotate the exercise selector without per-exercise queries.
 */
export async function getExerciseHistorySummaries(
  db: SQLiteDatabase,
): Promise<ExerciseHistorySummary[]> {
  return db.getAllAsync<ExerciseHistorySummary>(
    `SELECT
       we.exercise_id AS exercise_id,
       COUNT(DISTINCT w.id) AS session_count,
       MAX(d.date) AS last_completed_date
     FROM workouts w
     JOIN days d ON w.day_id = d.id
     JOIN workout_exercises we ON we.workout_id = w.id
     JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     WHERE w.completed_at IS NOT NULL
     GROUP BY we.exercise_id
     ORDER BY last_completed_date DESC, we.exercise_id`,
  );
}


export function calculateWorkoutVolume(
  sets: Array<Pick<WorkoutSet, 'weight_kg' | 'reps' | 'completed'>>,
): number {
  return sets.reduce((total, set) => {
    if (set.completed !== 1 || set.weight_kg == null || set.reps == null) return total;
    return total + set.weight_kg * set.reps;
  }, 0);
}

export async function getWorkoutVolume(
  db: SQLiteDatabase,
  workoutId: number,
): Promise<number> {
  assertPositiveInteger(workoutId, 'workoutId');
  const result = await db.getFirstAsync<{ volume: number | null }>(
    `SELECT SUM(COALESCE(ws.weight_kg, 0) * COALESCE(ws.reps, 0)) AS volume
     FROM workout_sets ws
     JOIN workout_exercises we ON ws.workout_exercise_id = we.id
     WHERE we.workout_id = ? AND ws.completed = 1`,
    [workoutId],
  );
  return result?.volume ?? 0;
}

export async function createWorkoutTemplate(
  db: SQLiteDatabase,
  name: string,
  notes: string | null = null,
): Promise<number> {
  const normalizedName = assertText(name, 'name', 120);
  const normalizedNotes = assertOptionalText(notes, 'notes', 2000);
  const result = await db.runAsync(
    'INSERT INTO workout_templates (name, notes) VALUES (?, ?)',
    [normalizedName, normalizedNotes],
  );
  return result.lastInsertRowId;
}

export async function getWorkoutTemplateById(
  db: SQLiteDatabase,
  templateId: number,
): Promise<(WorkoutTemplate & { exercises: WorkoutTemplateExercise[] }) | null> {
  assertPositiveInteger(templateId, 'templateId');
  const template = await db.getFirstAsync<WorkoutTemplate>(
    'SELECT * FROM workout_templates WHERE id = ?',
    [templateId],
  );
  if (!template) return null;
  const exercises = await db.getAllAsync<WorkoutTemplateExercise>(
    `SELECT wte.*, e.name AS exercise_name, e.category AS exercise_category
     FROM workout_template_exercises wte
     JOIN exercises e ON wte.exercise_id = e.id
     WHERE wte.template_id = ?
     ORDER BY wte.sort_order, wte.id`,
    [templateId],
  );
  return { ...template, exercises };
}

export async function addExerciseToWorkoutTemplate(
  db: SQLiteDatabase,
  templateId: number,
  exerciseId: number,
  sortOrder: number,
): Promise<number> {
  assertPositiveInteger(templateId, 'templateId');
  assertPositiveInteger(exerciseId, 'exerciseId');
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    throw new ValidationError('sortOrder must be a non-negative integer');
  }
  const result = await db.runAsync(
    `INSERT INTO workout_template_exercises (template_id, exercise_id, sort_order)
     VALUES (?, ?, ?)`,
    [templateId, exerciseId, sortOrder],
  );
  return result.lastInsertRowId;
}

export async function deleteWorkoutTemplate(
  db: SQLiteDatabase,
  templateId: number,
): Promise<void> {
  assertPositiveInteger(templateId, 'templateId');
  await db.runAsync('DELETE FROM workout_templates WHERE id = ?', [templateId]);
}
