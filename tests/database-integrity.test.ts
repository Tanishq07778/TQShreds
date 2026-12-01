import test from 'node:test';
import assert from 'node:assert/strict';

import { DATABASE_VERSION, migrateDbIfNeeded } from '../src/lib/database';
import { checkDatabaseIntegrity } from '../src/lib/data/integrity';
import { getOrCreateDay } from '../src/lib/data/days';
import { createCustomExercise } from '../src/lib/data/exercises';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  completeWorkout,
  createWorkout,
  getWorkoutsForDay,
} from '../src/lib/data/workouts';
import {
  addFoodToMeal,
  createCustomFood,
  getDailyNutritionTotals,
  getOrCreateMeal,
} from '../src/lib/data/nutrition';
import {
  addBodyweightEntry,
  addWaterEntry,
  upsertNoteForDay,
} from '../src/lib/data/tracking';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function count(db: TestSQLiteDatabase, table: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM ${table}`,
  );
  return row?.count ?? 0;
}

test('interrupted writes roll back without leaving partial rows', async () => {
  const db = new TestSQLiteDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    await migrateDbIfNeeded(sqlite);
    const dayId = await getOrCreateDay(sqlite, '2026-06-01');

    await assert.rejects(
      sqlite.withTransactionAsync(async () => {
        await addWaterEntry(sqlite, dayId, 250);
        await addWaterEntry(sqlite, dayId, 250);
        throw new Error('simulated interruption');
      }),
      /simulated interruption/,
    );

    assert.equal(await count(db, 'water_entries'), 0);
    const report = await checkDatabaseIntegrity(sqlite);
    assert.equal(report.ok, true);
  } finally {
    db.close();
  }
});

test('deleting a day cascades to every child table and keeps foreign keys valid', async () => {
  const db = new TestSQLiteDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    await migrateDbIfNeeded(sqlite);

    const dayId = await getOrCreateDay(sqlite, '2026-07-04');
    const builtInsBefore = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM exercises WHERE is_custom = 0',
    );
    const foodsBefore = await count(db, 'foods');
    const exerciseId = await createCustomExercise(sqlite, 'Cascade Press', 'Chest');
    const workoutId = await createWorkout(sqlite, dayId, 'Cascade workout');
    const workoutExerciseId = await addExerciseToWorkout(sqlite, workoutId, exerciseId, 0);
    await addWorkoutSet(sqlite, workoutExerciseId, {
      set_number: 1,
      weight_kg: 60,
      reps: 5,
      completed: true,
    });
    const foodId = await createCustomFood(sqlite, {
      name: 'Cascade food',
      serving_basis: '100 g',
      calories_per_serving: 100,
      protein_g_per_serving: 5,
      carbs_g_per_serving: 10,
      fat_g_per_serving: 2,
      source_type: 'custom',
      confidence: null,
      notes: null,
    });
    const mealId = await getOrCreateMeal(sqlite, dayId, 'Dinner', 2);
    await addFoodToMeal(sqlite, mealId, foodId, 1);
    await addWaterEntry(sqlite, dayId, 500);
    await addBodyweightEntry(sqlite, dayId, 70);
    await upsertNoteForDay(sqlite, dayId, 'Cascade note');

    await sqlite.runAsync('DELETE FROM days WHERE id = ?', [dayId]);

    for (const table of [
      'workouts',
      'workout_exercises',
      'workout_sets',
      'meals',
      'meal_items',
      'water_entries',
      'bodyweight_entries',
      'notes',
    ]) {
      assert.equal(await count(db, table), 0, `${table} should be empty`);
    }

    // The user's own library rows are preserved; only journal rows cascade.
    const builtInsAfter = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM exercises WHERE is_custom = 0',
    );
    assert.equal(builtInsAfter?.count, builtInsBefore?.count);
    // The custom food is a library row, not journal data, so it survives.
    assert.equal(await count(db, 'foods'), foodsBefore + 1);
    const customFood = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM foods WHERE name = ?',
      ['Cascade food'],
    );
    assert.ok(customFood);
    const customExercise = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM exercises WHERE name = ? AND is_custom = 1',
      ['Cascade Press'],
    );
    assert.ok(customExercise);

    const report = await checkDatabaseIntegrity(sqlite);
    assert.equal(report.ok, true);
  } finally {
    db.close();
  }
});

test('repeated initialization preserves user data and does not duplicate seeds', async () => {
  const db = new TestSQLiteDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    await migrateDbIfNeeded(sqlite);

    const dayId = await getOrCreateDay(sqlite, '2026-08-08');
    const workoutId = await createWorkout(sqlite, dayId, 'Repeat init');
    const exerciseId = await createCustomExercise(sqlite, 'Repeat Press', 'Back');
    await addExerciseToWorkout(sqlite, workoutId, exerciseId, 0);
    await addWaterEntry(sqlite, dayId, 300);
    await upsertNoteForDay(sqlite, dayId, 'Still here');

    const before = {
      days: await count(db, 'days'),
      workouts: await count(db, 'workouts'),
      exercises: await count(db, 'exercises'),
      foods: await count(db, 'foods'),
      water: await count(db, 'water_entries'),
      notes: await count(db, 'notes'),
    };

    await migrateDbIfNeeded(sqlite);
    await migrateDbIfNeeded(sqlite);

    const after = {
      days: await count(db, 'days'),
      workouts: await count(db, 'workouts'),
      exercises: await count(db, 'exercises'),
      foods: await count(db, 'foods'),
      water: await count(db, 'water_entries'),
      notes: await count(db, 'notes'),
    };
    assert.deepEqual(after, before);

    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    assert.equal(version?.user_version, DATABASE_VERSION);
    const report = await checkDatabaseIntegrity(sqlite);
    assert.equal(report.ok, true);
  } finally {
    db.close();
  }
});

test('historical records stay isolated while newer days are logged', async () => {
  const db = new TestSQLiteDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    await migrateDbIfNeeded(sqlite);

    const pastDayId = await getOrCreateDay(sqlite, '2026-01-15');
    const pastWorkoutId = await createWorkout(sqlite, pastDayId, 'Past session');
    const pastExerciseId = await createCustomExercise(sqlite, 'History Press', 'Chest');
    const pastWorkoutExerciseId = await addExerciseToWorkout(
      sqlite,
      pastWorkoutId,
      pastExerciseId,
      0,
    );
    await addWorkoutSet(sqlite, pastWorkoutExerciseId, {
      set_number: 1,
      weight_kg: 50,
      reps: 10,
      completed: true,
    });
    await completeWorkout(sqlite, pastWorkoutId);
    await addWaterEntry(sqlite, pastDayId, 600);
    const foodId = await createCustomFood(sqlite, {
      name: 'History food',
      serving_basis: '1 unit',
      calories_per_serving: 200,
      protein_g_per_serving: 10,
      carbs_g_per_serving: 20,
      fat_g_per_serving: 5,
      source_type: 'custom',
      confidence: null,
      notes: null,
    });
    const pastMealId = await getOrCreateMeal(sqlite, pastDayId, 'Lunch', 1);
    await addFoodToMeal(sqlite, pastMealId, foodId, 2);
    await upsertNoteForDay(sqlite, pastDayId, 'Past note');

    const todayId = await getOrCreateDay(sqlite, '2026-11-23');
    const todayWorkoutId = await createWorkout(sqlite, todayId, 'Today session');
    await addExerciseToWorkout(sqlite, todayWorkoutId, pastExerciseId, 0);
    await addWaterEntry(sqlite, todayId, 250);

    const pastWorkouts = await getWorkoutsForDay(sqlite, pastDayId);
    assert.equal(pastWorkouts.length, 1);
    assert.equal(pastWorkouts[0].title, 'Past session');
    assert.ok(pastWorkouts[0].completed_at);

    const pastNutrition = await getDailyNutritionTotals(sqlite, pastDayId);
    assert.equal(pastNutrition.calories, 400);

    const todayNutrition = await getDailyNutritionTotals(sqlite, todayId);
    assert.equal(todayNutrition.calories, 0);

    const todayWorkouts = await getWorkoutsForDay(sqlite, todayId);
    assert.equal(todayWorkouts.length, 1);
    assert.equal(todayWorkouts[0].completed_at, null);

    const report = await checkDatabaseIntegrity(sqlite);
    assert.equal(report.ok, true);
  } finally {
    db.close();
  }
});
