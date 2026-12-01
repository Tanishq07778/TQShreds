import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import { getExercises, type Exercise } from '../src/lib/data/exercises';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  completeWorkout,
  deleteWorkoutExercise,
  deleteWorkoutSet,
  getActiveWorkoutForDay,
  getCompletedWorkoutsForDay,
  getLastWorkoutForExercise,
  getNextExerciseSortOrder,
  getNextSetNumber,
  getWorkoutById,
  startWorkoutForDay,
  updateWorkoutSet,
} from '../src/lib/data/workouts';
import { formatWorkoutSet } from '../src/lib/format';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function createDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

async function findExercise(
  db: TestSQLiteDatabase,
  name: string,
): Promise<Exercise> {
  const exercises = await getExercises(db.asSQLiteDatabase());
  const found = exercises.find((exercise) => exercise.name === name);
  if (!found) throw new Error(`Missing seeded exercise: ${name}`);
  return found;
}

test('startWorkoutForDay creates one active session and reuses it', async () => {
  const db = await createDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-01');

    const first = await startWorkoutForDay(
      db.asSQLiteDatabase(),
      dayId,
      'Push day',
    );
    assert.equal(first.created, true);

    const active = await getActiveWorkoutForDay(db.asSQLiteDatabase(), dayId);
    assert.equal(active?.id, first.workoutId);
    assert.equal(active?.title, 'Push day');
    assert.notEqual(active?.started_at, null);

    const second = await startWorkoutForDay(
      db.asSQLiteDatabase(),
      dayId,
      'Ignored title',
    );
    assert.equal(second.created, false);
    assert.equal(second.workoutId, first.workoutId);

    await assert.rejects(
      () => startWorkoutForDay(db.asSQLiteDatabase(), 999, 'No day'),
      /Day was not found/,
    );
    await assert.rejects(
      () => getActiveWorkoutForDay(db.asSQLiteDatabase(), 0),
      /positive integer/,
    );
  } finally {
    db.close();
  }
});

test('workout completion is idempotent and keeps logged data', async () => {
  const db = await createDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-02');
    const workoutId = (
      await startWorkoutForDay(db.asSQLiteDatabase(), dayId, 'Full body')
    ).workoutId;
    const bench = await findExercise(db, 'Bench Press');
    const entryId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      bench.id,
      0,
    );
    await addWorkoutSet(db.asSQLiteDatabase(), entryId, {
      set_number: 1,
      weight_kg: 60,
      reps: 10,
      completed: true,
    });

    await completeWorkout(db.asSQLiteDatabase(), workoutId);
    const completed = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    assert.notEqual(completed?.completed_at, null);
    const completedAt = completed?.completed_at;

    await completeWorkout(db.asSQLiteDatabase(), workoutId);
    const repeated = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    assert.equal(repeated?.completed_at, completedAt);
    assert.equal(repeated?.exercises.length, 1);
    assert.equal(repeated?.exercises[0]?.sets.length, 1);
    assert.equal(repeated?.exercises[0]?.sets[0]?.weight_kg, 60);

    assert.equal(await getActiveWorkoutForDay(db.asSQLiteDatabase(), dayId), null);
    assert.equal(
      (await getCompletedWorkoutsForDay(db.asSQLiteDatabase(), dayId)).length,
      1,
    );
    await assert.rejects(
      () => completeWorkout(db.asSQLiteDatabase(), 999),
      /Workout was not found/,
    );
  } finally {
    db.close();
  }
});

test('exercises preserve order and reject duplicate additions', async () => {
  const db = await createDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-03');
    const workoutId = (
      await startWorkoutForDay(db.asSQLiteDatabase(), dayId, 'Legs')
    ).workoutId;
    const bench = await findExercise(db, 'Bench Press');
    const squat = await findExercise(db, 'Squat');

    const firstId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      bench.id,
      0,
    );
    const secondId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      squat.id,
      1,
    );
    assert.notEqual(firstId, secondId);
    assert.equal(await getNextExerciseSortOrder(db.asSQLiteDatabase(), workoutId), 2);

    const workout = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    assert.deepEqual(
      workout?.exercises.map((exercise) => exercise.exercise_name),
      ['Bench Press', 'Squat'],
    );
    assert.equal(workout?.exercises[0]?.workout_id, workoutId);
    assert.equal(workout?.exercises[0]?.sort_order, 0);
    assert.equal(workout?.exercises[1]?.sort_order, 1);

    await assert.rejects(
      () => addExerciseToWorkout(db.asSQLiteDatabase(), workoutId, bench.id, 2),
      /already part of this workout/,
    );
    await assert.rejects(
      () => addExerciseToWorkout(db.asSQLiteDatabase(), workoutId, 99999, 2),
      /FOREIGN KEY/i,
    );
  } finally {
    db.close();
  }
});

