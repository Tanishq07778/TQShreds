import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateDbIfNeeded } from '../src/lib/database';
import {
  getDayOverviewPath,
  getMonthGrid,
  isIsoDateInMonth,
  isIsoDateToday,
  shiftMonth,
  toIsoDate,
} from '../src/lib/calendar';
import { getCalendarDaysForMonth } from '../src/lib/data/calendar';
import { getOrCreateDay } from '../src/lib/data/days';
import { createWorkout } from '../src/lib/data/workouts';
import { createCustomFood, getOrCreateMeal, addFoodToMeal } from '../src/lib/data/nutrition';
import { addBodyweightEntry, addWaterEntry, upsertNoteForDay } from '../src/lib/data/tracking';
import { TestSQLiteDatabase } from './sqlite-test-db';

test('month grid creates the correct dates and calendar boundaries', () => {
  const january = getMonthGrid(2026, 0);
  const december = getMonthGrid(2026, 11);

  assert.equal(january.length, 35);
  assert.equal(january.find((cell) => cell !== null)?.date, '2026-01-01');
  assert.equal(january.filter((cell) => cell !== null).at(-1)?.date, '2026-01-31');
  assert.equal(december.find((cell) => cell !== null)?.date, '2026-12-01');
  assert.equal(december.filter((cell) => cell !== null).at(-1)?.date, '2026-12-31');
  assert.equal(toIsoDate(2026, 1, 28), '2026-02-28');
});

test('month navigation crosses years without changing the day contract', () => {
  assert.deepEqual(shiftMonth({ year: 2026, monthIndex: 0 }, -1), {
    year: 2025,
    monthIndex: 11,
  });
  assert.deepEqual(shiftMonth({ year: 2026, monthIndex: 11 }, 1), {
    year: 2027,
    monthIndex: 0,
  });
  assert.equal(getDayOverviewPath(42), '/day-overview?dayId=42');
});

test('today identification compares calendar dates rather than timestamps', () => {
  assert.equal(isIsoDateToday('2026-03-09', new Date(2026, 2, 9, 23, 59)), true);
  assert.equal(isIsoDateToday('2026-03-08', new Date(2026, 2, 9, 0, 1)), false);
});

test('month membership keeps a selected date inside the browsed month', () => {
  const november = { year: 2026, monthIndex: 10 };
  const december = { year: 2026, monthIndex: 11 };

  assert.equal(isIsoDateInMonth('2026-11-20', november), true);
  assert.equal(isIsoDateInMonth('2026-12-01', november), false);
  assert.equal(isIsoDateInMonth('2026-12-01', december), true);
  assert.equal(isIsoDateInMonth('2026-12-31', { year: 2027, monthIndex: 0 }), false);
});

test('calendar day IDs are stable and empty months have no activity rows', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const firstId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-04-12');
    const secondId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-04-12');

    assert.equal(firstId, secondId);
    assert.deepEqual(await getCalendarDaysForMonth(db.asSQLiteDatabase(), 2026, 3), [
      {
        id: firstId,
        date: '2026-04-12',
        hasWorkout: false,
        hasNutrition: false,
        hasWater: false,
        hasBodyweight: false,
        hasNote: false,
      },
    ]);
    assert.deepEqual(await getCalendarDaysForMonth(db.asSQLiteDatabase(), 2026, 4), []);
  } finally {
    db.close();
  }
});

test('calendar activity rows reflect populated SQLite data', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-05-15');
    await createWorkout(db.asSQLiteDatabase(), dayId, 'Leg day');
    await addWaterEntry(db.asSQLiteDatabase(), dayId, 500);
    await addBodyweightEntry(db.asSQLiteDatabase(), dayId, 72.5);
    await upsertNoteForDay(db.asSQLiteDatabase(), dayId, 'Strong session');
    const foodId = await createCustomFood(db.asSQLiteDatabase(), {
      name: 'Calendar oats',
      serving_basis: '1 bowl',
      calories_per_serving: 300,
      protein_g_per_serving: 10,
      carbs_g_per_serving: 40,
      fat_g_per_serving: 8,
      source_type: 'custom',
      confidence: null,
      notes: null,
    });
    const mealId = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Breakfast', 0);
    await addFoodToMeal(db.asSQLiteDatabase(), mealId, foodId, 1);

    assert.deepEqual(await getCalendarDaysForMonth(db.asSQLiteDatabase(), 2026, 4), [
      {
        id: dayId,
        date: '2026-05-15',
        hasWorkout: true,
        hasNutrition: true,
        hasWater: true,
        hasBodyweight: true,
        hasNote: true,
      },
    ]);
  } finally {
    db.close();
  }
});
