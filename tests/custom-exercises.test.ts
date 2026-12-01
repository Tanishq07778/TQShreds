import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import {
  EXERCISE_CATEGORIES,
  assertExerciseCategory,
  assertExerciseNameAvailable,
  createCustomExercise,
  getExerciseById,
  getExercises,
  isCardioExerciseCategory,
  searchExercises,
  updateCustomExercise,
} from '../src/lib/data/exercises';
import { ValidationError } from '../src/lib/data/validation';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  completeWorkout,
  getExerciseHistory,
  getNextExerciseSortOrder,
  getNextSetNumber,
  getWorkoutById,
  startWorkoutForDay,
} from '../src/lib/data/workouts';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function openSeededDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

test('exercise categories cover every requested muscle group and keep existing groups', () => {
  const required = [
    'Chest',
    'Back',
    'Shoulders',
    'Biceps',
    'Triceps',
    'Quadriceps',
    'Hamstrings',
    'Glutes',
    'Calves',
    'Core',
    'Full Body',
    'Cardio',
  ];
  for (const category of required) {
    assert.ok(
      (EXERCISE_CATEGORIES as readonly string[]).includes(category),
      `missing category ${category}`,
    );
  }
  // Existing catalogue groups stay available for compatibility.
  assert.ok(EXERCISE_CATEGORIES.includes('Arms'));
  assert.ok(EXERCISE_CATEGORIES.includes('Legs'));
});

test('exercise category validation trims and rejects unknown values', () => {
  assert.equal(assertExerciseCategory('  Calves  '), 'Calves');
  assert.throws(() => assertExerciseCategory('Spaces'), ValidationError);
  assert.throws(() => assertExerciseCategory('   '), ValidationError);
});

test('cardio category drives the existing cardio set model', () => {
  assert.equal(isCardioExerciseCategory('Cardio'), true);
  assert.equal(isCardioExerciseCategory('Calves'), false);
});

test('creating a custom exercise trims the name and marks it custom', async () => {
  const db = await openSeededDatabase();
  try {
    const id = await createCustomExercise(db.asSQLiteDatabase(), '  Calf Extensions  ', 'Calves');
    const created = await getExerciseById(db.asSQLiteDatabase(), id);
    assert.ok(created);
    assert.equal(created.name, 'Calf Extensions');
    assert.equal(created.category, 'Calves');
    assert.equal(created.is_custom, 1);

    const all = await getExercises(db.asSQLiteDatabase());
    assert.ok(all.some((entry) => entry.id === id && entry.is_custom === 1));
  } finally {
    db.close();
  }
});

test('custom exercise creation rejects empty and duplicate names', async () => {
  const db = await openSeededDatabase();
  try {
    await assert.rejects(
      () => createCustomExercise(db.asSQLiteDatabase(), '   ', 'Calves'),
      ValidationError,
    );
    await assert.rejects(
      () => createCustomExercise(db.asSQLiteDatabase(), 'bench press', 'Chest'),
      /already exists/i,
    );

    const id = await createCustomExercise(db.asSQLiteDatabase(), 'Standing Calf Raises', 'Calves');
    assert.ok(id > 0);
    await assert.rejects(
      () => createCustomExercise(db.asSQLiteDatabase(), 'standing calf raises', 'Calves'),
      /already exists/i,
    );
    await assert.rejects(
      () => assertExerciseNameAvailable(db.asSQLiteDatabase(), 'Standing Calf Raises'),
      /already exists/i,
    );
    await assert.doesNotReject(
      () => assertExerciseNameAvailable(db.asSQLiteDatabase(), 'Hanging Knee Raises'),
    );
  } finally {
    db.close();
  }
});

test('custom exercise creation rejects unsupported categories', async () => {
  const db = await openSeededDatabase();
  try {
    await assert.rejects(
      () => createCustomExercise(db.asSQLiteDatabase(), 'Mystery Lift', 'Unknown'),
      ValidationError,
    );
  } finally {
    db.close();
  }
});

test('search returns custom exercises and ranks built-ins first', async () => {
  const db = await openSeededDatabase();
  try {
    await createCustomExercise(db.asSQLiteDatabase(), 'Seated Calf Raises', 'Calves');
    const results = await searchExercises(db.asSQLiteDatabase(), 'calf raise', 20);
    const names = results.map((entry) => entry.name.toLowerCase());
    assert.ok(names.includes('seated calf raises'));
    const firstBuiltIn = results.findIndex((entry) => entry.is_custom === 0);
    const firstCustom = results.findIndex((entry) => entry.is_custom === 1);
    assert.ok(firstBuiltIn !== -1, 'expected a built-in match');
    assert.ok(firstCustom !== -1, 'expected the custom match');
    assert.ok(firstBuiltIn < firstCustom, 'built-ins must rank before custom rows');
  } finally {
    db.close();
  }
});

