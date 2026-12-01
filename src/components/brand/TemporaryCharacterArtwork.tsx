import { StyleSheet, Text, View } from 'react-native';
import { type ThemeColors } from '../../constants/theme';
import { useThemeStyles } from '../../lib/theme';


/**
 * Deliberately abstract fallback until approved original/fan-art is supplied.
 * Keep this simple: it communicates the scale and energy of the artwork slot
 * without pretending to be the final character illustration.
 */
export function TemporaryCharacterArtwork() {
  const { styles } = useThemeStyles(createStyles);
  return (
    <View pointerEvents="none" style={styles.placeholder}>
      <View style={styles.placeholderShadow} />
      <View style={styles.placeholderFigure}>
        <View style={styles.placeholderHead} />
        <View style={styles.placeholderSash} />
      </View>
      <View style={styles.placeholderSignal} />
      <Text style={styles.placeholderLabel}>CHARACTER ART / PENDING</Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    position: 'relative',
    width: '100%',
  },
  placeholderShadow: {
    backgroundColor: colors.secondary,
    bottom: '10%',
    height: '68%',
    opacity: 0.42,
    position: 'absolute',
    right: '7%',
    transform: [{ rotate: '-9deg' }],
    width: '64%',
  },
  placeholderFigure: {
    backgroundColor: colors.inverseSurface,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 72,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 64,
    bottom: '8%',
    height: '78%',
    overflow: 'hidden',
    position: 'absolute',
    transform: [{ rotate: '-4deg' }],
    width: '70%',
  },
  placeholderHead: {
    backgroundColor: colors.inverseSurface,
    borderRadius: 999,
    height: '29%',
    position: 'absolute',
    right: '11%',
    top: '-4%',
    width: '47%',
  },
  placeholderSash: {
    backgroundColor: colors.accent,
    height: '13%',
    left: '-12%',
    position: 'absolute',
    top: '54%',
    transform: [{ rotate: '-17deg' }],
    width: '124%',
  },
  placeholderSignal: {
    backgroundColor: colors.warning,
    height: 12,
    position: 'absolute',
    right: '1%',
    top: '10%',
    transform: [{ rotate: '-18deg' }],
    width: '46%',
  },
  placeholderLabel: {
    bottom: '1%',
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.6,
    position: 'absolute',
  },
});
