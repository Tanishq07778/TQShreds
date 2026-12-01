import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import { getExercises, type Exercise } from '../src/lib/data/exercises';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  completeWorkout,
  deleteWorkoutSet,
  getExerciseHistorySessions,
  getExerciseHistorySummaries,
  getExerciseHistoryTotals,
  startWorkoutForDay,
  type WorkoutSetInput,
} from '../src/lib/data/workouts';
import {
  formatDistance,
  formatDuration,
  formatVolumeKg,
  formatWorkoutSet,
} from '../src/lib/format';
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

interface SeededSession {
  workoutId: number;
  entryId: number;
  setIds: number[];
}

async function seedSession(
  db: TestSQLiteDatabase,
  date: string,
  title: string,
  exerciseId: number,
  sets: WorkoutSetInput[],
  complete = true,
): Promise<SeededSession> {
  const sqlite = db.asSQLiteDatabase();
  const dayId = await getOrCreateDay(sqlite, date);
  const { workoutId } = await startWorkoutForDay(sqlite, dayId, title);
  const entryId = await addExerciseToWorkout(sqlite, workoutId, exerciseId, 0);
  const setIds: number[] = [];
  for (const set of sets) {
    setIds.push(await addWorkoutSet(sqlite, entryId, set));
  }
  if (complete) await completeWorkout(sqlite, workoutId);
  return { workoutId, entryId, setIds };
}

test('exercise with no history returns empty sessions and safe totals', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const bench = await findExercise(db, 'Bench Press');

    assert.deepEqual(await getExerciseHistorySessions(sqlite, bench.id), []);
    assert.deepEqual(await getExerciseHistoryTotals(sqlite, bench.id), {
      session_count: 0,
      completed_set_count: 0,
      total_volume: 0,
      last_completed_date: null,
    });
    assert.deepEqual(await getExerciseHistorySummaries(sqlite), []);
  } finally {
    db.close();
  }
});

test('one completed session returns its sets and volume', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const bench = await findExercise(db, 'Bench Press');
    await seedSession(db, '2026-03-01', 'Push day', bench.id, [
      { set_number: 1, weight_kg: 60, reps: 10, completed: true },
      { set_number: 2, weight_kg: 65, reps: 8, completed: true },
    ]);

    const sessions = await getExerciseHistorySessions(sqlite, bench.id);
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0]?.workout_title, 'Push day');
    assert.equal(sessions[0]?.workout_date, '2026-03-01');
    assert.deepEqual(
      sessions[0]?.sets.map((set) => set.set_number),
      [1, 2],
    );
    assert.deepEqual(
      sessions[0]?.sets.map((set) => formatWorkoutSet(set)),
      ['60 kg × 10 reps', '65 kg × 8 reps'],
    );

    const totals = await getExerciseHistoryTotals(sqlite, bench.id);
    assert.equal(totals.session_count, 1);
    assert.equal(totals.completed_set_count, 2);
    assert.equal(totals.total_volume, 1120);
    assert.equal(totals.last_completed_date, '2026-03-01');

    const summaries = await getExerciseHistorySummaries(sqlite);
    assert.deepEqual(summaries, [
      {
        exercise_id: bench.id,
        session_count: 1,
        last_completed_date: '2026-03-01',
      },
    ]);
  } finally {
    db.close();
  }
});

test('sessions are newest first and totals aggregate every session', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const bench = await findExercise(db, 'Bench Press');
    await seedSession(db, '2026-03-01', 'First', bench.id, [
      { set_number: 1, weight_kg: 50, reps: 10, completed: true },
    ]);
    await seedSession(db, '2026-03-05', 'Third', bench.id, [
      { set_number: 1, weight_kg: 60, reps: 10, completed: true },
    ]);
    await seedSession(db, '2026-03-03', 'Second', bench.id, [
      { set_number: 1, weight_kg: 55, reps: 10, completed: true },
    ]);

    const sessions = await getExerciseHistorySessions(sqlite, bench.id);
    assert.deepEqual(
      sessions.map((session) => session.workout_date),
      ['2026-03-05', '2026-03-03', '2026-03-01'],
    );
    assert.deepEqual(
      sessions.map((session) => session.workout_title),
      ['Third', 'Second', 'First'],
    );

    const totals = await getExerciseHistoryTotals(sqlite, bench.id);
    assert.equal(totals.session_count, 3);
    assert.equal(totals.completed_set_count, 3);
    assert.equal(totals.total_volume, 1650);
    assert.equal(totals.last_completed_date, '2026-03-05');
  } finally {
    db.close();
  }
});