test('strength sets validate, update, toggle, and renumber on delete', async () => {
  const db = await createDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-04');
    const workoutId = (
      await startWorkoutForDay(db.asSQLiteDatabase(), dayId, 'Push')
    ).workoutId;
    const bench = await findExercise(db, 'Bench Press');
    const entryId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      bench.id,
      0,
    );

    const firstSetId = await addWorkoutSet(db.asSQLiteDatabase(), entryId, {
      set_number: 1,
      weight_kg: 60,
      reps: 10,
      completed: true,
    });
    const secondSetId = await addWorkoutSet(db.asSQLiteDatabase(), entryId, {
      set_number: 2,
      weight_kg: 65,
      reps: 8,
      completed: false,
    });
    assert.equal(await getNextSetNumber(db.asSQLiteDatabase(), entryId), 3);

    let workout = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    let sets = workout?.exercises[0]?.sets ?? [];
    assert.equal(sets.length, 2);
    assert.equal(sets[0]?.completed, 1);
    assert.notEqual(sets[0]?.completed_at, null);
    assert.equal(sets[1]?.completed, 0);
    assert.equal(sets[1]?.completed_at, null);

    await updateWorkoutSet(db.asSQLiteDatabase(), secondSetId, {
      set_number: 2,
      weight_kg: 70,
      reps: 6,
      completed: true,
    });
    workout = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    sets = workout?.exercises[0]?.sets ?? [];
    assert.equal(sets[1]?.weight_kg, 70);
    assert.equal(sets[1]?.reps, 6);
    assert.equal(sets[1]?.completed, 1);
    assert.notEqual(sets[1]?.completed_at, null);

    await updateWorkoutSet(db.asSQLiteDatabase(), secondSetId, {
      set_number: 2,
      weight_kg: 70,
      reps: 6,
      completed: false,
    });
    workout = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    sets = workout?.exercises[0]?.sets ?? [];
    assert.equal(sets[1]?.completed, 0);
    assert.equal(sets[1]?.completed_at, null);

    await deleteWorkoutSet(db.asSQLiteDatabase(), firstSetId);
    workout = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    sets = workout?.exercises[0]?.sets ?? [];
    assert.equal(sets.length, 1);
    assert.equal(sets[0]?.id, secondSetId);
    assert.equal(sets[0]?.set_number, 1);

    await assert.rejects(
      () => deleteWorkoutSet(db.asSQLiteDatabase(), firstSetId),
      /Workout set was not found/,
    );
  } finally {
    db.close();
  }
});

test('set validation rejects impossible values', async () => {
  const db = await createDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-05');
    const workoutId = (
      await startWorkoutForDay(db.asSQLiteDatabase(), dayId, 'Validation')
    ).workoutId;
    const bench = await findExercise(db, 'Bench Press');
    const entryId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      bench.id,
      0,
    );

    await assert.rejects(
      () => addWorkoutSet(db.asSQLiteDatabase(), entryId, { set_number: 1, reps: 0 }),
      /positive integer/,
    );
    await assert.rejects(
      () => addWorkoutSet(db.asSQLiteDatabase(), entryId, { set_number: 1 }),
      /reps, duration, or distance/,
    );
    await assert.rejects(
      () =>
        addWorkoutSet(db.asSQLiteDatabase(), entryId, {
          set_number: 1,
          weight_kg: -5,
          reps: 10,
        }),
      /zero or greater/,
    );
    await assert.rejects(
      () => addWorkoutSet(db.asSQLiteDatabase(), entryId, { set_number: 0, reps: 10 }),
      /positive integer/,
    );
    await assert.rejects(
      () =>
        addWorkoutSet(db.asSQLiteDatabase(), entryId, {
          set_number: 1,
          duration_seconds: 0,
        }),
      /positive integer/,
    );
    await assert.rejects(
      () =>
        addWorkoutSet(db.asSQLiteDatabase(), entryId, {
          set_number: 1,
          distance_meters: 0,
        }),
      /greater than zero/,
    );
  } finally {
    db.close();
  }
});

test('cardio sets store duration and distance and format readably', async () => {
  const db = await createDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-06');
    const workoutId = (
      await startWorkoutForDay(db.asSQLiteDatabase(), dayId, 'Cardio')
    ).workoutId;
    const running = await findExercise(db, 'Running');
    const entryId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      running.id,
      0,
    );

    const setId = await addWorkoutSet(db.asSQLiteDatabase(), entryId, {
      set_number: 1,
      duration_seconds: 1200,
      distance_meters: 3000,
      completed: true,
    });

    const workout = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    const set = workout?.exercises[0]?.sets[0];
    assert.equal(workout?.exercises[0]?.exercise_category, 'Cardio');
    assert.equal(set?.id, setId);
    assert.equal(set?.duration_seconds, 1200);
    assert.equal(set?.distance_meters, 3000);
    assert.equal(set ? formatWorkoutSet(set) : null, '20 min · 3 km');
  } finally {
    db.close();
  }
});

