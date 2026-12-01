import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import {
  addFoodToMeal,
  calculateNutritionTotals,
  createCustomFood,
  getDailyNutritionTotals,
  getFoodByName,
  getMealsForDay,
  getMealItems,
  getOrCreateMeal,
} from '../src/lib/data/nutrition';
import {
  amountToQuantity,
  assertFoodQuantity,
  calculateScaledNutrition,
  getServingStep,
  parseServingBasis,
  quantityToAmount,
} from '../src/lib/data/food-serving';
import { BUILT_IN_FOOD_CATALOGUE } from '../src/lib/data/food-catalogue';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function openSeededDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

function customFood(
  name: string,
  overrides: Partial<Parameters<typeof createCustomFood>[1]> = {},
) {
  return {
    name,
    serving_basis: 'Per 100 g',
    calories_per_serving: 200,
    protein_g_per_serving: 10,
    carbs_g_per_serving: 30,
    fat_g_per_serving: 5,
    source_type: 'custom' as const,
    confidence: null,
    notes: null,
    ...overrides,
  };
}

function scaledInput() {
  return {
    calories_per_serving: 200,
    protein_g_per_serving: 10,
    carbs_g_per_serving: 30,
    fat_g_per_serving: 5,
  };
}

test('parseServingBasis interprets weights, volumes and containers', () => {
  assert.deepEqual(parseServingBasis('Per 100 g raw'), {
    amount: 100,
    unit: 'g',
    label: '100 g raw',
  });
  assert.deepEqual(parseServingBasis('Per 100 g cooked'), {
    amount: 100,
    unit: 'g',
    label: '100 g cooked',
  });
  assert.deepEqual(parseServingBasis('Per 1 bowl (200 g)'), {
    amount: 200,
    unit: 'g',
    label: '1 bowl',
  });
  assert.deepEqual(parseServingBasis('Per 1 cup (240 ml)'), {
    amount: 240,
    unit: 'ml',
    label: '1 cup',
  });
  assert.deepEqual(parseServingBasis('Per 250 ml'), {
    amount: 250,
    unit: 'ml',
    label: '250 ml',
  });
  assert.deepEqual(parseServingBasis('Per 1 medium banana (118 g)'), {
    amount: 118,
    unit: 'g',
    label: '1 medium banana',
  });
  assert.deepEqual(parseServingBasis('Per 2 chillas (150 g)'), {
    amount: 150,
    unit: 'g',
    label: '2 chillas',
  });
});

test('parseServingBasis never invents a conversion', () => {
  assert.deepEqual(parseServingBasis('Per portion'), {
    amount: 1,
    unit: 'serving',
    label: '1 serving',
  });
  assert.deepEqual(parseServingBasis(''), {
    amount: 1,
    unit: 'serving',
    label: '1 serving',
  });
  assert.deepEqual(parseServingBasis('Per 1 serving'), {
    amount: 1,
    unit: 'serving',
    label: '1 serving',
  });
  assert.deepEqual(parseServingBasis('1 bowl'), {
    amount: 1,
    unit: 'serving',
    label: '1 serving',
  });
  assert.deepEqual(parseServingBasis('Per 1 cup'), {
    amount: 1,
    unit: 'serving',
    label: '1 serving',
  });
});

test('custom-food serving bases honour explicitly stated weights', () => {
  // Custom foods use free text, so the "Per " prefix is optional.
  assert.deepEqual(parseServingBasis('50g'), { amount: 50, unit: 'g', label: '50 g' });
  assert.deepEqual(parseServingBasis('50 g'), { amount: 50, unit: 'g', label: '50 g' });
  assert.deepEqual(parseServingBasis('100 g cooked'), {
    amount: 100,
    unit: 'g',
    label: '100 g cooked',
  });
  assert.deepEqual(parseServingBasis('250 ml'), { amount: 250, unit: 'ml', label: '250 ml' });
  assert.deepEqual(parseServingBasis('1 serving (50 g)'), {
    amount: 50,
    unit: 'g',
    label: '1 serving',
  });
  assert.deepEqual(parseServingBasis('1 scoop (30 g)'), {
    amount: 30,
    unit: 'g',
    label: '1 scoop',
  });
});

test('every built-in serving basis is interpretable', () => {
  for (const food of BUILT_IN_FOOD_CATALOGUE) {
    const info = parseServingBasis(food.serving_basis);
    assert.ok(Number.isFinite(info.amount) && info.amount > 0, food.name);
    assert.ok(['g', 'ml', 'serving'].includes(info.unit), food.name);
    assert.ok(info.label.trim().length > 0, food.name);
  }
});

