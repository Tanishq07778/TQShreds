import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import {
  getBodyweightSeries,
  getCompletedWorkoutSummaries,
  getEarliestProgressDate,
  getExerciseProgressInRange,
  getNutritionDaysInRange,
} from '../src/lib/data/progress';
import {
  addFoodToMeal,
  createCustomFood,
  getOrCreateMeal,
} from '../src/lib/data/nutrition';
import { getExercises, seedBuiltInExercises } from '../src/lib/data/exercises';
import { addBodyweightEntry } from '../src/lib/data/tracking';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  completeWorkout,
  createWorkout,
} from '../src/lib/data/workouts';
import {
  aggregateCountsByBucket,
  aggregateNutritionByBucket,
  buildDailyBuckets,
  buildProgressBuckets,
  buildWeeklyBuckets,
  daysBetweenInclusive,
  formatRangeLabel,
  formatSignedWeight,
  getRangeBounds,
  getWeightChange,
  parseBodyweightInput,
  parseWeightDateInput,
  selectLatestPerDay,
} from '../src/lib/progress';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function openSeededDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

function customFood(name: string, calories = 200) {
  return {
    name,
    serving_basis: 'Per 100 g',
    calories_per_serving: calories,
    protein_g_per_serving: 10,
    carbs_g_per_serving: 30,
    fat_g_per_serving: 5,
    source_type: 'custom' as const,
    confidence: null,
    notes: null,
  };
}

test('range bounds cover the last N days and ALL uses the earliest activity', () => {
  assert.deepEqual(getRangeBounds('7d', '2026-11-17', '2026-01-01'), {
    startDate: '2026-11-11',
    endDate: '2026-11-17',
  });
  assert.deepEqual(getRangeBounds('30d', '2026-11-17', null), {
    startDate: '2026-10-19',
    endDate: '2026-11-17',
  });
  assert.deepEqual(getRangeBounds('90d', '2026-11-17', '2026-01-01'), {
    startDate: '2026-08-20',
    endDate: '2026-11-17',
  });
  assert.deepEqual(getRangeBounds('all', '2026-11-17', '2026-01-05'), {
    startDate: '2026-01-05',
    endDate: '2026-11-17',
  });
  assert.deepEqual(getRangeBounds('all', '2026-11-17', null), {
    startDate: '2026-11-17',
    endDate: '2026-11-17',
  });
});

test('buckets are daily for short ranges and Monday-aligned weekly for long ranges', () => {
  const daily = buildDailyBuckets('2026-11-01', '2026-11-03');
  assert.equal(daily.length, 3);
  assert.equal(daily[0].shortLabel, '1');
  assert.equal(daily[2].endDate, '2026-11-03');
  assert.equal(daysBetweenInclusive('2026-11-01', '2026-11-03'), 3);
  assert.equal(daysBetweenInclusive('2026-11-03', '2026-11-01'), 0);

  const weekly = buildWeeklyBuckets('2026-11-01', '2026-11-16');
  assert.deepEqual(
    weekly.map((bucket) => [bucket.startDate, bucket.endDate]),
    [
      ['2026-11-01', '2026-11-01'],
      ['2026-11-02', '2026-11-08'],
      ['2026-11-09', '2026-11-15'],
      ['2026-11-16', '2026-11-16'],
    ],
  );

  assert.equal(buildProgressBuckets('7d', '2026-11-01', '2026-11-07').length, 7);
  const long = buildProgressBuckets('90d', '2026-08-20', '2026-11-17');
  assert.ok(long.every((bucket) => bucket.dayCount > 1 || bucket.startDate === bucket.endDate));
  assert.equal(long.length, 14);
});

test('count aggregation only counts dates inside each bucket', () => {
  const buckets = buildDailyBuckets('2026-11-01', '2026-11-03');
  assert.deepEqual(
    aggregateCountsByBucket(buckets, ['2026-11-01', '2026-11-01', '2026-11-03', '2026-12-01']),
    [2, 0, 1],
  );
});

test('nutrition aggregation shows gaps for missing days and keeps logged zero intake', () => {
  const buckets = buildDailyBuckets('2026-11-01', '2026-11-03');
  const summaries = aggregateNutritionByBucket(buckets, [
    { date: '2026-11-01', calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, item_count: 1 },
    { date: '2026-11-03', calories: 400, protein_g: 20, carbs_g: 40, fat_g: 10, item_count: 2 },
  ]);

  assert.equal(summaries[0].calories, 0);
  assert.equal(summaries[0].loggedDays, 1);
  assert.equal(summaries[1].calories, null);
  assert.equal(summaries[1].loggedDays, 0);
  assert.equal(summaries[2].calories, 400);
  assert.equal(summaries[2].protein_g, 20);
});

