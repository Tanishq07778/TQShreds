import test from 'node:test';
import assert from 'node:assert/strict';

import { DATABASE_VERSION, migrateDbIfNeeded } from '../src/lib/database';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function tableNames(db: TestSQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  return rows.map((row) => row.name);
}

test('fresh database creates the complete current schema and seeds exercises', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());

    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    assert.equal(version?.user_version, DATABASE_VERSION);
    assert.deepEqual(await tableNames(db), [
      'app_preferences',
      'bodyweight_entries',
      'days',
      'exercises',
      'foods',
      'meal_items',
      'meals',
      'notes',
      'water_entries',
      'workout_exercises',
      'workout_sets',
      'workout_template_exercises',
      'workout_templates',
      'workouts',
    ]);
    const builtIns = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM exercises WHERE is_custom = 0',
    );
    assert.ok((builtIns?.count ?? 0) > 0);
  } finally {
    db.close();
  }
});

test('initialization is idempotent and repairs supported partial versions', async () => {
  for (const oldVersion of [1, 2]) {
    const db = new TestSQLiteDatabase();
    try {
      if (oldVersion === 2) {
        await db.execAsync(`
          CREATE TABLE days (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          );
        `);
      }
      await db.execAsync(`PRAGMA user_version = ${oldVersion}`);
      if (oldVersion === 2) {
        await db.runAsync('INSERT INTO days (date) VALUES (?)', ['2026-01-01']);
      }

      await migrateDbIfNeeded(db.asSQLiteDatabase());
      await migrateDbIfNeeded(db.asSQLiteDatabase());

      const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      const preserved = await db.getFirstAsync<{ date: string }>(
        'SELECT date FROM days WHERE date = ?',
        ['2026-01-01'],
      );
      assert.equal(version?.user_version, DATABASE_VERSION);
      if (oldVersion === 2) assert.equal(preserved?.date, '2026-01-01');
      assert.ok((await tableNames(db)).includes('workout_sets'));
    } finally {
      db.close();
    }
  }
});

test('newer unsupported database versions are rejected before schema use', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION + 1}`);
    await assert.rejects(
      migrateDbIfNeeded(db.asSQLiteDatabase()),
      /newer than the app supports/,
    );
    assert.deepEqual(await tableNames(db), []);
  } finally {
    db.close();
  }
});
