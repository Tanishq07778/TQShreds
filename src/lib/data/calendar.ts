import type { SQLiteDatabase } from 'expo-sqlite';

import { assertPositiveInteger } from './validation';

export interface CalendarDayActivity {
  id: number;
  date: string;
  hasWorkout: boolean;
  hasNutrition: boolean;
  hasWater: boolean;
  hasBodyweight: boolean;
  hasNote: boolean;
}

function getMonthBounds(year: number, monthIndex: number): [string, string] {
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 1);
  const toIsoDate = (date: Date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

  return [toIsoDate(start), toIsoDate(end)];
}

/** Return only days in a month that have an existing journal record. */
export async function getCalendarDaysForMonth(
  db: SQLiteDatabase,
  year: number,
  monthIndex: number,
): Promise<CalendarDayActivity[]> {
  assertPositiveInteger(year, 'year');
  if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    throw new Error('monthIndex must be between 0 and 11');
  }

  const [startDate, endDate] = getMonthBounds(year, monthIndex);
  const rows = await db.getAllAsync<{
    id: number;
    date: string;
    hasWorkout: number;
    hasNutrition: number;
    hasWater: number;
    hasBodyweight: number;
    hasNote: number;
  }>(
    `SELECT
       d.id,
       d.date,
       EXISTS (SELECT 1 FROM workouts w WHERE w.day_id = d.id) AS hasWorkout,
       EXISTS (
         SELECT 1 FROM meals m
         JOIN meal_items mi ON mi.meal_id = m.id
         WHERE m.day_id = d.id
       ) AS hasNutrition,
       EXISTS (SELECT 1 FROM water_entries we WHERE we.day_id = d.id) AS hasWater,
       EXISTS (SELECT 1 FROM bodyweight_entries be WHERE be.day_id = d.id) AS hasBodyweight,
       EXISTS (SELECT 1 FROM notes n WHERE n.day_id = d.id) AS hasNote
     FROM days d
     WHERE d.date >= ? AND d.date < ?
     ORDER BY d.date ASC`,
    [startDate, endDate],
  );

  return rows.map((row) => ({
    id: row.id,
    date: row.date,
    hasWorkout: row.hasWorkout === 1,
    hasNutrition: row.hasNutrition === 1,
    hasWater: row.hasWater === 1,
    hasBodyweight: row.hasBodyweight === 1,
    hasNote: row.hasNote === 1,
  }));
}
