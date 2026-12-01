import { formatNumber } from './format';

/** Bodyweight is the only measurement with a safe display conversion today. */
export type BodyweightUnit = 'kg' | 'lb';

/** Exact international avoirdupois pound. */
export const KG_PER_POUND = 0.45359237;

/** Canonical bodyweight values are stored in kilograms. */
export const MAX_BODYWEIGHT_KG = 500;
export const MAX_BODYWEIGHT_LB = 1102;

export interface BodyweightParseResult {
  valueKg: number;
}

export interface BodyweightParseError {
  error: string;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Convert a canonical kilogram value into the selected display unit. */
export function toDisplayBodyweight(weightKg: number, unit: BodyweightUnit): number {
  if (!Number.isFinite(weightKg)) return 0;
  return roundTo(unit === 'lb' ? weightKg / KG_PER_POUND : weightKg, 1);
}

/** Convert a typed display value back into canonical kilograms. */
export function fromDisplayBodyweight(value: number, unit: BodyweightUnit): number {
  if (!Number.isFinite(value)) return 0;
  return roundTo(unit === 'lb' ? value * KG_PER_POUND : value, 2);
}

/** Human-readable unit name for accessibility copy and feedback. */
export function bodyweightUnitName(unit: BodyweightUnit): 'kilograms' | 'pounds' {
  return unit === 'kg' ? 'kilograms' : 'pounds';
}

/** Format a canonical kilogram value with its selected unit. */
export function formatBodyweightValue(weightKg: number, unit: BodyweightUnit): string {
  return `${formatNumber(toDisplayBodyweight(weightKg, unit))} ${unit}`;
}

/** Format a canonical kilogram delta with an explicit sign and unit. */
export function formatBodyweightDelta(deltaKg: number, unit: BodyweightUnit): string {
  if (!Number.isFinite(deltaKg)) return `0 ${unit}`;
  const display = roundTo(unit === 'lb' ? deltaKg / KG_PER_POUND : deltaKg, 1);
  if (Math.abs(display) < 0.05) return `0 ${unit}`;
  const sign = display > 0 ? '+' : '−';
  return `${sign}${formatNumber(Math.abs(display))} ${unit}`;
}

/**
 * Validate a typed bodyweight in the selected display unit and return the
 * canonical kilogram value that should be written to the database.
 */
export function parseBodyweightInputForUnit(
  raw: string,
  unit: BodyweightUnit,
): BodyweightParseResult | BodyweightParseError {
  const trimmed = raw.trim();
  if (trimmed === '') return { error: 'Enter a bodyweight.' };

  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { error: 'Enter a number for bodyweight.' };
  if (value <= 0) return { error: 'Bodyweight must be greater than zero.' };

  const maximum = unit === 'kg' ? MAX_BODYWEIGHT_KG : MAX_BODYWEIGHT_LB;
  if (value > maximum) {
    return { error: `Bodyweight must be ${maximum} ${unit} or less.` };
  }

  const valueKg = fromDisplayBodyweight(value, unit);
  if (valueKg <= 0) return { error: 'Bodyweight must be greater than zero.' };
  return { valueKg };
}
