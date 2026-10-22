import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'tq-shreds.db';
export const DATABASE_VERSION = 1;

/**
 * Establishes SQLite defaults and the schema-version boundary.
 * Product tables belong to the stages that introduce their corresponding data.
 */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  const result = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );
  const currentDbVersion = result?.user_version ?? 0;

  if (currentDbVersion > DATABASE_VERSION) {
    throw new Error(
      `Database version ${currentDbVersion} is newer than the app supports`,
    );
  }

  if (currentDbVersion === DATABASE_VERSION) {
    return;
  }

  if (currentDbVersion === 0) {
    await db.execAsync("PRAGMA journal_mode = 'wal';");
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
    return;
  }

  throw new Error(
    `No migration path exists from database version ${currentDbVersion} to ${DATABASE_VERSION}`,
  );
}
