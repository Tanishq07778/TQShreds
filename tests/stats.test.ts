import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import {
  getCompletedWorkoutSummaries,
  getNutritionDaysInRange,
} from '../src/lib/data/progress';
import { getCardioTotalsInRange, getLifetimeWorkoutTotals } from '../src/lib/data/stats';
import { getExercises, seedBuiltInExercises } from '../src/lib/data/exercises';
import {
  addFoodToMeal,
  createCustomFood,
  getOrCreateMeal,
} from '../src/lib/data/nutrition';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  completeWorkout,
  createWorkout,
} from '../src/lib/data/workouts';
import {
  buildPeriodSnapshot,
  filterByPeriod,
  formatMinutes,
  formatSignedNumber,
  getAvailableStatsRanges,
  getDefaultStatsRange,
  getPeriodDelta,
  getStatsPeriods,
  getWeekStart,
  hasPeriodData,
  summarizeNutrition,
  summarizeWorkouts,
} from '../src/lib/stats';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function openSeededDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

function workoutRow(date: string, volume: number, sets: number) {
  return { date, volume, completed_set_count: sets, exercise_count: 1 };
}

function nutritionRow(date: string, calories: number, items = 1) {
  return {
    date,
    calories,
    protein_g: 10,
    carbs_g: 20,
    fat_g: 5,
    item_count: items,
  };
}

test('stats ranges unlock only when recorded history spans them', () => {
  assert.deepEqual(getAvailableStatsRanges(null, '2026-11-17'), ['all']);
  assert.deepEqual(getAvailableStatsRanges('2026-11-15', '2026-11-17'), ['all']);
  assert.deepEqual(getAvailableStatsRanges('2026-11-11', '2026-11-17'), ['7d', 'all']);
  assert.deepEqual(getAvailableStatsRanges('2026-10-19', '2026-11-17'), [
    '7d',
    '30d',
    'all',
  ]);
  assert.deepEqual(getAvailableStatsRanges('2026-08-20', '2026-11-17'), [
    '7d',
    '30d',
    '90d',
    'all',
  ]);
  assert.deepEqual(getAvailableStatsRanges('2025-01-01', '2026-11-17'), [
    '7d',
    '30d',
    '90d',
    'all',
  ]);

  assert.equal(getDefaultStatsRange(['7d', '30d', 'all']), '30d');
  assert.equal(getDefaultStatsRange(['7d', 'all']), 'all');
  assert.equal(getDefaultStatsRange(['all']), 'all');
});

test('calendar comparison periods start on Monday and roll over months', () => {
  assert.equal(getWeekStart('2026-11-16'), '2026-11-16');
  assert.equal(getWeekStart('2026-11-17'), '2026-11-16');
  assert.equal(getWeekStart('2026-11-22'), '2026-11-16');

  const periods = getStatsPeriods('2026-11-17');
  assert.deepEqual(periods.thisWeek, {
    startDate: '2026-11-16',
    endDate: '2026-11-17',
    label: 'Nov 16 – Nov 17, 2026',
  });
  assert.deepEqual(periods.lastWeek, {
    startDate: '2026-11-09',
    endDate: '2026-11-15',
    label: 'Nov 9 – Nov 15, 2026',
  });
  assert.deepEqual(periods.thisMonth, {
    startDate: '2026-11-01',
    endDate: '2026-11-17',
    label: 'Nov 1 – Nov 17, 2026',
  });
  assert.deepEqual(periods.lastMonth, {
    startDate: '2026-10-01',
    endDate: '2026-10-31',
    label: 'Oct 1 – Oct 31, 2026',
  });

  const january = getStatsPeriods('2026-01-05');
  assert.equal(january.lastMonth.startDate, '2025-12-01');
  assert.equal(january.lastMonth.endDate, '2025-12-31');
  assert.equal(january.thisWeek.startDate, '2026-01-05');
});

test('workout summaries count sessions, active days, completed sets and volume', () => {
  assert.deepEqual(summarizeWorkouts([]), {
    sessionCount: 0,
    activeDays: 0,
    completedSets: 0,
    volume: 0,
    averageSetsPerSession: 0,
  });

  const stats = summarizeWorkouts([
    workoutRow('2026-11-12', 600, 4),
    workoutRow('2026-11-12', 400, 3),
    workoutRow('2026-11-13', 250, 1),
  ]);
  assert.equal(stats.sessionCount, 3);
  assert.equal(stats.activeDays, 2);
  assert.equal(stats.completedSets, 8);
  assert.equal(stats.volume, 1250);
  assert.equal(stats.averageSetsPerSession, 2.7);
});

