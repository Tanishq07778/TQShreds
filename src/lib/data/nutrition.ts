import type { SQLiteDatabase } from 'expo-sqlite';

import {
  assertLimit,
  assertNonNegativeNumber,
  assertOptionalText,
  assertPositiveInteger,
  assertPositiveNumber,
  assertText,
  ValidationError,
} from './validation';
import { getPreference, setPreference } from './tracking';
import {
  BUILT_IN_FOOD_CATALOGUE,
  getFoodCategory,
  type FoodCategory,
} from './food-catalogue';

export type FoodSourceType = 'built_in' | 'custom' | 'ai_estimated';

export interface Food {
  id: number;
  name: string;
  serving_basis: string;
  calories_per_serving: number;
  protein_g_per_serving: number;
  carbs_g_per_serving: number;
  fat_g_per_serving: number;
  source_type: FoodSourceType;
  confidence: number | null;
  notes: string | null;
  created_at: string;
}

export type FoodInput = Omit<Food, 'id' | 'created_at'>;

/** A food row enriched with application-level category metadata. */
export interface FoodWithCategory extends Food {
  category: FoodCategory | 'Custom';
}

export interface Meal {
  id: number;
  day_id: number;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface MealItem {
  id: number;
  meal_id: number;
  food_id: number;
  quantity: number;
  food: Food;
}

export interface MealWithItems extends Meal {
  items: MealItem[];
}

export interface NutritionTotals {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

function validateFoodInput(food: FoodInput): FoodInput {
  const name = assertText(food.name, 'name', 200);
  const servingBasis = assertText(food.serving_basis, 'serving_basis', 80);
  assertNonNegativeNumber(food.calories_per_serving, 'calories_per_serving');
  assertNonNegativeNumber(food.protein_g_per_serving, 'protein_g_per_serving');
  assertNonNegativeNumber(food.carbs_g_per_serving, 'carbs_g_per_serving');
  assertNonNegativeNumber(food.fat_g_per_serving, 'fat_g_per_serving');
  if (!['built_in', 'custom', 'ai_estimated'].includes(food.source_type)) {
    throw new ValidationError('source_type is not supported');
  }
  if (food.confidence != null && (food.confidence < 0 || food.confidence > 1)) {
    throw new ValidationError('confidence must be between 0 and 1');
  }
  return {
    name,
    serving_basis: servingBasis,
    calories_per_serving: food.calories_per_serving,
    protein_g_per_serving: food.protein_g_per_serving,
    carbs_g_per_serving: food.carbs_g_per_serving,
    fat_g_per_serving: food.fat_g_per_serving,
    source_type: food.source_type,
    confidence: food.confidence ?? null,
    notes: assertOptionalText(food.notes, 'notes', 2000),
  };
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Search foods by partial, case-insensitive name match.
 *
 * Results are ordered by match quality (exact, prefix, contains), then by
 * provenance (built-in, custom, AI estimate), then alphabetically. LIKE
 * wildcards in the query are escaped so `%`, `_` and `\` are treated literally.
 */
export async function searchFoods(
  db: SQLiteDatabase,
  query: string,
  limit = 20,
): Promise<Food[]> {
  const normalizedQuery = query.trim().toLowerCase();
  const boundedLimit = assertLimit(limit);
  if (!normalizedQuery) return [];
  const escapedQuery = escapeLikePattern(normalizedQuery);
  return db.getAllAsync<Food>(
    `SELECT * FROM foods
     WHERE LOWER(name) LIKE ? ESCAPE '\\'
     ORDER BY
       CASE
         WHEN LOWER(name) = ? THEN 0
         WHEN LOWER(name) LIKE ? ESCAPE '\\' THEN 1
         ELSE 2
       END,
       CASE source_type
         WHEN 'built_in' THEN 0
         WHEN 'custom' THEN 1
         ELSE 2
       END,
       name
     LIMIT ?`,
    [
      `%${escapedQuery}%`,
      normalizedQuery,
      `${escapedQuery}%`,
      boundedLimit,
    ],
  );
}

/** Load the complete food library for browsing, built-ins first. */
export async function getFoodLibrary(db: SQLiteDatabase): Promise<Food[]> {
  return db.getAllAsync<Food>(
    `SELECT * FROM foods
     ORDER BY CASE source_type
       WHEN 'built_in' THEN 0
       WHEN 'custom' THEN 1
       ELSE 2
     END, name`,
  );
}

/** Find a food by its exact, case-insensitive name. */
export async function getFoodByName(
  db: SQLiteDatabase,
  name: string,
): Promise<Food | null> {
  const normalizedName = assertText(name, 'name', 200);
  return db.getFirstAsync<Food>(
    `SELECT * FROM foods
     WHERE LOWER(name) = LOWER(?)
     ORDER BY CASE source_type
       WHEN 'built_in' THEN 0
       WHEN 'custom' THEN 1
       ELSE 2
     END
     LIMIT 1`,
    [normalizedName],
  );
}

/** Reject a new food name that already exists (case-insensitive). */
export async function assertFoodNameAvailable(
  db: SQLiteDatabase,
  name: string,
): Promise<void> {
  const normalizedName = assertText(name, 'name', 200);
  const existing = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM foods WHERE LOWER(name) = LOWER(?) LIMIT 1',
    [normalizedName],
  );
  if (existing) {
    throw new ValidationError('A food with this name already exists');
  }
}

/** Attach application-level category metadata to a food row. */
export function withFoodCategory(food: Food): FoodWithCategory {
  return { ...food, category: getFoodCategory(food) };
}

/**
 * Insert the built-in catalogue on first launch.
 *
 * Seeding is idempotent: each row is inserted only when no built-in food with
 * the same name exists. Custom and AI-estimated foods are never touched, and
 * existing built-in rows are never overwritten.
 */
export async function seedBuiltInFoods(db: SQLiteDatabase): Promise<void> {
  const existing = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM foods WHERE source_type = 'built_in'",
  );
  if ((existing?.count ?? 0) >= BUILT_IN_FOOD_CATALOGUE.length) return;

  await db.withTransactionAsync(async () => {
    for (const food of BUILT_IN_FOOD_CATALOGUE) {
      await db.runAsync(
        `INSERT INTO foods
          (name, serving_basis, calories_per_serving, protein_g_per_serving,
           carbs_g_per_serving, fat_g_per_serving, source_type, confidence, notes)
         SELECT ?, ?, ?, ?, ?, ?, 'built_in', ?, ?
         WHERE NOT EXISTS (
           SELECT 1 FROM foods
           WHERE source_type = 'built_in' AND LOWER(name) = LOWER(?)
         )`,
        [
          food.name,
          food.serving_basis,
          food.calories_per_serving,
          food.protein_g_per_serving,
          food.carbs_g_per_serving,
          food.fat_g_per_serving,
          food.confidence,
          food.notes,
          food.name,
        ],
      );
    }
  });
}


export async function getRecentFoods(
  db: SQLiteDatabase,
  limit = 10,
): Promise<Food[]> {
  const boundedLimit = assertLimit(limit);
  return db.getAllAsync<Food>(
    `SELECT f.*
     FROM foods f
     JOIN meal_items mi ON f.id = mi.food_id
     JOIN meals m ON mi.meal_id = m.id
     JOIN days d ON m.day_id = d.id
     GROUP BY f.id
     ORDER BY MAX(d.date) DESC, MAX(m.sort_order), f.name
     LIMIT ?`,
    [boundedLimit],
  );
}

export async function getFoodById(
  db: SQLiteDatabase,
  foodId: number,
): Promise<Food | null> {
  assertPositiveInteger(foodId, 'foodId');
  return db.getFirstAsync<Food>('SELECT * FROM foods WHERE id = ?', [foodId]);
}

export async function createCustomFood(
  db: SQLiteDatabase,
  food: FoodInput,
): Promise<number> {
  const normalizedFood = validateFoodInput(food);
  if (normalizedFood.source_type === 'built_in') {
    throw new ValidationError('Built-in foods cannot be created as user data');
  }
  await assertFoodNameAvailable(db, normalizedFood.name);
  const result = await db.runAsync(
    `INSERT INTO foods
      (name, serving_basis, calories_per_serving, protein_g_per_serving,
       carbs_g_per_serving, fat_g_per_serving, source_type, confidence, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      normalizedFood.name,
      normalizedFood.serving_basis,
      normalizedFood.calories_per_serving,
      normalizedFood.protein_g_per_serving,
      normalizedFood.carbs_g_per_serving,
      normalizedFood.fat_g_per_serving,
      normalizedFood.source_type,
      normalizedFood.confidence,
      normalizedFood.notes,
    ],
  );
  return result.lastInsertRowId;
}

export async function updateCustomFood(
  db: SQLiteDatabase,
  foodId: number,
  food: FoodInput,
): Promise<void> {
  assertPositiveInteger(foodId, 'foodId');
  const normalizedFood = validateFoodInput(food);
  if (normalizedFood.source_type === 'built_in') {
    throw new ValidationError('Built-in foods cannot be modified');
  }
  const result = await db.runAsync(
    `UPDATE foods SET
      name = ?, serving_basis = ?, calories_per_serving = ?,
      protein_g_per_serving = ?, carbs_g_per_serving = ?, fat_g_per_serving = ?,
      source_type = ?, confidence = ?, notes = ?
     WHERE id = ? AND source_type IN ('custom', 'ai_estimated')`,
    [
      normalizedFood.name,
      normalizedFood.serving_basis,
      normalizedFood.calories_per_serving,
      normalizedFood.protein_g_per_serving,
      normalizedFood.carbs_g_per_serving,
      normalizedFood.fat_g_per_serving,
      normalizedFood.source_type,
      normalizedFood.confidence,
      normalizedFood.notes,
      foodId,
    ],
  );
  if (result.changes === 0) throw new ValidationError('Custom food was not found');
}

export async function deleteCustomFood(db: SQLiteDatabase, foodId: number): Promise<void> {
  assertPositiveInteger(foodId, 'foodId');
  const result = await db.runAsync(
    "DELETE FROM foods WHERE id = ? AND source_type IN ('custom', 'ai_estimated')",
    [foodId],
  );
  if (result.changes === 0) throw new ValidationError('Custom food was not found');
}

export async function getOrCreateMeal(
  db: SQLiteDatabase,
  dayId: number,
  mealName: string,
  sortOrder: number,
): Promise<number> {
  assertPositiveInteger(dayId, 'dayId');
  const normalizedName = assertText(mealName, 'mealName', 80);
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    throw new ValidationError('sortOrder must be a non-negative integer');
  }
  await db.runAsync(
    'INSERT OR IGNORE INTO meals (day_id, name, sort_order) VALUES (?, ?, ?)',
    [dayId, normalizedName, sortOrder],
  );
  const meal = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM meals WHERE day_id = ? AND name = ?',
    [dayId, normalizedName],
  );
  if (!meal) throw new Error(`Failed to create meal ${normalizedName}`);
  return meal.id;
}