test('stepper increments scale sensibly with the base amount', () => {
  assert.equal(getServingStep({ amount: 100, unit: 'g', label: '100 g' }), 10);
  assert.equal(getServingStep({ amount: 200, unit: 'g', label: '1 bowl' }), 25);
  assert.equal(getServingStep({ amount: 240, unit: 'ml', label: '1 cup' }), 25);
  assert.equal(getServingStep({ amount: 50, unit: 'g', label: '1 egg' }), 5);
  assert.equal(getServingStep({ amount: 30, unit: 'g', label: '1 scoop' }), 1);
  assert.equal(getServingStep({ amount: 14, unit: 'g', label: '1 tbsp' }), 1);
  assert.equal(getServingStep({ amount: 5, unit: 'g', label: '1 tsp' }), 0.5);
  assert.equal(getServingStep({ amount: 1, unit: 'serving', label: '1 serving' }), 0.25);
});

test('gram and millilitre amounts convert to base servings', () => {
  const grams = parseServingBasis('Per 100 g raw');
  assert.equal(amountToQuantity(150, grams), 1.5);
  assert.equal(amountToQuantity(100, grams), 1);

  const ml = parseServingBasis('Per 1 cup (240 ml)');
  assert.equal(amountToQuantity(60, ml), 0.25);

  const banana = parseServingBasis('Per 1 medium banana (118 g)');
  assert.equal(amountToQuantity(59, banana), 0.5);
  assert.equal(amountToQuantity(118, banana), 1);

  const serving = parseServingBasis('Per portion');
  assert.equal(amountToQuantity(2.5, serving), 2.5);
});

test('quantity conversions round-trip without inventing precision', () => {
  const grams = parseServingBasis('Per 100 g raw');
  assert.equal(quantityToAmount(1.5, grams), 150);
  assert.equal(quantityToAmount(amountToQuantity(137, grams), grams), 137);

  const serving = parseServingBasis('Per portion');
  assert.equal(quantityToAmount(0.25, serving), 0.25);
});

test('invalid quantities are rejected instead of clamped', () => {
  assert.throws(() => assertFoodQuantity(0), /greater than zero/);
  assert.throws(() => assertFoodQuantity(-1), /greater than zero/);
  assert.throws(() => assertFoodQuantity(Number.NaN), /greater than zero/);
  assert.throws(() => assertFoodQuantity(Number.POSITIVE_INFINITY), /greater than zero/);
  assert.throws(() => amountToQuantity(0, parseServingBasis('Per 100 g')), /greater than zero/);
});

test('scaled nutrition uses one authoritative formula from stored base values', () => {
  const base = scaledInput();

  assert.deepEqual(calculateScaledNutrition(base, 1), {
    calories: 200,
    protein_g: 10,
    carbs_g: 30,
    fat_g: 5,
  });
  assert.deepEqual(calculateScaledNutrition(base, 0.5), {
    calories: 100,
    protein_g: 5,
    carbs_g: 15,
    fat_g: 2.5,
  });
  assert.deepEqual(calculateScaledNutrition(base, 2), {
    calories: 400,
    protein_g: 20,
    carbs_g: 60,
    fat_g: 10,
  });
  assert.deepEqual(calculateScaledNutrition(base, 1.5), {
    calories: 300,
    protein_g: 15,
    carbs_g: 45,
    fat_g: 7.5,
  });
  assert.deepEqual(calculateScaledNutrition(base, 0.1), {
    calories: 20,
    protein_g: 1,
    carbs_g: 3,
    fat_g: 0.5,
  });
  assert.deepEqual(calculateScaledNutrition(base, 3.33), {
    calories: 666,
    protein_g: 33.3,
    carbs_g: 99.9,
    fat_g: 16.65,
  });

  // Repeated edits always start from the stored base values.
  const first = calculateScaledNutrition(base, 0.3);
  const second = calculateScaledNutrition(base, 0.3);
  assert.deepEqual(first, second);
  assert.equal(second.calories, 60);

  assert.throws(() => calculateScaledNutrition(base, 0), /greater than zero/);
  assert.throws(() => calculateScaledNutrition(base, -2), /greater than zero/);
});

test('fractional quantity persists and scales totals correctly', async () => {
  const db = await openSeededDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-11-14');
    const mealId = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Breakfast', 0);
    const foodId = await createCustomFood(db.asSQLiteDatabase(), customFood('Test shake'));

    const grams = parseServingBasis('Per 100 g');
    const itemId = await addFoodToMeal(
      db.asSQLiteDatabase(),
      mealId,
      foodId,
      amountToQuantity(150, grams),
    );

    const items = await getMealItems(db.asSQLiteDatabase(), mealId);
    assert.equal(items.length, 1);
    assert.equal(items[0].id, itemId);
    assert.equal(items[0].food_id, foodId);
    assert.equal(items[0].quantity, 1.5);
    assert.equal(items[0].food.name, 'Test shake');

    const totals = calculateNutritionTotals(items);
    assert.deepEqual(totals, {
      calories: 300,
      protein_g: 15,
      carbs_g: 45,
      fat_g: 7.5,
    });

    const daily = await getDailyNutritionTotals(db.asSQLiteDatabase(), dayId);
    assert.deepEqual(daily, totals);
  } finally {
    db.close();
  }
});

