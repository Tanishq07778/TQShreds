import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppFooter from '../components/AppFooter';
import MotivationalQuote from '../components/MotivationalQuote';
import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import GearButton from '../components/GearButton';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import {
  getCompletedWorkoutSummaries,
  getEarliestProgressDate,
  getExerciseProgressInRange,
  getNutritionDaysInRange,
} from '../lib/data/progress';
import type {
  CompletedWorkoutSummary,
  ExerciseProgressSummary,
  ProgressNutritionDay,
} from '../lib/data/progress';
import { getCardioTotalsInRange, getLifetimeWorkoutTotals } from '../lib/data/stats';
import type { CardioTotals, LifetimeWorkoutTotals } from '../lib/data/stats';
import {
  aggregateCountsByBucket,
  aggregateNutritionByBucket,
  buildProgressBuckets,
  daysBetweenInclusive,
  formatRangeLabel,
  getRangeBounds,
  PROGRESS_RANGES,
  toIsoDateLocal,
  type ProgressBucket,
  type ProgressRange,
} from '../lib/progress';
import {
  buildPeriodSnapshot,
  filterByPeriod,
  formatMinutes,
  formatSignedNumber,
  getAvailableStatsRanges,
  getDefaultStatsRange,
  getPeriodDelta,
  getStatsPeriods,
  summarizeNutrition,
  summarizeWorkouts,
  type StatsPeriodSnapshot,
} from '../lib/stats';
import {
  formatCompactIsoDate,
  formatDistance,
  formatNumber,
  formatVolumeKg,
  getProgressPercent,
} from '../lib/format';

const CHART_HEIGHT = 140;

