import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildBackupFileName,
  computeBackupChecksum,
  createBackup,
  describeBackupAge,
  deserializeBackup,
  formatBackupTimestamp,
  isBackupDue,
  restoreBackup,
  serializeBackup,
  summarizeBackup,
  type BackupDocument,
} from '../src/lib/backup';
import { migrateDbIfNeeded } from '../src/lib/database';
import { checkDatabaseIntegrity } from '../src/lib/data/integrity';
import { getOrCreateDay } from '../src/lib/data/days';
import { createCustomExercise } from '../src/lib/data/exercises';
import {
  addExerciseToWorkout,
  addWorkoutSet,
  createWorkout,
} from '../src/lib/data/workouts';
import { createCustomFood, getOrCreateMeal, addFoodToMeal } from '../src/lib/data/nutrition';
import { addWaterEntry, upsertNoteForDay } from '../src/lib/data/tracking';
import { TestSQLiteDatabase } from './sqlite-test-db';

async function seedJournal(db: TestSQLiteDatabase, date: string) {
  const sqlite = db.asSQLiteDatabase();
  const dayId = await getOrCreateDay(sqlite, date);
  const exerciseId = await createCustomExercise(sqlite, `Custom ${date}`, 'Chest');
  const workoutId = await createWorkout(sqlite, dayId, `Workout ${date}`);
  const workoutExerciseId = await addExerciseToWorkout(sqlite, workoutId, exerciseId, 0);
  await addWorkoutSet(sqlite, workoutExerciseId, {
    set_number: 1,
    weight_kg: 40,
    reps: 8,
    completed: true,
  });
  await addWaterEntry(sqlite, dayId, 400);
  await upsertNoteForDay(sqlite, dayId, `Note ${date}`);
  return { dayId, workoutId, exerciseId };
}

function cloneBackup(backup: BackupDocument): BackupDocument {
  return JSON.parse(JSON.stringify(backup)) as BackupDocument;
}

function resign(backup: BackupDocument): BackupDocument {
  if (backup.metadata) {
    backup.metadata = { ...backup.metadata, checksum: computeBackupChecksum(backup) };
  }
  return backup;
}

test('backup contains user-created data only and restores it into an empty database', async () => {
  const source = new TestSQLiteDatabase();
  const restored = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(source.asSQLiteDatabase());
    const dayId = await getOrCreateDay(source.asSQLiteDatabase(), '2026-01-03');
    const exerciseId = await createCustomExercise(source.asSQLiteDatabase(), 'Custom Press', 'Chest');
    const workoutId = await createWorkout(source.asSQLiteDatabase(), dayId, 'Test workout');
    await addExerciseToWorkout(source.asSQLiteDatabase(), workoutId, exerciseId, 0);
    const foodId = await createCustomFood(source.asSQLiteDatabase(), {
      name: 'Custom food',
      serving_basis: '1 bowl',
      calories_per_serving: 300,
      protein_g_per_serving: 20,
      carbs_g_per_serving: 30,
      fat_g_per_serving: 10,
      source_type: 'ai_estimated',
      confidence: 0.8,
      notes: 'Accepted local estimate',
    });
    const mealId = await getOrCreateMeal(source.asSQLiteDatabase(), dayId, 'Lunch', 1);
    await addFoodToMeal(source.asSQLiteDatabase(), mealId, foodId, 1);
    await addWaterEntry(source.asSQLiteDatabase(), dayId, 750);
    await upsertNoteForDay(source.asSQLiteDatabase(), dayId, 'Backup me');

    const backup = await createBackup(source.asSQLiteDatabase());
    assert.equal(backup.customExercises.length, 1);
    assert.equal(backup.customFoods.length, 1);
    assert.equal(backup.workoutExercises.length, 1);
    assert.equal(backup.mealItems.length, 1);
    assert.equal(backup.preferences.constructor, Object);
    assert.equal(backup.customExercises.some((exercise) => exercise.name === 'Bench Press'), false);

    const serialized = serializeBackup(backup);
    assert.deepEqual(deserializeBackup(serialized), backup);

    await migrateDbIfNeeded(restored.asSQLiteDatabase());
    await restoreBackup(restored.asSQLiteDatabase(), serialized);
    const restoredRows = await restored.getFirstAsync<{ workouts: number; meals: number; water: number }>(
      `SELECT
         (SELECT COUNT(*) FROM workouts) AS workouts,
         (SELECT COUNT(*) FROM meals) AS meals,
         (SELECT COUNT(*) FROM water_entries) AS water`,
    );
    assert.deepEqual(restoredRows, { workouts: 1, meals: 1, water: 1 });
  } finally {
    source.close();
    restored.close();
  }
});