test('updating a custom exercise validates category and duplicates but leaves built-ins alone', async () => {
  const db = await openSeededDatabase();
  try {
    const id = await createCustomExercise(
      db.asSQLiteDatabase(),
      'Bulgarian Split Squats',
      'Legs',
    );
    await updateCustomExercise(
      db.asSQLiteDatabase(),
      id,
      'Elevated Split Squat',
      'Quadriceps',
    );
    const updated = await getExerciseById(db.asSQLiteDatabase(), id);
    assert.equal(updated?.name, 'Elevated Split Squat');
    assert.equal(updated?.category, 'Quadriceps');

    const otherId = await createCustomExercise(
      db.asSQLiteDatabase(),
      'Hanging Knee Raises',
      'Core',
    );
    await assert.rejects(
      () => updateCustomExercise(db.asSQLiteDatabase(), id, 'Hanging Knee Raises', 'Legs'),
      /already exists/i,
    );
    assert.equal(otherId > 0, true);
    await assert.rejects(
      () => updateCustomExercise(db.asSQLiteDatabase(), id, 'Renamed', 'Unknown'),
      ValidationError,
    );

    const builtIn = await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM exercises WHERE name = 'Bench Press' AND is_custom = 0",
    );
    assert.ok(builtIn);
    await assert.rejects(
      () => updateCustomExercise(db.asSQLiteDatabase(), builtIn.id, 'Pressed Bench', 'Chest'),
      ValidationError,
    );
  } finally {
    db.close();
  }
});

test('custom strength and cardio exercises use the existing set models', async () => {
  const db = await openSeededDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-11-15');
    const { workoutId } = await startWorkoutForDay(db.asSQLiteDatabase(), dayId);

    const strengthId = await createCustomExercise(
      db.asSQLiteDatabase(),
      'Standing Calf Raises',
      'Calves',
    );
    const cardioId = await createCustomExercise(
      db.asSQLiteDatabase(),
      'Stair Intervals',
      'Cardio',
    );

    const strengthWeId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      strengthId,
      await getNextExerciseSortOrder(db.asSQLiteDatabase(), workoutId),
    );
    const cardioWeId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      cardioId,
      await getNextExerciseSortOrder(db.asSQLiteDatabase(), workoutId),
    );

    await addWorkoutSet(db.asSQLiteDatabase(), strengthWeId, {
      set_number: await getNextSetNumber(db.asSQLiteDatabase(), strengthWeId),
      weight_kg: 40,
      reps: 12,
      completed: true,
    });
    await addWorkoutSet(db.asSQLiteDatabase(), cardioWeId, {
      set_number: await getNextSetNumber(db.asSQLiteDatabase(), cardioWeId),
      duration_seconds: 180,
      distance_meters: 800,
      completed: true,
    });

    const full = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    assert.ok(full);
    const strength = full.exercises.find((entry) => entry.exercise_id === strengthId);
    const cardio = full.exercises.find((entry) => entry.exercise_id === cardioId);
    assert.equal(strength?.sets[0].weight_kg, 40);
    assert.equal(strength?.sets[0].reps, 12);
    assert.equal(cardio?.sets[0].duration_seconds, 180);
    assert.equal(cardio?.sets[0].distance_meters, 800);

    await completeWorkout(db.asSQLiteDatabase(), workoutId);
    const history = await getExerciseHistory(db.asSQLiteDatabase(), strengthId);
    assert.equal(history.length, 1);
    assert.equal(history[0].workout_id, workoutId);
  } finally {
    db.close();
  }
});

test('custom exercises persist across a database reopen', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'tq-shreds-custom-exercises-'));
  const filename = join(directory, 'test.db');
  let db = new TestSQLiteDatabase(filename);
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    await createCustomExercise(db.asSQLiteDatabase(), 'Seated Calf Raises', 'Calves');
    db.close();

    db = new TestSQLiteDatabase(filename);
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const found = await searchExercises(db.asSQLiteDatabase(), 'seated calf', 10);
    assert.equal(found.length, 1);
    assert.equal(found[0].name, 'Seated Calf Raises');
    assert.equal(found[0].category, 'Calves');
    assert.equal(found[0].is_custom, 1);
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