test('nutrition summaries average logged days and never treat gaps as zero', () => {
  const empty = summarizeNutrition([], 7);
  assert.equal(empty.loggedDays, 0);
  assert.equal(empty.missingDays, 7);
  assert.equal(empty.consistencyPercent, 0);
  assert.equal(empty.averageCalories, null);

  const stats = summarizeNutrition(
    [
      nutritionRow('2026-11-12', 500, 2),
      nutritionRow('2026-11-14', 0, 1),
      nutritionRow('2026-11-15', 1000, 4),
    ],
    7,
  );
  assert.equal(stats.loggedDays, 3);
  assert.equal(stats.rangeDayCount, 7);
  assert.equal(stats.missingDays, 4);
  assert.equal(stats.consistencyPercent, 43);
  assert.equal(stats.averageCalories, 500);
  assert.equal(stats.averageProtein, 10);
  assert.equal(stats.averageItemsPerLoggedDay, 2.3);
});

test('period snapshots compare recorded values and guard missing calorie data', () => {
  const current = buildPeriodSnapshot(
    [workoutRow('2026-11-16', 900, 5)],
    [nutritionRow('2026-11-16', 1800), nutritionRow('2026-11-17', 2200)],
  );
  const previous = buildPeriodSnapshot(
    [workoutRow('2026-11-09', 500, 3), workoutRow('2026-11-11', 400, 2)],
    [nutritionRow('2026-11-10', 1600)],
  );

  assert.deepEqual(current, {
    sessionCount: 1,
    activeDays: 1,
    volume: 900,
    loggedDays: 2,
    averageCalories: 2000,
  });
  assert.equal(hasPeriodData(current), true);
  assert.equal(
    hasPeriodData(buildPeriodSnapshot([], [])),
    false,
  );

  const delta = getPeriodDelta(current, previous);
  assert.equal(delta.sessionCount, -1);
  assert.equal(delta.volume, 0);
  assert.equal(delta.loggedDays, 1);
  assert.equal(delta.averageCalories, 400);

  const noCalories = getPeriodDelta(current, buildPeriodSnapshot([], []));
  assert.equal(noCalories.averageCalories, null);
});

test('period filtering keeps only dates inside the boundary', () => {
  const periods = getStatsPeriods('2026-11-17');
  const rows = [
    { date: '2026-11-08' },
    { date: '2026-11-09' },
    { date: '2026-11-15' },
    { date: '2026-11-16' },
    { date: '2026-11-17' },
  ];
  assert.deepEqual(
    filterByPeriod(rows, periods.lastWeek).map((row) => row.date),
    ['2026-11-09', '2026-11-15'],
  );
  assert.deepEqual(
    filterByPeriod(rows, periods.thisWeek).map((row) => row.date),
    ['2026-11-16', '2026-11-17'],
  );
});

test('delta and duration formatting stay explicit about signs and units', () => {
  assert.equal(formatSignedNumber(0), '0');
  assert.equal(formatSignedNumber(2), '+2');
  assert.equal(formatSignedNumber(-1.25), '−1.3');
  assert.equal(formatSignedNumber(Number.NaN), '0');
  assert.equal(formatMinutes(0), '0 min');
  assert.equal(formatMinutes(2880), '48 min');
});

test('lifetime totals ignore incomplete workouts and pending sets', async () => {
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
    const completedWorkout = await createWorkout(sql, day, 'Completed');
    const benchExercise = await addExerciseToWorkout(sql, completedWorkout, bench.id, 0);
    await addWorkoutSet(sql, benchExercise, {
      set_number: 1,
      weight_kg: 100,
      reps: 5,
      completed: true,
    });
    await addWorkoutSet(sql, benchExercise, {
      set_number: 2,
      weight_kg: 200,
      reps: 5,
      completed: false,
    });
    await completeWorkout(sql, completedWorkout);

    const secondWorkout = await createWorkout(sql, day, 'Completed too');
    const squatExercise = await addExerciseToWorkout(sql, secondWorkout, squat.id, 0);
    await addWorkoutSet(sql, squatExercise, {
      set_number: 1,
      weight_kg: 140,
      reps: 3,
      completed: true,
    });
    await completeWorkout(sql, secondWorkout);

    const activeWorkout = await createWorkout(sql, day, 'Never finished');
    const activeExercise = await addExerciseToWorkout(sql, activeWorkout, bench.id, 0);
    await addWorkoutSet(sql, activeExercise, {
      set_number: 1,
      weight_kg: 300,
      reps: 5,
      completed: true,
    });

    const totals = await getLifetimeWorkoutTotals(sql);
    assert.equal(totals.workout_count, 2);
    assert.equal(totals.completed_set_count, 2);
    assert.equal(totals.volume, 920);
    assert.equal(totals.exercise_count, 2);
  } finally {
    db.close();
  }
});

