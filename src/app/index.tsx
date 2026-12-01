import { useCallback, useEffect, useRef } from 'react';
import {
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AnimatedCharacter } from '../components/brand/AnimatedCharacter';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';


const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const BRAND_DURATION = 320;
const EXIT_DURATION = 190;
const EXIT_START = 1080;

export default function SplashRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { height, width } = useWindowDimensions();
  const brandEntry = useSharedValue(0);
  const wordmarkEntry = useSharedValue(0);
  const ruleEntry = useSharedValue(0);
  const supportEntry = useSharedValue(0);
  const exitProgress = useSharedValue(0);
  const finishing = useRef(false);

  useEffect(() => {
    StatusBar.setBarStyle(colors.statusBar);
  }, [colors.statusBar]);

  const navigateToDestination = useCallback(() => {
    router.replace('/foundation');
  }, [router]);

  const finishSplash = useCallback(() => {
    if (finishing.current) {
      return;
    }

    finishing.current = true;
    exitProgress.set(
      withTiming(1, {
        duration: reducedMotion ? 0 : EXIT_DURATION,
        easing: EASE_OUT,
      }, (finished) => {
        if (finished) {
          scheduleOnRN(navigateToDestination);
        }
      }),
    );
  }, [exitProgress, navigateToDestination, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) {
      brandEntry.set(1);
      wordmarkEntry.set(1);
      ruleEntry.set(1);
      supportEntry.set(1);
    } else {
      brandEntry.set(withTiming(1, { duration: BRAND_DURATION, easing: EASE_OUT }));
      wordmarkEntry.set(
        withDelay(90, withTiming(1, { duration: 260, easing: EASE_OUT })),
      );
      ruleEntry.set(
        withDelay(180, withTiming(1, { duration: 220, easing: EASE_OUT })),
      );
      supportEntry.set(
        withDelay(320, withTiming(1, { duration: 280, easing: EASE_OUT })),
      );
    }

    const finishTimer = setTimeout(finishSplash, reducedMotion ? 80 : EXIT_START);

    return () => {
      clearTimeout(finishTimer);
    };
  }, [
    brandEntry,
    finishSplash,
    reducedMotion,
    ruleEntry,
    supportEntry,
    wordmarkEntry,
  ]);

  const brandStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(brandEntry.get(), [0, 1], [0, 1], Extrapolation.CLAMP) *
      interpolate(exitProgress.get(), [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(
          brandEntry.get(),
          [0, 1],
          [22, 0],
          Extrapolation.CLAMP,
        ),
      },
      {
        scale: interpolate(
          brandEntry.get(),
          [0, 1],
          [0.96, 1],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(wordmarkEntry.get(), [0, 1], [0, 1], Extrapolation.CLAMP) *
      interpolate(exitProgress.get(), [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(
          wordmarkEntry.get(),
          [0, 1],
          [14, 0],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  const ruleStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(ruleEntry.get(), [0, 1], [0, 1], Extrapolation.CLAMP) *
      interpolate(exitProgress.get(), [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        scaleX: interpolate(ruleEntry.get(), [0, 1], [0.1, 1], Extrapolation.CLAMP),
      },
    ],
  }));

  const supportStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(supportEntry.get(), [0, 1], [0, 1], Extrapolation.CLAMP) *
      interpolate(exitProgress.get(), [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(
          supportEntry.get(),
          [0, 1],
          [10, 0],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  const characterWidth = Math.min(width * 0.88, 360);
  const characterHeight = Math.min(height * 0.46, 390);

  return (
    <Pressable
      accessible
      accessibilityHint="Tap to continue"
      accessibilityLabel="TQ Shreds brand introduction. Tap to continue."
      accessibilityRole="button"
      onPress={finishSplash}
      pressRetentionOffset={24}
      style={styles.pressable}
    >
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.canvas}>
          <View style={styles.topRail}>
            <Text style={styles.railText}>OFFLINE TRAINING JOURNAL</Text>
            <View style={styles.railLine} />
            <Text style={styles.railText}>ANDROID</Text>
          </View>

          <Animated.View style={[styles.brandBlock, brandStyle]}>
            <View style={styles.lockup}>
              <Text accessibilityRole="header" style={styles.title}>
                TQ
              </Text>
              <Animated.Text style={[styles.wordmark, wordmarkStyle]}>
                SHREDS
              </Animated.Text>
              <Animated.View style={[styles.titleRule, ruleStyle]} />
            </View>
            <Text style={styles.motto}>TRAIN / EAT / TRACK</Text>
          </Animated.View>

          <View style={styles.characterStage}>
            <AnimatedCharacter
              exitProgress={exitProgress}
              height={characterHeight}
              width={characterWidth}
            />
            <View pointerEvents="none" style={styles.stageCorner} />
          </View>

          <Animated.View style={[styles.supportStrip, supportStyle]}>
            <View style={styles.supportMark} />
            <View style={styles.supportCopy}>
              <Text style={styles.supportText}>PERSONAL FITNESS + NUTRITION JOURNAL</Text>
              <Text style={styles.supportText}>LOCAL FIRST / READY WHEN YOU ARE</Text>
            </View>
          </Animated.View>

          <View pointerEvents="none" style={styles.bottomAccent} />
        </View>
      </SafeAreaView>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  pressable: {
    flex: 1,
  },
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  canvas: {
    backgroundColor: colors.background,
    flex: 1,
    overflow: 'hidden',
    paddingHorizontal: 26,
  },
  topRail: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingTop: 8,
  },
  railText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  railLine: {
    backgroundColor: colors.inverseSurface,
    flex: 1,
    height: 1,
    opacity: 0.45,
  },
  brandBlock: {
    justifyContent: 'center',
    paddingTop: 22,
  },
  lockup: {
    alignItems: 'flex-start',
  },
  title: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 92,
    fontWeight: '900',
    letterSpacing: -7,
    lineHeight: 84,
  },
  wordmark: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 8,
    lineHeight: 34,
    marginLeft: 4,
  },
  titleRule: {
    backgroundColor: colors.accent,
    height: 8,
    marginTop: 14,
    transformOrigin: 'left center',
    width: 136,
  },
  motto: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2.2,
    marginTop: 20,
  },
  characterStage: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    marginTop: 4,
    minHeight: 290,
    position: 'relative',
  },
  stageCorner: {
    backgroundColor: colors.error,
    height: 18,
    position: 'absolute',
    right: -8,
    top: '34%',
    transform: [{ rotate: '45deg' }],
    width: 18,
  },
  supportStrip: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  supportMark: {
    backgroundColor: colors.secondary,
    height: 14,
    transform: [{ rotate: '-12deg' }],
    width: 36,
  },
  supportCopy: {
    flexShrink: 1,
    gap: 4,
    minWidth: 0,
  },
  supportText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  bottomAccent: {
    backgroundColor: colors.warning,
    bottom: 0,
    height: 10,
    left: 26,
    position: 'absolute',
    width: 84,
  },
});
