import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { migrateDbIfNeeded } from '../src/lib/database';
import { getOrCreateDay } from '../src/lib/data/days';
import {
  addFoodToMeal,
  assertFoodNameAvailable,
  calculateNutritionTotals,
  createCustomFood,
  getDailyNutritionTotals,
  getFoodByName,
  getFoodLibrary,
  getMealsForDay,
  getOrCreateMeal,
  getRecentFoods,
  searchFoods,
  seedBuiltInFoods,
  withFoodCategory,
} from '../src/lib/data/nutrition';
import {
  BUILT_IN_FOOD_CATALOGUE,
  FOOD_CATEGORIES,
  filterFoodsByCategory,
  getFoodCategory,
} from '../src/lib/data/food-catalogue';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function openSeededDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

async function countFoods(db: TestSQLiteDatabase, sourceType?: string): Promise<number> {
  const row = sourceType
    ? await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM foods WHERE source_type = ?',
        [sourceType],
      )
    : await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM foods');
  return row?.count ?? 0;
}

function customFood(name: string, overrides: Partial<Parameters<typeof createCustomFood>[1]> = {}) {
  return {
    name,
    serving_basis: 'Per 100 g',
    calories_per_serving: 100,
    protein_g_per_serving: 5,
    carbs_g_per_serving: 10,
    fat_g_per_serving: 2,
    source_type: 'custom' as const,
    confidence: null,
    notes: null,
    ...overrides,
  };
}

test('built-in catalogue is well formed and covers every category', () => {
  assert.ok(BUILT_IN_FOOD_CATALOGUE.length >= 100);
  assert.ok(BUILT_IN_FOOD_CATALOGUE.length <= 150);

  const names = new Set<string>();
  for (const food of BUILT_IN_FOOD_CATALOGUE) {
    const key = food.name.trim().toLowerCase();
    assert.ok(key.length > 0, 'food name must not be empty');
    assert.ok(!names.has(key), `duplicate food name: ${food.name}`);
    names.add(key);
    assert.ok(FOOD_CATEGORIES.includes(food.category), `unknown category: ${food.category}`);
    assert.ok(food.serving_basis.trim().length > 0, `missing serving basis: ${food.name}`);
    for (const value of [
      food.calories_per_serving,
      food.protein_g_per_serving,
      food.carbs_g_per_serving,
      food.fat_g_per_serving,
    ]) {
      assert.ok(Number.isFinite(value) && value >= 0, `invalid value for ${food.name}`);
    }
    assert.ok(food.confidence >= 0 && food.confidence <= 1, `invalid confidence: ${food.name}`);
    assert.ok(food.notes.trim().length > 0, `missing source note: ${food.name}`);
  }

  for (const category of FOOD_CATEGORIES) {
    assert.ok(
      BUILT_IN_FOOD_CATALOGUE.some((food) => food.category === category),
      `category has no foods: ${category}`,
    );
  }
});

test('seeding inserts the catalogue and is idempotent', async () => {
  const db = await openSeededDatabase();
  try {
    assert.equal(await countFoods(db, 'built_in'), BUILT_IN_FOOD_CATALOGUE.length);

    const before = await db.getAllAsync<{ id: number; name: string }>(
      'SELECT id, name FROM foods ORDER BY id',
    );
    await seedBuiltInFoods(db.asSQLiteDatabase());
    const after = await db.getAllAsync<{ id: number; name: string }>(
      'SELECT id, name FROM foods ORDER BY id',
    );

    assert.deepEqual(after, before);
    assert.equal(await countFoods(db, 'built_in'), BUILT_IN_FOOD_CATALOGUE.length);

    const paneer = await getFoodByName(db.asSQLiteDatabase(), 'paneer');
    assert.equal(paneer?.name, 'Paneer');
    assert.equal(paneer?.source_type, 'built_in');
    assert.equal(paneer?.serving_basis, 'Per 100 g');
    assert.equal(paneer?.calories_per_serving, 265);
  } finally {
    db.close();
  }
});

