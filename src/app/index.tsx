import { useCallback, useEffect, useRef } from 'react';
import {
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const COLORS = {
  cream: '#F8EEDB',
  ink: '#191816',
  orange: '#F47738',
  sky: '#8AD9E5',
  yellow: '#F5C94A',
  red: '#D94A3A',
} as const;

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const ENTRY_DURATION = 480;
const EXIT_DURATION = 210;
const EXIT_START = 780;

export default function SplashRoute() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { height, width } = useWindowDimensions();
  const entryProgress = useSharedValue(0);
  const exitProgress = useSharedValue(0);
  const finishing = useRef(false);
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finishSplash = useCallback(() => {
    if (finishing.current) {
      return;
    }

    finishing.current = true;
    exitProgress.set(
      withTiming(1, {
        duration: reducedMotion ? 0 : EXIT_DURATION,
        easing: EASE_OUT,
      }),
    );

    transitionTimer.current = setTimeout(
      () => router.replace('/foundation'),
      reducedMotion ? 0 : EXIT_DURATION,
    );
  }, [exitProgress, reducedMotion, router]);

  useEffect(() => {
    if (reducedMotion) {
      entryProgress.set(1);
    } else {
      entryProgress.set(
        withTiming(1, {
          duration: ENTRY_DURATION,
          easing: EASE_OUT,
        }),
      );
    }

    const finishTimer = setTimeout(finishSplash, reducedMotion ? 80 : EXIT_START);

    return () => {
      clearTimeout(finishTimer);
      if (transitionTimer.current) {
        clearTimeout(transitionTimer.current);
      }
    };
  }, [entryProgress, finishSplash, reducedMotion]);

  const compositionStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(entryProgress.get(), [0, 1], [0, 1], Extrapolation.CLAMP) *
      interpolate(exitProgress.get(), [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateY:
          interpolate(entryProgress.get(), [0, 1], [24, 0], Extrapolation.CLAMP) +
          interpolate(exitProgress.get(), [0, 1], [0, -10], Extrapolation.CLAMP),
      },
      {
        scale: interpolate(entryProgress.get(), [0, 1], [0.97, 1], Extrapolation.CLAMP),
      },
    ],
  }));

  const auraStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(entryProgress.get(), [0, 1], [0, 0.95], Extrapolation.CLAMP) *
      interpolate(exitProgress.get(), [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        scale: interpolate(entryProgress.get(), [0, 1], [0.94, 1], Extrapolation.CLAMP),
      },
    ],
  }));

  const orbSize = Math.min(width * 0.62, 250);

  return (
    <Pressable
      accessible
      accessibilityHint="Tap to continue"
      accessibilityLabel="TQ Shreds splash screen"
      accessibilityRole="button"
      onPress={finishSplash}
      pressRetentionOffset={24}
      style={styles.pressable}
    >
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.canvas}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.aura,
              {
                borderRadius: orbSize / 2,
                height: orbSize,
                right: -orbSize * 0.2,
                top: height * 0.14,
                width: orbSize,
              },
              auraStyle,
            ]}
          >
            <View style={styles.auraCore} />
            <View style={styles.auraCut} />
            <View style={styles.auraSlash} />
          </Animated.View>

          <View style={styles.topRail}>
            <Text style={styles.railText}>OFFLINE TRAINING JOURNAL</Text>
            <View style={styles.railLine} />
            <Text style={styles.railText}>ANDROID</Text>
          </View>

          <Animated.View style={[styles.composition, compositionStyle]}>
            <View style={styles.lockup}>
              <Text style={styles.title} accessibilityRole="header">
                TQ
              </Text>
              <Text style={styles.wordmark}>SHREDS</Text>
              <View style={styles.titleRule} />
            </View>

            <View style={styles.mottoRow}>
              <View style={styles.mottoMark} />
              <Text style={styles.motto}>TRAIN / EAT / TRACK</Text>
            </View>

            <View
              style={[styles.lowerRow, width < 360 && styles.lowerRowCompact]}
            >
              <View style={styles.privateNote}>
                <Text style={styles.privateText}>PERSONAL BY DEFAULT</Text>
                <Text style={styles.privateText}>FAST LOCAL LOGGING</Text>
              </View>

              <View style={styles.companionSlot}>
                <View style={styles.companionGlyph}>
                  <View style={styles.glyphSun} />
                  <View style={styles.glyphCut} />
                </View>
                <View>
                  <Text style={styles.slotLabel}>DEFAULT COMPANION</Text>
                  <Text style={styles.slotName}>GOKU</Text>
                </View>
              </View>
            </View>
          </Animated.View>

          <View pointerEvents="none" style={styles.cornerAccent} />
          <View pointerEvents="none" style={styles.bottomAccent} />
        </View>
      </SafeAreaView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
  safeArea: {
    backgroundColor: COLORS.cream,
    flex: 1,
  },
  canvas: {
    backgroundColor: COLORS.cream,
    flex: 1,
    overflow: 'hidden',
    paddingHorizontal: 28,
  },
  topRail: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingTop: 8,
  },
  railText: {
    color: COLORS.ink,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  railLine: {
    backgroundColor: COLORS.ink,
    flex: 1,
    height: 1,
    opacity: 0.45,
  },
  composition: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 28,
    paddingTop: 18,
  },
  lockup: {
    alignItems: 'flex-start',
  },
  title: {
    color: COLORS.ink,
    fontFamily: 'sans-serif-condensed',
    fontSize: 96,
    fontWeight: '900',
    letterSpacing: -7,
    lineHeight: 88,
  },
  wordmark: {
    color: COLORS.ink,
    fontFamily: 'sans-serif-condensed',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 8,
    lineHeight: 34,
    marginLeft: 4,
  },
  titleRule: {
    backgroundColor: COLORS.orange,
    height: 8,
    marginTop: 14,
    width: 136,
  },
  mottoRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
  },
  mottoMark: {
    backgroundColor: COLORS.sky,
    height: 12,
    transform: [{ rotate: '-12deg' }],
    width: 34,
  },
  motto: {
    color: COLORS.ink,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2.2,
  },
  lowerRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    justifyContent: 'space-between',
    marginTop: 54,
  },
  lowerRowCompact: {
    alignItems: 'flex-start',
    flexDirection: 'column',
    justifyContent: 'flex-start',
  },
  privateNote: {
    borderLeftColor: COLORS.ink,
    borderLeftWidth: 2,
    gap: 4,
    paddingLeft: 10,
  },
  privateText: {
    color: COLORS.ink,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  companionSlot: {
    alignItems: 'center',
    backgroundColor: COLORS.ink,
    flexDirection: 'row',
    gap: 10,
    minHeight: 62,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  companionGlyph: {
    alignItems: 'center',
    backgroundColor: COLORS.orange,
    height: 38,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 38,
  },
  glyphSun: {
    backgroundColor: COLORS.yellow,
    borderRadius: 12,
    height: 24,
    width: 24,
  },
  glyphCut: {
    backgroundColor: COLORS.ink,
    height: 7,
    position: 'absolute',
    transform: [{ rotate: '-35deg' }],
    width: 44,
  },
  slotLabel: {
    color: COLORS.sky,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  slotName: {
    color: COLORS.cream,
    fontFamily: 'sans-serif-condensed',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2,
    lineHeight: 23,
  },
  aura: {
    alignItems: 'center',
    backgroundColor: COLORS.sky,
    justifyContent: 'center',
    opacity: 0.95,
    position: 'absolute',
  },
  auraCore: {
    backgroundColor: COLORS.orange,
    borderRadius: 100,
    height: '62%',
    width: '62%',
  },
  auraCut: {
    backgroundColor: COLORS.cream,
    height: 22,
    position: 'absolute',
    right: -26,
    top: '45%',
    transform: [{ rotate: '30deg' }],
    width: '120%',
  },
  auraSlash: {
    backgroundColor: COLORS.yellow,
    height: 12,
    left: '14%',
    position: 'absolute',
    top: '20%',
    transform: [{ rotate: '-22deg' }],
    width: '54%',
  },
  cornerAccent: {
    backgroundColor: COLORS.red,
    height: 18,
    position: 'absolute',
    right: 0,
    top: '31%',
    transform: [{ rotate: '45deg' }],
    width: 18,
  },
  bottomAccent: {
    backgroundColor: COLORS.yellow,
    bottom: 0,
    height: 10,
    left: 28,
    position: 'absolute',
    width: 84,
  },
});
