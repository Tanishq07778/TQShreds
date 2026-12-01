import type { SQLiteDatabase } from 'expo-sqlite';

export interface DatabaseIntegrityReport {
  ok: boolean;
  integrity: string;
  foreignKeyViolations: number;
}

/**
 * Ask SQLite to verify page integrity and foreign-key consistency. Used after
 * destructive operations and by the integrity tests; never mutates data.
 */
export async function checkDatabaseIntegrity(
  db: SQLiteDatabase,
): Promise<DatabaseIntegrityReport> {
  const integrityRow = await db.getFirstAsync<{ integrity_check: string }>(
    'PRAGMA integrity_check',
  );
  const violations = await db.getAllAsync<Record<string, unknown>>(
    'PRAGMA foreign_key_check',
  );
  const integrity = integrityRow?.integrity_check ?? 'unknown';
  return {
    ok: integrity === 'ok' && violations.length === 0,
    integrity,
    foreignKeyViolations: violations.length,
  };
}
