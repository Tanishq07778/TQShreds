import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

type BindParams = unknown[] | Record<string, unknown> | undefined;

export class TestSQLiteDatabase {
  readonly sqlite: DatabaseSync;

  constructor(filename = ':memory:') {
    this.sqlite = new DatabaseSync(filename);
  }

  async execAsync(source: string): Promise<void> {
    this.sqlite.exec(source);
  }

  async getFirstAsync<T>(source: string, params?: BindParams): Promise<T | null> {
    const row = this.sqlite.prepare(source).get(...(this.normalize(params) as any[]));
    return row == null ? null : (Object.fromEntries(Object.entries(row)) as T);
  }

  async getAllAsync<T>(source: string, params?: BindParams): Promise<T[]> {
    return this.sqlite
      .prepare(source)
      .all(...(this.normalize(params) as any[]))
      .map((row) => Object.fromEntries(Object.entries(row)) as T);
  }

  async runAsync(
    source: string,
    params?: BindParams,
  ): Promise<{ changes: number; lastInsertRowId: number }> {
    const result = this.sqlite.prepare(source).run(...(this.normalize(params) as any[]));
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.sqlite.exec('BEGIN');
    try {
      await task();
      this.sqlite.exec('COMMIT');
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  async withExclusiveTransactionAsync(
    task: (txn: SQLiteDatabase) => Promise<void>,
  ): Promise<void> {
    this.sqlite.exec('BEGIN IMMEDIATE');
    try {
      await task(this.asSQLiteDatabase());
      this.sqlite.exec('COMMIT');
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  close(): void {
    this.sqlite.close();
  }

  asSQLiteDatabase(): SQLiteDatabase {
    return this as unknown as SQLiteDatabase;
  }

  private normalize(params: BindParams): unknown[] {
    if (params === undefined) return [];
    if (Array.isArray(params)) return params;
    return [params];
  }
}
