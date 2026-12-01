import { Pressable, StyleSheet, View } from 'react-native';

import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';

const TEETH = [0, 45, 90, 135, 180, 225, 270, 315] as const;

interface GearButtonProps {
  onPress: () => void;
  color?: string;
}

/**
 * Compact gear action used in primary headers. Drawn with plain Views so the
 * app does not depend on an icon font package.
 */
export default function GearButton({ onPress, color }: GearButtonProps) {
  const { colors, styles } = useThemeStyles(createStyles);
  const stroke = color ?? colors.text;
  return (
    <Pressable
      accessibilityLabel="Open settings"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        {TEETH.map((degrees) => (
          <View
            key={degrees}
            style={[styles.toothLayer, { transform: [{ rotate: `${degrees}deg` }] }]}
          >
            <View style={[styles.tooth, { backgroundColor: stroke }]} />
          </View>
        ))}
        <View style={[styles.ring, { borderColor: stroke }]} />
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  button: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  pressed: {
    opacity: 0.65,
    transform: [{ scale: 0.94 }],
  },
  icon: {
    height: 24,
    position: 'relative',
    width: 24,
  },
  toothLayer: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  tooth: {
    alignSelf: 'center',
    borderRadius: 1,
    height: 6,
    width: 5,
  },
  ring: {
    borderRadius: 8,
    borderWidth: 3,
    bottom: 4,
    left: 4,
    position: 'absolute',
    right: 4,
    top: 4,
  },
});
