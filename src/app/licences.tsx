import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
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
import { APP_LICENSE_LABEL } from '../constants/app';
import {
  LICENCE_SECTIONS,
  NOTICES_FILE_PATH,
  PROJECT_COPYRIGHT,
} from '../constants/licences';
import { type ThemeColors } from '../constants/theme';
import { useTheme, useThemeStyles } from '../lib/theme';

/**
 * Offline licence and notice screen.
 *
 * Every string is compiled into the bundle. The screen never opens a file,
 * calls a service, or renders a remote view, so it works in airplane mode and
 * survives the app being installed without network access.
 */
export default function LicencesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { styles } = useThemeStyles(createStyles);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings');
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
          <Text style={styles.topActionText}>LICENCES</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text accessibilityRole="header" style={styles.heroTitle}>
            LICENCES
          </Text>
          <Text style={styles.heroCopy}>OFFLINE / NO NETWORK</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>ABOUT THIS SCREEN</Text>
          <Text style={styles.intro}>
            Everything here is bundled with the app. Nothing is downloaded, and
            no account, network connection or server is involved.
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>SOURCE LICENCE</Text>
            <Text style={styles.metaValue}>{APP_LICENSE_LABEL ?? 'See below'}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>NOTICE FILE</Text>
            <Text style={styles.metaValue}>{NOTICES_FILE_PATH}</Text>
          </View>
          <Text style={styles.copyright}>{PROJECT_COPYRIGHT}</Text>
        </View>

        {LICENCE_SECTIONS.map((section) => {
          const isExpanded = expandedId === section.id;
          return (
            <View key={section.id} style={styles.card}>
              <Pressable
                accessibilityLabel={`${section.title}. ${section.summary}`}
                accessibilityRole="button"
                accessibilityState={{ expanded: isExpanded }}
                onPress={() => setExpandedId(isExpanded ? null : section.id)}
                style={({ pressed }) => [
                  styles.sectionHeader,
                  pressed && styles.buttonPressed,
                ]}
              >
                <View style={styles.sectionCopy}>
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  <Text style={styles.sectionSummary}>{section.summary}</Text>
                </View>
                <Text style={styles.sectionToggle}>{isExpanded ? '-' : '+'}</Text>
              </Pressable>

              {isExpanded ? (
                <View style={styles.sectionBody}>
                  <Text selectable style={styles.bodyText}>
                    {section.body}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}

        <Text style={styles.footnote}>
          The repository copies of these notices are {NOTICES_FILE_PATH} and
          LICENSE at github.com/Tanishq07778/TQShreds.
        </Text>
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
      marginBottom: 12,
      padding: 14,
    },
    cardLabel: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 2,
      marginBottom: 10,
    },
    intro: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 20,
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
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.2,
    },
    metaValue: {
      color: colors.text,
      flexShrink: 1,
      fontFamily: 'sans-serif-condensed',
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.6,
      marginLeft: 12,
      textAlign: 'right',
    },
    copyright: {
      color: colors.textMuted,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 12,
    },
    sectionHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: 44,
    },
    sectionCopy: {
      flex: 1,
      paddingRight: 12,
    },
    sectionTitle: {
      color: colors.text,
      fontFamily: 'sans-serif-condensed',
      fontSize: 13,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    sectionSummary: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 4,
    },
    sectionToggle: {
      color: colors.accent,
      fontFamily: 'sans-serif-condensed',
      fontSize: 24,
      fontWeight: '900',
      lineHeight: 26,
      minWidth: 18,
      textAlign: 'center',
    },
    sectionBody: {
      borderTopColor: colors.separator,
      borderTopWidth: 1,
      marginTop: 12,
      paddingTop: 12,
    },
    bodyText: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 18,
    },
    footnote: {
      color: colors.textMuted,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 4,
    },
    buttonPressed: {
      opacity: 0.7,
    },
  });
