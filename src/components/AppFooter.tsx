import { StyleSheet, Text, View } from 'react-native';

import { APP_LICENSE_LABEL } from '../constants/app';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';

/**
 * Central bottom-of-screen license note. Creator attribution is deliberately
 * not rendered; the footer stays as the single place for a confirmed license
 * line and disappears entirely while no license decision exists.
 */
export default function AppFooter() {
  const { styles } = useThemeStyles(createStyles);
  if (!APP_LICENSE_LABEL) return null;
  return (
    <View style={styles.footer}>
      <Text style={styles.license}>Licensed under {APP_LICENSE_LABEL}</Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  footer: {
    marginTop: 8,
  },
  license: {
    color: colors.textMuted,
    fontSize: 11,
  },
});
