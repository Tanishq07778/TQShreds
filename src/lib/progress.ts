/**
 * Pure helpers for the Progress screen: date ranges, chart buckets, weight
 * change and input validation. No database access and no React state, so every
 * rule here is unit-testable.
 */

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export type ProgressRange = '7d' | '30d' | '90d' | 'all';

export interface ProgressRangeOption {
  value: ProgressRange;
  label: string;
  description: string;
}

export const PROGRESS_RANGES: readonly ProgressRangeOption[] = [
  { value: '7d', label: '7D', description: 'Last 7 days' },
  { value: '30d', label: '30D', description: 'Last 30 days' },
  { value: '90d', label: '90D', description: 'Last 90 days' },
  { value: 'all', label: 'ALL', description: 'All recorded days' },
];

const RANGE_DAY_COUNTS: Record<ProgressRange, number | null> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  all: null,
};

/** Longest range still rendered as one bar per day. */
const DAILY_BUCKET_LIMIT = 31;

export const MAX_BODYWEIGHT_KG = 500;

interface IsoParts {
  year: number;
  month: number;
  day: number;
}

function parseIsoParts(isoDate: string): IsoParts | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function requireIsoParts(isoDate: string): IsoParts {
  const parts = parseIsoParts(isoDate);
  if (!parts) throw new Error(`Invalid ISO date: ${isoDate}`);
  return parts;
}

/** Format a local Date as YYYY-MM-DD without UTC drift. */
export function toIsoDateLocal(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

/** Add calendar days to an ISO date, preserving local calendar arithmetic. */
export function addDaysIso(isoDate: string, days: number): string {
  const parts = requireIsoParts(isoDate);
  const date = new Date(parts.year, parts.month - 1, parts.day);
  date.setDate(date.getDate() + days);
  return toIsoDateLocal(date);
}

/** Inclusive day count between two ISO dates; zero when the range is invalid. */
export function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = requireIsoParts(startDate);
  const end = requireIsoParts(endDate);
  const startMs = Date.UTC(start.year, start.month - 1, start.day);
  const endMs = Date.UTC(end.year, end.month - 1, end.day);
  const difference = Math.round((endMs - startMs) / 86_400_000);
  return difference < 0 ? 0 : difference + 1;
}

/**
 * Resolve a range to concrete bounds. `all` starts at the earliest recorded
 * activity, or today when nothing has been recorded yet.
 */
export function getRangeBounds(
  range: ProgressRange,
  todayIso: string,
  earliestIso: string | null,
): { startDate: string; endDate: string } {
  const endDate = parseIsoParts(todayIso) ? todayIso : toIsoDateLocal(new Date());
  const dayCount = RANGE_DAY_COUNTS[range];
  if (dayCount === null) {
    const startDate =
      earliestIso && parseIsoParts(earliestIso) && earliestIso <= endDate
        ? earliestIso
        : endDate;
    return { startDate, endDate };
  }
  return { startDate: addDaysIso(endDate, -(dayCount - 1)), endDate };
}

export interface ProgressBucket {
  startDate: string;
  endDate: string;
  /** Accessible label for the bucket. */
  label: string;
  /** Compact axis label. */
  shortLabel: string;
  dayCount: number;
}

function formatMonthDay(isoDate: string): string {
  const parts = parseIsoParts(isoDate);
  if (!parts) return isoDate;
  return `${MONTHS_SHORT[parts.month - 1]} ${parts.day}`;
}

/** Readable range caption, e.g. "Sep 18 – Nov 17, 2026". */
export function formatRangeLabel(startDate: string, endDate: string): string {
  const start = parseIsoParts(startDate);
  const end = parseIsoParts(endDate);
  if (!start || !end) return `${startDate} – ${endDate}`;
  if (startDate === endDate) {
    return `${formatMonthDay(startDate)}, ${start.year}`;
  }
  if (start.year === end.year) {
    return `${formatMonthDay(startDate)} – ${formatMonthDay(endDate)}, ${end.year}`;
  }
  return `${formatMonthDay(startDate)}, ${start.year} – ${formatMonthDay(endDate)}, ${end.year}`;
}

/** One bucket per calendar day. */
export function buildDailyBuckets(startDate: string, endDate: string): ProgressBucket[] {
  const total = daysBetweenInclusive(startDate, endDate);
  if (total === 0) return [];

  const buckets: ProgressBucket[] = [];
  let cursor = startDate;
  for (let index = 0; index < total; index += 1) {
    const parts = requireIsoParts(cursor);
    buckets.push({
      startDate: cursor,
      endDate: cursor,
      label: `${formatMonthDay(cursor)}, ${parts.year}`,
      shortLabel: String(parts.day),
      dayCount: 1,
    });
    cursor = addDaysIso(cursor, 1);
  }
  return buckets;
}

/** One bucket per Monday-to-Sunday week, clipped to the selected range. */
export function buildWeeklyBuckets(startDate: string, endDate: string): ProgressBucket[] {
  if (daysBetweenInclusive(startDate, endDate) === 0) return [];

  const buckets: ProgressBucket[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    const parts = requireIsoParts(cursor);
    const weekday = new Date(parts.year, parts.month - 1, parts.day).getDay();
    const daysUntilSunday = (7 - weekday) % 7;
    const naturalWeekEnd = addDaysIso(cursor, daysUntilSunday);
    const bucketEnd = naturalWeekEnd <= endDate ? naturalWeekEnd : endDate;
    buckets.push({
      startDate: cursor,
      endDate: bucketEnd,
      label: `${formatMonthDay(cursor)} – ${formatMonthDay(bucketEnd)}`,
      shortLabel: formatMonthDay(cursor),
      dayCount: daysBetweenInclusive(cursor, bucketEnd),
    });
    cursor = addDaysIso(bucketEnd, 1);
  }
  return buckets;
}