test('seeding preserves custom foods, meal history and repairs a missing built-in', async () => {
  const db = await openSeededDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-03-01');
    const customId = await createCustomFood(
      db.asSQLiteDatabase(),
      customFood('My protein shake', { calories_per_serving: 200 }),
    );
    const mealId = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Breakfast', 0);
    await addFoodToMeal(db.asSQLiteDatabase(), mealId, customId, 2);
    const totalsBefore = await getDailyNutritionTotals(db.asSQLiteDatabase(), dayId);

    const removed = await getFoodByName(db.asSQLiteDatabase(), 'Paneer');
    assert.ok(removed);
    await db.runAsync('DELETE FROM foods WHERE id = ?', [removed.id]);
    assert.equal(await countFoods(db, 'built_in'), BUILT_IN_FOOD_CATALOGUE.length - 1);

    await seedBuiltInFoods(db.asSQLiteDatabase());

    assert.equal(await countFoods(db, 'built_in'), BUILT_IN_FOOD_CATALOGUE.length);
    assert.equal(await countFoods(db, 'custom'), 1);
    assert.equal((await getFoodByName(db.asSQLiteDatabase(), 'My protein shake'))?.id, customId);
    assert.deepEqual(await getDailyNutritionTotals(db.asSQLiteDatabase(), dayId), totalsBefore);
    assert.equal((await getMealsForDay(db.asSQLiteDatabase(), dayId))[0]?.items[0]?.food_id, customId);
    assert.ok(await getFoodByName(db.asSQLiteDatabase(), 'Paneer'));
  } finally {
    db.close();
  }
});

test('search is case-insensitive, partial, trimmed and wildcard-safe', async () => {
  const db = await openSeededDatabase();
  try {
    const lower = await searchFoods(db.asSQLiteDatabase(), 'paneer');
    const upper = await searchFoods(db.asSQLiteDatabase(), 'PANEER');
    assert.ok(lower.length >= 2);
    assert.deepEqual(
      upper.map((food) => food.id),
      lower.map((food) => food.id),
    );
    assert.equal(lower[0]?.name, 'Paneer');

    const partial = await searchFoods(db.asSQLiteDatabase(), '  pan  ');
    assert.ok(partial.some((food) => food.name === 'Paneer'));
    assert.ok(partial.some((food) => food.name === 'Paneer bhurji'));

    assert.deepEqual(await searchFoods(db.asSQLiteDatabase(), ''), []);
    assert.deepEqual(await searchFoods(db.asSQLiteDatabase(), '   '), []);
    assert.deepEqual(await searchFoods(db.asSQLiteDatabase(), 'zzzz-not-a-food'), []);

    await createCustomFood(db.asSQLiteDatabase(), customFood('100% oats'));
    await createCustomFood(db.asSQLiteDatabase(), customFood('a_b food'));
    await createCustomFood(db.asSQLiteDatabase(), customFood('back\\slash food'));

    const percent = await searchFoods(db.asSQLiteDatabase(), '%');
    assert.equal(percent.length, 2);
    assert.ok(percent.some((food) => food.name === '100% oats'));
    assert.ok(percent.some((food) => food.name === 'Dark chocolate (70%)'));

    const underscore = await searchFoods(db.asSQLiteDatabase(), '_');
    assert.deepEqual(underscore.map((food) => food.name), ['a_b food']);

    const backslash = await searchFoods(db.asSQLiteDatabase(), '\\');
    assert.deepEqual(backslash.map((food) => food.name), ['back\\slash food']);
  } finally {
    db.close();
  }
});

