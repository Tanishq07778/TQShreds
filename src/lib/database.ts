import type { SQLiteDatabase } from 'expo-sqlite';

import { seedBuiltInExercises } from './data/exercises';
import { seedBuiltInFoods } from './data/nutrition';

export const DATABASE_NAME = 'tq-shreds.db';
export const DATABASE_VERSION = 3;

const REQUIRED_COLUMNS = {
  days: ['id', 'date', 'created_at', 'updated_at'],
  exercises: ['id', 'name', 'category', 'is_custom', 'created_at'],
  workouts: [
    'id',
    'day_id',
    'title',
    'notes',
    'started_at',
    'completed_at',
    'created_at',
    'updated_at',
  ],
  workout_exercises: ['id', 'workout_id', 'exercise_id', 'sort_order'],
  workout_sets: [
    'id',
    'workout_exercise_id',
    'set_number',
    'weight_kg',
    'reps',
    'duration_seconds',
    'distance_meters',
    'completed',
    'completed_at',
  ],
  workout_templates: ['id', 'name', 'notes', 'created_at', 'updated_at'],
  workout_template_exercises: ['id', 'template_id', 'exercise_id', 'sort_order'],
  foods: [
    'id',
    'name',
    'serving_basis',
    'calories_per_serving',
    'protein_g_per_serving',
    'carbs_g_per_serving',
    'fat_g_per_serving',
    'source_type',
    'confidence',
    'notes',
    'created_at',
  ],
  meals: ['id', 'day_id', 'name', 'sort_order', 'created_at'],
  meal_items: ['id', 'meal_id', 'food_id', 'quantity'],
  water_entries: ['id', 'day_id', 'amount_ml', 'created_at'],
  bodyweight_entries: ['id', 'day_id', 'weight_kg', 'created_at'],
  notes: ['id', 'day_id', 'content', 'created_at', 'updated_at'],
  app_preferences: ['key', 'value', 'updated_at'],
} as const;

const CREATE_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS days (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS workouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day_id INTEGER NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    notes TEXT,
    started_at TEXT,
    completed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (day_id) REFERENCES days(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS workout_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workout_id INTEGER NOT NULL,
    exercise_id INTEGER NOT NULL,
    sort_order INTEGER NOT NULL,
    FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE,
    FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS workout_sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workout_exercise_id INTEGER NOT NULL,
    set_number INTEGER NOT NULL,
    weight_kg REAL,
    reps INTEGER,
    duration_seconds INTEGER,
    distance_meters REAL,
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    completed_at TEXT,
    FOREIGN KEY (workout_exercise_id) REFERENCES workout_exercises(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS workout_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS workout_template_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id INTEGER NOT NULL,
    exercise_id INTEGER NOT NULL,
    sort_order INTEGER NOT NULL,
    FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE CASCADE,
    FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS foods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    serving_basis TEXT NOT NULL,
    calories_per_serving REAL NOT NULL,
    protein_g_per_serving REAL NOT NULL,
    carbs_g_per_serving REAL NOT NULL,
    fat_g_per_serving REAL NOT NULL,
    source_type TEXT NOT NULL CHECK (source_type IN ('built_in', 'custom', 'ai_estimated')),
    confidence REAL,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS meals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (day_id, name),
    FOREIGN KEY (day_id) REFERENCES days(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS meal_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meal_id INTEGER NOT NULL,
    food_id INTEGER NOT NULL,
    quantity REAL NOT NULL DEFAULT 1 CHECK (quantity > 0),
    FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE,
    FOREIGN KEY (food_id) REFERENCES foods(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS water_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day_id INTEGER NOT NULL,
    amount_ml INTEGER NOT NULL CHECK (amount_ml > 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (day_id) REFERENCES days(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS bodyweight_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day_id INTEGER NOT NULL,
    weight_kg REAL NOT NULL CHECK (weight_kg > 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (day_id) REFERENCES days(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day_id INTEGER NOT NULL UNIQUE,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (day_id) REFERENCES days(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS app_preferences (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_days_date ON days(date);
  CREATE INDEX IF NOT EXISTS idx_workouts_day_id ON workouts(day_id);
  CREATE INDEX IF NOT EXISTS idx_workout_exercises_workout_id ON workout_exercises(workout_id);
  CREATE INDEX IF NOT EXISTS idx_workout_exercises_exercise_id ON workout_exercises(exercise_id);
  CREATE INDEX IF NOT EXISTS idx_workout_sets_exercise_id ON workout_sets(workout_exercise_id);
  CREATE INDEX IF NOT EXISTS idx_meals_day_id ON meals(day_id);
  CREATE INDEX IF NOT EXISTS idx_meal_items_meal_id ON meal_items(meal_id);
  CREATE INDEX IF NOT EXISTS idx_water_entries_day_id ON water_entries(day_id);
  CREATE INDEX IF NOT EXISTS idx_bodyweight_entries_day_id ON bodyweight_entries(day_id);
`;

type SchemaTable = keyof typeof REQUIRED_COLUMNS;

async function assertCurrentSchema(db: SQLiteDatabase): Promise<void> {
  for (const [table, requiredColumns] of Object.entries(REQUIRED_COLUMNS) as Array<
    [SchemaTable, readonly string[]]
  >) {
    const existingTable = await db.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
      [table],
    );
    if (!existingTable) {
      throw new Error(`Database schema is incomplete: missing table ${table}`);
    }

    const columns = await db.getAllAsync<{ name: string }>(
      `PRAGMA table_info(${table})`,
    );
    const actualColumns = new Set(columns.map((column) => column.name));
    const missingColumns = requiredColumns.filter((column) => !actualColumns.has(column));
    if (missingColumns.length > 0) {
      throw new Error(
        `Database schema is incomplete: ${table} is missing ${missingColumns.join(', ')}`,
      );
    }
  }
}

async function migrateLegacySchema(
  db: SQLiteDatabase,
  fromVersion: number,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    if (fromVersion === 0) {
      await db.execAsync(CREATE_SCHEMA_SQL);
    } else if (fromVersion === 1) {
      // v1 was the Stage 0 version boundary and did not contain product tables.
      await db.execAsync(CREATE_SCHEMA_SQL);
    } else if (fromVersion === 2) {
      // v2 may contain only days or the partial schema from the interrupted work.
      // CREATE IF NOT EXISTS preserves existing rows and fills missing tables/indexes.
      await db.execAsync(CREATE_SCHEMA_SQL);
    } else {
      throw new Error(`No migration path exists from database version ${fromVersion}`);
    }

    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  });
}

/**
 * Opens the one authoritative database initialization path used by SQLiteProvider.
 * Connection settings are applied before the migration transaction. The schema
 * version is advanced only after the complete current schema has been applied.
 */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await db.execAsync("PRAGMA journal_mode = 'wal'; PRAGMA foreign_keys = ON;");

  const result = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );
  if (result === null) {
    throw new Error('Could not read the database schema version');
  }

  const currentDbVersion = result.user_version;

  if (currentDbVersion > DATABASE_VERSION) {
    throw new Error(
      `Database version ${currentDbVersion} is newer than the app supports`,
    );
  }

  if (currentDbVersion === DATABASE_VERSION) {
    await assertCurrentSchema(db);
    await seedBuiltInExercises(db);
    await seedBuiltInFoods(db);
    return;
  }

  await migrateLegacySchema(db, currentDbVersion);
  await assertCurrentSchema(db);
  await seedBuiltInExercises(db);
  await seedBuiltInFoods(db);
}
