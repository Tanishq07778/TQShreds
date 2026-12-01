/**
 * TQ Shreds semantic theme tokens.
 *
 * Screens must never read raw palette values directly. Every color is exposed
 * through a semantic role so the light and dark themes can be tuned without
 * touching screen code. The values are deliberately plain strings (no React
 * Native imports) so the token contract can be tested in Node.
 */

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type StatusBarStyle = 'light-content' | 'dark-content';

export interface ThemeColors {
  /** Full-screen page background. */
  background: string;
  /** Standard card / section surface. */
  surface: string;
  /** Muted or secondary surface (table rows, tracks). */
  surfaceAlt: string;
  /** Raised surface (inputs, small panels). */
  surfaceRaised: string;
  /** Primary body text. */
  text: string;
  /** Secondary supporting text. */
  textSecondary: string;
  /** Lowest-emphasis text. */
  textMuted: string;
  /** Default border / strong divider. */
  border: string;
  /** Stronger border for selected or focused elements. */
  borderStrong: string;
  /** Hairline separator inside cards. */
  separator: string;
  /** Brand orange accent. */
  accent: string;
  /** Soft accent wash. */
  accentSoft: string;
  /** Text/icons on an accent background. */
  onAccent: string;
  /** Sky-blue secondary accent. */
  secondary: string;
  /** Sky-blue text on a light surface. */
  secondaryText: string;
  /** Text/icons on the secondary accent. */
  onSecondary: string;
  /** Success fill / border. */
  success: string;
  /** Success text on a light surface. */
  successText: string;
  /** Success wash. */
  successSurface: string;
  /** Text/icons on a success background. */
  onSuccess: string;
  /** Warning fill / border. */
  warning: string;
  /** Warning text on a light surface. */
  warningText: string;
  /** Warning wash. */
  warningSurface: string;
  /** Text/icons on a warning background. */
  onWarning: string;
  /** Error fill / border. */
  error: string;
  /** Error wash. */
  errorSurface: string;
  /** Text/icons on an error background. */
  onError: string;
  /** Informational accent fill. */
  info: string;
  /** Informational text on a light surface. */
  infoText: string;
  /** Informational wash. */
  infoSurface: string;
  /** Text/icons on an informational background. */
  onInfo: string;
  /** Dark inverse panel (hero bands, filled buttons). */
  inverseSurface: string;
  /** Text on the inverse panel. */
  inverseText: string;
  /** Muted text on the inverse panel. */
  inverseMuted: string;
  /** Border on the inverse panel. */
  inverseBorder: string;
  /** Disabled control fill. */
  disabledBackground: string;
  /** Disabled control text. */
  disabledText: string;
  /** Text input fill. */
  inputBackground: string;
  /** Text input border. */
  inputBorder: string;
  /** Placeholder text. */
  placeholder: string;
  /** Primary action fill. */
  buttonBackground: string;
  /** Primary action text. */
  buttonText: string;
  /** Progress bar track. */
  progressTrack: string;
  /** Chart grid lines. */
  chartGrid: string;
  /** Primary chart series. */
  chartBar: string;
  /** Secondary chart series. */
  chartBarAlt: string;
  /** Line / marker color on charts. */
  chartLine: string;
  /** Elevation shadow color. */
  shadow: string;
  /** Drawer backdrop scrim (opacity is applied by the overlay). */
  scrim: string;
  /** Android status-bar icon style. */
  statusBar: StatusBarStyle;
  /** Android navigation-bar background. */
  navigationBar: string;
  /** Switch thumb when on. */
  switchThumbOn: string;
  /** Switch thumb when off. */
  switchThumbOff: string;
  /** Switch track when off. */
  switchTrackOff: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F8EEDB',
  surface: '#FBF3E4',
  surfaceAlt: '#F3E6CE',
  surfaceRaised: '#FFF9EE',
  text: '#191816',
  textSecondary: '#6D6255',
  textMuted: '#847867',
  border: '#191816',
  borderStrong: '#191816',
  separator: '#E2D3B8',
  accent: '#F47738',
  accentSoft: '#FBE0CE',
  onAccent: '#191816',
  secondary: '#8AD9E5',
  secondaryText: '#257C89',
  onSecondary: '#12333A',
  success: '#4E9A1F',
  successText: '#3B7317',
  successSurface: '#E7F4DC',
  onSuccess: '#123006',
  warning: '#F5C94A',
  warningText: '#8A5A00',
  warningSurface: '#F5C94A',
  onWarning: '#2A1D00',
  error: '#C0392B',
  errorSurface: '#FBE4DF',
  onError: '#FFF1EC',
  info: '#00A9BA',
  infoText: '#0B6E79',
  infoSurface: '#DFF3F5',
  onInfo: '#04282C',
  inverseSurface: '#191816',
  inverseText: '#F8EEDB',
  inverseMuted: '#B9AD9C',
  inverseBorder: '#F8EEDB',
  disabledBackground: '#E4D8C4',
  disabledText: '#9A8E7C',
  inputBackground: '#FFF9EE',
  inputBorder: '#191816',
  placeholder: '#6D6255',
  buttonBackground: '#F47738',
  buttonText: '#191816',
  progressTrack: '#E2D3B8',
  chartGrid: '#E2D3B8',
  chartBar: '#F47738',
  chartBarAlt: '#257C89',
  chartLine: '#191816',
  shadow: '#191816',
  scrim: '#000000',
  statusBar: 'dark-content',
  navigationBar: '#F8EEDB',
  switchThumbOn: '#F8EEDB',
  switchThumbOff: '#F4F0E8',
  switchTrackOff: '#C9BFB0',
};

