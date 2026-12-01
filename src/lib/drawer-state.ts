/**
 * Pure drawer state helpers.
 *
 * The drawer's open/closed state is intentionally small and framework-free so
 * it can be unit tested in Node without mounting React Native components.
 */

export interface DrawerState {
  isOpen: boolean;
}

export type DrawerAction = 'open' | 'close' | 'toggle';

export const CLOSED_DRAWER: DrawerState = { isOpen: false };

export function reduceDrawer(state: DrawerState, action: DrawerAction): DrawerState {
  switch (action) {
    case 'open':
      return state.isOpen ? state : { isOpen: true };
    case 'close':
      return state.isOpen ? { isOpen: false } : state;
    case 'toggle':
      return { isOpen: !state.isOpen };
    default:
      return state;
  }
}

export type DrawerDestinationKey =
  | 'home'
  | 'calendar'
  | 'workout'
  | 'nutrition'
  | 'progress'
  | 'stats';

export interface DrawerDestination {
  key: DrawerDestinationKey;
  label: string;
  description: string;
  href: '/home' | '/calendar' | '/workout' | '/nutrition' | '/progress' | '/stats';
  /** Routes that need the current day id passed as a param. */
  needsDay: boolean;
}

export const DRAWER_DESTINATIONS: readonly DrawerDestination[] = [
  {
    key: 'home',
    label: 'HOME',
    description: 'Today at a glance',
    href: '/home',
    needsDay: false,
  },
  {
    key: 'calendar',
    label: 'CALENDAR',
    description: 'Browse training days',
    href: '/calendar',
    needsDay: false,
  },
  {
    key: 'workout',
    label: 'WORKOUT',
    description: 'Log sets and sessions',
    href: '/workout',
    needsDay: true,
  },
  {
    key: 'nutrition',
    label: 'NUTRITION LOG',
    description: 'Meals, water, and macros',
    href: '/nutrition',
    needsDay: true,
  },
  {
    key: 'progress',
    label: 'PROGRESS',
    description: 'Bodyweight and trends',
    href: '/progress',
    needsDay: false,
  },
  {
    key: 'stats',
    label: 'STATS',
    description: 'Totals and records',
    href: '/stats',
    needsDay: false,
  },
] as const;

/**
 * Whether a drawer destination should be highlighted for the active path.
 * Home also covers the splash/index route, and nested routes keep their
 * section highlighted.
 */
export function isDestinationActive(pathname: string, href: string): boolean {
  if (href === '/home') {
    return pathname === '/' || pathname === '/home';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
