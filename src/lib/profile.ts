import type { SQLiteDatabase } from 'expo-sqlite';

import { getPreference, setPreference } from './data/tracking';
import { ValidationError } from './data/validation';

/**
 * Local-only user identity for the navigation drawer.
 *
 * The display name is a personal label, not an account. It lives in the
 * existing app_preferences key/value table so no schema migration is needed.
 */

export const DISPLAY_NAME_KEY = 'display_name';
export const DEFAULT_DISPLAY_NAME = 'Your Name';
export const MAX_DISPLAY_NAME_LENGTH = 40;

export interface DisplayNameValue {
  name: string;
}

export interface DisplayNameError {
  error: string;
}

/** Trim and validate a typed display name. */
export function parseDisplayName(raw: string): DisplayNameValue | DisplayNameError {
  const name = raw.trim();
  if (name === '') return { error: 'Enter a display name.' };
  if (name.length > MAX_DISPLAY_NAME_LENGTH) {
    return { error: `Keep the name to ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.` };
  }
  return { name };
}

/** Recover a stored value to the first-run default when it is unusable. */
export function normalizeDisplayName(value: string | null | undefined): string {
  if (value == null) return DEFAULT_DISPLAY_NAME;
  const parsed = parseDisplayName(value);
  return 'name' in parsed ? parsed.name : DEFAULT_DISPLAY_NAME;
}

/** Read the saved display name, falling back to the first-run default. */
export async function getDisplayName(db: SQLiteDatabase): Promise<string> {
  const stored = await getPreference(db, DISPLAY_NAME_KEY);
  return normalizeDisplayName(stored);
}

/** Persist a validated display name. Throws ValidationError for bad input. */
export async function setDisplayName(db: SQLiteDatabase, raw: string): Promise<string> {
  const parsed = parseDisplayName(raw);
  if ('error' in parsed) {
    throw new ValidationError(parsed.error);
  }
  await setPreference(db, DISPLAY_NAME_KEY, parsed.name);
  return parsed.name;
}

/** Up to two initials for the avatar placeholder, e.g. "Tanishq" -> "T". */
export function displayInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  if (words.length === 0) return '?';
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}
