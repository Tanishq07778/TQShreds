import type { NutritionTotals } from './data/nutrition';
import { formatNumber } from './format';

/** Existing application defaults, kept here so Settings can recover safely. */
export const DEFAULT_WATER_TARGET_ML = 2500;
export const DEFAULT_MACRO_TARGETS: NutritionTotals = {
  calories: 2500,
  protein_g: 150,
  carbs_g: 250,
  fat_g: 80,
};

export type ReminderKind = 'water' | 'food' | 'workout';

export type ReminderPreferences = Record<ReminderKind, boolean>;

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  water: false,
  food: false,
  workout: false,
};

/** Stored booleans are written as the strings 'true' and 'false'. */
export function parseStoredBoolean(value: string | null): boolean {
  return value === 'true';
}

export interface MacroTargetDrafts {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}

export interface NumericInputValue {
  value: number;
}

export interface NumericInputError {
  error: string;
}

export function parseWaterTargetInput(
  raw: string,
): NumericInputValue | NumericInputError {
  const trimmed = raw.trim();
  if (trimmed === '') return { error: 'Enter a daily water target.' };

  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { error: 'Enter a number for the water target.' };
  }
  if (!Number.isInteger(value) || value < 100 || value > 10000) {
    return { error: 'Use a whole number between 100 and 10,000 ml.' };
  }
  return { value };
}

function parseMacroValue(
  raw: string,
  label: string,
  maximum: number,
): NumericInputValue | NumericInputError {
  const trimmed = raw.trim();
  if (trimmed === '') return { error: `Enter ${label}.` };

  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { error: `Enter a number for ${label}.` };
  }
  if (value < 0 || value > maximum) {
    return { error: `${label} must be between 0 and ${maximum}.` };
  }
  return { value: Math.round(value * 10) / 10 };
}

export function parseMacroTargetsInput(
  drafts: MacroTargetDrafts,
): NumericInputValue & { targets: NutritionTotals } | NumericInputError {
  const calories = parseMacroValue(drafts.calories, 'calories', 20000);
  if ('error' in calories) return calories;
  const protein = parseMacroValue(drafts.protein, 'protein', 2000);
  if ('error' in protein) return protein;
  const carbs = parseMacroValue(drafts.carbs, 'carbs', 2000);
  if ('error' in carbs) return carbs;
  const fat = parseMacroValue(drafts.fat, 'fat', 2000);
  if ('error' in fat) return fat;

  return {
    value: calories.value,
    targets: {
      calories: calories.value,
      protein_g: protein.value,
      carbs_g: carbs.value,
      fat_g: fat.value,
    },
  };
}

/** Format a byte count for the local storage summary. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown';
  if (bytes < 1024) return `${Math.round(bytes)} B`;

  const units = ['KB', 'MB', 'GB'] as const;
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${formatNumber(Math.round(value * 10) / 10)} ${units[index]}`;
}
