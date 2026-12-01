import { StyleSheet, Text } from 'react-native';

import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import { getScreenPhrase } from '../constants/motivation';

interface MotivationalQuoteProps {
  /** Implemented primary screen key from src/constants/motivation.ts. */
  screen: string;
}

/**
 * Short, original training phrase shown near the bottom of a primary screen.
 * The copy lives in one place so every screen stays distinct and consistent.
 */
export default function MotivationalQuote({ screen }: MotivationalQuoteProps) {
  const { styles } = useThemeStyles(createStyles);
  return <Text style={styles.quote}>{getScreenPhrase(screen)}</Text>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  quote: {
    color: colors.textMuted,
    fontStyle: 'italic',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 30,
  },
});
