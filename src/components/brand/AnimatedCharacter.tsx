import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useReducedMotion,
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { TemporaryCharacterArtwork } from './TemporaryCharacterArtwork';
import { type ThemeColors } from '../../constants/theme';
import { useThemeStyles } from '../../lib/theme';


const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

export type AnimatedCharacterProps = {
  /**
   * Replace the fallback with supplied/local artwork without changing the
   * entrance, idle, aura, or exit animation system.
   */
  characterArtwork?: ReactNode;
  exitProgress?: SharedValue<number>;
  height: number;
  entranceDelay?: number;
  width: number;
};

/**
 * Character focal element for the brand splash.
 *
 * The fallback is intentionally an abstract artwork slot. The eventual
 * approved original/fan-art asset can be passed through `characterArtwork`.
 */
export function AnimatedCharacter({
  characterArtwork,
  exitProgress,
  height,
  entranceDelay = 180,
  width,
}: AnimatedCharacterProps) {
  const { styles } = useThemeStyles(createStyles);
  const reducedMotion = useReducedMotion();
  const entrance = useSharedValue(0);
  const landing = useSharedValue(0);
  const idle = useSharedValue(0);
  const localExitProgress = useSharedValue(0);
  const appliedExitProgress = exitProgress ?? localExitProgress;

  useEffect(() => {
    if (reducedMotion) {
      entrance.set(1);
      landing.set(0);
      idle.set(0);
      return;
    }

    entrance.set(
      withDelay(
        entranceDelay,
        withSequence(
          withTiming(0.92, { duration: 300, easing: EASE_OUT }),
          withTiming(1, { duration: 150, easing: EASE_OUT }),
        ),
      ),
    );
    landing.set(
      withDelay(
        entranceDelay + 260,
        withSequence(
          withTiming(1, { duration: 120, easing: EASE_OUT }),
          withTiming(0, { duration: 240, easing: EASE_OUT }),
        ),
      ),
    );
    idle.set(
      withDelay(
        entranceDelay + 520,
        withRepeat(
          withSequence(
            withTiming(-3, { duration: 1200, easing: EASE_IN_OUT }),
            withTiming(0, { duration: 1200, easing: EASE_IN_OUT }),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [entrance, entranceDelay, idle, landing, reducedMotion]);

  const characterStyle = useAnimatedStyle(() => {
    const entranceProgress = entrance.get();
    const exit = appliedExitProgress.get();

    return {
      opacity:
        interpolate(
          entranceProgress,
          [0, 0.7, 1],
          [0, 1, 1],
          Extrapolation.CLAMP,
        ) * interpolate(exit, [0, 1], [1, 0], Extrapolation.CLAMP),
      transform: [
        {
          translateY:
            interpolate(
              entranceProgress,
              [0, 0.92, 1],
              [44, -2, 0],
              Extrapolation.CLAMP,
            ) +
            idle.get() +
            interpolate(exit, [0, 1], [0, -18], Extrapolation.CLAMP),
        },
        {
          scale: interpolate(
            entranceProgress,
            [0, 0.92, 1],
            [0.94, 1.025, 1],
            Extrapolation.CLAMP,
          ),
        },
        {
          rotate: `${interpolate(
            entranceProgress,
            [0, 0.92, 1],
            [3, -1, 0],
            Extrapolation.CLAMP,
          )}deg`,
        },
      ],
    };
  });

  const auraStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(
        landing.get(),
        [0, 1],
        [0.15, 0.8],
        Extrapolation.CLAMP,
      ) * interpolate(appliedExitProgress.get(), [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        scale: interpolate(
          landing.get(),
          [0, 1],
          [0.92, 1.08],
          Extrapolation.CLAMP,
        ),
      },
      {
        translateY: interpolate(
          appliedExitProgress.get(),
          [0, 1],
          [0, -18],
          Extrapolation.CLAMP,
        ),
      },
      { rotate: '-8deg' },
    ],
  }));

  const accentStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(landing.get(), [0, 1], [0.2, 1], Extrapolation.CLAMP) *
      interpolate(appliedExitProgress.get(), [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateX: interpolate(
          landing.get(),
          [0, 1],
          [-8, 0],
          Extrapolation.CLAMP,
        ),
      },
      {
        translateY: interpolate(
          appliedExitProgress.get(),
          [0, 1],
          [0, -18],
          Extrapolation.CLAMP,
        ),
      },
      {
        scaleX: interpolate(
          landing.get(),
          [0, 1],
          [0.7, 1],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  return (
    <View style={[styles.frame, { height, width }]}>
      <Animated.View pointerEvents="none" style={[styles.aura, auraStyle]}>
        <View style={styles.auraCore} />
        <View style={styles.auraCut} />
      </Animated.View>

      <Animated.View pointerEvents="none" style={[styles.accent, accentStyle]}>
        <View style={styles.accentLong} />
        <View style={styles.accentShort} />
      </Animated.View>

      <Animated.View style={[styles.artworkLayer, characterStyle]}>
        {characterArtwork ?? <TemporaryCharacterArtwork />}
      </Animated.View>

      <Animated.View pointerEvents="none" style={[styles.groundMark, accentStyle]}>
        <View style={styles.groundLine} />
        <View style={styles.groundBlock} />
      </Animated.View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  frame: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  artworkLayer: {
    alignItems: 'center',
    bottom: 8,
    height: '92%',
    justifyContent: 'flex-end',
    position: 'absolute',
    width: '90%',
  },
  aura: {
    alignItems: 'center',
    backgroundColor: colors.secondary,
    bottom: '10%',
    height: '68%',
    justifyContent: 'center',
    position: 'absolute',
    right: '2%',
    transformOrigin: 'center',
    width: '76%',
  },
  auraCore: {
    backgroundColor: colors.accent,
    borderRadius: 999,
    height: '58%',
    width: '58%',
  },
  auraCut: {
    backgroundColor: colors.surface,
    height: 18,
    position: 'absolute',
    right: '-16%',
    top: '48%',
    transform: [{ rotate: '32deg' }],
    width: '120%',
  },
  accent: {
    bottom: '27%',
    left: '2%',
    position: 'absolute',
    transformOrigin: 'left center',
  },
  accentLong: {
    backgroundColor: colors.warning,
    height: 10,
    transform: [{ rotate: '-18deg' }],
    width: 86,
  },
  accentShort: {
    backgroundColor: colors.error,
    height: 7,
    marginLeft: 22,
    marginTop: 9,
    transform: [{ rotate: '-18deg' }],
    width: 42,
  },
  groundMark: {
    alignItems: 'flex-end',
    bottom: 0,
    flexDirection: 'row',
    gap: 8,
    position: 'absolute',
    right: '4%',
  },
  groundLine: {
    backgroundColor: colors.inverseSurface,
    height: 3,
    width: 130,
  },
  groundBlock: {
    backgroundColor: colors.accent,
    height: 12,
    width: 26,
  },
});
