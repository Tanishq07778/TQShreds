import type { SQLiteDatabase } from 'expo-sqlite';

import {
  assertLimit,
  assertPositiveInteger,
  assertPositiveNumber,
  assertText,
  ValidationError,
} from './validation';

export interface WaterEntry {
  id: number;
  day_id: number;
  amount_ml: number;
  created_at: string;
}

export interface BodyweightEntry {
  id: number;
  day_id: number;
  weight_kg: number;
  created_at: string;
  date?: string;
}

export interface Note {
  id: number;
  day_id: number;
  content: string;
  created_at: string;
  updated_at: string;
}

export async function getWaterTotalForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<number> {
  assertPositiveInteger(dayId, 'dayId');
  const result = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(amount_ml) AS total FROM water_entries WHERE day_id = ?',
    [dayId],
  );
  return result?.total ?? 0;
}

export const getDailyWaterTotal = getWaterTotalForDay;
export const getWaterTotalMl = getWaterTotalForDay;

export async function addWaterEntry(
  db: SQLiteDatabase,
  dayId: number,
  amountMl: number,
): Promise<number> {
  assertPositiveInteger(dayId, 'dayId');
  assertPositiveInteger(amountMl, 'amountMl');
  const result = await db.runAsync(
    'INSERT INTO water_entries (day_id, amount_ml) VALUES (?, ?)',
    [dayId, amountMl],
  );
  return result.lastInsertRowId;
}

export async function getWaterEntriesForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<WaterEntry[]> {
  assertPositiveInteger(dayId, 'dayId');
  return db.getAllAsync<WaterEntry>(
    'SELECT * FROM water_entries WHERE day_id = ? ORDER BY created_at, id',
    [dayId],
  );
}

export async function getWaterHistory(
  db: SQLiteDatabase,
  limit = 90,
): Promise<Array<WaterEntry & { date: string }>> {
  const boundedLimit = assertLimit(limit);
  return db.getAllAsync<WaterEntry & { date: string }>(
    `SELECT we.*, d.date
     FROM water_entries we
     JOIN days d ON we.day_id = d.id
     ORDER BY d.date DESC, we.created_at DESC, we.id DESC
     LIMIT ?`,
    [boundedLimit],
  );
}

export async function deleteWaterEntry(db: SQLiteDatabase, entryId: number): Promise<void> {
  assertPositiveInteger(entryId, 'entryId');
  await db.runAsync('DELETE FROM water_entries WHERE id = ?', [entryId]);
}

export async function getLatestBodyweightForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<BodyweightEntry | null> {
  assertPositiveInteger(dayId, 'dayId');
  return db.getFirstAsync<BodyweightEntry>(
    'SELECT * FROM bodyweight_entries WHERE day_id = ? ORDER BY created_at DESC, id DESC LIMIT 1',
    [dayId],
  );
}

export async function getBodyweightEntriesForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<BodyweightEntry[]> {
  assertPositiveInteger(dayId, 'dayId');
  return db.getAllAsync<BodyweightEntry>(
    'SELECT * FROM bodyweight_entries WHERE day_id = ? ORDER BY created_at DESC, id DESC',
    [dayId],
  );
}

export async function addBodyweightEntry(
  db: SQLiteDatabase,
  dayId: number,
  weightKg: number,
): Promise<number> {
  assertPositiveInteger(dayId, 'dayId');
  assertPositiveNumber(weightKg, 'weightKg');
  const result = await db.runAsync(
    'INSERT INTO bodyweight_entries (day_id, weight_kg) VALUES (?, ?)',
    [dayId, weightKg],
  );
  return result.lastInsertRowId;
}

export async function getBodyweightHistory(
  db: SQLiteDatabase,
  limit = 90,
): Promise<BodyweightEntry[]> {
  const boundedLimit = assertLimit(limit);
  return db.getAllAsync<BodyweightEntry>(
    `SELECT be.*, d.date
     FROM bodyweight_entries be
     JOIN days d ON be.day_id = d.id
     ORDER BY d.date DESC, be.created_at DESC, be.id DESC
     LIMIT ?`,
    [boundedLimit],
  );
}

export async function deleteBodyweightEntry(
  db: SQLiteDatabase,
  entryId: number,
): Promise<void> {
  assertPositiveInteger(entryId, 'entryId');
  await db.runAsync('DELETE FROM bodyweight_entries WHERE id = ?', [entryId]);
}

