import type { SQLiteDatabase } from 'expo-sqlite';

import {
  assertIsoDate,
  assertLimit,
  assertPositiveInteger,
} from './validation';

/**
 * Get or create a day record for the given date (YYYY-MM-DD format).
 * Returns the day ID.
 */
export async function getOrCreateDay(
  db: SQLiteDatabase,
  date: string,
): Promise<number> {
  const normalizedDate = assertIsoDate(date);

  await db.runAsync('INSERT OR IGNORE INTO days (date) VALUES (?)', [normalizedDate]);
  const day = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM days WHERE date = ?',
    [normalizedDate],
  );
  if (!day) {
    throw new Error(`Failed to create day for ${normalizedDate}`);
  }
  return day.id;
}

/**
 * Get the day ID for today's date.
 */
export async function getTodayDayId(db: SQLiteDatabase): Promise<number> {
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  return getOrCreateDay(db, today);
}

/**
 * Get day record by date.
 */
export async function getDayByDate(
  db: SQLiteDatabase,
  date: string,
): Promise<{ id: number; date: string } | null> {
  const normalizedDate = assertIsoDate(date);
  return db.getFirstAsync<{ id: number; date: string }>(
    'SELECT id, date FROM days WHERE date = ?',
    [normalizedDate],
  );
}

/**
 * Get day record by ID.
 */
export async function getDayById(
  db: SQLiteDatabase,
  id: number,
): Promise<{ id: number; date: string } | null> {
  assertPositiveInteger(id, 'id');
  return db.getFirstAsync<{ id: number; date: string }>(
    'SELECT id, date FROM days WHERE id = ?',
    [id],
  );
}

/**
 * Get recent days with data (for calendar/home).
 */
export async function getRecentDays(
  db: SQLiteDatabase,
  limit: number = 30,
): Promise<Array<{ id: number; date: string }>> {
  const boundedLimit = assertLimit(limit);
  return db.getAllAsync<{ id: number; date: string }>(
    'SELECT id, date FROM days ORDER BY date DESC LIMIT ?',
    [boundedLimit],
  );
}

/**
 * Delete a day and its dependent journal data.
 */
export async function deleteDay(db: SQLiteDatabase, id: number): Promise<void> {
  assertPositiveInteger(id, 'id');
  await db.runAsync('DELETE FROM days WHERE id = ?', [id]);
}
