import type { SQLiteDatabase } from 'expo-sqlite';

import { assertIsoDate, assertLimit } from './validation';

/**
 * Read-only queries for the Progress screen. Every value comes from stored
 * rows; nothing is interpolated or invented.
 */

export interface ProgressBodyweightEntry {
  id: number;
  day_id: number;
  date: string;
  weight_kg: number;
  created_at: string;
}

export interface CompletedWorkoutSummary {
  id: number;
  date: string;
  title: string;
  completed_at: string;
  exercise_count: number;
  completed_set_count: number;
  volume: number;
}

export interface ProgressNutritionDay {
  day_id: number;
  date: string;
  item_count: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface ExerciseProgressSummary {
  exercise_id: number;
  exercise_name: string;
  exercise_category: string;
  session_count: number;
  completed_set_count: number;
  volume: number;
  last_completed_date: string;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * All bodyweight measurements in a date range, oldest first. A null start date
 * means "from the beginning of the journal".
 */
export async function getBodyweightSeries(
  db: SQLiteDatabase,
  startDate: string | null,
  endDate: string,
): Promise<ProgressBodyweightEntry[]> {
  const normalizedEnd = assertIsoDate(endDate);
  const normalizedStart = startDate === null ? null : assertIsoDate(startDate);

  const where =
    normalizedStart === null
      ? 'd.date <= ?'
      : 'd.date >= ? AND d.date <= ?';
  const params =
    normalizedStart === null ? [normalizedEnd] : [normalizedStart, normalizedEnd];

  return db.getAllAsync<ProgressBodyweightEntry>(
    `SELECT be.id, be.day_id, d.date, be.weight_kg, be.created_at
     FROM bodyweight_entries be
     JOIN days d ON be.day_id = d.id
     WHERE ${where}
     ORDER BY d.date ASC, be.created_at ASC, be.id ASC`,
    params,
  );
}

/**
 * Completed workouts in a date range with exercise/set counts and completed
 * volume. Volume follows the Stage 6 policy: completed sets only, weight × reps.
 */
export async function getCompletedWorkoutSummaries(
  db: SQLiteDatabase,
  startDate: string | null,
  endDate: string,
  limit = 500,
): Promise<CompletedWorkoutSummary[]> {
  const normalizedEnd = assertIsoDate(endDate);
  const normalizedStart = startDate === null ? null : assertIsoDate(startDate);
  const boundedLimit = assertLimit(limit);

  const where =
    normalizedStart === null
      ? 'w.completed_at IS NOT NULL AND d.date <= ?'
      : 'w.completed_at IS NOT NULL AND d.date >= ? AND d.date <= ?';
  const params: (string | number)[] =
    normalizedStart === null
      ? [normalizedEnd, boundedLimit]
      : [normalizedStart, normalizedEnd, boundedLimit];

  return db.getAllAsync<CompletedWorkoutSummary>(
    `SELECT
       w.id,
       d.date,
       w.title,
       w.completed_at,
       COUNT(DISTINCT we.id) AS exercise_count,
       COALESCE(SUM(CASE WHEN ws.completed = 1 THEN 1 ELSE 0 END), 0) AS completed_set_count,
       COALESCE(
         SUM(
           CASE WHEN ws.completed = 1
             THEN COALESCE(ws.weight_kg, 0) * COALESCE(ws.reps, 0)
             ELSE 0
           END
         ),
         0
       ) AS volume
     FROM workouts w
     JOIN days d ON w.day_id = d.id
     LEFT JOIN workout_exercises we ON we.workout_id = w.id
     LEFT JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     WHERE ${where}
     GROUP BY w.id
     ORDER BY d.date DESC, w.completed_at DESC, w.id DESC
     LIMIT ?`,
    params,
  );
}

/**
 * Nutrition totals for days that have at least one logged meal item. Days with
 * no food logged are intentionally absent so callers can show a gap rather than
 * a manufactured zero. A logged zero-calorie day still appears with 0 kcal.
 */
export async function getNutritionDaysInRange(
  db: SQLiteDatabase,
  startDate: string | null,
  endDate: string,
): Promise<ProgressNutritionDay[]> {
  const normalizedEnd = assertIsoDate(endDate);
  const normalizedStart = startDate === null ? null : assertIsoDate(startDate);

  const where =
    normalizedStart === null ? 'd.date <= ?' : 'd.date >= ? AND d.date <= ?';
  const params =
    normalizedStart === null ? [normalizedEnd] : [normalizedStart, normalizedEnd];

  const rows = await db.getAllAsync<{
    day_id: number;
    date: string;
    item_count: number;
    calories: number | null;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
  }>(
    `SELECT
       d.id AS day_id,
       d.date,
       COUNT(mi.id) AS item_count,
       SUM(f.calories_per_serving * mi.quantity) AS calories,
       SUM(f.protein_g_per_serving * mi.quantity) AS protein_g,
       SUM(f.carbs_g_per_serving * mi.quantity) AS carbs_g,
       SUM(f.fat_g_per_serving * mi.quantity) AS fat_g
     FROM days d
     JOIN meals m ON m.day_id = d.id
     JOIN meal_items mi ON mi.meal_id = m.id
     JOIN foods f ON mi.food_id = f.id
     WHERE ${where}
     GROUP BY d.id
     ORDER BY d.date ASC`,
    params,
  );

  return rows.map((row) => ({
    day_id: row.day_id,
    date: row.date,
    item_count: row.item_count,
    calories: Math.round(row.calories ?? 0),
    protein_g: roundToOneDecimal(row.protein_g ?? 0),
    carbs_g: roundToOneDecimal(row.carbs_g ?? 0),
    fat_g: roundToOneDecimal(row.fat_g ?? 0),
  }));
}

/**
 * Per-exercise progress for completed workouts in a range. Only exercises with
 * at least one logged set are included, matching the Stage 6 history queries.
 */
export async function getExerciseProgressInRange(
  db: SQLiteDatabase,
  startDate: string | null,
  endDate: string,
  limit = 200,
): Promise<ExerciseProgressSummary[]> {
  const normalizedEnd = assertIsoDate(endDate);
  const normalizedStart = startDate === null ? null : assertIsoDate(startDate);
  const boundedLimit = assertLimit(limit);

  const where =
    normalizedStart === null
      ? 'w.completed_at IS NOT NULL AND d.date <= ?'
      : 'w.completed_at IS NOT NULL AND d.date >= ? AND d.date <= ?';
  const params: (string | number)[] =
    normalizedStart === null
      ? [normalizedEnd, boundedLimit]
      : [normalizedStart, normalizedEnd, boundedLimit];

  return db.getAllAsync<ExerciseProgressSummary>(
    `SELECT
       we.exercise_id,
       e.name AS exercise_name,
       e.category AS exercise_category,
       COUNT(DISTINCT w.id) AS session_count,
       SUM(CASE WHEN ws.completed = 1 THEN 1 ELSE 0 END) AS completed_set_count,
       SUM(
         CASE WHEN ws.completed = 1
           THEN COALESCE(ws.weight_kg, 0) * COALESCE(ws.reps, 0)
           ELSE 0
         END
       ) AS volume,
       MAX(d.date) AS last_completed_date
     FROM workouts w
     JOIN days d ON w.day_id = d.id
     JOIN workout_exercises we ON we.workout_id = w.id
     JOIN exercises e ON e.id = we.exercise_id
     JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     WHERE ${where}
     GROUP BY we.exercise_id, e.name, e.category
     ORDER BY session_count DESC, last_completed_date DESC, e.name
     LIMIT ?`,
    params,
  );
}

/**
 * Earliest date with recorded activity (completed workout, logged food, or
 * bodyweight). Used to bound the ALL range without inventing a start date.
 */
export async function getEarliestProgressDate(
  db: SQLiteDatabase,
): Promise<string | null> {
  const row = await db.getFirstAsync<{ date: string | null }>(
    `SELECT MIN(date) AS date FROM (
       SELECT d.date AS date
       FROM bodyweight_entries be
       JOIN days d ON be.day_id = d.id
       UNION ALL
       SELECT d.date AS date
       FROM workouts w
       JOIN days d ON w.day_id = d.id
       WHERE w.completed_at IS NOT NULL
       UNION ALL
       SELECT d.date AS date
       FROM meals m
       JOIN meal_items mi ON mi.meal_id = m.id
       JOIN days d ON m.day_id = d.id
     )`,
  );
  return row?.date ?? null;
}