test('search orders exact, prefix and contains matches before provenance', async () => {
  const db = await openSeededDatabase();
  try {
    await createCustomFood(db.asSQLiteDatabase(), customFood('zz test food'));
    await createCustomFood(db.asSQLiteDatabase(), customFood('food zz test'));
    await createCustomFood(db.asSQLiteDatabase(), customFood('zz test'));
    await createCustomFood(db.asSQLiteDatabase(), customFood('Oats custom mix'));

    const results = await searchFoods(db.asSQLiteDatabase(), 'zz test');
    assert.deepEqual(
      results.map((food) => food.name),
      ['zz test', 'zz test food', 'food zz test'],
    );

    const oats = await searchFoods(db.asSQLiteDatabase(), 'oats');
    const firstCustomIndex = oats.findIndex((food) => food.source_type === 'custom');
    const lastBuiltInIndex = oats.map((food) => food.source_type).lastIndexOf('built_in');
    assert.ok(firstCustomIndex > lastBuiltInIndex, 'built-in matches must come first');

    assert.equal((await searchFoods(db.asSQLiteDatabase(), 'oats', 1)).length, 1);
  } finally {
    db.close();
  }
});

test('custom foods are validated, deduplicated and tagged as custom', async () => {
  const db = await openSeededDatabase();
  try {
    const id = await createCustomFood(
      db.asSQLiteDatabase(),
      customFood('Homemade granola', { serving_basis: 'Per 50 g', calories_per_serving: 220 }),
    );
    const saved = await getFoodByName(db.asSQLiteDatabase(), 'homemade granola');
    assert.ok(saved);
    assert.equal(saved.id, id);
    assert.equal(saved.source_type, 'custom');
    assert.equal(saved.serving_basis, 'Per 50 g');

    const customWithCategory = withFoodCategory(saved);
    assert.equal(customWithCategory.category, 'Custom');

    await assert.rejects(
      createCustomFood(db.asSQLiteDatabase(), customFood('HOMEMADE GRANOLA')),
      /already exists/,
    );
    await assert.rejects(
      createCustomFood(db.asSQLiteDatabase(), customFood('Paneer')),
      /already exists/,
    );
    await assert.rejects(
      assertFoodNameAvailable(db.asSQLiteDatabase(), 'paneer'),
      /already exists/,
    );

    await assert.rejects(
      createCustomFood(db.asSQLiteDatabase(), customFood('   ')),
      /name must contain/,
    );
    await assert.rejects(
      createCustomFood(db.asSQLiteDatabase(), customFood('Negative', { calories_per_serving: -1 })),
      /zero or greater/,
    );
    await assert.rejects(
      createCustomFood(db.asSQLiteDatabase(), customFood('NaN food', { protein_g_per_serving: NaN })),
      /zero or greater/,
    );
    await assert.rejects(
      createCustomFood(
        db.asSQLiteDatabase(),
        customFood('Sneaky built-in', { source_type: 'built_in' }),
      ),
      /cannot be created/,
    );

    const zeroId = await createCustomFood(
      db.asSQLiteDatabase(),
      customFood('Zero calorie drink', {
        calories_per_serving: 0,
        protein_g_per_serving: 0,
        carbs_g_per_serving: 0,
        fat_g_per_serving: 0,
      }),
    );
    assert.ok(zeroId > 0);
  } finally {
    db.close();
  }
});