export async function getMealsForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<MealWithItems[]> {
  assertPositiveInteger(dayId, 'dayId');
  const meals = await db.getAllAsync<Meal>(
    'SELECT * FROM meals WHERE day_id = ? ORDER BY sort_order, id',
    [dayId],
  );
  return Promise.all(
    meals.map(async (meal) => ({
      ...meal,
      items: await getMealItems(db, meal.id),
    })),
  );
}

type MealItemRow = Omit<MealItem, 'food'> & {
  food_name: string;
  food_serving_basis: string;
  food_calories_per_serving: number;
  food_protein_g_per_serving: number;
  food_carbs_g_per_serving: number;
  food_fat_g_per_serving: number;
  food_source_type: FoodSourceType;
  food_confidence: number | null;
  food_notes: string | null;
  food_created_at: string;
};

const MEAL_ITEM_SELECT = `SELECT
   mi.id, mi.meal_id, mi.food_id, mi.quantity,
   f.name AS food_name,
   f.serving_basis AS food_serving_basis,
   f.calories_per_serving AS food_calories_per_serving,
   f.protein_g_per_serving AS food_protein_g_per_serving,
   f.carbs_g_per_serving AS food_carbs_g_per_serving,
   f.fat_g_per_serving AS food_fat_g_per_serving,
   f.source_type AS food_source_type,
   f.confidence AS food_confidence,
   f.notes AS food_notes,
   f.created_at AS food_created_at
 FROM meal_items mi
 JOIN foods f ON mi.food_id = f.id`;