test('adding a fractional quantity preserves existing foods and meal items', async () => {
  const db = await openSeededDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-11-14');
    const mealId = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Lunch', 1);

    const paneer = await getFoodByName(db.asSQLiteDatabase(), 'Paneer');
    assert.ok(paneer);

    const builtInBefore = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM foods WHERE source_type = 'built_in'",
    );
    const customBefore = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM foods WHERE source_type = 'custom'",
    );

    const existingItemId = await addFoodToMeal(
      db.asSQLiteDatabase(),
      mealId,
      paneer.id,
      1,
    );
    const customId = await createCustomFood(db.asSQLiteDatabase(), customFood('Extra'));

    const grams = parseServingBasis('Per 100 g');
    await addFoodToMeal(
      db.asSQLiteDatabase(),
      mealId,
      customId,
      amountToQuantity(250, grams),
    );

    const items = await getMealItems(db.asSQLiteDatabase(), mealId);
    assert.equal(items.length, 2);
    const existing = items.find((item) => item.id === existingItemId);
    assert.equal(existing?.quantity, 1);
    assert.equal(existing?.food.name, 'Paneer');
    assert.equal(items[1].quantity, 2.5);
    assert.equal(items[1].food.name, 'Extra');

    const builtInAfter = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM foods WHERE source_type = 'built_in'",
    );
    const customAfter = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM foods WHERE source_type = 'custom'",
    );
    assert.equal(builtInAfter?.count, builtInBefore?.count);
    assert.equal(customAfter?.count, (customBefore?.count ?? 0) + 1);
  } finally {
    db.close();
  }
});

test('meal selection creates the chosen meal on the chosen day', async () => {
  const db = await openSeededDatabase();
  try {
    const firstDay = await getOrCreateDay(db.asSQLiteDatabase(), '2026-11-13');
    const secondDay = await getOrCreateDay(db.asSQLiteDatabase(), '2026-11-14');
    const foodId = await createCustomFood(db.asSQLiteDatabase(), customFood('Dinner food'));

    const dinnerId = await getOrCreateMeal(db.asSQLiteDatabase(), secondDay, 'Dinner', 2);
    await addFoodToMeal(db.asSQLiteDatabase(), dinnerId, foodId, 2);

    const meals = await getMealsForDay(db.asSQLiteDatabase(), secondDay);
    assert.equal(meals.length, 1);
    assert.equal(meals[0].name, 'Dinner');
    assert.equal(meals[0].sort_order, 2);
    assert.equal(meals[0].day_id, secondDay);
    assert.equal(meals[0].items.length, 1);
    assert.equal(meals[0].items[0].quantity, 2);

    const otherDayMeals = await getMealsForDay(db.asSQLiteDatabase(), firstDay);
    assert.equal(otherDayMeals.length, 0);
  } finally {
    db.close();
  }
});

test('fractional meal items persist across database reopen', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'tq-shreds-details-'));
  const filename = join(directory, 'test.db');
  let db = new TestSQLiteDatabase(filename);
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-11-14');
    const mealId = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Snack', 3);
    const foodId = await createCustomFood(db.asSQLiteDatabase(), customFood('Reopen shake'));
    await addFoodToMeal(db.asSQLiteDatabase(), mealId, foodId, 0.25);
    db.close();

    db = new TestSQLiteDatabase(filename);
    await migrateDbIfNeeded(db.asSQLiteDatabase());

    const meals = await getMealsForDay(db.asSQLiteDatabase(), dayId);
    assert.equal(meals.length, 1);
    assert.equal(meals[0].items.length, 1);
    assert.equal(meals[0].items[0].quantity, 0.25);
    assert.equal(meals[0].items[0].food.name, 'Reopen shake');

    const totals = calculateNutritionTotals(meals[0].items);
    assert.deepEqual(totals, {
      calories: 50,
      protein_g: 2.5,
      carbs_g: 7.5,
      fat_g: 1.3,
    });
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('zero quantity cannot be inserted through the data layer', async () => {
  const db = await openSeededDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-11-14');
    const mealId = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Breakfast', 0);
    const foodId = await createCustomFood(db.asSQLiteDatabase(), customFood('No zero'));

    await assert.rejects(addFoodToMeal(db.asSQLiteDatabase(), mealId, foodId, 0));
    await assert.rejects(addFoodToMeal(db.asSQLiteDatabase(), mealId, foodId, -1));
    assert.equal((await getMealItems(db.asSQLiteDatabase(), mealId)).length, 0);
  } finally {
    db.close();
  }
});
