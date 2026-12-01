import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getDaySnapshot } from '../src/lib/data/day-overview';
import { getOrCreateDay } from '../src/lib/data/days';
import { createCustomExercise } from '../src/lib/data/exercises';
import {
  addFoodToMeal,
  createCustomFood,
  getOrCreateMeal,
  setMacroTargets,
} from '../src/lib/data/nutrition';
import {
  addBodyweightEntry,
  addWaterEntry,
  setWaterTarget,
  upsertNoteForDay,
} from '../src/lib/data/tracking';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  completeWorkout,
  createWorkout,
} from '../src/lib/data/workouts';
import {
  formatDistance,
  formatDuration,
  formatIsoDate,
  formatNumber,
  formatWorkoutSet,
} from '../src/lib/format';
import { TestSQLiteDatabase } from './sqlite-test-db';

test('day snapshot returns null for an unknown day', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const snapshot = await getDaySnapshot(db.asSQLiteDatabase(), 999);
    assert.equal(snapshot, null);
  } finally {
    db.close();
  }
});

test('day snapshot aggregates the full journal day', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-06-15');
    const exerciseId = await createCustomExercise(db.asSQLiteDatabase(), 'Cable Row', 'Back');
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
    await completeWorkout(db.asSQLiteDatabase(), workoutId);

    const foodId = await createCustomFood(db.asSQLiteDatabase(), {
      name: 'Snapshot oats',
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

    await addWaterEntry(db.asSQLiteDatabase(), dayId, 750);
    await addBodyweightEntry(db.asSQLiteDatabase(), dayId, 72.5);
    await upsertNoteForDay(db.asSQLiteDatabase(), dayId, 'Strong session');
    await setMacroTargets(db.asSQLiteDatabase(), {
      calories: 2000,
      protein_g: 150,
      carbs_g: 200,
      fat_g: 70,
    });
    await setWaterTarget(db.asSQLiteDatabase(), 3000);

    const snapshot = await getDaySnapshot(db.asSQLiteDatabase(), dayId);
    assert.notEqual(snapshot, null);
    assert.equal(snapshot?.day.date, '2026-06-15');

    assert.equal(snapshot?.workouts.length, 1);
    assert.equal(snapshot?.workouts[0]?.title, 'Pull day');
    assert.equal(snapshot?.workouts[0]?.completed_at !== null, true);
    assert.equal(snapshot?.workouts[0]?.exercises.length, 1);
    assert.equal(snapshot?.workouts[0]?.exercises[0]?.exercise_name, 'Cable Row');
    assert.equal(snapshot?.workouts[0]?.exercises[0]?.sets.length, 1);

    assert.deepEqual(snapshot?.nutrition, {
      calories: 380,
      protein_g: 12,
      carbs_g: 64,
      fat_g: 8,
    });
    assert.deepEqual(snapshot?.macroTargets, {
      calories: 2000,
      protein_g: 150,
      carbs_g: 200,
      fat_g: 70,
    });
    assert.equal(snapshot?.waterTotalMl, 750);
    assert.equal(snapshot?.waterTargetMl, 3000);
    assert.equal(snapshot?.bodyweight?.weight_kg, 72.5);
    assert.equal(snapshot?.note?.content, 'Strong session');
    assert.equal(snapshot?.meals.length, 1);
    assert.equal(snapshot?.meals[0]?.name, 'Breakfast');
    assert.equal(snapshot?.meals[0]?.items.length, 1);
  } finally {
    db.close();
  }
});

test('day snapshot handles an empty day without targets', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-06-16');

    const snapshot = await getDaySnapshot(db.asSQLiteDatabase(), dayId);
    assert.notEqual(snapshot, null);
    assert.deepEqual(snapshot?.nutrition, { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
    assert.equal(snapshot?.macroTargets, null);
    assert.equal(snapshot?.waterTotalMl, 0);
    assert.equal(snapshot?.waterTargetMl, 2500);
    assert.equal(snapshot?.bodyweight, null);
    assert.equal(snapshot?.note, null);
    assert.equal(snapshot?.meals.length, 0);
    assert.equal(snapshot?.workouts.length, 0);
  } finally {
    db.close();
  }
});

test('date and workout set formatters produce readable output', () => {
  assert.equal(formatIsoDate('2026-01-01'), 'Thursday, January 1, 2026');
  assert.equal(formatIsoDate('2026-11-12'), 'Thursday, November 12, 2026');

  assert.equal(formatNumber(72.5), '72.5');
  assert.equal(formatNumber(72), '72');
  assert.equal(formatNumber(Number.NaN), '0');

  assert.equal(formatDuration(45), '45s');
  assert.equal(formatDuration(90), '1m 30s');
  assert.equal(formatDuration(300), '5 min');

  assert.equal(formatDistance(800), '800 m');
  assert.equal(formatDistance(2500), '2.5 km');

  assert.equal(formatWorkoutSet({ weight_kg: 40, reps: 10 }), '40 kg × 10 reps');
  assert.equal(formatWorkoutSet({ reps: 15 }), '15 reps');
  assert.equal(
    formatWorkoutSet({ duration_seconds: 300, distance_meters: 2500 }),
    '5 min · 2.5 km',
  );
  assert.equal(formatWorkoutSet({}), '—');
});
