import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { usePathname, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppLogo from '../components/brand/AppLogo';
import { type ThemeColors } from '../constants/theme';
import { getTodayDayId } from './data/days';
import {
  CLOSED_DRAWER,
  DRAWER_DESTINATIONS,
  isDestinationActive,
  reduceDrawer,
  type DrawerDestination,
  type DrawerState,
} from './drawer-state';
import {
  DEFAULT_DISPLAY_NAME,
  displayInitials,
  getDisplayName,
  parseDisplayName,
  setDisplayName,
} from './profile';
import { useTheme, useThemeStyles } from './theme';

interface DrawerContextValue {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

const DrawerContext = createContext<DrawerContextValue | null>(null);

/** App-wide drawer state. Mount once near the root layout. */
export function DrawerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DrawerState>(CLOSED_DRAWER);

  const open = useCallback(() => setState((current) => reduceDrawer(current, 'open')), []);
  const close = useCallback(() => setState((current) => reduceDrawer(current, 'close')), []);
  const value = useMemo<DrawerContextValue>(
    () => ({ isOpen: state.isOpen, open, close }),
    [state.isOpen, open, close],
  );

  return <DrawerContext.Provider value={value}>{children}</DrawerContext.Provider>;
}

export function useDrawer(): DrawerContextValue {
  const context = useContext(DrawerContext);
  if (context === null) {
    throw new Error('useDrawer must be used inside DrawerProvider');
  }
  return context;
}

interface PreferenceLink {
  label: string;
  description: string;
  section: 'units' | 'appearance' | 'backup' | null;
  href: '/settings' | '/about';
}

const PREFERENCE_LINKS: readonly PreferenceLink[] = [
  {
    label: 'MEASUREMENT UNITS',
    description: 'Bodyweight in kg or lb',
    section: 'units',
    href: '/settings',
  },
  {
    label: 'APPEARANCE',
    description: 'Light, dark, or system',
    section: 'appearance',
    href: '/settings',
  },
  {
    label: 'BACKUP & RESTORE',
    description: 'Export or restore your journal',
    section: 'backup',
    href: '/settings',
  },
  {
    label: 'ABOUT TQ SHREDS',
    description: 'Version and repository',
    section: null,
    href: '/about',
  },
] as const;

const ANIMATION_MS = 220;

/**
 * Monotonic token attached to preference navigations. It lets Settings scroll
 * to the requested section even when the route params are otherwise unchanged.
 */
let preferenceRequestToken = 0;
function nextPreferenceRequestToken(): string {
  preferenceRequestToken += 1;
  return String(preferenceRequestToken);
}

/**
 * Slide-out navigation drawer rendered above the router stack. It is always
 * mounted so the open and close transitions can animate, but it ignores touch
 * while closed.
 */
export function DrawerHost() {
  const { isOpen, close } = useDrawer();
  const { styles } = useThemeStyles(createStyles);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const progress = useMemo(() => new Animated.Value(0), []);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch(() => {
        // Keep the default (animation on) when the platform cannot answer.
      });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    Animated.timing(progress, {
      duration: reduceMotion ? 0 : ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
      toValue: isOpen ? 1 : 0,
      useNativeDriver: true,
    }).start();
  }, [isOpen, progress, reduceMotion]);

  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [close, isOpen]);

  const drawerWidth = Math.min(340, Math.round(width * 0.86));
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-drawerWidth, 0],
  });
  const backdropOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.55],
  });

  return (
    <View
      accessibilityViewIsModal={isOpen}
      pointerEvents={isOpen ? 'auto' : 'none'}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <Pressable
          accessibilityLabel="Close navigation menu"
          accessibilityRole="button"
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.panel,
          {
            paddingBottom: insets.bottom + 16,
            paddingTop: insets.top + 14,
            transform: [{ translateX }],
            width: drawerWidth,
          },
        ]}
      >
        <DrawerContent onNavigate={close} />
      </Animated.View>
    </View>
  );
}