/**
 * Pick daily buckets for short ranges and weekly buckets for long ones, so the
 * chart stays readable without dropping recorded days.
 */
export function buildProgressBuckets(
  range: ProgressRange,
  startDate: string,
  endDate: string,
): ProgressBucket[] {
  const total = daysBetweenInclusive(startDate, endDate);
  if (total === 0) return [];
  return total <= DAILY_BUCKET_LIMIT
    ? buildDailyBuckets(startDate, endDate)
    : buildWeeklyBuckets(startDate, endDate);
}

/** Count how many of the supplied ISO dates fall in each bucket. */
export function aggregateCountsByBucket(
  buckets: ProgressBucket[],
  dates: string[],
): number[] {
  return buckets.map(
    (bucket) =>
      dates.filter((date) => date >= bucket.startDate && date <= bucket.endDate).length,
  );
}

export interface ProgressNutritionDay {
  date: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  item_count: number;
}

export interface ProgressNutritionBucket {
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  loggedDays: number;
  dayCount: number;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Average nutrition over days that actually have logged food. Buckets with no
 * logged day return null so charts can show a gap instead of a fake zero.
 */
export function aggregateNutritionByBucket(
  buckets: ProgressBucket[],
  days: ProgressNutritionDay[],
): ProgressNutritionBucket[] {
  return buckets.map((bucket) => {
    const logged = days.filter(
      (day) => day.date >= bucket.startDate && day.date <= bucket.endDate,
    );
    if (logged.length === 0) {
      return {
        calories: null,
        protein_g: null,
        carbs_g: null,
        fat_g: null,
        loggedDays: 0,
        dayCount: bucket.dayCount,
      };
    }

    const total = logged.reduce(
      (sum, day) => ({
        calories: sum.calories + day.calories,
        protein_g: sum.protein_g + day.protein_g,
        carbs_g: sum.carbs_g + day.carbs_g,
        fat_g: sum.fat_g + day.fat_g,
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
    );

    return {
      calories: Math.round(total.calories / logged.length),
      protein_g: roundToOneDecimal(total.protein_g / logged.length),
      carbs_g: roundToOneDecimal(total.carbs_g / logged.length),
      fat_g: roundToOneDecimal(total.fat_g / logged.length),
      loggedDays: logged.length,
      dayCount: bucket.dayCount,
    };
  });
}

export interface WeightChange {
  firstWeight: number;
  lastWeight: number;
  delta: number;
  entryCount: number;
}

/** Change between the first and last measurement of a chronological series. */
export function getWeightChange(
  points: { weight_kg: number }[],
): WeightChange | null {
  if (points.length === 0) return null;
  const first = points[0].weight_kg;
  const last = points[points.length - 1].weight_kg;
  return {
    firstWeight: first,
    lastWeight: last,
    delta: Math.round((last - first) * 100) / 100,
    entryCount: points.length,
  };
}

/**
 * Keep only the newest entry for each date. Input must be chronological; this
 * avoids stacking multiple same-day measurements on one chart position.
 */
export function selectLatestPerDay<T extends { date: string }>(points: T[]): T[] {
  const result: T[] = [];
  for (const point of points) {
    const previous = result[result.length - 1];
    if (previous && previous.date === point.date) {
      result[result.length - 1] = point;
    } else {
      result.push(point);
    }
  }
  return result;
}

/** Format a weight change with an explicit sign. */
export function formatSignedWeight(delta: number): string {
  if (!Number.isFinite(delta) || Math.abs(delta) < 0.05) return '0 kg';
  const sign = delta > 0 ? '+' : '−';
  const absolute = Math.abs(delta);
  const text = Number.isInteger(absolute) ? String(absolute) : absolute.toFixed(1);
  return `${sign}${text} kg`;
}

export type ProgressInputResult<T> = { value: T } | { error: string };

/** Validate a typed bodyweight value before it reaches the data layer. */
export function parseBodyweightInput(raw: string): ProgressInputResult<number> {
  const trimmed = raw.trim();
  if (trimmed === '') return { error: 'Enter a bodyweight.' };

  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { error: 'Enter a number for bodyweight.' };
  if (value <= 0) return { error: 'Bodyweight must be greater than zero.' };
  if (value > MAX_BODYWEIGHT_KG) {
    return { error: `Bodyweight must be ${MAX_BODYWEIGHT_KG} kg or less.` };
  }
  return { value };
}

/** Validate a typed YYYY-MM-DD date and reject future measurements. */
export function parseWeightDateInput(
  raw: string,
  todayIso: string,
): ProgressInputResult<string> {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { error: 'Use the date format YYYY-MM-DD.' };
  }
  if (!parseIsoParts(trimmed)) {
    return { error: 'That date does not exist.' };
  }
  if (trimmed > todayIso) {
    return { error: 'Bodyweight cannot be logged for a future date.' };
  }
  return { value: trimmed };
}
