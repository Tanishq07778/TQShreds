export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function assertPositiveInteger(value: number, field: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`${field} must be a positive integer`);
  }
}

export function assertPositiveNumber(value: number, field: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new ValidationError(`${field} must be greater than zero`);
  }
}

export function assertNonNegativeNumber(value: number, field: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${field} must be zero or greater`);
  }
}

export function assertText(
  value: string,
  field: string,
  maximumLength: number,
  allowEmpty = false,
): string {
  const normalized = value.trim();
  if ((!allowEmpty && normalized.length === 0) || normalized.length > maximumLength) {
    throw new ValidationError(
      `${field} must contain between ${allowEmpty ? 0 : 1} and ${maximumLength} characters`,
    );
  }
  return normalized;
}

export function assertIsoDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ValidationError('date must use YYYY-MM-DD format');
  }

  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new ValidationError('date must be a real calendar date');
  }

  return value;
}

export function assertOptionalText(
  value: string | null | undefined,
  field: string,
  maximumLength: number,
): string | null {
  if (value == null) return null;
  const normalized = value.trim();
  if (normalized.length > maximumLength) {
    throw new ValidationError(`${field} must be at most ${maximumLength} characters`);
  }
  return normalized || null;
}

export function assertLimit(value: number, field = 'limit'): number {
  assertPositiveInteger(value, field);
  if (value > 1000) {
    throw new ValidationError(`${field} must be at most 1000`);
  }
  return value;
}