test('malformed or unsupported backups are rejected', () => {
  assert.throws(() => deserializeBackup('{"formatVersion":99}'), /version is not supported/);
  assert.throws(() => deserializeBackup('not-json'), /valid JSON/);
});

test('backup metadata counts entries and detects tampering', async () => {
  const db = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(db.asSQLiteDatabase());
    const dayId = await getOrCreateDay(db.asSQLiteDatabase(), '2026-05-01');
    await addWaterEntry(db.asSQLiteDatabase(), dayId, 500);

    const backup = await createBackup(db.asSQLiteDatabase(), 'pre_restore');
    assert.equal(backup.metadata?.source, 'pre_restore');
    assert.equal(backup.metadata?.counts.days, 1);
    assert.equal(backup.metadata?.counts.waterEntries, 1);
    assert.equal(backup.metadata?.checksum, computeBackupChecksum(backup));
    assert.equal(summarizeBackup(backup).totalEntries, 1);

    const serialized = serializeBackup(backup);
    assert.deepEqual(deserializeBackup(serialized), backup);

    const tampered = JSON.parse(serialized) as BackupDocument;
    tampered.waterEntries[0].amount_ml = 900;
    assert.throws(
      () => deserializeBackup(JSON.stringify(tampered)),
      /integrity check failed/,
    );
  } finally {
    db.close();
  }
});

test('replace mode swaps a populated journal and preserves bundled data', async () => {
  const source = new TestSQLiteDatabase();
  const target = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(source.asSQLiteDatabase());
    await migrateDbIfNeeded(target.asSQLiteDatabase());
    await seedJournal(source, '2026-03-01');
    const targetSeed = await seedJournal(target, '2026-03-02');
    const builtInsBefore = await target.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM exercises WHERE is_custom = 0',
    );

    const backup = await createBackup(source.asSQLiteDatabase());
    await restoreBackup(target.asSQLiteDatabase(), backup, { mode: 'replace' });

    const dates = await target.getAllAsync<{ date: string }>(
      'SELECT date FROM days ORDER BY date',
    );
    assert.deepEqual(dates.map((row) => row.date), ['2026-03-01']);

    const workouts = await target.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM workouts',
    );
    assert.equal(workouts?.count, 1);

    const oldExercise = await target.getFirstAsync<{ id: number }>(
      'SELECT id FROM exercises WHERE id = ?',
      [targetSeed.exerciseId],
    );
    assert.equal(oldExercise, null);

    const restoredExercise = await target.getFirstAsync<{ id: number }>(
      'SELECT id FROM exercises WHERE name = ? AND is_custom = 1',
      ['Custom 2026-03-01'],
    );
    assert.ok(restoredExercise);

    const builtInsAfter = await target.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM exercises WHERE is_custom = 0',
    );
    assert.equal(builtInsAfter?.count, builtInsBefore?.count);

    const report = await checkDatabaseIntegrity(target.asSQLiteDatabase());
    assert.equal(report.ok, true);
    assert.equal(report.foreignKeyViolations, 0);
  } finally {
    source.close();
    target.close();
  }
});