test('history is filtered per exercise and never mixes volumes', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const bench = await findExercise(db, 'Bench Press');
    const squat = await findExercise(db, 'Squat');
    await seedSession(db, '2026-04-01', 'Full body', bench.id, [
      { set_number: 1, weight_kg: 60, reps: 10, completed: true },
    ]);
    await seedSession(db, '2026-04-02', 'Leg day', squat.id, [
      { set_number: 1, weight_kg: 100, reps: 5, completed: true },
    ]);

    const benchSessions = await getExerciseHistorySessions(sqlite, bench.id);
    const squatSessions = await getExerciseHistorySessions(sqlite, squat.id);
    assert.equal(benchSessions.length, 1);
    assert.equal(squatSessions.length, 1);
    assert.equal(benchSessions[0]?.workout_title, 'Full body');
    assert.equal(squatSessions[0]?.workout_title, 'Leg day');

    assert.equal((await getExerciseHistoryTotals(sqlite, bench.id)).total_volume, 600);
    assert.equal((await getExerciseHistoryTotals(sqlite, squat.id)).total_volume, 500);

    const summaries = await getExerciseHistorySummaries(sqlite);
    assert.equal(summaries.length, 2);
    assert.deepEqual(
      summaries.map((summary) => summary.exercise_id).sort((a, b) => a - b),
      [bench.id, squat.id].sort((a, b) => a - b),
    );
  } finally {
    db.close();
  }
});

test('pending sets stay visible but are excluded from completed volume', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const bench = await findExercise(db, 'Bench Press');
    await seedSession(db, '2026-04-10', 'Mixed', bench.id, [
      { set_number: 1, weight_kg: 60, reps: 10, completed: true },
      { set_number: 2, weight_kg: 100, reps: 5, completed: false },
    ]);

    const sessions = await getExerciseHistorySessions(sqlite, bench.id);
    assert.equal(sessions[0]?.sets.length, 2);
    assert.equal(sessions[0]?.sets[1]?.completed, 0);

    const totals = await getExerciseHistoryTotals(sqlite, bench.id);
    assert.equal(totals.completed_set_count, 1);
    assert.equal(totals.total_volume, 600);
  } finally {
    db.close();
  }
});

test('deleting a set removes it from history and renumbers the rest', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const bench = await findExercise(db, 'Bench Press');
    const seeded = await seedSession(db, '2026-04-15', 'Delete test', bench.id, [
      { set_number: 1, weight_kg: 50, reps: 10, completed: true },
      { set_number: 2, weight_kg: 60, reps: 10, completed: true },
      { set_number: 3, weight_kg: 70, reps: 10, completed: true },
    ]);

    const deletedSetId = seeded.setIds[1];
    if (deletedSetId === undefined) throw new Error('Missing seeded set');
    await deleteWorkoutSet(sqlite, deletedSetId);

    const sessions = await getExerciseHistorySessions(sqlite, bench.id);
    assert.deepEqual(
      sessions[0]?.sets.map((set) => set.set_number),
      [1, 2],
    );
    assert.deepEqual(
      sessions[0]?.sets.map((set) => set.weight_kg),
      [50, 70],
    );
    assert.equal((await getExerciseHistoryTotals(sqlite, bench.id)).total_volume, 1200);
  } finally {
    db.close();
  }
});