test('weekly nutrition averages use logged days only', () => {
  const buckets = buildWeeklyBuckets('2026-11-02', '2026-11-08');
  assert.equal(buckets.length, 1);
  const summaries = aggregateNutritionByBucket(buckets, [
    { date: '2026-11-02', calories: 100, protein_g: 10, carbs_g: 20, fat_g: 5, item_count: 1 },
    { date: '2026-11-04', calories: 300, protein_g: 20, carbs_g: 40, fat_g: 15, item_count: 1 },
  ]);
  assert.equal(summaries[0].calories, 200);
  assert.equal(summaries[0].protein_g, 15);
  assert.equal(summaries[0].loggedDays, 2);
  assert.equal(summaries[0].dayCount, 7);
});

test('weight change uses the first and last chronological measurement', () => {
  assert.equal(getWeightChange([]), null);
  assert.deepEqual(getWeightChange([{ weight_kg: 72.5 }]), {
    firstWeight: 72.5,
    lastWeight: 72.5,
    delta: 0,
    entryCount: 1,
  });
  const change = getWeightChange([{ weight_kg: 75 }, { weight_kg: 73.25 }]);
  assert.ok(change);
  assert.equal(change.delta, -1.75);

  const latest = selectLatestPerDay([
    { date: '2026-11-01', value: 1 },
    { date: '2026-11-01', value: 2 },
    { date: '2026-11-02', value: 3 },
  ]);
  assert.deepEqual(latest, [
    { date: '2026-11-01', value: 2 },
    { date: '2026-11-02', value: 3 },
  ]);

  assert.equal(formatSignedWeight(0), '0 kg');
  assert.equal(formatSignedWeight(2), '+2 kg');
  assert.equal(formatSignedWeight(-1.2), '−1.2 kg');
  assert.equal(formatRangeLabel('2026-11-01', '2026-11-30'), 'Nov 1 – Nov 30, 2026');
  assert.equal(formatRangeLabel('2026-11-17', '2026-11-17'), 'Nov 17, 2026');
});

test('bodyweight input rejects empty, non-numeric, non-positive and absurd values', () => {
  assert.deepEqual(parseBodyweightInput('72.5'), { value: 72.5 });
  assert.ok('error' in parseBodyweightInput(''));
  assert.ok('error' in parseBodyweightInput('abc'));
  assert.ok('error' in parseBodyweightInput('0'));
  assert.ok('error' in parseBodyweightInput('-5'));
  assert.ok('error' in parseBodyweightInput('501'));

  assert.deepEqual(parseWeightDateInput('2026-11-16', '2026-11-17'), {
    value: '2026-11-16',
  });
  assert.ok('error' in parseWeightDateInput('16-11-2026', '2026-11-17'));
  assert.ok('error' in parseWeightDateInput('2026-02-31', '2026-11-17'));
  assert.ok('error' in parseWeightDateInput('2026-11-18', '2026-11-17'));
});

test('bodyweight series returns stored entries oldest first and respects the range', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayOne = await getOrCreateDay(sql, '2026-11-01');
    const dayTwo = await getOrCreateDay(sql, '2026-11-02');
    await addBodyweightEntry(sql, dayOne, 75);
    await addBodyweightEntry(sql, dayOne, 74.5);
    await addBodyweightEntry(sql, dayTwo, 74);

    const all = await getBodyweightSeries(sql, null, '2026-11-30');
    assert.deepEqual(
      all.map((entry) => [entry.date, entry.weight_kg]),
      [
        ['2026-11-01', 75],
        ['2026-11-01', 74.5],
        ['2026-11-02', 74],
      ],
    );

    const filtered = await getBodyweightSeries(sql, '2026-11-02', '2026-11-02');
    assert.deepEqual(
      filtered.map((entry) => entry.date),
      ['2026-11-02'],
    );
  } finally {
    db.close();
  }
});

