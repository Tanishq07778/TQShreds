const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Format a number for display, trimming trailing zeroes. */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Format an ISO date (YYYY-MM-DD) as a readable calendar date. */
export function formatIsoDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return isoDate;
  }

  const date = new Date(year, month - 1, day);
  return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${day}, ${year}`;
}

/** Format an ISO date (YYYY-MM-DD) as a compact calendar date. */
export function formatCompactIsoDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return isoDate;
  }
  const monthName = MONTHS[month - 1];
  if (!monthName) return isoDate;
  return `${monthName.slice(0, 3)} ${day}, ${year}`;
}

/** Format a strength volume in kilograms with grouped thousands. */
export function formatVolumeKg(volume: number): string {
  if (!Number.isFinite(volume) || volume <= 0) return '0 kg';
  const rounded = Math.round(volume * 10) / 10;
  const [whole, fraction] = String(rounded).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${grouped}.${fraction} kg` : `${grouped} kg`;
}


/** Format a duration in seconds as a compact minutes/seconds string. */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0s';

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds}s`;
  if (seconds === 0) return `${minutes} min`;
  return `${minutes}m ${seconds}s`;
}

/** Format a distance in meters as meters or kilometers. */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters >= 1000) return `${formatNumber(meters / 1000)} km`;
  return `${formatNumber(meters)} m`;
}

/** Format a logged food quantity without losing fraction precision. */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return String(Math.round(value * 10000) / 10000);
}

/**
 * Clamp a value/target ratio to a 0–100 percentage. Guards against a zero,
 * negative or non-finite target so progress bars never collapse or overflow.
 */
export function getProgressPercent(value: number, target: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) {
    return 0;
  }
  return Math.min(Math.max((value / target) * 100, 0), 100);
}

export interface WorkoutSetDisplay {
  weight_kg?: number | null;
  reps?: number | null;
  duration_seconds?: number | null;
  distance_meters?: number | null;
}

/** Format a workout set for display, covering strength and cardio sets. */
export function formatWorkoutSet(set: WorkoutSetDisplay): string {
  if (set.duration_seconds != null || set.distance_meters != null) {
    const segments: string[] = [];
    if (set.duration_seconds != null) segments.push(formatDuration(set.duration_seconds));
    if (set.distance_meters != null) segments.push(formatDistance(set.distance_meters));
    return segments.join(' · ');
  }

  const segments: string[] = [];
  if (set.weight_kg != null) segments.push(`${formatNumber(set.weight_kg)} kg`);
  if (set.reps != null) segments.push(`${set.reps} reps`);
  return segments.join(' × ') || '—';
}