test('custom foods and built-in seeding persist after database reopen', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'tq-shreds-food-'));
  const filename = join(directory, 'test.db');
  let db = new TestSQLiteDatabase(filename);
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const id = await createCustomFood(db.asSQLiteDatabase(), customFood('Reopen food'));
    db.close();

    db = new TestSQLiteDatabase(filename);
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    assert.equal((await getFoodByName(db.asSQLiteDatabase(), 'Reopen food'))?.id, id);
    assert.equal(await countFoods(db, 'built_in'), BUILT_IN_FOOD_CATALOGUE.length);
    assert.equal(await countFoods(db, 'custom'), 1);
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('recent foods come from meal history, newest first and without duplicates', async () => {
  const db = await openSeededDatabase();
  try {
    assert.deepEqual(await getRecentFoods(db.asSQLiteDatabase()), []);

    const foodA = await createCustomFood(db.asSQLiteDatabase(), customFood('Recent food A'));
    const foodB = await createCustomFood(db.asSQLiteDatabase(), customFood('Recent food B'));

    const firstDay = await getOrCreateDay(db.asSQLiteDatabase(), '2026-04-01');
    const firstBreakfast = await getOrCreateMeal(db.asSQLiteDatabase(), firstDay, 'Breakfast', 0);
    await addFoodToMeal(db.asSQLiteDatabase(), firstBreakfast, foodA, 1);

    const secondDay = await getOrCreateDay(db.asSQLiteDatabase(), '2026-04-02');
    const secondBreakfast = await getOrCreateMeal(db.asSQLiteDatabase(), secondDay, 'Breakfast', 0);
    const secondDinner = await getOrCreateMeal(db.asSQLiteDatabase(), secondDay, 'Dinner', 2);
    await addFoodToMeal(db.asSQLiteDatabase(), secondBreakfast, foodB, 1);
    await addFoodToMeal(db.asSQLiteDatabase(), secondDinner, foodA, 1);
    await addFoodToMeal(db.asSQLiteDatabase(), secondDinner, foodA, 1);

    const recent = await getRecentFoods(db.asSQLiteDatabase());
    assert.deepEqual(recent.map((food) => food.name), ['Recent food B', 'Recent food A']);

    const meals = await getMealsForDay(db.asSQLiteDatabase(), secondDay);
    const dinnerItems = meals.find((meal) => meal.name === 'Dinner')?.items ?? [];
    assert.equal(dinnerItems.length, 2);
    assert.ok(dinnerItems.every((item) => item.food_id === foodA));
  } finally {
    db.close();
  }
});

test('food library browsing and category filtering use the data layer', async () => {
  const db = await openSeededDatabase();
  try {
    await createCustomFood(db.asSQLiteDatabase(), customFood('Category custom food'));
    const library = await getFoodLibrary(db.asSQLiteDatabase());

    assert.equal(library.length, BUILT_IN_FOOD_CATALOGUE.length + 1);
    assert.equal(library[0]?.source_type, 'built_in');
    assert.equal(library[library.length - 1]?.name, 'Category custom food');

    const grains = filterFoodsByCategory(library, 'Grains & Staples');
    assert.ok(grains.length > 0);
    assert.ok(grains.every((food) => getFoodCategory(food) === 'Grains & Staples'));

    const custom = filterFoodsByCategory(library, 'Custom');
    assert.deepEqual(custom.map((food) => food.name), ['Category custom food']);

    assert.equal(filterFoodsByCategory(library, 'All').length, library.length);
  } finally {
    db.close();
  }
});

test('nutrition totals, meal creation and meal items still work with built-in foods', async () => {
  const db = await openSeededDatabase();
  try {
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-05-01');
    const breakfast = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Breakfast', 0);
    const breakfastAgain = await getOrCreateMeal(db.asSQLiteDatabase(), dayId, 'Breakfast', 0);
    assert.equal(breakfastAgain, breakfast);

    const rice = await getFoodByName(db.asSQLiteDatabase(), 'White rice, cooked');
    assert.ok(rice);
    await addFoodToMeal(db.asSQLiteDatabase(), breakfast, rice.id, 2);

    assert.deepEqual(await getDailyNutritionTotals(db.asSQLiteDatabase(), dayId), {
      calories: 260,
      protein_g: 5.4,
      carbs_g: 56.4,
      fat_g: 0.6,
    });

    const meals = await getMealsForDay(db.asSQLiteDatabase(), dayId);
    assert.equal(meals.length, 1);
    assert.equal(meals[0]?.items[0]?.food.name, 'White rice, cooked');

    assert.deepEqual(
      calculateNutritionTotals(meals[0]?.items ?? []),
      { calories: 260, protein_g: 5.4, carbs_g: 56.4, fat_g: 0.6 },
    );
  } finally {
    db.close();
  }
});