function RangeSwitcher({
  available,
  range,
  onChange,
  isUpdating,
}: {
  available: ProgressRange[];
  range: ProgressRange;
  onChange: (range: ProgressRange) => void;
  isUpdating: boolean;
}) {
  const { styles } = useThemeStyles(createStyles);
  return (
    <View style={styles.rangeRow}>
      <View style={styles.rangeChips}>
        {PROGRESS_RANGES.filter((option) => available.includes(option.value)).map(
          (option) => {
            const selected = option.value === range;
            return (
              <Pressable
                accessibilityLabel={option.description}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={option.value}
                onPress={() => onChange(option.value)}
                style={({ pressed }) => [
                  styles.rangeChip,
                  selected && styles.rangeChipSelected,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  style={[styles.rangeChipText, selected && styles.rangeChipTextSelected]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          },
        )}
      </View>
      {isUpdating ? <Text style={styles.updatingText}>UPDATING…</Text> : null}
    </View>
  );
}

function AxisLabels({ buckets, showEvery }: { buckets: ProgressBucket[]; showEvery: boolean }) {
  const { styles } = useThemeStyles(createStyles);
  const visible =
    showEvery || buckets.length <= 2
      ? buckets
      : [buckets[0], buckets[Math.floor((buckets.length - 1) / 2)], buckets[buckets.length - 1]];

  return (
    <View style={styles.axisRow}>
      {visible.map((bucket, index) => (
        <Text
          key={bucket.startDate}
          style={[styles.axisText, index === 1 && styles.axisTextCenter]}
          numberOfLines={1}
        >
          {bucket.shortLabel}
        </Text>
      ))}
    </View>
  );
}

function BarChart({
  values,
  color,
  label,
}: {
  values: (number | null)[];
  color: string;
  label: string;
}) {
  const { styles } = useThemeStyles(createStyles);
  const max = values.reduce<number>((highest, value) => Math.max(highest, value ?? 0), 1);

  return (
    <View accessible accessibilityLabel={label} style={styles.chartCanvas}>
      <View style={styles.chartPlot}>
        {values.map((value, index) => (
          <View key={`bar-${index}`} style={styles.barSlot}>
            <View
              style={[
                styles.bar,
                { backgroundColor: color },
                value === null
                  ? styles.barEmpty
                  : { height: `${Math.max(2, (value / max) * 100)}%` },
              ]}
            />
          </View>
        ))}
        <View style={styles.chartBaseline} />
      </View>
    </View>
  );
}

function MetricCell({
  label,
  value,
  unit,
  divider,
  rowStart,
  compact,
}: {
  label: string;
  value: string;
  unit?: string;
  divider?: boolean;
  rowStart?: boolean;
  compact?: boolean;
}) {
  const { styles } = useThemeStyles(createStyles);
  return (
    <View
      style={[
        styles.metricGridCell,
        divider && styles.metricGridCellDivider,
        rowStart && styles.metricGridCellRowStart,
      ]}
    >
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, compact && styles.metricValueCompact]}>
        {value}
        {unit ? <Text style={styles.metricUnit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

interface ComparisonRow {
  label: string;
  value: string;
  delta: string;
}

function ComparisonCard({
  title,
  currentLabel,
  previousLabel,
  current,
  previous,
}: {
  title: string;
  currentLabel: string;
  previousLabel: string;
  current: StatsPeriodSnapshot;
  previous: StatsPeriodSnapshot;
}) {
  const { styles } = useThemeStyles(createStyles);
  const delta = getPeriodDelta(current, previous);

  const plural = (count: number, singular: string) =>
    `${formatSignedNumber(count)} ${singular}${Math.abs(count) === 1 ? '' : 's'}`;

  const rows: ComparisonRow[] = [
    {
      label: 'SESSIONS',
      value: String(current.sessionCount),
      delta: plural(delta.sessionCount, 'session'),
    },
    {
      label: 'VOLUME',
      value: formatVolumeKg(current.volume),
      delta: `${formatSignedNumber(delta.volume)} kg`,
    },
    {
      label: 'AVG KCAL',
      value: current.averageCalories === null ? '—' : formatNumber(current.averageCalories),
      delta:
        delta.averageCalories === null
          ? 'NO PRIOR DATA'
          : `${formatSignedNumber(delta.averageCalories)} kcal`,
    },
    {
      label: 'LOGGED DAYS',
      value: String(current.loggedDays),
      delta: plural(delta.loggedDays, 'day'),
    },
  ];

  return (
    <View style={styles.comparisonCard}>
      <View style={styles.comparisonHeader}>
        <Text style={styles.comparisonTitle}>{title}</Text>
        <Text style={styles.comparisonRange}>{currentLabel}</Text>
      </View>

      {rows.map((row) => (
        <View key={row.label} style={styles.comparisonRow}>
          <Text style={styles.comparisonLabel}>{row.label}</Text>
          <Text style={styles.comparisonValue}>{row.value}</Text>
          <Text
            style={[
              styles.comparisonDelta,
              row.delta.startsWith('+') && styles.comparisonDeltaUp,
            ]}
          >
            {row.delta}
          </Text>
        </View>
      ))}

      <Text style={styles.comparisonNote}>Compared with {previousLabel}</Text>
    </View>
  );
}

export default function StatsRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const [todayIso] = useState(() => toIsoDateLocal(new Date()));

  const [range, setRange] = useState<ProgressRange>('30d');
  const rangeRef = useRef<ProgressRange>('30d');
  const [availableRanges, setAvailableRanges] = useState<ProgressRange[]>(['all']);
  const [earliestIso, setEarliestIso] = useState<string | null>(null);
  const [buckets, setBuckets] = useState<ProgressBucket[]>([]);

  const [lifetime, setLifetime] = useState<LifetimeWorkoutTotals | null>(null);
  const [workouts, setWorkouts] = useState<CompletedWorkoutSummary[]>([]);
  const [exerciseRows, setExerciseRows] = useState<ExerciseProgressSummary[]>([]);
  const [nutritionDays, setNutritionDays] = useState<ProgressNutritionDay[]>([]);
  const [cardio, setCardio] = useState<CardioTotals | null>(null);
  const [comparisonWorkouts, setComparisonWorkouts] = useState<CompletedWorkoutSummary[]>([]);
  const [comparisonNutrition, setComparisonNutrition] = useState<ProgressNutritionDay[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadStats = useCallback(
    async (targetRange: ProgressRange, refresh: boolean) => {
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const earliest = await getEarliestProgressDate(db);
        const available = getAvailableStatsRanges(earliest, todayIso);
        const effectiveRange = available.includes(targetRange)
          ? targetRange
          : getDefaultStatsRange(available);

        if (effectiveRange !== rangeRef.current) {
          rangeRef.current = effectiveRange;
          setRange(effectiveRange);
        }

        const { startDate, endDate } = getRangeBounds(effectiveRange, todayIso, earliest);
        const queryStart = effectiveRange === 'all' ? null : startDate;
        const periods = getStatsPeriods(todayIso);

        const [
          lifetimeTotals,
          workoutRows,
          exerciseProgressRows,
          nutritionRows,
          cardioTotals,
          comparisonWorkoutRows,
          comparisonNutritionRows,
        ] = await Promise.all([
          getLifetimeWorkoutTotals(db),
          getCompletedWorkoutSummaries(db, queryStart, endDate, 1000),
          getExerciseProgressInRange(db, queryStart, endDate, 500),
          getNutritionDaysInRange(db, queryStart, endDate),
          getCardioTotalsInRange(db, queryStart, endDate),
          getCompletedWorkoutSummaries(db, periods.lastMonth.startDate, endDate, 1000),
          getNutritionDaysInRange(db, periods.lastMonth.startDate, endDate),
        ]);

        setLifetime(lifetimeTotals);
        setWorkouts(workoutRows);
        setExerciseRows(exerciseProgressRows);
        setNutritionDays(nutritionRows);
        setCardio(cardioTotals);
        setComparisonWorkouts(comparisonWorkoutRows);
        setComparisonNutrition(comparisonNutritionRows);
        setAvailableRanges(available);
        setEarliestIso(earliest);
        setBuckets(buildProgressBuckets(effectiveRange, startDate, endDate));
      } catch (error) {
        console.error('Stats load error:', error);
        setLoadError('Your statistics could not be loaded. Try again.');
      } finally {
        if (refresh) {
          setIsRefreshing(false);
        } else {
          setIsLoading(false);
        }
      }
    },
    [db, todayIso],
  );

  const hasLoadedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      const isRefresh = hasLoadedRef.current;
      hasLoadedRef.current = true;
      void loadStats(rangeRef.current, isRefresh);
    }, [loadStats]),
  );

  const handleRangeChange = useCallback(
    (nextRange: ProgressRange) => {
      if (nextRange === rangeRef.current) return;
      rangeRef.current = nextRange;
      setRange(nextRange);
      void loadStats(nextRange, true);
    },
    [loadStats],
  );

  const rangeOption = useMemo(
    () => PROGRESS_RANGES.find((option) => option.value === range) ?? PROGRESS_RANGES[1],
    [range],
  );
  const rangeBounds = useMemo(
    () => getRangeBounds(range, todayIso, earliestIso),
    [earliestIso, range, todayIso],
  );
  const rangeDayCount = useMemo(
    () => daysBetweenInclusive(rangeBounds.startDate, rangeBounds.endDate),
    [rangeBounds],
  );
  const dailyBuckets = buckets.length > 0 && buckets.every((bucket) => bucket.dayCount === 1);

  const workoutStats = useMemo(() => summarizeWorkouts(workouts), [workouts]);
  const nutritionStats = useMemo(
    () => summarizeNutrition(nutritionDays, rangeDayCount),
    [nutritionDays, rangeDayCount],
  );

  const workoutDates = useMemo(() => workouts.map((workout) => workout.date), [workouts]);
  const workoutCounts = useMemo(
    () => aggregateCountsByBucket(buckets, workoutDates),
    [buckets, workoutDates],
  );
  const nutritionSummaries = useMemo(
    () => aggregateNutritionByBucket(buckets, nutritionDays),
    [buckets, nutritionDays],
  );

  const topMovements = useMemo(
    () =>
      [...exerciseRows]
        .sort((left, right) => {
          if (right.volume !== left.volume) return right.volume - left.volume;
          if (right.session_count !== left.session_count) {
            return right.session_count - left.session_count;
          }
          return left.exercise_name.localeCompare(right.exercise_name);
        })
        .slice(0, 6),
    [exerciseRows],
  );

  const periods = useMemo(() => getStatsPeriods(todayIso), [todayIso]);
  const weekComparison = useMemo(
    () => ({
      current: buildPeriodSnapshot(
        filterByPeriod(comparisonWorkouts, periods.thisWeek),
        filterByPeriod(comparisonNutrition, periods.thisWeek),
      ),
      previous: buildPeriodSnapshot(
        filterByPeriod(comparisonWorkouts, periods.lastWeek),
        filterByPeriod(comparisonNutrition, periods.lastWeek),
      ),
    }),
    [comparisonNutrition, comparisonWorkouts, periods],
  );
  const monthComparison = useMemo(
    () => ({
      current: buildPeriodSnapshot(
        filterByPeriod(comparisonWorkouts, periods.thisMonth),
        filterByPeriod(comparisonNutrition, periods.thisMonth),
      ),
      previous: buildPeriodSnapshot(
        filterByPeriod(comparisonWorkouts, periods.lastMonth),
        filterByPeriod(comparisonNutrition, periods.lastMonth),
      ),
    }),
    [comparisonNutrition, comparisonWorkouts, periods],
  );

  const cardioParts = useMemo(() => {
    if (!cardio) return [];
    const parts: string[] = [];
    if (cardio.duration_seconds > 0) parts.push(formatMinutes(cardio.duration_seconds));
    if (cardio.distance_meters > 0) parts.push(formatDistance(cardio.distance_meters));
    return parts;
  }, [cardio]);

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
          <Text style={styles.loadingText}>Reading your numbers</Text>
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
            STATS UNAVAILABLE
          </Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading statistics"
            accessibilityRole="button"
            onPress={() => void loadStats(rangeRef.current, false)}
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

  const hasAnyRecordedData = earliestIso !== null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={colors.statusBar} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <View style={styles.topBarBrand}>
            <DrawerButton />
            <AppLogo />
            <Pressable
              accessibilityLabel="Go back"
              accessibilityRole="button"
              onPress={handleGoBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.backButtonText}>‹ BACK</Text>
            </Pressable>
          </View>
          <View style={styles.topBarActions}>
            <Text style={styles.topActionText}>STATS</Text>
            <GearButton onPress={() => router.push('/settings')} />
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroKicker}>PERFORMANCE LEDGER</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>
            Stats
          </Text>
          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterLabel}>
              {hasAnyRecordedData ? rangeOption.description.toUpperCase() : 'NO RECORDS'}
            </Text>
            <Text style={styles.heroFooterValue}>
              {formatRangeLabel(rangeBounds.startDate, rangeBounds.endDate).toUpperCase()}
            </Text>
          </View>
        </View>

        {hasAnyRecordedData ? (
          <>
            <RangeSwitcher
              available={availableRanges}
              isUpdating={isRefreshing}
              onChange={handleRangeChange}
              range={range}
            />
            {availableRanges.length < PROGRESS_RANGES.length ? (
              <Text style={styles.rangeNote}>
                Longer ranges appear once your journal covers them.
              </Text>
            ) : null}

            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  ALL RECORDED
                </Text>
                <Text style={styles.sectionAside}>COMPLETED ONLY</Text>
              </View>

              <View style={styles.metricGrid}>
                <MetricCell
                  label="WORKOUTS"
                  value={String(lifetime?.workout_count ?? 0)}
                />
                <MetricCell
                  divider
                  label="COMPLETED SETS"
                  value={String(lifetime?.completed_set_count ?? 0)}
                />
                <MetricCell
                  label="EXERCISES"
                  rowStart
                  value={String(lifetime?.exercise_count ?? 0)}
                />
                <MetricCell
                  compact
                  divider
                  label="STRENGTH VOLUME"
                  rowStart
                  unit="kg"
                  value={formatNumber(lifetime?.volume ?? 0)}
                />
              </View>
              <Text style={styles.chartNote}>
                Every completed workout ever recorded. Incomplete sessions are not
                counted, and pending sets never add volume.
              </Text>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  WORKOUTS
                </Text>
                <Text style={styles.sectionAside}>
                  {rangeOption.description.toUpperCase()}
                </Text>
              </View>

              {workouts.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>NO COMPLETED WORKOUTS IN THIS RANGE</Text>
                  <Text style={styles.emptyText}>
                    Finish a session in the workout logger and it will count here.
                    An unfinished session never does.
                  </Text>
                </View>
              ) : (
                <>
                  <View style={styles.metricGrid}>
                    <MetricCell label="SESSIONS" value={String(workoutStats.sessionCount)} />
                    <MetricCell
                      divider
                      label="ACTIVE DAYS"
                      value={String(workoutStats.activeDays)}
                    />
                    <MetricCell
                      label="COMPLETED SETS"
                      rowStart
                      value={String(workoutStats.completedSets)}
                    />
                    <MetricCell
                      compact
                      divider
                      label="STRENGTH VOLUME"
                      rowStart
                      unit="kg"
                      value={formatNumber(workoutStats.volume)}
                    />
                  </View>

                  <Text style={styles.chartTitle}>
                    {dailyBuckets
                      ? 'COMPLETED SESSIONS PER DAY'
                      : 'COMPLETED SESSIONS PER WEEK'}
                  </Text>
                  <BarChart
                    color={colors.accent}
                    label={`Workout frequency chart. ${workoutStats.sessionCount} completed sessions across ${buckets.length} buckets.`}
                    values={workoutCounts.map((count) => (count === 0 ? null : count))}
                  />
                  <AxisLabels buckets={buckets} showEvery={dailyBuckets} />
                  <Text style={styles.chartNote}>
                    Bars count completed sessions only. Days without a workout stay
                    empty.
                  </Text>

                  <View style={styles.cardioBlock}>
                    <Text style={styles.cardioLabel}>CARDIO</Text>
                    {cardioParts.length === 0 ? (
                      <Text style={styles.cardioEmpty}>
                        No cardio logged in this range.
                      </Text>
                    ) : (
                      <>
                        <Text style={styles.cardioValue}>{cardioParts.join(' · ')}</Text>
                        <Text style={styles.cardioMeta}>
                          {cardio?.completed_set_count ?? 0} COMPLETED CARDIO SET
                          {(cardio?.completed_set_count ?? 0) === 1 ? '' : 'S'} ·{' '}
                          {cardio?.session_count ?? 0} SESSION
                          {(cardio?.session_count ?? 0) === 1 ? '' : 'S'}
                        </Text>
                      </>
                    )}
                  </View>
                </>
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  NUTRITION
                </Text>
                <Text style={styles.sectionAside}>PER LOGGED DAY</Text>
              </View>

              {nutritionDays.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>NO FOOD LOGGED IN THIS RANGE</Text>
                  <Text style={styles.emptyText}>
                    Add food in the nutrition log and calorie and macro averages will
                    appear here. Days without food are never counted as zero.
                  </Text>
                  <Pressable
                    accessibilityLabel="Open nutrition log"
                    accessibilityRole="button"
                    onPress={() => router.push('/nutrition')}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <Text style={styles.primaryButtonText}>OPEN NUTRITION LOG</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <View style={styles.metricGrid}>
                    <MetricCell
                      label="AVG KCAL"
                      value={
                        nutritionStats.averageCalories === null
                          ? '—'
                          : formatNumber(nutritionStats.averageCalories)
                      }
                    />
                    <MetricCell
                      divider
                      label="PROTEIN"
                      unit="g"
                      value={formatNumber(nutritionStats.averageProtein ?? 0)}
                    />
                    <MetricCell
                      label="CARBS"
                      rowStart
                      unit="g"
                      value={formatNumber(nutritionStats.averageCarbs ?? 0)}
                    />
                    <MetricCell
                      divider
                      label="FAT"
                      rowStart
                      unit="g"
                      value={formatNumber(nutritionStats.averageFat ?? 0)}
                    />
                  </View>

                  <View style={styles.consistencyBlock}>
                    <View style={styles.consistencyHeader}>
                      <Text style={styles.consistencyLabel}>LOGGED DAYS</Text>
                      <Text style={styles.consistencyValue}>
                        {nutritionStats.loggedDays} OF {nutritionStats.rangeDayCount} ·{' '}
                        {nutritionStats.consistencyPercent}%
                      </Text>
                    </View>
                    <View style={styles.meterTrack}>
                      <View
                        style={[
                          styles.meterFill,
                          {
                            width: `${getProgressPercent(
                              nutritionStats.loggedDays,
                              nutritionStats.rangeDayCount,
                            )}%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.chartNote}>
                      {nutritionStats.missingDays === 0
                        ? 'Every day in this range has logged food.'
                        : `${nutritionStats.missingDays} day${
                            nutritionStats.missingDays === 1 ? '' : 's'
                          } without food ${nutritionStats.missingDays === 1 ? 'is' : 'are'} left blank, not treated as zero intake.`}{' '}
                      {nutritionStats.averageItemsPerLoggedDay === null
                        ? ''
                        : `Average ${formatNumber(
                            nutritionStats.averageItemsPerLoggedDay,
                          )} logged item${
                            nutritionStats.averageItemsPerLoggedDay === 1 ? '' : 's'
                          } per logged day.`}
                    </Text>
                  </View>

                  <Text style={styles.chartTitle}>
                    {dailyBuckets
                      ? 'CALORIES PER LOGGED DAY'
                      : 'AVERAGE DAILY CALORIES PER WEEK'}
                  </Text>
                  <BarChart
                    color={colors.warning}
                    label={`Calorie trend chart. Averages over ${nutritionStats.loggedDays} logged days in this range.`}
                    values={nutritionSummaries.map((summary) => summary.calories)}
                  />
                  <AxisLabels buckets={buckets} showEvery={dailyBuckets} />
                  <Text style={styles.chartNote}>
                    Averages include only days with logged food. A logged
                    zero-calorie day stays a real zero.
                  </Text>
                </>
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  MOVEMENTS
                </Text>
                <Text style={styles.sectionAside}>FROM COMPLETED SETS</Text>
              </View>

              {topMovements.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>NO EXERCISES PERFORMED IN THIS RANGE</Text>
                  <Text style={styles.emptyText}>
                    Completed sets build per-exercise summaries here. Pending sets are
                    excluded.
                  </Text>
                  <Pressable
                    accessibilityLabel="Browse exercise history"
                    accessibilityRole="button"
                    onPress={() => router.push('/exercise-history')}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <Text style={styles.primaryButtonText}>BROWSE EXERCISE HISTORY</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  {topMovements.map((exercise) => (
                    <Pressable
                      accessibilityLabel={`Open history for ${exercise.exercise_name}`}
                      accessibilityRole="button"
                      key={exercise.exercise_id}
                      onPress={() =>
                        router.push({
                          pathname: '/exercise-history',
                          params: { exerciseId: String(exercise.exercise_id) },
                        })
                      }
                      style={({ pressed }) => [
                        styles.exerciseRow,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <View style={styles.exerciseMeta}>
                        <Text style={styles.exerciseName}>{exercise.exercise_name}</Text>
                        <Text style={styles.exerciseDetail}>
                          {exercise.session_count} SESSION
                          {exercise.session_count === 1 ? '' : 'S'} ·{' '}
                          {exercise.completed_set_count} COMPLETED SET
                          {exercise.completed_set_count === 1 ? '' : 'S'} · LAST{' '}
                          {formatCompactIsoDate(exercise.last_completed_date).toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.exerciseMetric}>
                        {exercise.volume > 0
                          ? formatVolumeKg(exercise.volume)
                          : `${exercise.completed_set_count} set${
                              exercise.completed_set_count === 1 ? '' : 's'
                            }`}
                      </Text>
                    </Pressable>
                  ))}
                  <Pressable
                    accessibilityLabel="Open full exercise history"
                    accessibilityRole="button"
                    onPress={() => router.push('/exercise-history')}
                    style={({ pressed }) => [styles.textButton, pressed && styles.buttonPressed]}
                  >
                    <Text style={styles.textButtonText}>OPEN FULL EXERCISE HISTORY</Text>
                  </Pressable>
                </>
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  WEEK &amp; MONTH
                </Text>
                <Text style={styles.sectionAside}>CALENDAR COMPARISON</Text>
              </View>

              <ComparisonCard
                current={weekComparison.current}
                currentLabel={periods.thisWeek.label}
                previous={weekComparison.previous}
                previousLabel={`last week · ${periods.lastWeek.label}`}
                title="THIS WEEK"
              />
              <ComparisonCard
                current={monthComparison.current}
                currentLabel={periods.thisMonth.label}
                previous={monthComparison.previous}
                previousLabel={`last month · ${periods.lastMonth.label}`}
                title="THIS MONTH"
              />
              <Text style={styles.chartNote}>
                The current week and month end today, so they are still in progress.
                Deltas compare recorded values only; a period without logged food has
                no calorie comparison.
              </Text>
            </View>
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>NO STATS YET</Text>
            <Text style={styles.emptyText}>
              Log a workout or some food and your statistics will build here.
              Incomplete workouts and unlogged days are never counted.
            </Text>
            <Pressable
              accessibilityLabel="Open nutrition log"
              accessibilityRole="button"
              onPress={() => router.push('/nutrition')}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.primaryButtonText}>OPEN NUTRITION LOG</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Open calendar"
              accessibilityRole="button"
              onPress={() => router.push('/calendar')}
              style={({ pressed }) => [styles.textButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.textButtonText}>OPEN CALENDAR</Text>
            </Pressable>
          </View>
        )}

        <MotivationalQuote screen="stats" />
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
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -1.2,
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
  topBarActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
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
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  topActionText: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  hero: {
    backgroundColor: colors.inverseSurface,
    borderBottomRightRadius: 28,
    borderTopLeftRadius: 28,
    marginBottom: 18,
    marginTop: 18,
    overflow: 'hidden',
    padding: 20,
    position: 'relative',
  },
  heroAccent: {
    backgroundColor: colors.secondary,
    height: 10,
    position: 'absolute',
    right: -8,
    top: 18,
    transform: [{ rotate: '-18deg' }],
    width: 82,
  },
  heroKicker: {
    color: colors.warning,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -1.2,
    lineHeight: 42,
    marginTop: 4,
  },
  heroFooter: {
    alignItems: 'baseline',
    borderTopColor: colors.inverseBorder,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 10,
  },
  heroFooterLabel: {
    color: colors.secondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroFooterValue: {
    color: colors.warning,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    maxWidth: 220,
    textAlign: 'right',
  },
  rangeRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  rangeChips: {
    flexDirection: 'row',
    gap: 8,
  },
  rangeChip: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 56,
    paddingHorizontal: 10,
  },
  rangeChipSelected: {
    backgroundColor: colors.inverseSurface,
  },
  rangeChipText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  rangeChipTextSelected: {
    color: colors.inverseText,
  },
  updatingText: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  rangeNote: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 14,
  },
  section: {
    marginBottom: 30,
    marginTop: 14,
  },
  sectionHeaderRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 6,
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
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    maxWidth: 170,
    textAlign: 'right',
  },
  metricGrid: {
    borderColor: colors.border,
    borderWidth: 2,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  metricGridCell: {
    padding: 12,
    width: '50%',
  },
  metricGridCellDivider: {
    borderLeftColor: colors.border,
    borderLeftWidth: 2,
  },
  metricGridCellRowStart: {
    borderTopColor: colors.border,
    borderTopWidth: 2,
  },
  metricLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  metricValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginTop: 4,
  },
  metricValueCompact: {
    fontSize: 17,
  },
  metricUnit: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
  },
  chartCanvas: {
    height: CHART_HEIGHT,
    position: 'relative',
    width: '100%',
  },
  chartPlot: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    height: '100%',
    position: 'relative',
    width: '100%',
  },
  chartBaseline: {
    backgroundColor: colors.inverseSurface,
    bottom: 0,
    height: 1,
    left: 0,
    opacity: 0.25,
    position: 'absolute',
    right: 0,
  },
  barSlot: {
    alignItems: 'center',
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    borderRadius: 1,
    width: '62%',
  },
  barEmpty: {
    height: 0,
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  axisText: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
    maxWidth: '32%',
  },
  axisTextCenter: {
    textAlign: 'center',
  },
  chartTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 16,
  },
  chartNote: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  cardioBlock: {
    borderLeftColor: colors.secondary,
    borderLeftWidth: 6,
    marginTop: 18,
    paddingLeft: 12,
    paddingVertical: 4,
  },
  cardioLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  cardioValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 4,
  },
  cardioMeta: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 4,
  },
  cardioEmpty: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  consistencyBlock: {
    borderColor: colors.border,
    borderWidth: 1,
    marginBottom: 4,
    padding: 12,
  },
  consistencyHeader: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  consistencyLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  consistencyValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
  },
  meterTrack: {
    backgroundColor: colors.separator,
    height: 8,
    marginTop: 8,
    width: '100%',
  },
  meterFill: {
    backgroundColor: colors.accent,
    height: '100%',
  },
  exerciseRow: {
    alignItems: 'center',
    borderBottomColor: colors.separator,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 58,
    paddingVertical: 10,
  },
  exerciseMeta: {
    flex: 1,
    paddingRight: 12,
  },
  exerciseName: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  exerciseDetail: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  exerciseMetric: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    marginLeft: 12,
    maxWidth: 120,
    textAlign: 'right',
  },
  comparisonCard: {
    borderColor: colors.border,
    borderWidth: 2,
    marginBottom: 16,
    padding: 14,
  },
  comparisonHeader: {
    alignItems: 'baseline',
    borderBottomColor: colors.border,
    borderBottomWidth: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  comparisonTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  comparisonRange: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    maxWidth: 150,
    textAlign: 'right',
  },
  comparisonRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 34,
    paddingVertical: 6,
  },
  comparisonLabel: {
    color: colors.textMuted,
    flex: 1,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  comparisonValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'right',
  },
  comparisonDelta: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 12,
    minWidth: 78,
    textAlign: 'right',
  },
  comparisonDeltaUp: {
    color: colors.text,
  },
  comparisonNote: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
  },
  emptyCard: {
    backgroundColor: colors.surfaceAlt,
    borderLeftColor: colors.accent,
    borderLeftWidth: 6,
    marginBottom: 12,
    padding: 16,
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    marginTop: 8,
  },
  textButton: {
    alignItems: 'center',
    borderBottomColor: colors.accent,
    borderBottomWidth: 2,
    justifyContent: 'center',
    minHeight: 48,
    marginTop: 8,
  },
  textButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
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
    marginTop: 10,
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
