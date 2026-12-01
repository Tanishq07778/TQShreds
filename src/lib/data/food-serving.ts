import { ValidationError } from './validation';

/**
 * Interpretation of a food's stored serving basis for the quantity editor.
 *
 * The catalogue expresses every base serving as text. This module derives an
 * editable canonical unit from that text without ever inventing a conversion:
 * - "Per 100 g raw"        -> 100 g
 * - "Per 1 bowl (200 g)"   -> 200 g, labelled "1 bowl"
 * - "Per 1 cup (240 ml)"   -> 240 ml, labelled "1 cup"
 * - "Per 250 ml"           -> 250 ml
 * - anything unrecognised  -> 1 serving (no conversion)
 */
export type ServingUnit = 'g' | 'ml' | 'serving';

export interface ServingBasisInfo {
  /** Canonical amount of one base serving in `unit` terms. */
  amount: number;
  unit: ServingUnit;
  /** Human label for exactly one base serving, taken from the basis text. */
  label: string;
}

// Custom foods store free text, so the optional "Per " prefix is accepted.
const PARENTHETICAL_PATTERN = /^(?:Per\s+)?(.+?)\s*\((\d+(?:\.\d+)?)\s*(g|ml)\)$/i;
const MEASURE_PATTERN = /^(?:Per\s+)?(\d+(?:\.\d+)?)\s*(g|ml)(?:\s+(raw|cooked|dry))?$/i;

/**
 * Parse a stored serving basis into an editable unit.
 *
 * Strict by design: a basis that does not declare a weight or volume in grams
 * or millilitres falls back to whole servings instead of guessing a conversion.
 */
export function parseServingBasis(servingBasis: string): ServingBasisInfo {
  const normalized = servingBasis.trim();
  if (normalized.length === 0) {
    return { amount: 1, unit: 'serving', label: '1 serving' };
  }

  const parenthetical = PARENTHETICAL_PATTERN.exec(normalized);
  if (parenthetical) {
    const container = parenthetical[1].trim();
    const amount = Number(parenthetical[2]);
    const unit = parenthetical[3].toLowerCase() === 'ml' ? 'ml' : 'g';
    if (Number.isFinite(amount) && amount > 0) {
      return {
        amount,
        unit,
        label: container.length > 0 ? container : `${formatMeasure(amount)} ${unit}`,
      };
    }
  }

  const plain = MEASURE_PATTERN.exec(normalized);
  if (plain) {
    const amount = Number(plain[1]);
    const unit = plain[2].toLowerCase() === 'ml' ? 'ml' : 'g';
    if (Number.isFinite(amount) && amount > 0) {
      return {
        amount,
        unit,
        label: `${formatMeasure(amount)} ${unit}${plain[3] ? ` ${plain[3].toLowerCase()}` : ''}`,
      };
    }
  }

  return { amount: 1, unit: 'serving', label: '1 serving' };
}

/**
 * Sensible increment for the quantity stepper, based on the canonical amount.
 * Grams and millilitres use magnitude buckets; servings step in quarters.
 */
export function getServingStep(info: ServingBasisInfo): number {
  if (info.unit === 'serving') return 0.25;
  const amount = info.amount;
  if (amount >= 200) return 25;
  if (amount >= 100) return 10;
  if (amount >= 50) return 5;
  if (amount >= 10) return 1;
  return 0.5;
}

/** Convert an entered amount in the canonical unit to stored base servings. */
export function amountToQuantity(amount: number, info: ServingBasisInfo): number {
  assertFoodQuantity(amount);
  const quantity = amount / info.amount;
  // Keep the persisted multiplier free of binary floating-point noise.
  return Math.round(quantity * 10000) / 10000;
}

/** Convert stored base servings back to the canonical editable amount. */
export function quantityToAmount(quantity: number, info: ServingBasisInfo): number {
  assertFoodQuantity(quantity);
  return Math.round(quantity * info.amount * 100) / 100;
}

/**
 * Reject quantities that cannot be stored. `meal_items.quantity` is constrained
 * to values greater than zero, so zero and negatives are invalid rather than
 * silently clamped.
 */
export function assertFoodQuantity(value: number, field = 'quantity'): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new ValidationError(`${field} must be greater than zero`);
  }
}

export interface ScaledNutrition {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export type ScalableFood = Pick<
  FoodLike,
  'calories_per_serving' | 'protein_g_per_serving' | 'carbs_g_per_serving' | 'fat_g_per_serving'
>;

interface FoodLike {
  calories_per_serving: number;
  protein_g_per_serving: number;
  carbs_g_per_serving: number;
  fat_g_per_serving: number;
}

/**
 * Scale a food's stored per-serving values by a base-serving quantity.
 *
 * Formula (always computed from the original stored base values):
 *   result = per_serving_value × quantity
 *
 * Values are returned unrounded so repeated edits never accumulate rounding
 * drift; presentation formatting happens in the UI layer.
 */
export function calculateScaledNutrition(
  food: ScalableFood,
  quantity: number,
): ScaledNutrition {
  assertFoodQuantity(quantity);
  return {
    calories: food.calories_per_serving * quantity,
    protein_g: food.protein_g_per_serving * quantity,
    carbs_g: food.carbs_g_per_serving * quantity,
    fat_g: food.fat_g_per_serving * quantity,
  };
}

function formatMeasure(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
