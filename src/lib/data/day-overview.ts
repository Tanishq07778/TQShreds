import type { SQLiteDatabase } from 'expo-sqlite';

import { getDayById } from './days';
import {
  getDailyNutritionTotals,
  getMacroTargets,
  getMealsForDay,
  type MealWithItems,
  type NutritionTotals,
} from './nutrition';
import {
  getLatestBodyweightForDay,
  getNoteForDay,
  getWaterTarget,
  getWaterTotalForDay,
  type BodyweightEntry,
  type Note,
} from './tracking';
import { getWorkoutById, getWorkoutsForDay, type WorkoutWithExercises } from './workouts';

/**
 * Complete snapshot of a single journal day, hydrated for the Day Overview screen.
 */
export interface DaySnapshot {
  day: { id: number; date: string };
  workouts: WorkoutWithExercises[];
  nutrition: NutritionTotals;
  macroTargets: NutritionTotals | null;
  waterTotalMl: number;
  waterTargetMl: number;
  bodyweight: BodyweightEntry | null;
  note: Note | null;
  meals: MealWithItems[];
}

/**
 * Load the full journal snapshot for a day. Returns null when the day does not exist.
 */
export async function getDaySnapshot(
  db: SQLiteDatabase,
  dayId: number,
): Promise<DaySnapshot | null> {
  const day = await getDayById(db, dayId);
  if (!day) return null;

  const [workouts, nutrition, macroTargets, waterTotalMl, waterTargetMl, bodyweight, note, meals] =
    await Promise.all([
      getWorkoutsForDay(db, dayId).then((list) =>
        Promise.all(list.map((workout) => getWorkoutById(db, workout.id))),
      ),
      getDailyNutritionTotals(db, dayId),
      getMacroTargets(db),
      getWaterTotalForDay(db, dayId),
      getWaterTarget(db),
      getLatestBodyweightForDay(db, dayId),
      getNoteForDay(db, dayId),
      getMealsForDay(db, dayId),
    ]);

  return {
    day,
    workouts: workouts.filter((workout): workout is WorkoutWithExercises => workout !== null),
    nutrition,
    macroTargets,
    waterTotalMl,
    waterTargetMl,
    bodyweight,
    note,
    meals,
  };
}