test('cardio history keeps duration and distance and reports no volume', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const running = await findExercise(db, 'Running');
    await seedSession(db, '2026-04-20', 'Morning run', running.id, [
      {
        set_number: 1,
        duration_seconds: 1200,
        distance_meters: 3000,
        completed: true,
      },
    ]);

    const sessions = await getExerciseHistorySessions(sqlite, running.id);
    const set = sessions[0]?.sets[0];
    assert.equal(set?.duration_seconds, 1200);
    assert.equal(set?.distance_meters, 3000);
    assert.equal(formatWorkoutSet(set ?? {}), '20 min · 3 km');
    assert.equal(formatDuration(1200), '20 min');
    assert.equal(formatDistance(3000), '3 km');

    const totals = await getExerciseHistoryTotals(sqlite, running.id);
    assert.equal(totals.session_count, 1);
    assert.equal(totals.total_volume, 0);
  } finally {
    db.close();
  }
});

test('active sessions are excluded until completed', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const bench = await findExercise(db, 'Bench Press');
    const seeded = await seedSession(
      db,
      '2026-05-01',
      'In progress',
      bench.id,
      [{ set_number: 1, weight_kg: 60, reps: 10, completed: true }],
      false,
    );

    assert.deepEqual(await getExerciseHistorySessions(sqlite, bench.id), []);
    assert.equal((await getExerciseHistoryTotals(sqlite, bench.id)).session_count, 0);

    await completeWorkout(sqlite, seeded.workoutId);
    const sessions = await getExerciseHistorySessions(sqlite, bench.id);
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0]?.workout_title, 'In progress');
  } finally {
    db.close();
  }
});

test('two workouts on one day stay separate and the limit keeps newest sessions', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    const bench = await findExercise(db, 'Bench Press');
    const first = await seedSession(db, '2026-05-10', 'Morning', bench.id, [
      { set_number: 1, weight_kg: 50, reps: 10, completed: true },
    ]);
    const second = await seedSession(db, '2026-05-10', 'Evening', bench.id, [
      { set_number: 1, weight_kg: 70, reps: 5, completed: true },
    ]);
    await seedSession(db, '2026-05-12', 'Later', bench.id, [
      { set_number: 1, weight_kg: 80, reps: 5, completed: true },
    ]);

    const all = await getExerciseHistorySessions(sqlite, bench.id);
    assert.equal(all.length, 3);
    const sameDay = all.filter((session) => session.workout_date === '2026-05-10');
    assert.equal(sameDay.length, 2);
    assert.deepEqual(
      sameDay.map((session) => session.workout_id).sort((a, b) => a - b),
      [first.workoutId, second.workoutId].sort((a, b) => a - b),
    );
    assert.equal(sameDay[0]?.sets.length, 1);
    assert.equal(sameDay[1]?.sets.length, 1);

    const limited = await getExerciseHistorySessions(sqlite, bench.id, 2);
    assert.equal(limited.length, 2);
    assert.equal(limited[0]?.workout_date, '2026-05-12');

    const totals = await getExerciseHistoryTotals(sqlite, bench.id);
    assert.equal(totals.session_count, 3);
    assert.equal(totals.total_volume, 500 + 350 + 400);
  } finally {
    db.close();
  }
});

test('invalid ids and limits are rejected', async () => {
  const db = await createDatabase();
  try {
    const sqlite = db.asSQLiteDatabase();
    await assert.rejects(
      () => getExerciseHistorySessions(sqlite, 0),
      /positive integer/,
    );
    await assert.rejects(
      () => getExerciseHistoryTotals(sqlite, -1),
      /positive integer/,
    );
    const bench = await findExercise(db, 'Bench Press');
    await assert.rejects(
      () => getExerciseHistorySessions(sqlite, bench.id, 0),
      /limit must be between/,
    );
  } finally {
    db.close();
  }
});

test('volume formatting groups thousands and trims decimals', () => {
  assert.equal(formatVolumeKg(0), '0 kg');
  assert.equal(formatVolumeKg(1240), '1,240 kg');
  assert.equal(formatVolumeKg(12345.5), '12,345.5 kg');
});
