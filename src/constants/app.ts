/** Shared application-level copy that is not data-layer content. */

/**
 * Confirmed licence for the application source code. The Apache-2.0 grant
 * covers the code only; the brand assets are reserved (see
 * docs/BRAND_AND_TRADEMARK_POLICY.md). The Licences screen shows the full
 * text and the third-party notices.
 */
export const APP_LICENSE_LABEL: string | null = 'Apache-2.0';

/** Canonical project repository, opened from the About screen. */
export const GITHUB_REPOSITORY_URL = 'https://github.com/Tanishq07778/TQShreds';

/** Honest one-line description shown on the About screen. */
export const APP_OFFLINE_DESCRIPTION =
  'TQ Shreds keeps your training, nutrition, and bodyweight journal on this device. No account, no cloud sync, no network required.';

/**
 * Resolve the installed version from Expo config. Never invents a version:
 * when the config is unavailable the About screen says so instead.
 */
export function resolveAppVersion(version: string | null | undefined): string {
  if (typeof version !== 'string') return 'Unknown';
  const trimmed = version.trim();
  return trimmed === '' ? 'Unknown' : trimmed;
}

/** Optional build identifier, shown only when the config actually provides one. */
export function resolveBuildLabel(
  build: string | number | null | undefined,
): string | null {
  if (build === null || build === undefined) return null;
  const text = String(build).trim();
  return text === '' ? null : text;
}
