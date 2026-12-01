import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

import { createBackup, restoreBackup } from '../src/lib/backup';
import { migrateDbIfNeeded } from '../src/lib/database';
import { getCalendarDaysForMonth } from '../src/lib/data/calendar';
import {
  getDailyNutritionTotals,
  getRecentFoods,
  searchFoods,
} from '../src/lib/data/nutrition';
import {
  getCompletedWorkoutSummaries,
  getEarliestProgressDate,
  getExerciseProgressInRange,
  getNutritionDaysInRange,
} from '../src/lib/data/progress';
import { getLifetimeWorkoutTotals } from '../src/lib/data/stats';
import {
  getExerciseHistorySessions,
  getExerciseHistorySummaries,
  getExerciseHistoryTotals,
  getWorkoutsForDay,
} from '../src/lib/data/workouts';
import { TestSQLiteDatabase } from './sqlite-test-db';

const DAY_COUNT = 1095; // Three years of daily journal data.

function isoDateForOffset(offsetDays: number): string {
  const date = new Date(Date.UTC(2024, 0, 1));
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

interface Measurement {
  name: string;
  milliseconds: number;
}

async function measure(
  measurements: Measurement[],
  name: string,
  task: () => Promise<unknown>,
): Promise<number> {
  const started = performance.now();
  await task();
  const milliseconds = performance.now() - started;
  measurements.push({ name, milliseconds });
  return milliseconds;
}

test('data-layer queries stay fast on three years of journal data', async (t) => {
  const db = new TestSQLiteDatabase();
  const restoreTarget = new TestSQLiteDatabase();
  const measurements: Measurement[] = [];

  try {
    const sqlite = db.asSQLiteDatabase();
    await migrateDbIfNeeded(sqlite);
    await migrateDbIfNeeded(restoreTarget.asSQLiteDatabase());

    const exercise = await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM exercises WHERE is_custom = 0 ORDER BY id LIMIT 1",
    );
    const food = await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM foods WHERE source_type = 'built_in' ORDER BY id LIMIT 1",
    );
    assert.ok(exercise);
    assert.ok(food);

    await sqlite.withTransactionAsync(async () => {
      for (let index = 0; index < DAY_COUNT; index += 1) {
        const date = isoDateForOffset(index);
        const day = await sqlite.runAsync('INSERT INTO days (date) VALUES (?)', [date]);
        const dayId = day.lastInsertRowId;

        const meal = await sqlite.runAsync(
          "INSERT INTO meals (day_id, name, sort_order) VALUES (?, 'Lunch', 1)",
          [dayId],
        );
        await sqlite.runAsync(
          'INSERT INTO meal_items (meal_id, food_id, quantity) VALUES (?, ?, ?)',
          [meal.lastInsertRowId, food.id, 1.5],
        );
        await sqlite.runAsync(
          'INSERT INTO water_entries (day_id, amount_ml) VALUES (?, ?)',
          [dayId, 500],
        );
        if (index % 3 === 0) {
          await sqlite.runAsync(
            'INSERT INTO bodyweight_entries (day_id, weight_kg) VALUES (?, ?)',
            [dayId, 70 + (index % 5)],
          );
        }
        if (index % 5 === 0) {
          await sqlite.runAsync(
            'INSERT INTO notes (day_id, content) VALUES (?, ?)',
            [dayId, `Note ${index}`],
          );
        }
        if (index % 2 === 0) {
          const workout = await sqlite.runAsync(
            `INSERT INTO workouts (day_id, title, completed_at)
             VALUES (?, 'Session', datetime('now'))`,
            [dayId],
          );
          const workoutExercise = await sqlite.runAsync(
            'INSERT INTO workout_exercises (workout_id, exercise_id, sort_order) VALUES (?, ?, 0)',
            [workout.lastInsertRowId, exercise.id],
          );
          for (let setNumber = 1; setNumber <= 3; setNumber += 1) {
            await sqlite.runAsync(
              `INSERT INTO workout_sets
                (workout_exercise_id, set_number, weight_kg, reps, completed, completed_at)
               VALUES (?, ?, ?, ?, 1, datetime('now'))`,
              [workoutExercise.lastInsertRowId, setNumber, 60, 8],
            );
          }
        }
      }
    });

    const latestDay = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM days ORDER BY date DESC LIMIT 1',
    );
    assert.ok(latestDay);

    await measure(measurements, 'migrate (existing database)', () =>
      migrateDbIfNeeded(sqlite),
    );
    await measure(measurements, 'calendar month', () =>
      getCalendarDaysForMonth(sqlite, 2026, 10),
    );
    await measure(measurements, 'day workouts', () =>
      getWorkoutsForDay(sqlite, latestDay.id),
    );
    await measure(measurements, 'day nutrition totals', () =>
      getDailyNutritionTotals(sqlite, latestDay.id),
    );
    await measure(measurements, 'recent foods', () => getRecentFoods(sqlite, 10));
    await measure(measurements, 'food search', () => searchFoods(sqlite, 'chicken'));
    await measure(measurements, 'exercise history sessions', () =>
      getExerciseHistorySessions(sqlite, exercise.id),
    );
    await measure(measurements, 'exercise history totals', () =>
      getExerciseHistoryTotals(sqlite, exercise.id),
    );
    await measure(measurements, 'exercise history summaries', () =>
      getExerciseHistorySummaries(sqlite),
    );
    await measure(measurements, 'completed workouts in year', () =>
      getCompletedWorkoutSummaries(sqlite, '2026-01-01', '2026-12-31'),
    );
    await measure(measurements, 'nutrition days in year', () =>
      getNutritionDaysInRange(sqlite, '2026-01-01', '2026-12-31'),
    );
    await measure(measurements, 'exercise progress in year', () =>
      getExerciseProgressInRange(sqlite, '2026-01-01', '2026-12-31'),
    );
    await measure(measurements, 'lifetime totals', () =>
      getLifetimeWorkoutTotals(sqlite),
    );
    await measure(measurements, 'earliest progress date', () =>
      getEarliestProgressDate(sqlite),
    );

    const backupStarted = performance.now();
    const backup = await createBackup(sqlite);
    measurements.push({
      name: 'create backup',
      milliseconds: performance.now() - backupStarted,
    });
    await measure(measurements, 'restore backup', () =>
      restoreBackup(restoreTarget.asSQLiteDatabase(), backup),
    );

    const budget: Record<string, number> = {
      'migrate (existing database)': 500,
      'calendar month': 250,
      'day workouts': 250,
      'day nutrition totals': 250,
      'recent foods': 250,
      'food search': 250,
      'exercise history sessions': 250,
      'exercise history totals': 250,
      'exercise history summaries': 250,
      'completed workouts in year': 250,
      'nutrition days in year': 250,
      'exercise progress in year': 250,
      'lifetime totals': 250,
      'earliest progress date': 250,
      'create backup': 2000,
      'restore backup': 5000,
    };

    const summary = measurements
      .map((entry) => `${entry.name}: ${entry.milliseconds.toFixed(1)}ms`)
      .join(' | ');
    t.diagnostic(`Stage 14 measurements (${DAY_COUNT} days) -> ${summary}`);

    for (const entry of measurements) {
      const limit = budget[entry.name];
      assert.ok(limit !== undefined, `missing budget for ${entry.name}`);
      assert.ok(
        entry.milliseconds < limit,
        `${entry.name} took ${entry.milliseconds.toFixed(1)}ms (budget ${limit}ms)`,
      );
    }
  } finally {
    db.close();
    restoreTarget.close();
  }
});
