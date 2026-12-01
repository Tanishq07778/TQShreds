import type { SQLiteDatabase } from 'expo-sqlite';

import { getPreference, setPreference } from './tracking';
import { ValidationError } from './validation';

export const LAST_BACKUP_AT_KEY = 'backup_last_completed_at';

/**
 * Read the completion time of the newest successful backup. A malformed stored
 * value is treated as "never backed up" instead of breaking Settings.
 */
export async function getLastBackupAt(db: SQLiteDatabase): Promise<string | null> {
  const value = await getPreference(db, LAST_BACKUP_AT_KEY);
  if (!value) return null;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

export async function setLastBackupAt(db: SQLiteDatabase, isoTimestamp: string): Promise<void> {
  if (typeof isoTimestamp !== 'string' || Number.isNaN(Date.parse(isoTimestamp))) {
    throw new ValidationError('backup timestamp is invalid');
  }
  await setPreference(db, LAST_BACKUP_AT_KEY, isoTimestamp);
}