function mapMealItemRow(row: MealItemRow): MealItem {
  return {
    id: row.id,
    meal_id: row.meal_id,
    food_id: row.food_id,
    quantity: row.quantity,
    food: {
      id: row.food_id,
      name: row.food_name,
      serving_basis: row.food_serving_basis,
      calories_per_serving: row.food_calories_per_serving,
      protein_g_per_serving: row.food_protein_g_per_serving,
      carbs_g_per_serving: row.food_carbs_g_per_serving,
      fat_g_per_serving: row.food_fat_g_per_serving,
      source_type: row.food_source_type,
      confidence: row.food_confidence,
      notes: row.food_notes,
      created_at: row.food_created_at,
    },
  };
}

export async function getMealItems(
  db: SQLiteDatabase,
  mealId: number,
): Promise<MealItem[]> {
  assertPositiveInteger(mealId, 'mealId');
  const rows = await db.getAllAsync<MealItemRow>(
    `${MEAL_ITEM_SELECT}
     WHERE mi.meal_id = ?
     ORDER BY mi.id`,
    [mealId],
  );
  return rows.map(mapMealItemRow);
}

/** Load one meal entry with its food, for the nutrition edit screen. */
export async function getMealItemById(
  db: SQLiteDatabase,
  itemId: number,
): Promise<MealItem | null> {
  assertPositiveInteger(itemId, 'itemId');
  const row = await db.getFirstAsync<MealItemRow>(
    `${MEAL_ITEM_SELECT}
     WHERE mi.id = ?`,
    [itemId],
  );
  return row ? mapMealItemRow(row) : null;
}

