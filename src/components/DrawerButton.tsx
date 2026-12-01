import { Pressable, StyleSheet, View } from 'react-native';

import { type ThemeColors } from '../constants/theme';
import { useDrawer } from '../lib/drawer';
import { useTheme, useThemeStyles } from '../lib/theme';

/**
 * Hamburger trigger for the shared navigation drawer. Drawn with plain Views
 * so the app keeps its no-icon-font approach.
 */
export default function DrawerButton() {
  const { open } = useDrawer();
  const { colors } = useTheme();
  const { styles } = useThemeStyles(createStyles);

  return (
    <Pressable
      accessibilityLabel="Open navigation menu"
      accessibilityRole="button"
      hitSlop={4}
      onPress={open}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <View style={[styles.bar, { backgroundColor: colors.text }]} />
        <View style={[styles.bar, { backgroundColor: colors.text }]} />
        <View style={[styles.bar, { backgroundColor: colors.text }]} />
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      alignItems: 'center',
      height: 44,
      justifyContent: 'center',
      width: 44,
    },
    pressed: {
      opacity: 0.65,
      transform: [{ scale: 0.94 }],
    },
    icon: {
      gap: 4,
      width: 22,
    },
    bar: {
      borderRadius: 1,
      height: 3,
      width: '100%',
    },
  });
