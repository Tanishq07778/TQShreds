import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  calculateWorkoutVolume,
  completeWorkout,
  createWorkout,
  deleteWorkout,
  getExerciseHistory,
  getWorkoutById,
  getWorkoutVolume,
  updateWorkout,
} from '../src/lib/data/workouts';
import { createCustomExercise, getExercises } from '../src/lib/data/exercises';
import {
  addFoodToMeal,
  calculateNutritionTotals,
  createCustomFood,
  deleteMealItem,
  getDailyNutritionTotals,
  getMealsForDay,
  getOrCreateMeal,
  updateMealItemQuantity,
} from '../src/lib/data/nutrition';
import {
  addBodyweightEntry,
  addWaterEntry,
  deleteBodyweightEntry,
  deleteWaterEntry,
  getBodyweightHistory,
  getWaterTotalForDay,
  getWaterHistory,
  upsertNoteForDay,
} from '../src/lib/data/tracking';
import { TestSQLiteDatabase } from './sqlite-test-db';

test('core journal operations preserve relationships and calculations', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-01-02');
    const exerciseId = await createCustomExercise(
      db.asSQLiteDatabase(),
      'Cable Row',
      'Back',
    );
    const workoutId = await createWorkout(db.asSQLiteDatabase(), dayId, 'Pull day');
    const workoutExerciseId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      exerciseId,
      0,
    );
    await addWorkoutSet(db.asSQLiteDatabase(), workoutExerciseId, {
      set_number: 1,
      weight_kg: 40,
      reps: 10,
      completed: true,
    });
    await addWorkoutSet(db.asSQLiteDatabase(), workoutExerciseId, {
      set_number: 2,
      weight_kg: 45,
      reps: 8,
      completed: true,
    });
    await completeWorkout(db.asSQLiteDatabase(), workoutId);

    const workout = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    assert.equal(workout?.exercises[0]?.sets.length, 2);
    assert.equal(await getWorkoutVolume(db.asSQLiteDatabase(), workoutId), 760);
    assert.equal(
      calculateWorkoutVolume([
        { weight_kg: 40, reps: 10, completed: 1 },
        { weight_kg: 45, reps: 8, completed: 1 },
      ]),
      760,
    );
    assert.equal((await getExerciseHistory(db.asSQLiteDatabase(), exerciseId)).length, 2);

    const foodId = await createCustomFood(db.asSQLiteDatabase(), {
      name: 'Test oats',
      serving_basis: '50g',
      calories_per_serving: 190,
      protein_g_per_serving: 6,
      carbs_g_per_serving: 32,
      fat_g_per_serving: 4,
      source_type: 'custom',
      confidence: null,
      notes: null,
    });
    const mealId = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Breakfast', 0);
    await addFoodToMeal(db.asSQLiteDatabase(), mealId, foodId, 2);
    assert.deepEqual(await getDailyNutritionTotals(db.asSQLiteDatabase(), dayId), {
      calories: 380,
      protein_g: 12,
      carbs_g: 64,
      fat_g: 8,
    });
    assert.equal((await getMealsForDay(db.asSQLiteDatabase(), dayId))[0]?.items.length, 1);
    assert.deepEqual(
      calculateNutritionTotals([
        {
          quantity: 2,
          food: {
            id: foodId,
            name: 'Test oats',
            serving_basis: '50g',
            calories_per_serving: 190,
            protein_g_per_serving: 6,
            carbs_g_per_serving: 32,
            fat_g_per_serving: 4,
            source_type: 'custom',
            confidence: null,
            notes: null,
            created_at: '',
          },
        },
      ]),
      { calories: 380, protein_g: 12, carbs_g: 64, fat_g: 8 },
    );

    await addWaterEntry(db.asSQLiteDatabase(), dayId, 500);
    await addBodyweightEntry(db.asSQLiteDatabase(), dayId, 72.5);
    await upsertNoteForDay(db.asSQLiteDatabase(), dayId, 'Good session');
    assert.equal(await getWaterTotalForDay(db.asSQLiteDatabase(), dayId), 500);
    assert.equal((await getWaterHistory(db.asSQLiteDatabase())).length, 1);
    assert.equal((await getBodyweightHistory(db.asSQLiteDatabase()))[0]?.weight_kg, 72.5);

    const exercises = await getExercises(db.asSQLiteDatabase());
    assert.ok(exercises.some((exercise) => exercise.id === exerciseId));
  } finally {
    db.close();
  }
});

test('user-owned records can be updated and deleted', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-01-04');
    const workoutId = await createWorkout(db.asSQLiteDatabase(), dayId, 'Initial title');
    await updateWorkout(db.asSQLiteDatabase(), workoutId, { title: 'Updated title' });
    assert.equal((await getWorkoutById(db.asSQLiteDatabase(), workoutId))?.title, 'Updated title');

    const foodId = await createCustomFood(db.asSQLiteDatabase(), {
      name: 'CRUD food',
      serving_basis: '1 serving',
      calories_per_serving: 100,
      protein_g_per_serving: 5,
      carbs_g_per_serving: 10,
      fat_g_per_serving: 2,
      source_type: 'custom',
      confidence: null,
      notes: null,
    });
    const mealId = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Snack', 3);
    const itemId = await addFoodToMeal(db.asSQLiteDatabase(), mealId, foodId, 1);
    await updateMealItemQuantity(db.asSQLiteDatabase(), itemId, 2);
    assert.equal((await getMealsForDay(db.asSQLiteDatabase(), dayId))[0]?.items[0]?.quantity, 2);
    await deleteMealItem(db.asSQLiteDatabase(), itemId);
    assert.equal((await getMealsForDay(db.asSQLiteDatabase(), dayId))[0]?.items.length, 0);

    const waterId = await addWaterEntry(db.asSQLiteDatabase(), dayId, 300);
    const weightId = await addBodyweightEntry(db.asSQLiteDatabase(), dayId, 70);
    await deleteWaterEntry(db.asSQLiteDatabase(), waterId);
    await deleteBodyweightEntry(db.asSQLiteDatabase(), weightId);
    assert.equal(await getWaterTotalForDay(db.asSQLiteDatabase(), dayId), 0);
    assert.equal((await getBodyweightHistory(db.asSQLiteDatabase())).length, 0);

    await deleteWorkout(db.asSQLiteDatabase(), workoutId);
    assert.equal(await getWorkoutById(db.asSQLiteDatabase(), workoutId), null);
  } finally {
    db.close();
  }
});

test('invalid domain values are rejected before writes', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    await assert.rejects(
      createCustomExercise(db.asSQLiteDatabase(), '  ', 'Back'),
      /name must contain/,
    );
    await assert.rejects(
      getOrCreateDay(db.asSQLiteDatabase(), '2026-02-30'),
      /real calendar date/,
    );
    await assert.rejects(
      createWorkout(db.asSQLiteDatabase(), 1, 'Workout'),
      /FOREIGN KEY/,
    );
  } finally {
    db.close();
  }
});
