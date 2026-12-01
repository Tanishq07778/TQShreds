/**
 * Original, Dragon Ball-inspired training phrases for the implemented primary
 * screens. Wording is theme-level (training, discipline, transformation) and
 * does not reproduce any dialogue from the series.
 */
export const PRIMARY_SCREEN_PHRASES = {
  home: 'Every day is another chance to get stronger.',
  calendar: 'One day at a time. Keep training.',
  'day-overview': 'Every step forward counts.',
  workout: 'Push beyond yesterday.',
  'exercise-picker': 'Build your strength, one rep at a time.',
  'exercise-history': 'Look how far you have come.',
  'food-search': 'Fuel your next transformation.',
  'food-details': 'Every choice fuels your journey.',
  nutrition: 'Strength starts with what you fuel.',
  'meal-entry': 'Small adjustments add up to real change.',
  progress: 'The trend is the truth. Keep showing up.',
  stats: 'Every rep you logged is proof of the work.',
  'exercise-create': 'New movements keep the journey alive.',
} as const;

export type MotivationalScreen = keyof typeof PRIMARY_SCREEN_PHRASES;

/** Implemented routes that render the motivational line. */
export const IMPLEMENTED_PRIMARY_SCREENS = Object.keys(
  PRIMARY_SCREEN_PHRASES,
) as MotivationalScreen[];

export const MOTIVATIONAL_FALLBACK = 'Keep moving forward.';

export function getScreenPhrase(screen: string): string {
  return (
    PRIMARY_SCREEN_PHRASES[screen as MotivationalScreen] ?? MOTIVATIONAL_FALLBACK
  );
}