test('a failed replace restore rolls back to the existing journal', async () => {
  const source = new TestSQLiteDatabase();
  const target = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(source.asSQLiteDatabase());
    await migrateDbIfNeeded(target.asSQLiteDatabase());
    await seedJournal(source, '2026-04-01');
    await seedJournal(target, '2026-04-02');

    const backup = await createBackup(source.asSQLiteDatabase());
    const broken = cloneBackup(backup);
    broken.workoutExercises[0].exercise_key = 'builtin:Missing Exercise';
    broken.workoutExercises[0].exercise_name = 'Missing Exercise';
    resign(broken);

    await assert.rejects(
      restoreBackup(target.asSQLiteDatabase(), broken, { mode: 'replace' }),
      /Bundled exercise is unavailable/,
    );

    const dates = await target.getAllAsync<{ date: string }>(
      'SELECT date FROM days ORDER BY date',
    );
    assert.deepEqual(dates.map((row) => row.date), ['2026-04-02']);
    const water = await target.getFirstAsync<{ total: number }>(
      'SELECT COALESCE(SUM(amount_ml), 0) AS total FROM water_entries',
    );
    assert.equal(water?.total, 400);
    const report = await checkDatabaseIntegrity(target.asSQLiteDatabase());
    assert.equal(report.ok, true);
  } finally {
    source.close();
    target.close();
  }
});

test('structurally invalid backups are rejected before current data is touched', async () => {
  const source = new TestSQLiteDatabase();
  const target = new TestSQLiteDatabase();
  try {
    await migrateDbIfNeeded(source.asSQLiteDatabase());
    await migrateDbIfNeeded(target.asSQLiteDatabase());
    await seedJournal(source, '2026-04-10');
    await seedJournal(target, '2026-04-11');

    const backup = await createBackup(source.asSQLiteDatabase());
    const broken = cloneBackup(backup);
    broken.workouts[0].day_id = 9999;
    resign(broken);

    await assert.rejects(
      restoreBackup(target.asSQLiteDatabase(), broken, { mode: 'replace' }),
      /references a day that is not in the file/,
    );

    const dates = await target.getAllAsync<{ date: string }>(
      'SELECT date FROM days ORDER BY date',
    );
    assert.deepEqual(dates.map((row) => row.date), ['2026-04-11']);
  } finally {
    source.close();
    target.close();
  }
});

test('backup age helpers follow the monthly policy', () => {
  const now = new Date('2026-11-21T12:00:00.000Z');
  assert.equal(isBackupDue(null, now), true);
  assert.equal(isBackupDue('2026-11-01T12:00:00.000Z', now), false);
  assert.equal(isBackupDue('2026-10-01T12:00:00.000Z', now), true);

  assert.equal(describeBackupAge(null, now), 'No backup yet');
  assert.equal(describeBackupAge('2026-11-21T09:00:00.000Z', now), 'Backed up today');
  assert.equal(describeBackupAge('2026-11-20T09:00:00.000Z', now), 'Backed up yesterday');
  assert.equal(describeBackupAge('2026-11-10T09:00:00.000Z', now), 'Backed up 11 days ago');
  assert.match(describeBackupAge('2026-09-01T09:00:00.000Z', now), /^Backup due/);
});

test('backup file names and timestamps are sortable and readable', () => {
  const stamp = new Date(2026, 0, 5, 7, 8, 9);
  assert.equal(
    buildBackupFileName(stamp, 'manual'),
    'tq-shreds-backup-2026-01-05-070809.json',
  );
  assert.equal(
    buildBackupFileName(stamp, 'pre_restore'),
    'tq-shreds-prerestore-2026-01-05-070809.json',
  );
  assert.equal(
    formatBackupTimestamp(new Date(2026, 10, 21, 15, 30).toISOString()),
    'Nov 21, 2026 · 15:30',
  );
});