/** Load a meal row, used to keep entries inside their journal day. */
export async function getMealById(
  db: SQLiteDatabase,
  mealId: number,
): Promise<Meal | null> {
  assertPositiveInteger(mealId, 'mealId');
  return db.getFirstAsync<Meal>('SELECT * FROM meals WHERE id = ?', [mealId]);
}

export async function addFoodToMeal(
  db: SQLiteDatabase,
  mealId: number,
  foodId: number,
  quantity: number,
): Promise<number> {
  assertPositiveInteger(mealId, 'mealId');
  assertPositiveInteger(foodId, 'foodId');
  assertPositiveNumber(quantity, 'quantity');
  const result = await db.runAsync(
    'INSERT INTO meal_items (meal_id, food_id, quantity) VALUES (?, ?, ?)',
    [mealId, foodId, quantity],
  );
  return result.lastInsertRowId;
}

export async function updateMealItemQuantity(
  db: SQLiteDatabase,
  itemId: number,
  quantity: number,
): Promise<void> {
  assertPositiveInteger(itemId, 'itemId');
  assertPositiveNumber(quantity, 'quantity');
  const result = await db.runAsync('UPDATE meal_items SET quantity = ? WHERE id = ?', [
    quantity,
    itemId,
  ]);
  if (result.changes === 0) throw new ValidationError('Meal item was not found');
}

export async function deleteMealItem(db: SQLiteDatabase, itemId: number): Promise<void> {
  assertPositiveInteger(itemId, 'itemId');
  await db.runAsync('DELETE FROM meal_items WHERE id = ?', [itemId]);
}

export interface MealItemUpdate {
  mealId: number;
  quantity: number;
}

/**
 * Update a logged entry's quantity and meal in one write.
 *
 * The food and its stored base nutrition are never rewritten, so historical
 * values stay intact; only the selected quantity and meal assignment change.
 * An entry may only move to another meal on the same journal day.
 */
