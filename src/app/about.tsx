import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import {
  APP_LICENSE_LABEL,
  APP_OFFLINE_DESCRIPTION,
  GITHUB_REPOSITORY_URL,
  resolveAppVersion,
  resolveBuildLabel,
} from '../constants/app';
import { type ThemeColors } from '../constants/theme';
import { useTheme, useThemeStyles } from '../lib/theme';

const APP_VERSION = resolveAppVersion(Constants.expoConfig?.version);
const BUILD_LABEL = resolveBuildLabel(Constants.expoConfig?.android?.versionCode);

export default function AboutScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { styles } = useThemeStyles(createStyles);
  const [linkError, setLinkError] = useState<string | null>(null);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  };

  const openRepository = async () => {
    try {
      setLinkError(null);
      await Linking.openURL(GITHUB_REPOSITORY_URL);
    } catch {
      setLinkError('Could not open the browser. Visit github.com/Tanishq07778/TQShreds.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={colors.statusBar} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <View style={styles.topBarBrand}>
            <DrawerButton />
            <AppLogo style={styles.logo} />
            <Pressable
              accessibilityLabel="Go back"
              accessibilityRole="button"
              onPress={handleGoBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.backButtonText}>{'< BACK'}</Text>
            </Pressable>
          </View>
          <Text style={styles.topActionText}>ABOUT</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text accessibilityRole="header" style={styles.heroTitle}>
            TQ SHREDS
          </Text>
          <Text style={styles.heroCopy}>TRAIN / EAT / TRACK</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.brandBlock}>
            <AppLogo height={64} />
            <View style={styles.brandCopy}>
              <Text style={styles.brandName}>TQ SHREDS</Text>
              <Text style={styles.brandMeta}>OFFLINE TRAINING JOURNAL</Text>
            </View>
          </View>
          <Text style={styles.description}>{APP_OFFLINE_DESCRIPTION}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>BUILD</Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>VERSION</Text>
            <Text style={styles.metaValue}>{APP_VERSION}</Text>
          </View>
          {BUILD_LABEL ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>BUILD</Text>
              <Text style={styles.metaValue}>{BUILD_LABEL}</Text>
            </View>
          ) : null}
          {APP_LICENSE_LABEL ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>LICENSE</Text>
              <Text style={styles.metaValue}>{APP_LICENSE_LABEL}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>REPOSITORY</Text>
          <Pressable
            accessibilityLabel="Open the TQ Shreds GitHub repository"
            accessibilityRole="link"
            onPress={() => void openRepository()}
            style={({ pressed }) => [styles.linkRow, pressed && styles.buttonPressed]}
          >
            <Text style={styles.linkText}>{GITHUB_REPOSITORY_URL.replace('https://', '')}</Text>
            <Text style={styles.linkChevron}>{'>'}</Text>
          </Pressable>
          {linkError ? <Text style={styles.linkError}>{linkError}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>LICENCES</Text>
          <Text style={styles.legalCopy}>
            The source code is Apache-2.0 licensed. The name, wordmark and logo
            are reserved and are not covered by that licence.
          </Text>
          <Pressable
            accessibilityLabel="Open licences and third-party notices"
            accessibilityRole="button"
            onPress={() => router.push('/licences')}
            style={({ pressed }) => [styles.linkRow, pressed && styles.buttonPressed]}
          >
            <Text style={styles.linkText}>Licences and third-party notices</Text>
            <Text style={styles.linkChevron}>{'>'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      backgroundColor: colors.background,
      flex: 1,
    },
    content: {
      paddingBottom: 48,
      paddingHorizontal: 20,
      paddingTop: 14,
    },
    topBar: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    topBarBrand: {
      alignItems: 'center',
      flexDirection: 'row',
      flexShrink: 1,
      gap: 8,
    },
    logo: {
      height: 40,
    },
    backButton: {
      borderColor: colors.border,
      borderWidth: 2,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    backButtonText: {
      color: colors.text,
      fontFamily: 'sans-serif-condensed',
      fontSize: 12,
      fontWeight: '900',
      letterSpacing: 1,
    },
    topActionText: {
      color: colors.textMuted,
      fontFamily: 'sans-serif-condensed',
      fontSize: 11,
      fontWeight: '900',
      letterSpacing: 1.6,
    },
    hero: {
      backgroundColor: colors.inverseSurface,
      marginBottom: 18,
      padding: 18,
      position: 'relative',
    },
    heroAccent: {
      backgroundColor: colors.accent,
      height: 6,
      left: 0,
      position: 'absolute',
      top: 0,
      width: 64,
    },
    heroTitle: {
      color: colors.inverseText,
      fontFamily: 'sans-serif-condensed',
      fontSize: 30,
      fontWeight: '900',
      letterSpacing: 1.4,
    },
    heroCopy: {
      color: colors.inverseMuted,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 2,
      marginTop: 6,
    },
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 2,
      marginBottom: 16,
      padding: 16,
    },
    brandBlock: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 14,
    },
    brandCopy: {
      flex: 1,
    },
    brandName: {
      color: colors.text,
      fontFamily: 'sans-serif-condensed',
      fontSize: 20,
      fontWeight: '900',
      letterSpacing: 1,
    },
    brandMeta: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.6,
      marginTop: 3,
    },
    description: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 14,
    },
    cardLabel: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 2,
      marginBottom: 10,
    },
    metaRow: {
      alignItems: 'center',
      borderBottomColor: colors.separator,
      borderBottomWidth: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 9,
    },
    metaLabel: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.2,
    },
    metaValue: {
      color: colors.text,
      fontFamily: 'sans-serif-condensed',
      fontSize: 13,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    linkRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: 44,
    },
    linkText: {
      color: colors.secondaryText,
      flexShrink: 1,
      fontSize: 13,
      fontWeight: '700',
    },
    linkChevron: {
      color: colors.text,
      fontFamily: 'sans-serif-condensed',
      fontSize: 16,
      fontWeight: '900',
    },
    linkError: {
      color: colors.error,
      fontSize: 11,
      fontWeight: '700',
      marginTop: 8,
    },
    legalCopy: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 20,
      marginBottom: 10,
    },
    buttonPressed: {
      opacity: 0.7,
    },
  });
