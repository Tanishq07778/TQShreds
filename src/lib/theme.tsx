import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import {
  getThemeColors,
  resolveThemeMode,
  type ResolvedTheme,
  type ThemeColors,
  type ThemeMode,
} from '../constants/theme';
import { getThemeMode, setThemeMode as persistThemeMode } from './data/settings';

interface ThemeContextValue {
  /** Stored user preference: light, dark, or system. */
  mode: ThemeMode;
  /** Concrete scheme currently in use. */
  resolved: ResolvedTheme;
  colors: ThemeColors;
  isDark: boolean;
  /** Update the theme immediately, then persist it locally. */
  setMode: (mode: ThemeMode) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Owns the persisted theme preference and follows Android's appearance
 * preference while the app is open. The provider sits inside SQLiteProvider so
 * the choice can live in the existing app_preferences table without a new
 * dependency or schema migration.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    let cancelled = false;
    void getThemeMode(db)
      .then((stored) => {
        if (!cancelled) setModeState(stored);
      })
      .catch((error: unknown) => {
        // A preference read failure must not block the app; system mode is safe.
        console.error('Theme preference read error:', error);
      });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const setMode = useCallback(
    async (next: ThemeMode) => {
      const previous = mode;
      setModeState(next);
      try {
        await persistThemeMode(db, next);
      } catch (error) {
        setModeState(previous);
        throw error;
      }
    },
    [db, mode],
  );

  const resolved = resolveThemeMode(mode, systemScheme);
  const colors = getThemeColors(resolved);
  const value = useMemo<ThemeContextValue>(
    () => ({ mode, resolved, colors, isDark: resolved === 'dark', setMode }),
    [mode, resolved, colors, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}

/**
 * Create theme-dependent styles once per resolved theme. The factory must be a
 * module-level function so it stays referentially stable.
 */
export function useThemeStyles<T>(factory: (colors: ThemeColors) => T): {
  colors: ThemeColors;
  styles: T;
} {
  const { colors } = useTheme();
  const styles = useMemo(() => factory(colors), [factory, colors]);
  return { colors, styles };
}
