import test from 'node:test';
import assert from 'node:assert/strict';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import {
  addFoodToMeal,
  calculateNutritionTotals,
  createCustomFood,
  deleteMealItem,
  getDailyNutritionTotals,
  getMealById,
  getMealItemById,
  getMealsForDay,
  getOrCreateMeal,
  updateMealItem,
} from '../src/lib/data/nutrition';
import { ValidationError } from '../src/lib/data/validation';
import { formatQuantity } from '../src/lib/format';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function openSeededDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

function customFood(name: string) {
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
  };
}

test('getMealItemById returns the joined food and null for an unknown id', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const mealId = await getOrCreateMeal(sql, dayId, 'Lunch', 1);
    const foodId = await createCustomFood(sql, customFood('Edit target food'));
    const itemId = await addFoodToMeal(sql, mealId, foodId, 1.5);

    const item = await getMealItemById(sql, itemId);
    assert.ok(item);
    assert.equal(item.quantity, 1.5);
    assert.equal(item.meal_id, mealId);
    assert.equal(item.food.name, 'Edit target food');
    assert.equal(item.food.calories_per_serving, 200);

    assert.equal(await getMealItemById(sql, 999999), null);
    await assert.rejects(getMealItemById(sql, 0), ValidationError);
  } finally {
    db.close();
  }
});

test('updating a meal entry quantity recalculates totals from the stored base food', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const mealId = await getOrCreateMeal(sql, dayId, 'Lunch', 1);
    const foodId = await createCustomFood(sql, customFood('Quantity food'));
    const itemId = await addFoodToMeal(sql, mealId, foodId, 1);

    assert.deepEqual(await getDailyNutritionTotals(sql, dayId), {
      calories: 200,
      protein_g: 10,
      carbs_g: 30,
      fat_g: 5,
    });

    await updateMealItem(sql, itemId, { mealId, quantity: 2.5 });

    assert.deepEqual(await getDailyNutritionTotals(sql, dayId), {
      calories: 500,
      protein_g: 25,
      carbs_g: 75,
      fat_g: 12.5,
    });
    const item = await getMealItemById(sql, itemId);
    assert.equal(item?.quantity, 2.5);
  } finally {
    db.close();
  }
});

test('moving an entry to another meal keeps its food and day totals unchanged', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const breakfastId = await getOrCreateMeal(sql, dayId, 'Breakfast', 0);
    const dinnerId = await getOrCreateMeal(sql, dayId, 'Dinner', 2);
    const foodId = await createCustomFood(sql, customFood('Moved food'));
    const itemId = await addFoodToMeal(sql, breakfastId, foodId, 1.25);

    const before = await getDailyNutritionTotals(sql, dayId);
    await updateMealItem(sql, itemId, { mealId: dinnerId, quantity: 1.25 });
    const after = await getDailyNutritionTotals(sql, dayId);

    assert.deepEqual(after, before);
    const meals = await getMealsForDay(sql, dayId);
    const breakfast = meals.find((meal) => meal.id === breakfastId);
    const dinner = meals.find((meal) => meal.id === dinnerId);
    assert.equal(breakfast?.items.length, 0);
    assert.equal(dinner?.items.length, 1);
    assert.equal(dinner?.items[0]?.food.name, 'Moved food');
    assert.equal(dinner?.items[0]?.quantity, 1.25);
  } finally {
    db.close();
  }
});

test('an entry cannot move to a meal on another journal day', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const firstDay = await getOrCreateDay(sql, '2026-11-15');
    const secondDay = await getOrCreateDay(sql, '2026-11-16');
    const firstMeal = await getOrCreateMeal(sql, firstDay, 'Lunch', 1);
    const secondMeal = await getOrCreateMeal(sql, secondDay, 'Lunch', 1);
    const foodId = await createCustomFood(sql, customFood('Day bound food'));
    const itemId = await addFoodToMeal(sql, firstMeal, foodId, 1);

    await assert.rejects(
      updateMealItem(sql, itemId, { mealId: secondMeal, quantity: 1 }),
      (error: unknown) =>
        error instanceof ValidationError &&
        error.message === 'A meal entry can only move within its journal day',
    );

    const item = await getMealItemById(sql, itemId);
    assert.equal(item?.meal_id, firstMeal);
    assert.equal((await getMealsForDay(sql, secondDay)).length, 1);
    assert.equal((await getMealsForDay(sql, secondDay))[0]?.items.length, 0);
  } finally {
    db.close();
  }
});

test('updating a meal entry rejects invalid ids and quantities', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const mealId = await getOrCreateMeal(sql, dayId, 'Snack', 3);
    const foodId = await createCustomFood(sql, customFood('Guarded food'));
    const itemId = await addFoodToMeal(sql, mealId, foodId, 1);

    await assert.rejects(
      updateMealItem(sql, itemId, { mealId, quantity: 0 }),
      ValidationError,
    );
    await assert.rejects(
      updateMealItem(sql, itemId, { mealId, quantity: -1 }),
      ValidationError,
    );
    await assert.rejects(
      updateMealItem(sql, itemId, { mealId: 999999, quantity: 1 }),
      ValidationError,
    );
    await assert.rejects(
      updateMealItem(sql, 999999, { mealId, quantity: 1 }),
      ValidationError,
    );
    assert.equal((await getMealItemById(sql, itemId))?.quantity, 1);
  } finally {
    db.close();
  }
});

