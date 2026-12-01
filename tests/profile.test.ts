import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { setPreference } from '../src/lib/data/tracking';
import { migrateDbIfNeeded } from '../src/lib/database';
import {
  DEFAULT_DISPLAY_NAME,
  DISPLAY_NAME_KEY,
  MAX_DISPLAY_NAME_LENGTH,
  displayInitials,
  getDisplayName,
  normalizeDisplayName,
  parseDisplayName,
  setDisplayName,
} from '../src/lib/profile';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function createDatabase(): Promise<TestSQLiteDatabase> {
  const db = new TestSQLiteDatabase();
  await migrateDbIfNeeded(db.asSQLiteDatabase());
  return db;
}

describe('display name validation', () => {
  it('trims and accepts a normal name', () => {
    assert.deepEqual(parseDisplayName('  Tanishq  '), { name: 'Tanishq' });
  });

  it('rejects empty input', () => {
    assert.deepEqual(parseDisplayName(''), { error: 'Enter a display name.' });
    assert.deepEqual(parseDisplayName('   '), { error: 'Enter a display name.' });
  });

  it('rejects names that are too long', () => {
    const tooLong = 'a'.repeat(MAX_DISPLAY_NAME_LENGTH + 1);
    assert.deepEqual(parseDisplayName(tooLong), {
      error: `Keep the name to ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.`,
    });
    const exact = 'b'.repeat(MAX_DISPLAY_NAME_LENGTH);
    assert.deepEqual(parseDisplayName(exact), { name: exact });
  });
});

describe('display name recovery', () => {
  it('falls back to the first-run default', () => {
    assert.equal(normalizeDisplayName(null), DEFAULT_DISPLAY_NAME);
    assert.equal(normalizeDisplayName(undefined), DEFAULT_DISPLAY_NAME);
    assert.equal(normalizeDisplayName('  '), DEFAULT_DISPLAY_NAME);
    assert.equal(normalizeDisplayName('Alex'), 'Alex');
  });
});

describe('avatar initials', () => {
  it('uses up to two initials', () => {
    assert.equal(displayInitials('Tanishq'), 'T');
    assert.equal(displayInitials('Tanishq Rao'), 'TR');
    assert.equal(displayInitials('  alex  stone  '), 'AS');
    assert.equal(displayInitials('one two three'), 'OT');
  });

  it('never returns an empty avatar label', () => {
    assert.equal(displayInitials(''), '?');
    assert.equal(displayInitials('   '), '?');
  });
});

describe('display name persistence', () => {
  it('defaults on first run and survives a simulated restart', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    assert.equal(await getDisplayName(sqlite), DEFAULT_DISPLAY_NAME);

    assert.equal(await setDisplayName(sqlite, '  Tanishq  '), 'Tanishq');
    assert.equal(await getDisplayName(sqlite), 'Tanishq');

    // A second connection to the same data (simulated restart) still reads it.
    const reopened = await createDatabase();
    await setPreference(reopened.asSQLiteDatabase(), DISPLAY_NAME_KEY, 'Tanishq');
    assert.equal(await getDisplayName(reopened.asSQLiteDatabase()), 'Tanishq');

    db.close();
    reopened.close();
  });

  it('rejects empty names and keeps the stored value', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    await setDisplayName(sqlite, 'Alex');
    await assert.rejects(async () => setDisplayName(sqlite, '   '), /Enter a display name/);
    assert.equal(await getDisplayName(sqlite), 'Alex');

    db.close();
  });

  it('recovers a corrupted stored value to the default', async () => {
    const db = await createDatabase();
    const sqlite = db.asSQLiteDatabase();

    await setPreference(sqlite, DISPLAY_NAME_KEY, '   ');
    assert.equal(await getDisplayName(sqlite), DEFAULT_DISPLAY_NAME);

    db.close();
  });
});
