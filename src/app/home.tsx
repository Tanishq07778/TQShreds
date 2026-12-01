import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import AppFooter from '../components/AppFooter';
import GearButton from '../components/GearButton';
import MotivationalQuote from '../components/MotivationalQuote';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import {
  addBodyweightEntry,
  addWaterEntry,
  getBodyweightUnit,
  getDailyNutritionTotals,
  getMacroTargets,
  getNoteForDay,
  getTodayDayId,
  getWaterTarget,
  getWaterTotalForDay,
  getWorkoutsForDay,
  upsertNoteForDay,
} from '../lib/data';
import type { NutritionTotals } from '../lib/data/nutrition';
import type { Workout } from '../lib/data/workouts';
import { getLatestBodyweightForDay } from '../lib/data/tracking';
import { getTargetPercent } from '../lib/home';
import {
  bodyweightUnitName,
  parseBodyweightInputForUnit,
  toDisplayBodyweight,
  type BodyweightUnit,
} from '../lib/units';

const EMPTY_NUTRITION: NutritionTotals = {
  calories: 0,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
};

function formatTodayDate(date: Date): string {
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  return `${weekdays[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()}`;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function ProgressBar({ percent, color }: { percent: number | null; color?: string }) {
  const { colors, styles } = useThemeStyles(createStyles);
  const fill = color ?? colors.accent;
  return (
    <View accessible accessibilityRole="progressbar" style={styles.progressTrack}>
      <View
        style={[
          styles.progressFill,
          { backgroundColor: fill, width: `${percent ?? 0}%` },
        ]}
      />
    </View>
  );
}

function MacroProgressRow({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number | null;
  color: string;
}) {
  const { styles } = useThemeStyles(createStyles);
  const percent = target === null ? null : getTargetPercent(value, target);
  const targetText = target !== null && target > 0 ? `of ${formatNumber(target)} g` : 'target not set';

  return (
    <View style={styles.macroRow}>
      <View style={styles.macroMeta}>
        <Text style={styles.macroLabel}>{label}</Text>
        <Text style={styles.macroValue}>
          {formatNumber(value)} g <Text style={styles.macroTarget}>{targetText}</Text>
        </Text>
      </View>
      <ProgressBar percent={percent} color={color} />
    </View>
  );
}

export default function HomeRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [todayDayId, setTodayDayId] = useState<number | null>(null);
  const [todayNutrition, setTodayNutrition] = useState(EMPTY_NUTRITION);
  const [macroTargets, setMacroTargets] = useState<NutritionTotals | null>(null);
  const [waterTotal, setWaterTotal] = useState(0);
  const [waterTarget, setWaterTarget] = useState<number | null>(null);
  const [bodyweight, setBodyweight] = useState<number | null>(null);
  const [bodyweightUnit, setBodyweightUnit] = useState<BodyweightUnit>('kg');
  const [activeWorkout, setActiveWorkout] = useState<Workout | null>(null);
  const [completedWorkoutCount, setCompletedWorkoutCount] = useState(0);
  const [note, setNote] = useState('');
  const [isNoteDirty, setIsNoteDirty] = useState(false);
  const [isBodyweightOpen, setIsBodyweightOpen] = useState(false);
  const [bodyweightDraft, setBodyweightDraft] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [isSavingBodyweight, setIsSavingBodyweight] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [todayLabel, setTodayLabel] = useState(() => formatTodayDate(new Date()));

  const loadHome = useCallback(async (refresh = false) => {
    // Re-read the clock on every load/focus so the hero date stays correct if
    // the screen was left mounted across midnight.
    setTodayLabel(formatTodayDate(new Date()));

    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setLoadError(null);

    try {
      const dayId = await getTodayDayId(db);
      const [workouts, nutrition, water, target, weight, targets, todayNote, weightUnit] =
        await Promise.all([
          getWorkoutsForDay(db, dayId),
          getDailyNutritionTotals(db, dayId),
          getWaterTotalForDay(db, dayId),
          getWaterTarget(db),
          getLatestBodyweightForDay(db, dayId),
          getMacroTargets(db),
          getNoteForDay(db, dayId),
          getBodyweightUnit(db),
        ]);

      setTodayDayId(dayId);
      setTodayNutrition(nutrition);
      setWaterTotal(water);
      setWaterTarget(target);
      setBodyweight(weight?.weight_kg ?? null);
      setMacroTargets(targets);
      setBodyweightUnit(weightUnit);
      setActiveWorkout(workouts.find((workout) => workout.completed_at === null) ?? null);
      setCompletedWorkoutCount(workouts.filter((workout) => workout.completed_at !== null).length);
      setNote(todayNote?.content ?? '');
      setIsNoteDirty(false);
    } catch (error) {
      console.error('Home initialization error:', error);
      setLoadError("Today's journal could not be loaded. Try again.");
    } finally {
      if (refresh) {
        setIsRefreshing(false);
      } else {
        setIsLoading(false);
      }
    }
  }, [db]);

  const hasLoadedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasLoadedRef.current) {
        hasLoadedRef.current = true;
        void loadHome();
        return;
      }
      // Refresh quietly when returning from another screen (for example the workout logger).
      void loadHome(true);
    }, [loadHome]),
  );

  const handleAddWater = async (amountMl: number) => {
    if (todayDayId === null) return;

    setActionMessage(null);
    try {
      await addWaterEntry(db, todayDayId, amountMl);
      setWaterTotal((current) => current + amountMl);
      setActionMessage(`${amountMl} ml added to today's water total.`);
    } catch (error) {
      console.error('Water entry error:', error);
      setActionMessage('Water could not be logged. Try again.');
    }
  };

  const handleSaveBodyweight = async () => {
    if (todayDayId === null) return;

    const parsedWeight = parseBodyweightInputForUnit(bodyweightDraft, bodyweightUnit);
    if ('error' in parsedWeight) {
      setActionMessage(parsedWeight.error);
      return;
    }

    setIsSavingBodyweight(true);
    setActionMessage(null);
    try {
      await addBodyweightEntry(db, todayDayId, parsedWeight.valueKg);
      setBodyweight(parsedWeight.valueKg);
      setBodyweightDraft('');
      setIsBodyweightOpen(false);
      setActionMessage('Bodyweight saved for today.');
    } catch (error) {
      console.error('Bodyweight entry error:', error);
      setActionMessage('Bodyweight could not be saved. Try again.');
    } finally {
      setIsSavingBodyweight(false);
    }
  };

  const handleSaveNote = async () => {
    if (todayDayId === null) return;

    setIsSavingNote(true);
    setActionMessage(null);
    try {
      await upsertNoteForDay(db, todayDayId, note);
      setIsNoteDirty(false);
      setActionMessage('Note saved to today\'s journal.');
    } catch (error) {
      console.error('Note save error:', error);
      setActionMessage('Note could not be saved. Try again.');
    } finally {
      setIsSavingNote(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Preparing today&apos;s journal</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            TODAY IS PAUSED
          </Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading today's journal"
            accessibilityRole="button"
            onPress={() => void loadHome()}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>TRY AGAIN</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const workoutStatus = activeWorkout
    ? 'IN PROGRESS'
    : completedWorkoutCount > 0
      ? 'LOGGED'
      : 'NOT LOGGED';
  const workoutDescription = activeWorkout
    ? activeWorkout.title.trim() || 'Workout in progress'
    : completedWorkoutCount > 0
      ? `${completedWorkoutCount} workout${completedWorkoutCount === 1 ? '' : 's'} completed today`
      : 'No workout logged yet';
  const caloriesTarget = macroTargets?.calories ?? null;
  const caloriesPercent = caloriesTarget === null
    ? null
    : getTargetPercent(todayNutrition.calories, caloriesTarget);
  const waterPercent = waterTarget === null
    ? null
    : getTargetPercent(waterTotal, waterTarget);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={colors.statusBar} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            colors={[colors.accent]}
            onRefresh={() => void loadHome(true)}
            refreshing={isRefreshing}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.topBar}>
          <DrawerButton />
          <AppLogo />
          <View style={styles.topBarActions}>
            <Pressable
              accessibilityLabel="Open calendar"
              accessibilityRole="button"
              onPress={() => router.push('/calendar')}
              style={({ pressed }) => [styles.topAction, pressed && styles.buttonPressed]}
            >
              <Text style={styles.topActionText}>CALENDAR</Text>
            </Pressable>
            <GearButton onPress={() => router.push('/settings')} />
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroTitle}>TODAY</Text>
          <Text style={styles.heroDate}>{todayLabel}</Text>
          <Text style={styles.heroCopy}>
            Train, eat, track. Your journal keeps the signal clear.
          </Text>
          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterLabel}>DAY STATUS</Text>
            <Text style={styles.heroFooterValue}>
              {completedWorkoutCount > 0 || todayNutrition.calories > 0 || waterTotal > 0
                ? 'IN MOTION'
                : 'READY TO LOG'}
            </Text>
          </View>
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>LOG THE DAY</Text>
          <Pressable
            accessibilityLabel="View today's day overview"
            accessibilityRole="button"
            disabled={todayDayId === null}
            onPress={() => {
              if (todayDayId !== null) {
                router.push({ pathname: '/day-overview', params: { dayId: String(todayDayId) } });
              }
            }}
            style={({ pressed }) => [
              styles.sectionAction,
              todayDayId === null && styles.disabledControl,
              pressed && todayDayId !== null && styles.buttonPressed,
            ]}
          >
            <Text style={styles.sectionActionText}>VIEW DAY</Text>
          </Pressable>
        </View>

        <View style={styles.workoutBand}>
          <View style={styles.workoutHeader}>
            <Text style={styles.bandLabel}>WORKOUT</Text>
            <View style={styles.statusLockup}>
              <View style={[styles.statusMark, { backgroundColor: activeWorkout ? colors.accent : colors.onSecondary }]} />
              <Text style={styles.statusText}>{workoutStatus}</Text>
            </View>
          </View>
          <Text style={styles.bandTitle}>{workoutDescription}</Text>
          <Text style={styles.bandCopy}>
            {activeWorkout
              ? 'Finish the session in the workout logger.'
              : 'Your workout history will appear here when logged.'}
          </Text>
          <Pressable
            accessibilityLabel={activeWorkout ? 'Continue active workout' : 'Open workout logger'}
            accessibilityRole="button"
            disabled={todayDayId === null}
            onPress={() => {
              if (todayDayId !== null) {
                router.push({ pathname: '/workout', params: { dayId: String(todayDayId) } });
              }
            }}
            style={({ pressed }) => [
              styles.gatedButton,
              todayDayId === null && styles.disabledControl,
              pressed && todayDayId !== null && styles.buttonPressed,
            ]}
          >
            <Text style={styles.gatedButtonText}>
              {activeWorkout ? 'CONTINUE WORKOUT' : 'OPEN WORKOUT LOGGER'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.actionRow}>
          <Pressable
            accessibilityLabel="Open nutrition log"
            accessibilityRole="button"
            onPress={() => {
              if (todayDayId !== null) {
                router.push({ pathname: '/nutrition', params: { dayId: String(todayDayId) } });
              } else {
                router.push('/nutrition');
              }
            }}
            style={({ pressed }) => [styles.linkButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.linkButtonLabel}>NUTRITION</Text>
            <Text style={styles.linkButtonCopy}>Add food and review meals</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Open today's overview"
            accessibilityRole="button"
            disabled={todayDayId === null}
            onPress={() => {
              if (todayDayId !== null) {
                router.push({ pathname: '/day-overview', params: { dayId: String(todayDayId) } });
              }
            }}
            style={({ pressed }) => [
              styles.linkButton,
              todayDayId === null && styles.disabledControl,
              pressed && todayDayId !== null && styles.buttonPressed,
            ]}
          >
            <Text style={styles.linkButtonLabel}>DAY OVERVIEW</Text>
            <Text style={styles.linkButtonCopy}>See the full snapshot</Text>
          </Pressable>
        </View>

        <View style={styles.insightRow}>
          <Pressable
            accessibilityLabel="Open progress tracking"
            accessibilityRole="button"
            onPress={() => router.push('/progress')}
            style={({ pressed }) => [
              styles.progressLink,
              styles.insightBand,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.progressLinkLabel}>PROGRESS</Text>
            <Text style={styles.progressLinkCopy}>Trends</Text>
            <Text style={styles.progressLinkChevron}>›</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Open stats"
            accessibilityRole="button"
            onPress={() => router.push('/stats')}
            style={({ pressed }) => [
              styles.statsLink,
              styles.insightBand,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.statsLinkLabel}>STATS</Text>
            <Text style={styles.statsLinkCopy}>Totals</Text>
            <Text style={styles.statsLinkChevron}>›</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>FUEL</Text>
          <View style={styles.metricHeader}>
            <View>
              <Text style={styles.metricLabel}>CALORIES</Text>
              <Text style={styles.metricValue}>
                {formatNumber(todayNutrition.calories)} <Text style={styles.metricUnit}>kcal</Text>
              </Text>
            </View>
            <Text style={styles.metricTarget}>
              {caloriesTarget !== null && caloriesTarget > 0
                ? `of ${formatNumber(caloriesTarget)} kcal`
                : 'target not set'}
            </Text>
          </View>
          <ProgressBar percent={caloriesPercent} color={colors.accent} />
          {macroTargets === null ? (
            <Text style={styles.helperText}>
              No macro targets yet. Your logged nutrition still counts.
            </Text>
          ) : null}
          <MacroProgressRow
            color={colors.error}
            label="Protein"
            target={macroTargets?.protein_g ?? null}
            value={todayNutrition.protein_g}
          />
          <MacroProgressRow
            color={colors.warning}
            label="Carbs"
            target={macroTargets?.carbs_g ?? null}
            value={todayNutrition.carbs_g}
          />
          <MacroProgressRow
            color={colors.info}
            label="Fat"
            target={macroTargets?.fat_g ?? null}
            value={todayNutrition.fat_g}
          />
        </View>

        <View style={[styles.section, styles.hydrationSection]}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, styles.onDarkText]}>
              HYDRATION
            </Text>
            <Text style={[styles.sectionAside, styles.onDarkMuted]}>OFFLINE / LOCAL</Text>
          </View>
          <View style={styles.metricHeader}>
            <View>
              <Text style={[styles.metricLabel, styles.onDarkMuted]}>WATER</Text>
              <Text style={[styles.metricValue, styles.onDarkText]}>
                {formatNumber(waterTotal)} <Text style={[styles.metricUnit, styles.onDarkMuted]}>ml</Text>
              </Text>
            </View>
            <Text style={[styles.metricTarget, styles.onDarkMuted]}>
              {waterTarget !== null ? `of ${formatNumber(waterTarget)} ml` : 'target unavailable'}
            </Text>
          </View>
          <ProgressBar percent={waterPercent} color={colors.secondary} />
          <View style={styles.quickAddRow}>
            <Text style={styles.quickAddLabel}>QUICK ADD</Text>
            <View style={styles.quickAddButtons}>
              {[250, 500].map((amountMl) => (
                <Pressable
                  accessibilityLabel={`Add ${amountMl} millilitres of water`}
                  accessibilityRole="button"
                  key={amountMl}
                  onPress={() => void handleAddWater(amountMl)}
                  style={({ pressed }) => [styles.quickAddButton, pressed && styles.buttonPressed]}
                >
                  <Text style={styles.quickAddButtonText}>+{amountMl} ML</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>BODYWEIGHT</Text>
            <Text style={styles.sectionAside}>{bodyweightUnit.toUpperCase()}</Text>
          </View>
          <View style={styles.valueActionRow}>
            <View>
              <Text style={styles.metricLabel}>LATEST TODAY</Text>
              <Text style={styles.metricValue}>
                {bodyweight === null
                  ? '—'
                  : formatNumber(toDisplayBodyweight(bodyweight, bodyweightUnit))}{' '}
                <Text style={styles.metricUnit}>{bodyweightUnit}</Text>
              </Text>
            </View>
            <Pressable
              accessibilityLabel={isBodyweightOpen ? 'Close bodyweight entry' : 'Log bodyweight'}
              accessibilityRole="button"
              onPress={() => {
                setActionMessage(null);
                setIsBodyweightOpen((open) => !open);
              }}
              style={({ pressed }) => [styles.outlineButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.outlineButtonText}>{isBodyweightOpen ? 'CANCEL' : 'LOG WEIGHT'}</Text>
            </Pressable>
          </View>
          {isBodyweightOpen ? (
            <View style={styles.inputRow}>
              <TextInput
                accessibilityLabel={`Bodyweight in ${bodyweightUnitName(bodyweightUnit)}`}
                autoFocus
                keyboardType="decimal-pad"
                onChangeText={setBodyweightDraft}
                onSubmitEditing={() => void handleSaveBodyweight()}
                placeholder={bodyweightUnit === 'kg' ? 'e.g. 72.5' : 'e.g. 160'}
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                style={styles.textInput}
                value={bodyweightDraft}
              />
              <Pressable
                accessibilityLabel="Save bodyweight"
                accessibilityRole="button"
                disabled={isSavingBodyweight}
                onPress={() => void handleSaveBodyweight()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  isSavingBodyweight && styles.disabledControl,
                  pressed && !isSavingBodyweight && styles.buttonPressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>{isSavingBodyweight ? 'SAVING' : 'SAVE'}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>NOTE TO SELF</Text>
          <TextInput
            accessibilityLabel="Today's note"
            maxLength={4000}
            multiline
            onChangeText={(value) => {
              setNote(value);
              setIsNoteDirty(true);
              setActionMessage(null);
            }}
            placeholder="How did today feel?"
            placeholderTextColor={colors.textMuted}
            style={[styles.textInput, styles.noteInput]}
            textAlignVertical="top"
            value={note}
          />
          <View style={styles.noteFooter}>
            <Text style={styles.helperText}>
              {isNoteDirty ? 'Unsaved changes' : note.trim() ? 'Saved for today' : 'Optional'}
            </Text>
            <Pressable
              accessibilityLabel="Save today's note"
              accessibilityRole="button"
              disabled={isSavingNote}
              onPress={() => void handleSaveNote()}
              style={({ pressed }) => [
                styles.primaryButton,
                isSavingNote && styles.disabledControl,
                pressed && !isSavingNote && styles.buttonPressed,
              ]}
            >
              <Text style={styles.primaryButtonText}>{isSavingNote ? 'SAVING' : 'SAVE NOTE'}</Text>
            </Pressable>
          </View>
        </View>

        {actionMessage ? (
          <Text accessibilityLiveRegion="polite" style={styles.actionMessage}>
            {actionMessage}
          </Text>
        ) : null}

        <MotivationalQuote screen="home" />
        <AppFooter />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    paddingBottom: 44,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  centeredState: {
    alignItems: 'flex-start',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  loadingText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 14,
  },
  errorTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: -1.5,
  },
  errorText: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 10,
    maxWidth: 320,
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  topBarActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  topAction: {
    alignItems: 'center',
    borderBottomColor: colors.accent,
    borderBottomWidth: 3,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 4,
  },
  topActionText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  hero: {
    backgroundColor: colors.inverseSurface,
    borderBottomRightRadius: 34,
    borderTopLeftRadius: 34,
    marginBottom: 30,
    marginTop: 18,
    overflow: 'hidden',
    padding: 22,
    position: 'relative',
  },
  heroAccent: {
    backgroundColor: colors.accent,
    height: 12,
    position: 'absolute',
    right: -10,
    top: 22,
    transform: [{ rotate: '-18deg' }],
    width: 96,
  },
  heroTitle: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 58,
    fontWeight: '900',
    letterSpacing: -2,
    lineHeight: 56,
  },
  heroDate: {
    color: colors.warning,
    fontFamily: 'sans-serif-condensed',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  heroCopy: {
    color: colors.inverseText,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 26,
    maxWidth: 260,
  },
  heroFooter: {
    alignItems: 'baseline',
    borderTopColor: colors.inverseBorder,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
    paddingTop: 14,
  },
  heroFooterLabel: {
    color: colors.secondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  heroFooterValue: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  section: {
    marginBottom: 30,
  },
  sectionHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  sectionAction: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingLeft: 12,
  },
  sectionActionText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  sectionAside: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  workoutBand: {
    backgroundColor: colors.secondary,
    borderBottomRightRadius: 24,
    borderTopLeftRadius: 24,
    marginBottom: 12,
    padding: 18,
  },
  workoutHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bandLabel: {
    color: colors.onSecondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  statusLockup: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  statusMark: {
    height: 9,
    marginRight: 7,
    width: 9,
  },
  statusText: {
    color: colors.onSecondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  bandTitle: {
    color: colors.onSecondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 29,
    marginTop: 20,
  },
  bandCopy: {
    color: colors.onSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  gatedButton: {
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    justifyContent: 'center',
    marginTop: 18,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  gatedButtonText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 32,
  },
  linkButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    flex: 1,
    justifyContent: 'center',
    minHeight: 84,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  linkButtonLabel: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  linkButtonCopy: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 7,
  },
  progressLink: {
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    marginBottom: 32,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  progressLinkLabel: {
    color: colors.warning,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  progressLinkCopy: {
    color: colors.inverseText,
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'right',
  },
  progressLinkChevron: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 22,
    fontWeight: '900',
  },
  insightRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 32,
  },
  insightBand: {
    flex: 1,
    gap: 6,
    marginBottom: 0,
    paddingHorizontal: 12,
  },
  statsLink: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    flexDirection: 'row',
  },
  statsLinkLabel: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  statsLinkCopy: {
    color: colors.text,
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'right',
  },
  statsLinkChevron: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 22,
    fontWeight: '900',
  },
  metricHeader: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 11,
  },
  metricLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  metricValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -1,
    lineHeight: 39,
    marginTop: 2,
  },
  metricUnit: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0,
  },
  metricTarget: {
    color: colors.textMuted,
    fontSize: 13,
    paddingBottom: 4,
    textAlign: 'right',
  },
  progressTrack: {
    backgroundColor: colors.warning,
    borderRadius: 999,
    height: 10,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    borderRadius: 999,
    height: '100%',
    minWidth: 0,
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
  },
  macroRow: {
    marginTop: 18,
  },
  macroMeta: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  macroLabel: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: '800',
  },
  macroValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  macroTarget: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '400',
  },
  hydrationSection: {
    backgroundColor: colors.inverseSurface,
    marginHorizontal: -20,
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  onDarkText: {
    color: colors.inverseText,
  },
  onDarkMuted: {
    color: colors.secondary,
  },
  quickAddRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
    marginTop: 20,
  },
  quickAddLabel: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  quickAddButtons: {
    flexDirection: 'row',
    gap: 8,
    marginLeft: 'auto',
  },
  quickAddButton: {
    alignItems: 'center',
    backgroundColor: colors.secondary,
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 82,
    paddingHorizontal: 10,
  },
  quickAddButtonText: {
    color: colors.onSecondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  valueActionRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  outlineButton: {
    alignItems: 'center',
    borderColor: colors.accent,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 13,
  },
  outlineButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  inputRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  textInput: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderWidth: 1,
    color: colors.text,
    flex: 1,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  noteInput: {
    minHeight: 108,
    paddingTop: 13,
  },
  noteFooter: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 15,
  },
  primaryButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  actionMessage: {
    backgroundColor: colors.warning,
    color: colors.onAccent,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  disabledControl: {
    opacity: 0.5,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