function DrawerContent({ onNavigate }: { onNavigate: () => void }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const pathname = usePathname();
  const currentParams = useLocalSearchParams<{ dayId?: string }>();
  const { isOpen } = useDrawer();
  const { colors } = useTheme();
  const { styles } = useThemeStyles(createStyles);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [name, setName] = useState(DEFAULT_DISPLAY_NAME);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getDisplayName(db)
      .then((stored) => {
        if (active) setName(stored);
      })
      .catch(() => {
        // A read failure keeps the first-run default visible.
      });
    return () => {
      active = false;
    };
  }, [db]);

  useEffect(() => {
    // Always reveal the profile header when the drawer opens, even if the
    // previous session left the list scrolled down.
    if (isOpen) {
      scrollRef.current?.scrollTo({ animated: false, y: 0 });
    }
  }, [isOpen]);

  const startEditing = () => {
    setDraft(name);
    setError(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setError(null);
  };

  const saveName = async () => {
    const parsed = parseDisplayName(draft);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    setSaving(true);
    try {
      const saved = await setDisplayName(db, draft);
      setName(saved);
      setEditing(false);
      setError(null);
    } catch {
      setError('Could not save your name. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const openDestination = async (destination: DrawerDestination) => {
    onNavigate();
    if (destination.needsDay) {
      // Keep the date the user is already looking at; otherwise resolve today.
      const currentDayId =
        typeof currentParams.dayId === 'string'
          ? Number.parseInt(currentParams.dayId, 10)
          : NaN;
      if (Number.isInteger(currentDayId) && currentDayId > 0) {
        router.navigate({
          pathname: destination.href,
          params: { dayId: String(currentDayId) },
        });
        return;
      }
      try {
        const dayId = await getTodayDayId(db);
        router.navigate({
          pathname: destination.href,
          params: { dayId: String(dayId) },
        });
        return;
      } catch {
        // Fall through to the route's own day resolution.
      }
    }
    router.navigate(destination.href);
  };

  const openPreference = (link: PreferenceLink) => {
    onNavigate();
    if (link.section === null) {
      router.navigate(link.href);
      return;
    }
    router.navigate({
      pathname: link.href,
      params: { section: link.section, at: nextPreferenceRequestToken() },
    });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.brandRow}>
        <AppLogo height={38} />
        <Text style={styles.brandCaption}>JOURNAL</Text>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{displayInitials(name)}</Text>
        </View>
        <View style={styles.profileCopy}>
          {editing ? (
            <>
              <TextInput
                accessibilityLabel="Display name"
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={40}
                onChangeText={setDraft}
                onSubmitEditing={() => void saveName()}
                placeholder="Your Name"
                placeholderTextColor={colors.placeholder}
                returnKeyType="done"
                style={styles.nameInput}
                value={draft}
              />
              {error ? <Text style={styles.nameError}>{error}</Text> : null}
              <View style={styles.editRow}>
                <Pressable
                  accessibilityLabel="Save display name"
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => void saveName()}
                  style={({ pressed }) => [
                    styles.saveButton,
                    saving && styles.disabledControl,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.saveButtonText}>{saving ? 'SAVING…' : 'SAVE'}</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="Cancel editing display name"
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={cancelEditing}
                  style={({ pressed }) => [
                    styles.cancelButton,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.cancelButtonText}>CANCEL</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.profileName}>{name}</Text>
              <Text style={styles.profileMeta}>LOCAL PROFILE</Text>
              <Pressable
                accessibilityLabel="Edit display name"
                accessibilityRole="button"
                onPress={startEditing}
                style={({ pressed }) => [styles.editButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.editButtonText}>EDIT PROFILE</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>

      <Text accessibilityRole="header" style={styles.sectionLabel}>
        NAVIGATION
      </Text>
      {DRAWER_DESTINATIONS.map((destination) => {
        const active = isDestinationActive(pathname, destination.href);
        return (
          <Pressable
            accessibilityLabel={`${destination.label}: ${destination.description}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            key={destination.key}
            onPress={() => void openDestination(destination)}
            style={({ pressed }) => [
              styles.navItem,
              active && styles.navItemActive,
              pressed && styles.buttonPressed,
            ]}
          >
            <View style={[styles.navMarker, active && styles.navMarkerActive]} />
            <View style={styles.navCopy}>
              <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                {destination.label}
              </Text>
              <Text style={styles.navDescription}>{destination.description}</Text>
            </View>
            {active ? <Text style={styles.currentTag}>CURRENT</Text> : null}
          </Pressable>
        );
      })}

      <Text accessibilityRole="header" style={styles.sectionLabel}>
        APP PREFERENCES
      </Text>
      {PREFERENCE_LINKS.map((link) => (
        <Pressable
          accessibilityLabel={`${link.label}: ${link.description}`}
          accessibilityRole="button"
          key={link.label}
          onPress={() => openPreference(link)}
          style={({ pressed }) => [styles.navItem, pressed && styles.buttonPressed]}
        >
          <View style={styles.navMarker} />
          <View style={styles.navCopy}>
            <Text style={styles.navLabel}>{link.label}</Text>
            <Text style={styles.navDescription}>{link.description}</Text>
          </View>
        </Pressable>
      ))}

      <Text style={styles.footerNote}>LOCAL-FIRST / YOUR DATA STAYS HERE</Text>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      backgroundColor: colors.scrim,
      bottom: 0,
      left: 0,
      position: 'absolute',
      right: 0,
      top: 0,
    },
    panel: {
      backgroundColor: colors.surfaceRaised,
      borderRightColor: colors.border,
      borderRightWidth: 2,
      bottom: 0,
      elevation: 12,
      left: 0,
      position: 'absolute',
      top: 0,
    },
    content: {
      paddingBottom: 24,
      paddingHorizontal: 18,
    },
    brandRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    brandCaption: {
      color: colors.textMuted,
      fontFamily: 'sans-serif-condensed',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 2,
    },
    profileCard: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 2,
      flexDirection: 'row',
      gap: 12,
      padding: 12,
    },
    avatar: {
      alignItems: 'center',
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
      borderRadius: 26,
      borderWidth: 2,
      height: 52,
      justifyContent: 'center',
      width: 52,
    },
    avatarText: {
      color: colors.text,
      fontFamily: 'sans-serif-condensed',
      fontSize: 19,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
    profileCopy: {
      flex: 1,
    },
    profileName: {
      color: colors.text,
      fontFamily: 'sans-serif-condensed',
      fontSize: 18,
      fontWeight: '900',
      letterSpacing: 0.4,
    },
    profileMeta: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.6,
      marginTop: 2,
    },
    editButton: {
      alignSelf: 'flex-start',
      marginTop: 8,
      paddingVertical: 4,
    },
    editButtonText: {
      color: colors.secondaryText,
      fontSize: 11,
      fontWeight: '900',
      letterSpacing: 1.2,
    },
    nameInput: {
      backgroundColor: colors.inputBackground,
      borderColor: colors.inputBorder,
      borderWidth: 2,
      color: colors.text,
      fontSize: 16,
      fontWeight: '700',
      minHeight: 42,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },
    nameError: {
      color: colors.error,
      fontSize: 11,
      fontWeight: '700',
      marginTop: 6,
    },
    editRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 8,
    },
    saveButton: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      justifyContent: 'center',
      minHeight: 36,
      paddingHorizontal: 14,
    },
    saveButtonText: {
      color: colors.onAccent,
      fontSize: 11,
      fontWeight: '900',
      letterSpacing: 1.2,
    },
    cancelButton: {
      alignItems: 'center',
      borderColor: colors.border,
      borderWidth: 2,
      justifyContent: 'center',
      minHeight: 36,
      paddingHorizontal: 12,
    },
    cancelButtonText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '900',
      letterSpacing: 1.2,
    },
    sectionLabel: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 2,
      marginBottom: 8,
      marginTop: 22,
    },
    navItem: {
      alignItems: 'center',
      borderBottomColor: colors.separator,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: 10,
      minHeight: 54,
      paddingHorizontal: 6,
      paddingVertical: 8,
    },
    navItemActive: {
      backgroundColor: colors.accentSoft,
    },
    navMarker: {
      backgroundColor: colors.border,
      height: 18,
      width: 3,
    },
    navMarkerActive: {
      backgroundColor: colors.accent,
    },
    navCopy: {
      flex: 1,
    },
    navLabel: {
      color: colors.text,
      fontFamily: 'sans-serif-condensed',
      fontSize: 14,
      fontWeight: '800',
      letterSpacing: 1.2,
    },
    navLabelActive: {
      color: colors.text,
      fontWeight: '900',
    },
    navDescription: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 1,
    },
    currentTag: {
      color: colors.text,
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 1.4,
    },
    footerNote: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.6,
      marginTop: 22,
      textAlign: 'center',
    },
    buttonPressed: {
      opacity: 0.7,
    },
    disabledControl: {
      opacity: 0.55,
    },
  });
