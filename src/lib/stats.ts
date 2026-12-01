/**
 * Pure helpers for the Stats screen: range availability, calendar comparison
 * periods, aggregation of recorded rows and delta formatting. No database
 * access and no React state, so every rule here is unit-testable.
 */

import {
  addDaysIso,
  daysBetweenInclusive,
  formatRangeLabel,
  PROGRESS_RANGES,
  type ProgressRange,
} from './progress';

/** Days covered by each fixed range. `all` has no fixed length. */
export const STATS_RANGE_DAYS: Record<ProgressRange, number | null> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  all: null,
};

/**
 * A fixed range is offered only when the journal's recorded history actually
 * spans it. `ALL` is always available, so the screen never shows an empty
 * 90-day window for a week-old journal.
 */
export function getAvailableStatsRanges(
  earliestIso: string | null,
  todayIso: string,
): ProgressRange[] {
  if (!earliestIso) return ['all'];

  const span = daysBetweenInclusive(earliestIso, todayIso);
  return PROGRESS_RANGES.map((option) => option.value).filter((range) => {
    const requiredDays = STATS_RANGE_DAYS[range];
    return requiredDays === null || span >= requiredDays;
  });
}

/** Prefer 30 days when it is available, otherwise show every recorded day. */
export function getDefaultStatsRange(available: ProgressRange[]): ProgressRange {
  return available.includes('30d') ? '30d' : 'all';
}

export interface StatsPeriod {
  startDate: string;
  endDate: string;
  label: string;
}

export interface StatsPeriods {
  thisWeek: StatsPeriod;
  lastWeek: StatsPeriod;
  thisMonth: StatsPeriod;
  lastMonth: StatsPeriod;
}

function requireIsoParts(isoDate: string): { year: number; month: number; day: number } {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    isoDate.length !== 10
  ) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  return { year, month, day };
}

/** Monday that starts the calendar week containing the supplied date. */
export function getWeekStart(isoDate: string): string {
  const parts = requireIsoParts(isoDate);
  const weekday = new Date(parts.year, parts.month - 1, parts.day).getDay();
  const daysSinceMonday = (weekday + 6) % 7;
  return addDaysIso(isoDate, -daysSinceMonday);
}

/**
 * Calendar periods used for week-over-week and month-over-month comparisons.
 * Weeks start on Monday, matching the Progress weekly buckets. The current
 * periods end today and are therefore partial; labels make that explicit.
 */
export function getStatsPeriods(todayIso: string): StatsPeriods {
  const thisWeekStart = getWeekStart(todayIso);
  const lastWeekStart = addDaysIso(thisWeekStart, -7);
  const lastWeekEnd = addDaysIso(thisWeekStart, -1);

  const thisMonthStart = `${todayIso.slice(0, 7)}-01`;
  const lastMonthEnd = addDaysIso(thisMonthStart, -1);
  const lastMonthStart = `${lastMonthEnd.slice(0, 7)}-01`;

  return {
    thisWeek: {
      startDate: thisWeekStart,
      endDate: todayIso,
      label: formatRangeLabel(thisWeekStart, todayIso),
    },
    lastWeek: {
      startDate: lastWeekStart,
      endDate: lastWeekEnd,
      label: formatRangeLabel(lastWeekStart, lastWeekEnd),
    },
    thisMonth: {
      startDate: thisMonthStart,
      endDate: todayIso,
      label: formatRangeLabel(thisMonthStart, todayIso),
    },
    lastMonth: {
      startDate: lastMonthStart,
      endDate: lastMonthEnd,
      label: formatRangeLabel(lastMonthStart, lastMonthEnd),
    },
  };
}

/** Structural row types so this module stays independent of the data layer. */
export interface WorkoutStatRow {
  date: string;
  volume: number;
  completed_set_count: number;
  exercise_count: number;
}

export interface NutritionStatRow {
  date: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  item_count: number;
}

export function isDateInPeriod(date: string, period: StatsPeriod): boolean {
  return date >= period.startDate && date <= period.endDate;
}

