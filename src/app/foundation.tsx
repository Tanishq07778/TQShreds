import { useEffect } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';


export default function FoundationRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const router = useRouter();

  useEffect(() => {
    StatusBar.setBarStyle(colors.statusBar);
  }, [colors.statusBar]);

  useEffect(() => {
    router.replace('/home');
  }, [router]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.rule} />
        <Text accessibilityRole="header" style={styles.title}>
          YOUR DAY
        </Text>
        <Text style={styles.subtitle}>STARTS HERE</Text>
        <Text style={styles.note}>TQ SHREDS / OFFLINE JOURNAL</Text>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  container: {
    alignItems: 'flex-start',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  rule: {
    backgroundColor: colors.accent,
    height: 8,
    marginBottom: 18,
    width: 88,
  },
  title: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: -2,
    lineHeight: 48,
  },
  subtitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 3,
    lineHeight: 34,
    marginTop: 4,
  },
  note: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 24,
  },
});
