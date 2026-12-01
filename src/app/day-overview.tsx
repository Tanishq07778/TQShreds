import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppFooter from '../components/AppFooter';
import MotivationalQuote from '../components/MotivationalQuote';
import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import { getDaySnapshot, type DaySnapshot } from '../lib/data/day-overview';
import { getBodyweightUnit } from '../lib/data/settings';
import type { WorkoutExercise, WorkoutWithExercises } from '../lib/data/workouts';
import { formatIsoDate, formatNumber, formatWorkoutSet } from '../lib/format';
import { getTargetPercent } from '../lib/home';
import { toDisplayBodyweight, type BodyweightUnit } from '../lib/units';

function ProgressBar({
  percent,
  color,
}: {
  percent: number | null;
  color?: string;
}) {
  const { colors, styles } = useThemeStyles(createStyles);
  const fill = color ?? colors.accent;
  return (
    <View accessible accessibilityRole="progressbar" style={styles.progressTrack}>
      <View
        style={[styles.progressFill, { backgroundColor: fill, width: `${percent ?? 0}%` }]}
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

function WorkoutExerciseBlock({ exercise }: { exercise: WorkoutExercise }) {
  const { colors, styles } = useThemeStyles(createStyles);
  return (
    <View style={styles.exerciseBlock}>
      <View style={styles.exerciseHeader}>
        <Text style={styles.exerciseName}>{exercise.exercise_name}</Text>
        <Text style={styles.exerciseCategory}>{exercise.exercise_category}</Text>
      </View>
      {exercise.sets.length === 0 ? (
        <Text style={styles.emptyText}>No sets logged.</Text>
      ) : (
        exercise.sets.map((set) => (
          <View key={set.id} style={styles.setRow}>
            <Text style={styles.setNumber}>{set.set_number}</Text>
            <Text style={styles.setDetail}>{formatWorkoutSet(set)}</Text>
            <Text
              style={[
                styles.setStatus,
                { color: set.completed === 1 ? colors.accent : colors.textMuted },
              ]}
            >
              {set.completed === 1 ? 'DONE' : 'PENDING'}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

function WorkoutBlock({ workout }: { workout: WorkoutWithExercises }) {
  const { colors, styles } = useThemeStyles(createStyles);
  const isCompleted = workout.completed_at !== null;

  return (
    <View style={styles.workoutBlock}>
      <View style={styles.workoutHeader}>
        <Text style={styles.workoutTitle}>{workout.title.trim() || 'Workout'}</Text>
        <View
          style={[styles.statusChip, { backgroundColor: isCompleted ? colors.accent : colors.text }]}
        >
          <Text style={styles.statusChipText}>{isCompleted ? 'COMPLETED' : 'IN PROGRESS'}</Text>
        </View>
      </View>
      {workout.notes ? <Text style={styles.workoutNotes}>{workout.notes}</Text> : null}
      {workout.exercises.length === 0 ? (
        <Text style={styles.emptyText}>No exercises logged.</Text>
      ) : (
        workout.exercises.map((exercise) => (
          <WorkoutExerciseBlock key={exercise.id} exercise={exercise} />
        ))
      )}
    </View>
  );
}

export default function DayOverviewRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const { dayId: dayIdParam } = useLocalSearchParams<{ dayId?: string }>();
  const parsedDayId = typeof dayIdParam === 'string' ? Number.parseInt(dayIdParam, 10) : NaN;
  const dayId = Number.isInteger(parsedDayId) && parsedDayId > 0 ? parsedDayId : null;

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [snapshot, setSnapshot] = useState<DaySnapshot | null>(null);
  const [bodyweightUnit, setBodyweightUnit] = useState<BodyweightUnit>('kg');

  const loadDay = useCallback(async () => {
    if (dayId === null) {
      setLoadError('No day was selected. Open the day from the calendar or home.');
      setIsNotFound(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    setIsNotFound(false);

    try {
      const [data, weightUnit] = await Promise.all([
        getDaySnapshot(db, dayId),
        getBodyweightUnit(db),
      ]);
      if (data === null) {
        setIsNotFound(true);
      } else {
        setSnapshot(data);
        setBodyweightUnit(weightUnit);
      }
    } catch (error) {
      console.error('Day overview load error:', error);
      setLoadError('This day could not be loaded. Try again.');
    } finally {
      setIsLoading(false);
    }
  }, [db, dayId]);

  useFocusEffect(
    useCallback(() => {
      void loadDay();
    }, [loadDay]),
  );

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }, [router]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Reading this day</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError !== null) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            THIS DAY IS UNAVAILABLE
          </Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading this day"
            accessibilityRole="button"
            onPress={() => void loadDay()}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>TRY AGAIN</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.outlineButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.outlineButtonText}>BACK</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (isNotFound || snapshot === null) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            DAY NOT FOUND
          </Text>
          <Text style={styles.errorText}>This day is not in your journal yet.</Text>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>BACK</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const hasCompletedWorkout = snapshot.workouts.some((workout) => workout.completed_at !== null);
  const hasActiveWorkout = snapshot.workouts.some((workout) => workout.completed_at === null);
  const hasActivity =
    hasCompletedWorkout ||
    snapshot.nutrition.calories > 0 ||
    snapshot.waterTotalMl > 0 ||
    snapshot.bodyweight !== null ||
    snapshot.note !== null;
  const dayStatus = hasCompletedWorkout
    ? 'WORKOUT LOGGED'
    : hasActivity
      ? 'IN MOTION'
      : 'NOT LOGGED';
  const caloriesTarget = snapshot.macroTargets?.calories ?? null;
  const waterTarget = snapshot.waterTargetMl;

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
              <Text style={styles.backButtonText}>‹ BACK</Text>
            </Pressable>
          </View>
          <Text style={styles.topActionText}>DAY OVERVIEW</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroKicker}>JOURNAL DAY</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>
            {formatIsoDate(snapshot.day.date)}
          </Text>
          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterLabel}>DAY STATUS</Text>
            <Text style={styles.heroFooterValue}>{dayStatus}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              WORKOUT
            </Text>
            <Text style={styles.sectionAside}>
              {snapshot.workouts.length} SESSION{snapshot.workouts.length === 1 ? '' : 'S'}
            </Text>
          </View>
          {snapshot.workouts.length === 0 ? (
            <Text style={styles.emptyText}>No workout logged for this day.</Text>
          ) : (
            snapshot.workouts.map((workout) => <WorkoutBlock key={workout.id} workout={workout} />)
          )}
          <Pressable
            accessibilityLabel={
              hasActiveWorkout ? 'Continue the active workout' : 'Open the workout logger'
            }
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/workout',
                params: { dayId: String(snapshot.day.id) },
              })
            }
            style={({ pressed }) => [styles.workoutAction, pressed && styles.buttonPressed]}
          >
            <Text style={styles.workoutActionText}>
              {hasActiveWorkout ? 'CONTINUE WORKOUT' : 'OPEN WORKOUT LOGGER'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            FUEL
          </Text>
          <View style={styles.metricHeader}>
            <View>
              <Text style={styles.metricLabel}>CALORIES</Text>
              <Text style={styles.metricValue}>
                {formatNumber(snapshot.nutrition.calories)}{' '}
                <Text style={styles.metricUnit}>kcal</Text>
              </Text>
            </View>
            <Text style={styles.metricTarget}>
              {caloriesTarget !== null && caloriesTarget > 0
                ? `of ${formatNumber(caloriesTarget)} kcal`
                : 'target not set'}
            </Text>
          </View>
          <ProgressBar
            percent={
              caloriesTarget === null
                ? null
                : getTargetPercent(snapshot.nutrition.calories, caloriesTarget)
            }
            color={colors.accent}
          />
          <MacroProgressRow
            color={colors.error}
            label="Protein"
            target={snapshot.macroTargets?.protein_g ?? null}
            value={snapshot.nutrition.protein_g}
          />
          <MacroProgressRow
            color={colors.warning}
            label="Carbs"
            target={snapshot.macroTargets?.carbs_g ?? null}
            value={snapshot.nutrition.carbs_g}
          />
          <MacroProgressRow
            color={colors.info}
            label="Fat"
            target={snapshot.macroTargets?.fat_g ?? null}
            value={snapshot.nutrition.fat_g}
          />
          {snapshot.macroTargets === null ? (
            <Text style={styles.helperText}>
              No macro targets yet. Your logged nutrition still counts.
            </Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            MEALS
          </Text>
          {/*
            Meals persist in the database even after their last entry is
            deleted. The nutrition log treats a day with no entries as empty,
            so ignore empty meal rows here too instead of showing
            "No items." for a day the log calls unlogged.
          */}
          {snapshot.meals.every((meal) => meal.items.length === 0) ? (
            <Text style={styles.emptyText}>No meals logged for this day.</Text>
          ) : (
            snapshot.meals
              .filter((meal) => meal.items.length > 0)
              .map((meal) => (
                <View key={meal.id} style={styles.mealBlock}>
                  <Text style={styles.mealName}>{meal.name}</Text>
                  {meal.items.map((item) => (
                    <Text key={item.id} style={styles.mealItem}>
                      {item.food.name} · {formatNumber(item.quantity)}× {item.food.serving_basis}
                    </Text>
                  ))}
                </View>
              ))
          )}
          <Pressable
            accessibilityLabel="Open the nutrition log for this day"
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/nutrition',
                params: { dayId: String(snapshot.day.id) },
              })
            }
            style={({ pressed }) => [
              styles.nutritionAction,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.nutritionActionText}>OPEN NUTRITION LOG</Text>
          </Pressable>
        </View>

        <View style={styles.hydrationSection}>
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
                {formatNumber(snapshot.waterTotalMl)}{' '}
                <Text style={[styles.metricUnit, styles.onDarkMuted]}>ml</Text>
              </Text>
            </View>
            <Text style={[styles.metricTarget, styles.onDarkMuted]}>
              of {formatNumber(waterTarget)} ml
            </Text>
          </View>
          <ProgressBar
            percent={getTargetPercent(snapshot.waterTotalMl, waterTarget)}
            color={colors.secondary}
          />
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            BODYWEIGHT
          </Text>
          {snapshot.bodyweight === null ? (
            <Text style={styles.emptyText}>No bodyweight logged for this day.</Text>
          ) : (
            <>
              <Text style={styles.metricValue}>
                {formatNumber(toDisplayBodyweight(snapshot.bodyweight.weight_kg, bodyweightUnit))}{' '}
                <Text style={styles.metricUnit}>{bodyweightUnit}</Text>
              </Text>
              <Text style={styles.helperText}>Latest entry for this day.</Text>
            </>
          )}
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            NOTE
          </Text>
          {snapshot.note === null ? (
            <Text style={styles.emptyText}>No note for this day.</Text>
          ) : (
            <Text style={styles.noteText}>{snapshot.note.content}</Text>
          )}
        </View>

        <MotivationalQuote screen="day-overview" />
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
  topBarBrand: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  logo: {
    marginRight: 14,
  },
  backButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingRight: 12,
  },
  backButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  topActionText: {
    color: colors.accent,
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
  heroKicker: {
    color: colors.secondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -1.2,
    lineHeight: 38,
    marginTop: 4,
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
  sectionAside: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
  },
  workoutBlock: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    marginBottom: 12,
    padding: 16,
  },
  workoutHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  workoutTitle: {
    color: colors.text,
    flexShrink: 1,
    fontFamily: 'sans-serif-condensed',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  statusChip: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    minHeight: 28,
    paddingHorizontal: 10,
  },
  statusChipText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  workoutNotes: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  workoutAction: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    marginTop: 4,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  workoutActionText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  nutritionAction: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center',
    marginTop: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  nutritionActionText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  exerciseBlock: {
    marginTop: 14,
  },
  exerciseHeader: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  exerciseName: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 16,
    fontWeight: '800',
  },
  exerciseCategory: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  setRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 8,
  },
  setNumber: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    width: 28,
  },
  setDetail: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  setStatus: {
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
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
  mealBlock: {
    borderColor: colors.border,
    borderWidth: 1,
    marginBottom: 10,
    padding: 14,
  },
  mealName: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 16,
    fontWeight: '900',
  },
  mealItem: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  hydrationSection: {
    backgroundColor: colors.inverseSurface,
    marginBottom: 30,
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
  noteText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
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
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