export function filterByPeriod<T extends { date: string }>(
  rows: T[],
  period: StatsPeriod,
): T[] {
  return rows.filter((row) => isDateInPeriod(row.date, period));
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export interface WorkoutStats {
  sessionCount: number;
  activeDays: number;
  completedSets: number;
  volume: number;
  averageSetsPerSession: number;
}

/**
 * Aggregate completed workout summaries. Every summary already excludes
 * incomplete sessions and pending sets, so this only sums recorded values.
 */
export function summarizeWorkouts(rows: WorkoutStatRow[]): WorkoutStats {
  const completedSets = rows.reduce(
    (total, row) => total + row.completed_set_count,
    0,
  );
  const volume = rows.reduce((total, row) => total + row.volume, 0);

  return {
    sessionCount: rows.length,
    activeDays: new Set(rows.map((row) => row.date)).size,
    completedSets,
    volume: roundToOneDecimal(volume),
    averageSetsPerSession:
      rows.length === 0 ? 0 : roundToOneDecimal(completedSets / rows.length),
  };
}

export interface NutritionStats {
  loggedDays: number;
  rangeDayCount: number;
  missingDays: number;
  consistencyPercent: number;
  averageCalories: number | null;
  averageProtein: number | null;
  averageCarbs: number | null;
  averageFat: number | null;
  averageItemsPerLoggedDay: number | null;
}

/**
 * Aggregate nutrition over days that actually have logged food. Unlogged days
 * are counted as missing, never as zero intake, and a logged zero-calorie day
 * still counts as a logged day.
 */
export function summarizeNutrition(
  rows: NutritionStatRow[],
  rangeDayCount: number,
): NutritionStats {
  const loggedDays = rows.length;
  const safeRangeDays = Math.max(0, Math.round(rangeDayCount));

  if (loggedDays === 0) {
    return {
      loggedDays: 0,
      rangeDayCount: safeRangeDays,
      missingDays: safeRangeDays,
      consistencyPercent: 0,
      averageCalories: null,
      averageProtein: null,
      averageCarbs: null,
      averageFat: null,
      averageItemsPerLoggedDay: null,
    };
  }

  const totals = rows.reduce(
    (sum, row) => ({
      calories: sum.calories + row.calories,
      protein_g: sum.protein_g + row.protein_g,
      carbs_g: sum.carbs_g + row.carbs_g,
      fat_g: sum.fat_g + row.fat_g,
      items: sum.items + row.item_count,
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, items: 0 },
  );

  return {
    loggedDays,
    rangeDayCount: safeRangeDays,
    missingDays: Math.max(0, safeRangeDays - loggedDays),
    consistencyPercent:
      safeRangeDays === 0
        ? 0
        : Math.min(100, Math.round((loggedDays / safeRangeDays) * 100)),
    averageCalories: Math.round(totals.calories / loggedDays),
    averageProtein: roundToOneDecimal(totals.protein_g / loggedDays),
    averageCarbs: roundToOneDecimal(totals.carbs_g / loggedDays),
    averageFat: roundToOneDecimal(totals.fat_g / loggedDays),
    averageItemsPerLoggedDay: roundToOneDecimal(totals.items / loggedDays),
  };
}

export interface StatsPeriodSnapshot {
  sessionCount: number;
  activeDays: number;
  volume: number;
  loggedDays: number;
  averageCalories: number | null;
}

/** Compact snapshot of one calendar period for the comparison block. */
export function buildPeriodSnapshot(
  workouts: WorkoutStatRow[],
  nutrition: NutritionStatRow[],
): StatsPeriodSnapshot {
  const workoutStats = summarizeWorkouts(workouts);
  const totalCalories = nutrition.reduce((total, row) => total + row.calories, 0);

  return {
    sessionCount: workoutStats.sessionCount,
    activeDays: workoutStats.activeDays,
    volume: workoutStats.volume,
    loggedDays: nutrition.length,
    averageCalories:
      nutrition.length === 0 ? null : Math.round(totalCalories / nutrition.length),
  };
}

export interface PeriodDelta {
  sessionCount: number;
  volume: number;
  loggedDays: number;
  averageCalories: number | null;
}

/** Current minus previous. Calorie deltas need logged days on both sides. */
export function getPeriodDelta(
  current: StatsPeriodSnapshot,
  previous: StatsPeriodSnapshot,
): PeriodDelta {
  return {
    sessionCount: current.sessionCount - previous.sessionCount,
    volume: roundToOneDecimal(current.volume - previous.volume),
    loggedDays: current.loggedDays - previous.loggedDays,
    averageCalories:
      current.averageCalories === null || previous.averageCalories === null
        ? null
        : current.averageCalories - previous.averageCalories,
  };
}

export function hasPeriodData(snapshot: StatsPeriodSnapshot): boolean {
  return snapshot.sessionCount > 0 || snapshot.loggedDays > 0;
}

/** Format a numeric delta with an explicit sign and no unit. */
export function formatSignedNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const absolute = Math.round(Math.abs(value) * 10) / 10;
  if (absolute < 0.05) return '0';
  const text = Number.isInteger(absolute) ? String(absolute) : absolute.toFixed(1);
  return `${value > 0 ? '+' : '−'}${text}`;
}

/** Format an accumulated cardio duration in whole minutes. */
export function formatMinutes(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0 min';
  return `${Math.round(totalSeconds / 60)} min`;
}
