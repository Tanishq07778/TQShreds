/**
 * Return a display-safe percentage for a metric target.
 * Missing, zero, or invalid targets are represented as null so the UI can
 * explain that a target has not been set instead of inventing one.
 */
export function getTargetPercent(value: number, target: number): number | null {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) {
    return null;
  }

  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}