export async function getNoteForDay(
  db: SQLiteDatabase,
  dayId: number,
): Promise<Note | null> {
  assertPositiveInteger(dayId, 'dayId');
  return db.getFirstAsync<Note>('SELECT * FROM notes WHERE day_id = ?', [dayId]);
}

export async function upsertNoteForDay(
  db: SQLiteDatabase,
  dayId: number,
  content: string,
): Promise<number | null> {
  assertPositiveInteger(dayId, 'dayId');
  const normalizedContent = content.trim();
  if (normalizedContent.length > 4000) {
    throw new ValidationError('content must be at most 4000 characters');
  }
  if (normalizedContent.length === 0) {
    await db.runAsync('DELETE FROM notes WHERE day_id = ?', [dayId]);
    return null;
  }

  const existing = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM notes WHERE day_id = ?',
    [dayId],
  );
  if (existing) {
    await db.runAsync(
      "UPDATE notes SET content = ?, updated_at = datetime('now') WHERE id = ?",
      [normalizedContent, existing.id],
    );
    return existing.id;
  }

  const result = await db.runAsync(
    'INSERT INTO notes (day_id, content) VALUES (?, ?)',
    [dayId, normalizedContent],
  );
  return result.lastInsertRowId;
}

export async function getPreference(
  db: SQLiteDatabase,
  key: string,
): Promise<string | null> {
  const normalizedKey = assertText(key, 'key', 100);
  const result = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_preferences WHERE key = ?',
    [normalizedKey],
  );
  return result?.value ?? null;
}

export async function setPreference(
  db: SQLiteDatabase,
  key: string,
  value: string,
): Promise<void> {
  const normalizedKey = assertText(key, 'key', 100);
  if (value.length > 2000) throw new ValidationError('value is too long');
  await db.runAsync(
    `INSERT INTO app_preferences (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [normalizedKey, value],
  );
}

export async function getWaterTarget(db: SQLiteDatabase): Promise<number> {
  const value = await getPreference(db, 'water_target_ml');
  if (value === null) return 2500;
  const target = Number(value);
  assertPositiveInteger(target, 'water_target_ml');
  return target;
}

export async function setWaterTarget(
  db: SQLiteDatabase,
  targetMl: number,
): Promise<void> {
  assertPositiveInteger(targetMl, 'targetMl');
  await setPreference(db, 'water_target_ml', String(targetMl));
}

export interface UnitPreferences {
  weight: 'kg' | 'lb';
  distance: 'km' | 'mi';
  volume: 'ml' | 'oz';
}

export async function getUnitPreferences(db: SQLiteDatabase): Promise<UnitPreferences> {
  const [weight, distance, volume] = await Promise.all([
    getPreference(db, 'unit_weight'),
    getPreference(db, 'unit_distance'),
    getPreference(db, 'unit_volume'),
  ]);
  if (weight != null && weight !== 'kg' && weight !== 'lb') {
    throw new ValidationError('Stored weight unit is invalid');
  }
  if (distance != null && distance !== 'km' && distance !== 'mi') {
    throw new ValidationError('Stored distance unit is invalid');
  }
  if (volume != null && volume !== 'ml' && volume !== 'oz') {
    throw new ValidationError('Stored volume unit is invalid');
  }
  return {
    weight: (weight as UnitPreferences['weight'] | null) ?? 'kg',
    distance: (distance as UnitPreferences['distance'] | null) ?? 'km',
    volume: (volume as UnitPreferences['volume'] | null) ?? 'ml',
  };
}

export async function setUnitPreferences(
  db: SQLiteDatabase,
  prefs: Partial<UnitPreferences>,
): Promise<void> {
  if (prefs.weight) {
    if (prefs.weight !== 'kg' && prefs.weight !== 'lb') {
      throw new ValidationError('weight unit is invalid');
    }
    await setPreference(db, 'unit_weight', prefs.weight);
  }
  if (prefs.distance) {
    if (prefs.distance !== 'km' && prefs.distance !== 'mi') {
      throw new ValidationError('distance unit is invalid');
    }
    await setPreference(db, 'unit_distance', prefs.distance);
  }
  if (prefs.volume) {
    if (prefs.volume !== 'ml' && prefs.volume !== 'oz') {
      throw new ValidationError('volume unit is invalid');
    }
    await setPreference(db, 'unit_volume', prefs.volume);
  }
}