test('deleting an exercise removes its sets and compacts ordering', async () => {
  const db = await createDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-07');
    const workoutId = (
      await startWorkoutForDay(db.asSQLiteDatabase(), dayId, 'Mixed')
    ).workoutId;
    const bench = await findExercise(db, 'Bench Press');
    const squat = await findExercise(db, 'Squat');

    const benchEntryId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      bench.id,
      0,
    );
    const squatEntryId = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutId,
      squat.id,
      1,
    );
    await addWorkoutSet(db.asSQLiteDatabase(), benchEntryId, {
      set_number: 1,
      weight_kg: 60,
      reps: 10,
    });
    await addWorkoutSet(db.asSQLiteDatabase(), squatEntryId, {
      set_number: 1,
      weight_kg: 100,
      reps: 5,
    });

    await deleteWorkoutExercise(db.asSQLiteDatabase(), benchEntryId);

    const workout = await getWorkoutById(db.asSQLiteDatabase(), workoutId);
    assert.equal(workout?.exercises.length, 1);
    assert.equal(workout?.exercises[0]?.id, squatEntryId);
    assert.equal(workout?.exercises[0]?.sort_order, 0);
    assert.equal(workout?.exercises[0]?.sets.length, 1);
    assert.equal(workout?.exercises[0]?.sets[0]?.weight_kg, 100);

    await assert.rejects(
      () => deleteWorkoutExercise(db.asSQLiteDatabase(), benchEntryId),
      /Workout exercise was not found/,
    );
  } finally {
    db.close();
  }
});

test('workouts stay isolated by day and session', async () => {
  const db = await createDatabase();
  try {
    const dayA = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-08');
    const dayB = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-09');
    const bench = await findExercise(db, 'Bench Press');

    const workoutA = (
      await startWorkoutForDay(db.asSQLiteDatabase(), dayA, 'Day A')
    ).workoutId;
    const workoutB = (
      await startWorkoutForDay(db.asSQLiteDatabase(), dayB, 'Day B')
    ).workoutId;

    const entryA = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutA,
      bench.id,
      0,
    );
    const entryB = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      workoutB,
      bench.id,
      0,
    );
    await addWorkoutSet(db.asSQLiteDatabase(), entryA, {
      set_number: 1,
      weight_kg: 60,
      reps: 10,
    });
    await addWorkoutSet(db.asSQLiteDatabase(), entryB, {
      set_number: 1,
      weight_kg: 80,
      reps: 8,
    });

    await completeWorkout(db.asSQLiteDatabase(), workoutA);

    const fullA = await getWorkoutById(db.asSQLiteDatabase(), workoutA);
    const fullB = await getWorkoutById(db.asSQLiteDatabase(), workoutB);
    assert.equal(fullA?.day_id, dayA);
    assert.equal(fullB?.day_id, dayB);
    assert.equal(fullA?.exercises[0]?.sets[0]?.weight_kg, 60);
    assert.equal(fullB?.exercises[0]?.sets[0]?.weight_kg, 80);
    assert.equal(await getActiveWorkoutForDay(db.asSQLiteDatabase(), dayA), null);
    assert.equal(
      (await getActiveWorkoutForDay(db.asSQLiteDatabase(), dayB))?.id,
      workoutB,
    );
    assert.equal(
      (await getCompletedWorkoutsForDay(db.asSQLiteDatabase(), dayB)).length,
      0,
    );
  } finally {
    db.close();
  }
});

test('last workout lookup ignores the current day and active sessions', async () => {
  const db = await createDatabase();
  try {
    const pastDay = await getOrCreateDay(db.asSQLiteDatabase(), '2026-02-01');
    const currentDay = await getOrCreateDay(db.asSQLiteDatabase(), '2026-02-10');
    const bench = await findExercise(db, 'Bench Press');

    const pastWorkout = (
      await startWorkoutForDay(db.asSQLiteDatabase(), pastDay, 'Past session')
    ).workoutId;
    const pastEntry = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      pastWorkout,
      bench.id,
      0,
    );
    await addWorkoutSet(db.asSQLiteDatabase(), pastEntry, {
      set_number: 1,
      weight_kg: 60,
      reps: 10,
      completed: true,
    });
    await completeWorkout(db.asSQLiteDatabase(), pastWorkout);

    const currentWorkout = (
      await startWorkoutForDay(db.asSQLiteDatabase(), currentDay, 'Current session')
    ).workoutId;
    const currentEntry = await addExerciseToWorkout(
      db.asSQLiteDatabase(),
      currentWorkout,
      bench.id,
      0,
    );
    await addWorkoutSet(db.asSQLiteDatabase(), currentEntry, {
      set_number: 1,
      weight_kg: 70,
      reps: 8,
      completed: true,
    });

    const last = await getLastWorkoutForExercise(
      db.asSQLiteDatabase(),
      bench.id,
      '2026-02-10',
    );
    assert.equal(last?.id, pastWorkout);
    assert.equal(last?.exercises[0]?.sets[0]?.weight_kg, 60);

    assert.equal(
      await getLastWorkoutForExercise(db.asSQLiteDatabase(), bench.id, '2026-02-01'),
      null,
    );
  } finally {
    db.close();
  }
});
