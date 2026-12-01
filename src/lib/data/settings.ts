import type { SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_NAME, DATABASE_VERSION } from '../database';
import {
  DEFAULT_MACRO_TARGETS,
  DEFAULT_WATER_TARGET_ML,
  parseStoredBoolean,
  type ReminderKind,
  type ReminderPreferences,
} from '../settings';
import type { BodyweightUnit } from '../units';
import {
  parseThemeMode,
  type ThemeMode,
} from '../../constants/theme';
import {
  getMacroTargets,
  setMacroTargets,
  type NutritionTotals,
} from './nutrition';
import { getPreference, getWaterTarget, setPreference, setWaterTarget } from './tracking';
import { ValidationError } from './validation';

export const BODYWEIGHT_UNIT_KEY = 'unit_bodyweight';
export const THEME_MODE_KEY = 'theme_mode';

export const REMINDER_KEYS: Record<ReminderKind, string> = {
  water: 'reminder_water_enabled',
  food: 'reminder_food_enabled',
  workout: 'reminder_workout_enabled',
};

/** Read the bodyweight display unit, recovering invalid stored values to kg. */
export async function getBodyweightUnit(db: SQLiteDatabase): Promise<BodyweightUnit> {
  const value = await getPreference(db, BODYWEIGHT_UNIT_KEY);
  return value === 'lb' ? 'lb' : 'kg';
}

export async function setBodyweightUnit(
  db: SQLiteDatabase,
  unit: BodyweightUnit,
): Promise<void> {
  if (unit !== 'kg' && unit !== 'lb') {
    throw new ValidationError('bodyweight unit is invalid');
  }
  await setPreference(db, BODYWEIGHT_UNIT_KEY, unit);
}

/** Read the persisted theme choice, recovering invalid values to system. */
export async function getThemeMode(db: SQLiteDatabase): Promise<ThemeMode> {
  const value = await getPreference(db, THEME_MODE_KEY);
  return parseThemeMode(value);
}

export async function setThemeMode(db: SQLiteDatabase, mode: ThemeMode): Promise<void> {
  if (mode !== 'light' && mode !== 'dark' && mode !== 'system') {
    throw new ValidationError('theme mode is invalid');
  }
  await setPreference(db, THEME_MODE_KEY, mode);
}

/** Read reminder switches independently. Invalid values fall back to off. */
export async function getReminderPreferences(
  db: SQLiteDatabase,
): Promise<ReminderPreferences> {
  const [water, food, workout] = await Promise.all([
    getPreference(db, REMINDER_KEYS.water),
    getPreference(db, REMINDER_KEYS.food),
    getPreference(db, REMINDER_KEYS.workout),
  ]);
  return {
    water: parseStoredBoolean(water),
    food: parseStoredBoolean(food),
    workout: parseStoredBoolean(workout),
  };
}

export async function setReminderEnabled(
  db: SQLiteDatabase,
  kind: ReminderKind,
  enabled: boolean,
): Promise<void> {
  const key = REMINDER_KEYS[kind];
  if (!key) throw new ValidationError('unknown reminder type');
  await setPreference(db, key, enabled ? 'true' : 'false');
}

/**
 * Read the water target for Settings. Invalid stored values recover to the
 * application default; genuine database failures still surface.
 */
export async function getSettingsWaterTarget(db: SQLiteDatabase): Promise<number> {
  try {
    return await getWaterTarget(db);
  } catch (error) {
    if (error instanceof ValidationError) return DEFAULT_WATER_TARGET_ML;
    throw error;
  }
}

export async function setSettingsWaterTarget(
  db: SQLiteDatabase,
  targetMl: number,
): Promise<void> {
  await setWaterTarget(db, targetMl);
}

/**
 * Read macro targets for Settings. Missing targets use the defaults; invalid
 * stored targets recover to the defaults instead of breaking the screen.
 */
export async function getSettingsMacroTargets(
  db: SQLiteDatabase,
): Promise<NutritionTotals> {
  try {
    const targets = await getMacroTargets(db);
    return targets ?? DEFAULT_MACRO_TARGETS;
  } catch (error) {
    if (error instanceof ValidationError) return DEFAULT_MACRO_TARGETS;
    throw error;
  }
}

export async function setSettingsMacroTargets(
  db: SQLiteDatabase,
  targets: NutritionTotals,
): Promise<void> {
  await setMacroTargets(db, targets);
}

export interface StorageInfo {
  databaseName: string;
  schemaVersion: number;
  pageCount: number;
  pageSize: number;
  sizeBytes: number;
}

/** Report the real SQLite file footprint using SQLite's own page counters. */
export async function getStorageInfo(db: SQLiteDatabase): Promise<StorageInfo> {
  const [pageCountRow, pageSizeRow] = await Promise.all([
    db.getFirstAsync<{ page_count: number }>('PRAGMA page_count'),
    db.getFirstAsync<{ page_size: number }>('PRAGMA page_size'),
  ]);

  const pageCount = Number(pageCountRow?.page_count ?? 0);
  const pageSize = Number(pageSizeRow?.page_size ?? 0);
  const safePageCount = Number.isFinite(pageCount) && pageCount > 0 ? pageCount : 0;
  const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 0;

  return {
    databaseName: DATABASE_NAME,
    schemaVersion: DATABASE_VERSION,
    pageCount: safePageCount,
    pageSize: safePageSize,
    sizeBytes: safePageCount * safePageSize,
  };
}
