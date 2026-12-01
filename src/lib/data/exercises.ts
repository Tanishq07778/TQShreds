import type { SQLiteDatabase } from 'expo-sqlite';

import {
  assertLimit,
  assertPositiveInteger,
  assertText,
  ValidationError,
} from './validation';

/**
 * Exercise library data access.
 */

export interface Exercise {
  id: number;
  name: string;
  category: string;
  is_custom: number;
  created_at: string;
}

/**
 * Supported muscle-group categories. The list keeps every category already
 * used by built-in rows (Arms, Legs) and adds the requested sub-groups so a
 * custom exercise can always describe its target area.
 */
export const EXERCISE_CATEGORIES = [
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Biceps',
  'Triceps',
  'Legs',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Core',
  'Full Body',
  'Cardio',
] as const;

export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

/** Cardio exercises are the only rows logged with duration/distance sets. */
const CARDIO_CATEGORY: ExerciseCategory = 'Cardio';

export function assertExerciseCategory(value: string): ExerciseCategory {
  const normalized = value.trim();
  if (!EXERCISE_CATEGORIES.includes(normalized as ExerciseCategory)) {
    throw new ValidationError(
      `category must be one of: ${EXERCISE_CATEGORIES.join(', ')}`,
    );
  }
  return normalized as ExerciseCategory;
}

export function isCardioExerciseCategory(category: string): boolean {
  return category.trim() === CARDIO_CATEGORY;
}

/**
 * Reject an exercise name that already exists, case-insensitively. Built-in
 * names count as taken so users cannot shadow the catalogue.
 */
export async function assertExerciseNameAvailable(
  db: SQLiteDatabase,
  name: string,
  excludeId?: number,
): Promise<void> {
  const normalizedName = assertText(name, 'name', 120);
  const existing =
    excludeId === undefined
      ? await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM exercises WHERE LOWER(name) = LOWER(?) LIMIT 1',
          [normalizedName],
        )
      : await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM exercises WHERE LOWER(name) = LOWER(?) AND id <> ? LIMIT 1',
          [normalizedName, excludeId],
        );
  if (existing) {
    throw new ValidationError('An exercise with this name already exists');
  }
}

/**
 * Get all exercises, optionally filtered by category.
 */
export async function getExercises(
  db: SQLiteDatabase,
  category?: string,
): Promise<Exercise[]> {
  const normalizedCategory = category?.trim();
  if (normalizedCategory === '') return getExercises(db);

  if (normalizedCategory) {
    return db.getAllAsync<Exercise>(
      'SELECT * FROM exercises WHERE category = ? ORDER BY name',
      [normalizedCategory],
    );
  }
  return db.getAllAsync<Exercise>(
    'SELECT * FROM exercises ORDER BY category, name',
  );
}

/**
 * Search exercises by name.
 */
export async function searchExercises(
  db: SQLiteDatabase,
  query: string,
  limit: number = 20,
): Promise<Exercise[]> {
  const normalizedQuery = query.trim().toLowerCase();
  const boundedLimit = assertLimit(limit);
  if (!normalizedQuery) return [];

  const sanitized = `%${normalizedQuery}%`;
  return db.getAllAsync<Exercise>(
    `SELECT * FROM exercises
     WHERE LOWER(name) LIKE ?
     ORDER BY
       CASE WHEN is_custom = 0 THEN 0 ELSE 1 END,
       name
     LIMIT ?`,
    [sanitized, boundedLimit],
  );
}

/**
 * Get exercise by ID.
 */
export async function getExerciseById(
  db: SQLiteDatabase,
  exerciseId: number,
): Promise<Exercise | null> {
  assertPositiveInteger(exerciseId, 'exerciseId');
  return db.getFirstAsync<Exercise>('SELECT * FROM exercises WHERE id = ?', [exerciseId]);
}

/**
 * Create a custom exercise.
 */
export async function createCustomExercise(
  db: SQLiteDatabase,
  name: string,
  category: string,
): Promise<number> {
  const normalizedName = assertText(name, 'name', 120);
  const normalizedCategory = assertExerciseCategory(category);
  await assertExerciseNameAvailable(db, normalizedName);
  const result = await db.runAsync(
    'INSERT INTO exercises (name, category, is_custom) VALUES (?, ?, 1)',
    [normalizedName, normalizedCategory],
  );
  return result.lastInsertRowId;
}

/**
 * Update a custom exercise. Built-in exercises are immutable.
 */
export async function updateCustomExercise(
  db: SQLiteDatabase,
  exerciseId: number,
  name: string,
  category: string,
): Promise<void> {
  assertPositiveInteger(exerciseId, 'exerciseId');
  const normalizedName = assertText(name, 'name', 120);
  const normalizedCategory = assertExerciseCategory(category);

  const existing = await db.getFirstAsync<{ is_custom: number }>(
    'SELECT is_custom FROM exercises WHERE id = ?',
    [exerciseId],
  );
  if (!existing || existing.is_custom !== 1) {
    throw new ValidationError('Custom exercise was not found');
  }

  await assertExerciseNameAvailable(db, normalizedName, exerciseId);
  const result = await db.runAsync(
    'UPDATE exercises SET name = ?, category = ? WHERE id = ? AND is_custom = 1',
    [normalizedName, normalizedCategory, exerciseId],
  );
  if (result.changes === 0) {
    throw new ValidationError('Custom exercise was not found');
  }
}