export async function updateMealItem(
  db: SQLiteDatabase,
  itemId: number,
  update: MealItemUpdate,
): Promise<void> {
  assertPositiveInteger(itemId, 'itemId');
  assertPositiveInteger(update.mealId, 'mealId');
  assertPositiveNumber(update.quantity, 'quantity');

  const item = await db.getFirstAsync<{ meal_id: number }>(
    'SELECT meal_id FROM meal_items WHERE id = ?',
    [itemId],
  );
  if (!item) throw new ValidationError('Meal entry was not found');

  const sourceMeal = await getMealById(db, item.meal_id);
  if (!sourceMeal) throw new ValidationError('Meal entry was not found');
  const targetMeal = await getMealById(db, update.mealId);
  if (!targetMeal) throw new ValidationError('That meal is not available for this day');
  if (targetMeal.day_id !== sourceMeal.day_id) {
    throw new ValidationError('A meal entry can only move within its journal day');
  }

  const result = await db.runAsync(
    'UPDATE meal_items SET meal_id = ?, quantity = ? WHERE id = ?',
    [update.mealId, update.quantity, itemId],
  );
  if (result.changes === 0) throw new ValidationError('Meal entry was not found');
}

export function calculateNutritionTotals(items: Array<Pick<MealItem, 'quantity' | 'food'>>): NutritionTotals {
  const totals = items.reduce(
    (result, item) => ({
      calories: result.calories + item.food.calories_per_serving * item.quantity,
      protein_g: result.protein_g + item.food.protein_g_per_serving * item.quantity,
      carbs_g: result.carbs_g + item.food.carbs_g_per_serving * item.quantity,
      fat_g: result.fat_g + item.food.fat_g_per_serving * item.quantity,
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
  return {
    calories: Math.round(totals.calories),
    protein_g: Math.round(totals.protein_g * 10) / 10,
    carbs_g: Math.round(totals.carbs_g * 10) / 10,
    fat_g: Math.round(totals.fat_g * 10) / 10,
  };
}

export async function getDailyNutritionTotals(
  db: SQLiteDatabase,
  dayId: number,
): Promise<NutritionTotals> {
  assertPositiveInteger(dayId, 'dayId');
  const result = await db.getFirstAsync<{
    calories: number | null;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
  }>(
    `SELECT
       SUM(f.calories_per_serving * mi.quantity) AS calories,
       SUM(f.protein_g_per_serving * mi.quantity) AS protein_g,
       SUM(f.carbs_g_per_serving * mi.quantity) AS carbs_g,
       SUM(f.fat_g_per_serving * mi.quantity) AS fat_g
     FROM meal_items mi
     JOIN foods f ON mi.food_id = f.id
     JOIN meals m ON mi.meal_id = m.id
     WHERE m.day_id = ?`,
    [dayId],
  );
  return {
    calories: Math.round(result?.calories ?? 0),
    protein_g: Math.round((result?.protein_g ?? 0) * 10) / 10,
    carbs_g: Math.round((result?.carbs_g ?? 0) * 10) / 10,
    fat_g: Math.round((result?.fat_g ?? 0) * 10) / 10,
  };
}

export async function getMacroTargets(db: SQLiteDatabase): Promise<NutritionTotals | null> {
  const values = await Promise.all([
    getPreference(db, 'macro_calories'),
    getPreference(db, 'macro_protein'),
    getPreference(db, 'macro_carbs'),
    getPreference(db, 'macro_fat'),
  ]);
  if (values.every((value) => value === null)) return null;
  const [calories, protein_g, carbs_g, fat_g] = values.map((value) => Number(value ?? 0));
  if (![calories, protein_g, carbs_g, fat_g].every(Number.isFinite)) {
    throw new ValidationError('Stored macro targets are invalid');
  }
  return { calories, protein_g, carbs_g, fat_g };
}

export async function setMacroTargets(
  db: SQLiteDatabase,
  targets: NutritionTotals,
): Promise<void> {
  assertNonNegativeNumber(targets.calories, 'calories');
  assertNonNegativeNumber(targets.protein_g, 'protein_g');
  assertNonNegativeNumber(targets.carbs_g, 'carbs_g');
  assertNonNegativeNumber(targets.fat_g, 'fat_g');
  await db.withTransactionAsync(async () => {
    await setPreference(db, 'macro_calories', String(targets.calories));
    await setPreference(db, 'macro_protein', String(targets.protein_g));
    await setPreference(db, 'macro_carbs', String(targets.carbs_g));
    await setPreference(db, 'macro_fat', String(targets.fat_g));
  });
}
