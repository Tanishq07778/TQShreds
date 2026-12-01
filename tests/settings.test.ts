import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDbIfNeeded } from '../src/lib/database';
import type { ThemeMode } from '../src/constants/theme';
import {
  getBodyweightUnit,
  getReminderPreferences,
  getSettingsMacroTargets,
  getSettingsWaterTarget,
  getStorageInfo,
  getThemeMode,
  setBodyweightUnit,
  setReminderEnabled,
  setSettingsMacroTargets,
  setSettingsWaterTarget,
  setThemeMode,
  THEME_MODE_KEY,
} from '../src/lib/data/settings';
import { setPreference } from '../src/lib/data/tracking';
import {
  DEFAULT_MACRO_TARGETS,
  DEFAULT_REMINDER_PREFERENCES,
  DEFAULT_WATER_TARGET_ML,
  formatBytes,
  parseMacroTargetsInput,
  parseStoredBoolean,
  parseWaterTargetInput,
} from '../src/lib/settings';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function createDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

describe('settings defaults and safe reads', () => {
  it('returns safe defaults when preferences are missing', async () => {
    const db = await createDatabase();

    assert.deepEqual(await getReminderPreferences(db.asSQLiteDatabase()), {
      ...DEFAULT_REMINDER_PREFERENCES,
    });
    assert.equal(await getBodyweightUnit(db.asSQLiteDatabase()), 'kg');
    assert.equal(
      await getSettingsWaterTarget(db.asSQLiteDatabase()),
      DEFAULT_WATER_TARGET_ML,
    );
    assert.deepEqual(
      await getSettingsMacroTargets(db.asSQLiteDatabase()),
      DEFAULT_MACRO_TARGETS,
    );

    db.close();
  });

  it('reports real SQLite storage counters', async () => {
    const db = await createDatabase();
    const info = await getStorageInfo(db.asSQLiteDatabase());

    assert.equal(info.databaseName, 'tq-shreds.db');
    assert.equal(info.schemaVersion, 3);
    assert.ok(info.pageCount > 0);
    assert.ok(info.pageSize > 0);
    assert.equal(info.sizeBytes, info.pageCount * info.pageSize);

    db.close();
  });

  it('recovers invalid stored preferences without throwing', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    await setPreference(sqlite, 'unit_bodyweight', 'stone');
    await setPreference(sqlite, 'water_target_ml', 'not-a-number');
    await setPreference(sqlite, 'macro_calories', 'oops');
    await setPreference(sqlite, 'reminder_water_enabled', 'maybe');

    assert.equal(await getBodyweightUnit(sqlite), 'kg');
    assert.equal(await getSettingsWaterTarget(sqlite), DEFAULT_WATER_TARGET_ML);
    assert.deepEqual(await getSettingsMacroTargets(sqlite), DEFAULT_MACRO_TARGETS);
    assert.deepEqual(await getReminderPreferences(sqlite), {
      ...DEFAULT_REMINDER_PREFERENCES,
    });

    db.close();
  });
});

describe('settings persistence', () => {
  it('persists the bodyweight unit independently of other preferences', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    await setBodyweightUnit(sqlite, 'lb');
    await setSettingsWaterTarget(sqlite, 3000);
    await setSettingsMacroTargets(sqlite, {
      calories: 2800,
      protein_g: 170,
      carbs_g: 260,
      fat_g: 90,
    });

    assert.equal(await getBodyweightUnit(sqlite), 'lb');
    assert.equal(await getSettingsWaterTarget(sqlite), 3000);
    assert.deepEqual(await getSettingsMacroTargets(sqlite), {
      calories: 2800,
      protein_g: 170,
      carbs_g: 260,
      fat_g: 90,
    });

    await setBodyweightUnit(sqlite, 'kg');
    assert.equal(await getBodyweightUnit(sqlite), 'kg');
    assert.equal(await getSettingsWaterTarget(sqlite), 3000);

    db.close();
  });

  it('persists the theme mode across a simulated restart', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    // Missing preference means the app follows Android appearance.
    assert.equal(await getThemeMode(sqlite), 'system');

    await setThemeMode(sqlite, 'dark');
    assert.equal(await getThemeMode(sqlite), 'dark');

    await setThemeMode(sqlite, 'light');
    assert.equal(await getThemeMode(sqlite), 'light');

    await setThemeMode(sqlite, 'system');
    assert.equal(await getThemeMode(sqlite), 'system');

    db.close();
  });

  it('recovers a corrupted stored theme mode to system', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    await setPreference(sqlite, THEME_MODE_KEY, 'midnight');
    assert.equal(await getThemeMode(sqlite), 'system');

    await assert.rejects(
      async () => {
        await setThemeMode(sqlite, 'sepia' as ThemeMode);
      },
      /theme mode is invalid/,
    );

    db.close();
  });

  it('updates reminder switches independently', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    await setReminderEnabled(sqlite, 'water', true);
    assert.deepEqual(await getReminderPreferences(sqlite), {
      water: true,
      food: false,
      workout: false,
    });

    await setReminderEnabled(sqlite, 'food', true);
    assert.deepEqual(await getReminderPreferences(sqlite), {
      water: true,
      food: true,
      workout: false,
    });

    await setReminderEnabled(sqlite, 'water', false);
    assert.deepEqual(await getReminderPreferences(sqlite), {
      water: false,
      food: true,
      workout: false,
    });

    db.close();
  });

  it('loads previously stored preferences as if after a restart', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    await setBodyweightUnit(sqlite, 'lb');
    await setReminderEnabled(sqlite, 'workout', true);
    await setSettingsWaterTarget(sqlite, 4200);

    // A second read simulates a cold restart reading the same database.
    assert.equal(await getBodyweightUnit(sqlite), 'lb');
    assert.deepEqual(await getReminderPreferences(sqlite), {
      water: false,
      food: false,
      workout: true,
    });
    assert.equal(await getSettingsWaterTarget(sqlite), 4200);

    db.close();
  });
});

describe('settings input validation and formatting', () => {
  it('parses and bounds stored booleans', () => {
    assert.equal(parseStoredBoolean('true'), true);
    assert.equal(parseStoredBoolean('false'), false);
    assert.equal(parseStoredBoolean('1'), false);
    assert.equal(parseStoredBoolean(null), false);
  });

  it('validates the water target input', () => {
    assert.deepEqual(parseWaterTargetInput('2500'), { value: 2500 });
    assert.ok('error' in parseWaterTargetInput(''));
    assert.ok('error' in parseWaterTargetInput('abc'));
    assert.ok('error' in parseWaterTargetInput('2500.5'));
    assert.ok('error' in parseWaterTargetInput('99'));
    assert.ok('error' in parseWaterTargetInput('10001'));
  });

  it('validates macro target drafts as one group', () => {
    const valid = parseMacroTargetsInput({
      calories: '2500',
      protein: '150',
      carbs: '250',
      fat: '80',
    });
    assert.ok(!('error' in valid));
    assert.deepEqual(valid.targets, DEFAULT_MACRO_TARGETS);

    const invalid = parseMacroTargetsInput({
      calories: '2500',
      protein: '-1',
      carbs: '250',
      fat: '80',
    });
    assert.ok('error' in invalid);
  });

  it('formats byte counts readably', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1024), '1 KB');
    assert.equal(formatBytes(1536), '1.5 KB');
    assert.equal(formatBytes(2 * 1024 * 1024), '2 MB');
  });
});