/**
 * Delete a custom exercise when it is not referenced by a workout or template.
 */
export async function deleteCustomExercise(
  db: SQLiteDatabase,
  exerciseId: number,
): Promise<void> {
  assertPositiveInteger(exerciseId, 'exerciseId');
  const result = await db.runAsync(
    'DELETE FROM exercises WHERE id = ? AND is_custom = 1',
    [exerciseId],
  );
  if (result.changes === 0) {
    throw new ValidationError('Custom exercise was not found');
  }
}

/**
 * Seed built-in exercises (run once on first launch).
 */
export async function seedBuiltInExercises(db: SQLiteDatabase): Promise<void> {
  const exercises = [
    // Chest
    { name: 'Bench Press', category: 'Chest' },
    { name: 'Incline Bench Press', category: 'Chest' },
    { name: 'Decline Bench Press', category: 'Chest' },
    { name: 'Dumbbell Bench Press', category: 'Chest' },
    { name: 'Incline Dumbbell Press', category: 'Chest' },
    { name: 'Dumbbell Flyes', category: 'Chest' },
    { name: 'Push-ups', category: 'Chest' },
    { name: 'Dips (Chest)', category: 'Chest' },
    { name: 'Cable Flyes', category: 'Chest' },
    { name: 'Machine Chest Press', category: 'Chest' },

    // Back
    { name: 'Deadlift', category: 'Back' },
    { name: 'Pull-ups', category: 'Back' },
    { name: 'Chin-ups', category: 'Back' },
    { name: 'Barbell Row', category: 'Back' },
    { name: 'Dumbbell Row', category: 'Back' },
    { name: 'T-Bar Row', category: 'Back' },
    { name: 'Seated Cable Row', category: 'Back' },
    { name: 'Lat Pulldown', category: 'Back' },
    { name: 'Face Pulls', category: 'Back' },
    { name: 'Hyperextensions', category: 'Back' },

    // Shoulders
    { name: 'Overhead Press', category: 'Shoulders' },
    { name: 'Dumbbell Shoulder Press', category: 'Shoulders' },
    { name: 'Lateral Raises', category: 'Shoulders' },
    { name: 'Front Raises', category: 'Shoulders' },
    { name: 'Rear Delt Flyes', category: 'Shoulders' },
    { name: 'Arnold Press', category: 'Shoulders' },
    { name: 'Upright Rows', category: 'Shoulders' },
    { name: 'Pike Push-ups', category: 'Shoulders' },

    // Arms
    { name: 'Barbell Curl', category: 'Arms' },
    { name: 'Dumbbell Curl', category: 'Arms' },
    { name: 'Hammer Curl', category: 'Arms' },
    { name: 'Preacher Curl', category: 'Arms' },
    { name: 'Tricep Pushdown', category: 'Arms' },
    { name: 'Overhead Tricep Extension', category: 'Arms' },
    { name: 'Skull Crushers', category: 'Arms' },
    { name: 'Dips (Triceps)', category: 'Arms' },
    { name: 'Close-Grip Bench Press', category: 'Arms' },

    // Legs
    { name: 'Squat', category: 'Legs' },
    { name: 'Front Squat', category: 'Legs' },
    { name: 'Leg Press', category: 'Legs' },
    { name: 'Romanian Deadlift', category: 'Legs' },
    { name: 'Walking Lunges', category: 'Legs' },
    { name: 'Bulgarian Split Squat', category: 'Legs' },
    { name: 'Leg Extension', category: 'Legs' },
    { name: 'Leg Curl', category: 'Legs' },
    { name: 'Calf Raises', category: 'Legs' },
    { name: 'Hip Thrust', category: 'Legs' },

    // Core
    { name: 'Plank', category: 'Core' },
    { name: 'Hanging Leg Raise', category: 'Core' },
    { name: 'Ab Wheel Rollout', category: 'Core' },
    { name: 'Cable Crunch', category: 'Core' },
    { name: 'Russian Twists', category: 'Core' },
    { name: 'Side Plank', category: 'Core' },
    { name: 'Dead Bug', category: 'Core' },

    // Cardio
    { name: 'Running', category: 'Cardio' },
    { name: 'Cycling', category: 'Cardio' },
    { name: 'Rowing', category: 'Cardio' },
    { name: 'Swimming', category: 'Cardio' },
    { name: 'Jump Rope', category: 'Cardio' },
    { name: 'Stair Climber', category: 'Cardio' },
    { name: 'Elliptical', category: 'Cardio' },
  ];

  for (const ex of exercises) {
    await db.runAsync(
      'INSERT OR IGNORE INTO exercises (name, category, is_custom) VALUES (?, ?, 0)',
      [ex.name, ex.category],
    );
  }
}
