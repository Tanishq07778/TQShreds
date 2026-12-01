import type { SQLiteDatabase } from 'expo-sqlite';

import { assertIsoDate } from './validation';

/**
 * Read-only aggregate queries for the Stats screen. They reuse the same
 * completed-only policy as the Progress queries: an incomplete workout is not a
 * completed session, and a pending set never contributes volume or cardio.
 */

export interface LifetimeWorkoutTotals {
  workout_count: number;
  completed_set_count: number;
  volume: number;
  exercise_count: number;
}

export interface CardioTotals {
  session_count: number;
  completed_set_count: number;
  duration_seconds: number;
  distance_meters: number;
}

/**
 * All completed workouts ever recorded, with completed-set counts, strength
 * volume and the number of distinct exercises actually performed.
 */
export async function getLifetimeWorkoutTotals(
  db: SQLiteDatabase,
): Promise<LifetimeWorkoutTotals> {
  const totals = await db.getFirstAsync<{
    workout_count: number;
    completed_set_count: number | null;
    volume: number | null;
  }>(
    `SELECT
       COUNT(DISTINCT w.id) AS workout_count,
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
     LEFT JOIN workout_exercises we ON we.workout_id = w.id
     LEFT JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     WHERE w.completed_at IS NOT NULL`,
  );

  const exercises = await db.getFirstAsync<{ exercise_count: number }>(
    `SELECT COUNT(DISTINCT we.exercise_id) AS exercise_count
     FROM workouts w
     JOIN workout_exercises we ON we.workout_id = w.id
     JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     WHERE w.completed_at IS NOT NULL AND ws.completed = 1`,
  );

  return {
    workout_count: totals?.workout_count ?? 0,
    completed_set_count: totals?.completed_set_count ?? 0,
    volume: Math.round((totals?.volume ?? 0) * 10) / 10,
    exercise_count: exercises?.exercise_count ?? 0,
  };
}

/**
 * Cardio duration and distance for completed workouts in a date range. Only
 * completed sets on `Cardio` exercises are counted; a null start date means
 * "from the beginning of the journal".
 */
export async function getCardioTotalsInRange(
  db: SQLiteDatabase,
  startDate: string | null,
  endDate: string,
): Promise<CardioTotals> {
  const normalizedEnd = assertIsoDate(endDate);
  const normalizedStart = startDate === null ? null : assertIsoDate(startDate);

  const where =
    normalizedStart === null
      ? 'w.completed_at IS NOT NULL AND d.date <= ?'
      : 'w.completed_at IS NOT NULL AND d.date >= ? AND d.date <= ?';
  const params =
    normalizedStart === null ? [normalizedEnd] : [normalizedStart, normalizedEnd];

  const row = await db.getFirstAsync<{
    session_count: number;
    completed_set_count: number | null;
    duration_seconds: number | null;
    distance_meters: number | null;
  }>(
    `SELECT
       COUNT(DISTINCT CASE WHEN ws.completed = 1 THEN w.id END) AS session_count,
       COALESCE(SUM(CASE WHEN ws.completed = 1 THEN 1 ELSE 0 END), 0) AS completed_set_count,
       COALESCE(
         SUM(CASE WHEN ws.completed = 1 THEN COALESCE(ws.duration_seconds, 0) ELSE 0 END),
         0
       ) AS duration_seconds,
       COALESCE(
         SUM(CASE WHEN ws.completed = 1 THEN COALESCE(ws.distance_meters, 0) ELSE 0 END),
         0
       ) AS distance_meters
     FROM workouts w
     JOIN days d ON w.day_id = d.id
     JOIN workout_exercises we ON we.workout_id = w.id
     JOIN exercises e ON e.id = we.exercise_id
     JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     WHERE ${where} AND e.category = 'Cardio'`,
    params,
  );

  return {
    session_count: row?.session_count ?? 0,
    completed_set_count: row?.completed_set_count ?? 0,
    duration_seconds: row?.duration_seconds ?? 0,
    distance_meters: Math.round((row?.distance_meters ?? 0) * 10) / 10,
  };
}