test('workout summaries count completed sessions and completed-set volume only', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    await seedBuiltInExercises(sql);
    const allExercises = await getExercises(sql);
    const target = allExercises.find((item) => item.name === 'Bench Press');
    assert.ok(target);

    const day = await getOrCreateDay(sql, '2026-11-05');
    const workoutId = await createWorkout(sql, day, 'Push day');
    const workoutExerciseId = await addExerciseToWorkout(sql, workoutId, target.id, 0);
    await addWorkoutSet(sql, workoutExerciseId, {
      set_number: 1,
      weight_kg: 50,
      reps: 5,
      completed: true,
    });
    await addWorkoutSet(sql, workoutExerciseId, {
      set_number: 2,
      weight_kg: 60,
      reps: 5,
      completed: false,
    });

    const active = await getCompletedWorkoutSummaries(sql, null, '2026-11-30');
    assert.equal(active.length, 0);

    await completeWorkout(sql, workoutId);

    const completed = await getCompletedWorkoutSummaries(sql, null, '2026-11-30');
    assert.equal(completed.length, 1);
    assert.equal(completed[0].date, '2026-11-05');
    assert.equal(completed[0].exercise_count, 1);
    assert.equal(completed[0].completed_set_count, 1);
    assert.equal(completed[0].volume, 250);

    const outOfRange = await getCompletedWorkoutSummaries(sql, '2026-11-06', '2026-11-30');
    assert.equal(outOfRange.length, 0);
  } finally {
    db.close();
  }
});

test('exercise progress aggregates completed sets and ignores pending volume', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    await seedBuiltInExercises(sql);
    const allExercises = await getExercises(sql);
    const bench = allExercises.find((item) => item.name === 'Bench Press');
    const squat = allExercises.find((item) => item.name === 'Squat');
    assert.ok(bench);
    assert.ok(squat);

    const day = await getOrCreateDay(sql, '2026-11-05');
    const workoutId = await createWorkout(sql, day, 'Legs and chest');
    const benchExerciseId = await addExerciseToWorkout(sql, workoutId, bench.id, 0);
    const squatExerciseId = await addExerciseToWorkout(sql, workoutId, squat.id, 1);
    await addWorkoutSet(sql, benchExerciseId, {
      set_number: 1,
      weight_kg: 100,
      reps: 3,
      completed: true,
    });
    await addWorkoutSet(sql, squatExerciseId, {
      set_number: 1,
      weight_kg: 140,
      reps: 4,
      completed: false,
    });
    await completeWorkout(sql, workoutId);

    const progress = await getExerciseProgressInRange(sql, null, '2026-11-30');
    assert.equal(progress.length, 2);

    const benchRow = progress.find((row) => row.exercise_id === bench.id);
    assert.ok(benchRow);
    assert.equal(benchRow.session_count, 1);
    assert.equal(benchRow.completed_set_count, 1);
    assert.equal(benchRow.volume, 300);

    const squatRow = progress.find((row) => row.exercise_id === squat.id);
    assert.ok(squatRow);
    assert.equal(squatRow.completed_set_count, 0);
    assert.equal(squatRow.volume, 0);
  } finally {
    db.close();
  }
});

test('nutrition days include logged zero-calorie days and exclude days without food', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const zeroDay = await getOrCreateDay(sql, '2026-11-02');
    const loggedDay = await getOrCreateDay(sql, '2026-11-03');

    const zeroFood = await createCustomFood(sql, customFood('Zero tea', 0));
    const zeroMeal = await getOrCreateMeal(sql, zeroDay, 'Lunch', 1);
    await addFoodToMeal(sql, zeroMeal, zeroFood, 1);

    const food = await createCustomFood(sql, customFood('Calorie food', 250));
    const meal = await getOrCreateMeal(sql, loggedDay, 'Lunch', 1);
    await addFoodToMeal(sql, meal, food, 2);

    const days = await getNutritionDaysInRange(sql, null, '2026-11-30');
    assert.deepEqual(days.map((day) => day.date), ['2026-11-02', '2026-11-03']);
    assert.equal(days[0].calories, 0);
    assert.equal(days[0].item_count, 1);
    assert.equal(days[1].calories, 500);
    assert.equal(days[1].item_count, 1);
  } finally {
    db.close();
  }
});

test('earliest progress date reflects recorded activity only', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    assert.equal(await getEarliestProgressDate(sql), null);

    const day = await getOrCreateDay(sql, '2026-11-05');
    await addBodyweightEntry(sql, day, 80);
    assert.equal(await getEarliestProgressDate(sql), '2026-11-05');

    const later = await getOrCreateDay(sql, '2026-11-06');
    const meal = await getOrCreateMeal(sql, later, 'Lunch', 1);
    const food = await createCustomFood(sql, customFood('Earliest food'));
    await addFoodToMeal(sql, meal, food, 1);
    assert.equal(await getEarliestProgressDate(sql), '2026-11-05');
  } finally {
    db.close();
  }
});