export const DARK_COLORS: ThemeColors = {
  background: '#121110',
  surface: '#1B1917',
  surfaceAlt: '#23201D',
  surfaceRaised: '#2A2622',
  text: '#F6EEDF',
  textSecondary: '#C9BFB0',
  textMuted: '#938879',
  border: '#746857',
  borderStrong: '#8A7E6C',
  separator: '#2E2924',
  accent: '#FF8A4C',
  accentSoft: '#3A2418',
  onAccent: '#1A120C',
  secondary: '#8AD9E5',
  secondaryText: '#8AD9E5',
  onSecondary: '#102A2E',
  success: '#9BE36A',
  successText: '#9BE36A',
  successSurface: '#1E2A18',
  onSuccess: '#10200A',
  warning: '#F5C94A',
  warningText: '#F5C94A',
  warningSurface: '#2E2714',
  onWarning: '#1F1908',
  error: '#FF6B5A',
  errorSurface: '#2E1815',
  onError: '#1A0D0A',
  info: '#4DD0E1',
  infoText: '#4DD0E1',
  infoSurface: '#122A2D',
  onInfo: '#082024',
  inverseSurface: '#332E29',
  inverseText: '#F6EEDF',
  inverseMuted: '#B5A99A',
  inverseBorder: '#8A7E6C',
  disabledBackground: '#26221E',
  disabledText: '#6F665B',
  inputBackground: '#1B1917',
  inputBorder: '#746857',
  placeholder: '#8F8577',
  buttonBackground: '#FF8A4C',
  buttonText: '#1A120C',
  progressTrack: '#2E2924',
  chartGrid: '#2E2924',
  chartBar: '#FF8A4C',
  chartBarAlt: '#8AD9E5',
  chartLine: '#F6EEDF',
  shadow: '#000000',
  scrim: '#000000',
  statusBar: 'light-content',
  navigationBar: '#121110',
  switchThumbOn: '#F6EEDF',
  switchThumbOff: '#6F665B',
  switchTrackOff: '#3A342E',
};

export const THEME_MODES: readonly ThemeMode[] = ['light', 'dark', 'system'] as const;

export const THEME_MODE_LABELS: Record<ThemeMode, string> = {
  light: 'LIGHT',
  dark: 'DARK',
  system: 'SYSTEM',
};

/** Resolve a stored mode against the current Android appearance preference. */
export function resolveThemeMode(
  mode: ThemeMode,
  systemScheme: 'light' | 'dark' | null | undefined,
): ResolvedTheme {
  if (mode === 'system') return systemScheme === 'dark' ? 'dark' : 'light';
  return mode;
}

/** Recover an invalid stored value to the safe system default. */
export function parseThemeMode(value: string | null | undefined): ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

export function getThemeColors(theme: ResolvedTheme): ThemeColors {
  return theme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const normalized = hex.replace('#', '');
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((part) => part + part)
          .join('')
      : normalized;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  );
}

/** WCAG 2.x contrast ratio for two opaque hex colors. */
export function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}