test('cardio totals count completed cardio sets only and respect the range', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    await seedBuiltInExercises(sql);
    const allExercises = await getExercises(sql);
    const running = allExercises.find((item) => item.name === 'Running');
    const bench = allExercises.find((item) => item.name === 'Bench Press');
    assert.ok(running);
    assert.ok(bench);

    const day = await getOrCreateDay(sql, '2026-11-10');
    const workoutId = await createWorkout(sql, day, 'Mixed session');
    const runningExercise = await addExerciseToWorkout(sql, workoutId, running.id, 0);
    const benchExercise = await addExerciseToWorkout(sql, workoutId, bench.id, 1);

    await addWorkoutSet(sql, runningExercise, {
      set_number: 1,
      duration_seconds: 1200,
      distance_meters: 2500,
      completed: true,
    });
    await addWorkoutSet(sql, runningExercise, {
      set_number: 2,
      duration_seconds: 600,
      distance_meters: 1000,
      completed: false,
    });
    await addWorkoutSet(sql, benchExercise, {
      set_number: 1,
      weight_kg: 100,
      reps: 5,
      completed: true,
    });
    await completeWorkout(sql, workoutId);

    const totals = await getCardioTotalsInRange(sql, null, '2026-11-30');
    assert.equal(totals.session_count, 1);
    assert.equal(totals.completed_set_count, 1);
    assert.equal(totals.duration_seconds, 1200);
    assert.equal(totals.distance_meters, 2500);

    const outOfRange = await getCardioTotalsInRange(sql, '2026-11-11', '2026-11-30');
    assert.equal(outOfRange.completed_set_count, 0);
    assert.equal(outOfRange.duration_seconds, 0);
    assert.equal(outOfRange.distance_meters, 0);
  } finally {
    db.close();
  }
});

test('stats aggregation over stored rows matches the progress queries', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    await seedBuiltInExercises(sql);
    const allExercises = await getExercises(sql);
    const bench = allExercises.find((item) => item.name === 'Bench Press');
    assert.ok(bench);

    const day = await getOrCreateDay(sql, '2026-11-12');
    for (const title of ['Morning', 'Evening']) {
      const workoutId = await createWorkout(sql, day, title);
      const exerciseId = await addExerciseToWorkout(sql, workoutId, bench.id, 0);
      await addWorkoutSet(sql, exerciseId, {
        set_number: 1,
        weight_kg: 100,
        reps: 5,
        completed: true,
      });
      await completeWorkout(sql, workoutId);
    }

    const food = await createCustomFood(sql, {
      name: 'Stats fixture food',
      serving_basis: 'Per 100 g',
      calories_per_serving: 250,
      protein_g_per_serving: 10,
      carbs_g_per_serving: 30,
      fat_g_per_serving: 5,
      source_type: 'custom',
      confidence: null,
      notes: null,
    });
    const meal = await getOrCreateMeal(sql, day, 'Lunch', 1);
    await addFoodToMeal(sql, meal, food, 2);

    const workoutRows = await getCompletedWorkoutSummaries(sql, null, '2026-11-30');
    const nutritionRows = await getNutritionDaysInRange(sql, null, '2026-11-30');

    const workoutStats = summarizeWorkouts(workoutRows);
    assert.equal(workoutStats.sessionCount, 2);
    assert.equal(workoutStats.activeDays, 1);
    assert.equal(workoutStats.completedSets, 2);
    assert.equal(workoutStats.volume, 1000);

    const nutritionStats = summarizeNutrition(nutritionRows, 1);
    assert.equal(nutritionStats.loggedDays, 1);
    assert.equal(nutritionStats.consistencyPercent, 100);
    assert.equal(nutritionStats.averageCalories, 500);
    assert.equal(nutritionStats.averageItemsPerLoggedDay, 1);
  } finally {
    db.close();
  }
});