test('deleting a meal entry removes only that entry and drops its totals', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const mealId = await getOrCreateMeal(sql, dayId, 'Lunch', 1);
    const firstFood = await createCustomFood(sql, customFood('Delete me'));
    const secondFood = await createCustomFood(sql, customFood('Keep me'));
    const firstItem = await addFoodToMeal(sql, mealId, firstFood, 2);
    await addFoodToMeal(sql, mealId, secondFood, 1);

    assert.equal((await getDailyNutritionTotals(sql, dayId)).calories, 600);

    await deleteMealItem(sql, firstItem);

    assert.equal((await getDailyNutritionTotals(sql, dayId)).calories, 200);
    const meals = await getMealsForDay(sql, dayId);
    assert.equal(meals[0]?.items.length, 1);
    assert.equal(meals[0]?.items[0]?.food.name, 'Keep me');
    assert.equal(await getMealItemById(sql, firstItem), null);
  } finally {
    db.close();
  }
});

test('editing one day never changes a historical day', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const historicalDay = await getOrCreateDay(sql, '2026-11-01');
    const today = await getOrCreateDay(sql, '2026-11-16');
    const historicalMeal = await getOrCreateMeal(sql, historicalDay, 'Dinner', 2);
    const todayMeal = await getOrCreateMeal(sql, today, 'Dinner', 2);
    const foodId = await createCustomFood(sql, customFood('Historical food'));
    const historicalItem = await addFoodToMeal(sql, historicalMeal, foodId, 1);
    const todayItem = await addFoodToMeal(sql, todayMeal, foodId, 3);

    await updateMealItem(sql, todayItem, { mealId: todayMeal, quantity: 1 });

    assert.equal((await getMealItemById(sql, historicalItem))?.quantity, 1);
    assert.deepEqual(await getDailyNutritionTotals(sql, historicalDay), {
      calories: 200,
      protein_g: 10,
      carbs_g: 30,
      fat_g: 5,
    });
    assert.equal((await getDailyNutritionTotals(sql, today)).calories, 200);
  } finally {
    db.close();
  }
});

test('fractional quantities round-trip without losing precision', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const mealId = await getOrCreateMeal(sql, dayId, 'Breakfast', 0);
    const foodId = await createCustomFood(sql, customFood('Quarter food'));
    const itemId = await addFoodToMeal(sql, mealId, foodId, 1);

    await updateMealItem(sql, itemId, { mealId, quantity: 0.25 });

    assert.equal((await getMealItemById(sql, itemId))?.quantity, 0.25);
    assert.equal((await getDailyNutritionTotals(sql, dayId)).calories, 50);
  } finally {
    db.close();
  }
});

test('the same food can be logged twice as two independent entries', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const mealId = await getOrCreateMeal(sql, dayId, 'Snack', 3);
    const foodId = await createCustomFood(sql, customFood('Repeat food'));
    const firstItem = await addFoodToMeal(sql, mealId, foodId, 1);
    const secondItem = await addFoodToMeal(sql, mealId, foodId, 1);

    assert.notEqual(firstItem, secondItem);
    const meals = await getMealsForDay(sql, dayId);
    assert.equal(meals[0]?.items.length, 2);
    assert.equal((await getDailyNutritionTotals(sql, dayId)).calories, 400);
  } finally {
    db.close();
  }
});

test('daily totals equal the sum of per-meal totals after edits', async () => {
  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const breakfastId = await getOrCreateMeal(sql, dayId, 'Breakfast', 0);
    const lunchId = await getOrCreateMeal(sql, dayId, 'Lunch', 1);
    const foodA = await createCustomFood(sql, customFood('Totals A'));
    const foodB = await createCustomFood(sql, customFood('Totals B'));
    const itemA = await addFoodToMeal(sql, breakfastId, foodA, 1);
    await addFoodToMeal(sql, lunchId, foodB, 2);

    await updateMealItem(sql, itemA, { mealId: lunchId, quantity: 3 });

    const meals = await getMealsForDay(sql, dayId);
    const summed = meals
      .map((meal) => calculateNutritionTotals(meal.items))
      .reduce(
        (total, meal) => ({
          calories: total.calories + meal.calories,
          protein_g: total.protein_g + meal.protein_g,
          carbs_g: total.carbs_g + meal.carbs_g,
          fat_g: total.fat_g + meal.fat_g,
        }),
        { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
      );

    const daily = await getDailyNutritionTotals(sql, dayId);
    assert.equal(daily.calories, summed.calories);
    assert.equal(daily.protein_g, Math.round(summed.protein_g * 10) / 10);
    assert.equal(daily.carbs_g, Math.round(summed.carbs_g * 10) / 10);
    assert.equal(daily.fat_g, Math.round(summed.fat_g * 10) / 10);
  } finally {
    db.close();
  }
});

test('getMealById returns the owning day and null for unknown meals', async () => {  const db = await openSeededDatabase();
  try {
    const sql = db.asSQLiteDatabase();
    const dayId = await getOrCreateDay(sql, '2026-11-16');
    const mealId = await getOrCreateMeal(sql, dayId, 'Dinner', 2);

    const meal = await getMealById(sql, mealId);
    assert.equal(meal?.day_id, dayId);
    assert.equal(meal?.name, 'Dinner');
    assert.equal(await getMealById(sql, 999999), null);
  } finally {
    db.close();
  }
});

test('formatQuantity keeps fractional servings readable', () => {
  assert.equal(formatQuantity(1), '1');
  assert.equal(formatQuantity(0.25), '0.25');
  assert.equal(formatQuantity(1.5), '1.5');
  assert.equal(formatQuantity(2.333333), '2.3333');
  assert.equal(formatQuantity(Number.NaN), '0');
});
