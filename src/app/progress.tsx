import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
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

import AppFooter from '../components/AppFooter';
import MotivationalQuote from '../components/MotivationalQuote';
import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import { getOrCreateDay } from '../lib/data/days';
import {
  getBodyweightSeries,
  getCompletedWorkoutSummaries,
  getEarliestProgressDate,
  getExerciseProgressInRange,
  getNutritionDaysInRange,
} from '../lib/data/progress';
import type {
  CompletedWorkoutSummary,
  ExerciseProgressSummary,
  ProgressBodyweightEntry,
  ProgressNutritionDay,
} from '../lib/data/progress';
import { addBodyweightEntry } from '../lib/data/tracking';
import { getBodyweightUnit } from '../lib/data/settings';
import {
  aggregateCountsByBucket,
  aggregateNutritionByBucket,
  buildProgressBuckets,
  daysBetweenInclusive,
  formatRangeLabel,
  getRangeBounds,
  getWeightChange,
  parseWeightDateInput,
  PROGRESS_RANGES,
  selectLatestPerDay,
  toIsoDateLocal,
  type ProgressBucket,
  type ProgressNutritionBucket,
  type ProgressRange,
} from '../lib/progress';
import {
  formatCompactIsoDate,
  formatNumber,
  formatVolumeKg,
} from '../lib/format';
import {
  bodyweightUnitName,
  formatBodyweightDelta,
  formatBodyweightValue,
  parseBodyweightInputForUnit,
  toDisplayBodyweight,
  type BodyweightUnit,
} from '../lib/units';

interface BodyweightPoint {
  date: string;
  weight_kg: number;
}

interface WeightEntryWithDelta extends ProgressBodyweightEntry {
  delta: number | null;
}

const CHART_HEIGHT = 140;

function RangeSwitcher({
  range,
  onChange,
  isUpdating,
}: {
  range: ProgressRange;
  onChange: (range: ProgressRange) => void;
  isUpdating: boolean;
}) {
  const { styles } = useThemeStyles(createStyles);
  return (
    <View style={styles.rangeRow}>
      <View style={styles.rangeChips}>
        {PROGRESS_RANGES.map((option) => {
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
        })}
      </View>
      {isUpdating ? (
        <Text style={styles.updatingText}>UPDATING…</Text>
      ) : null}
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

function BodyweightChart({
  points,
  unit,
}: {
  points: BodyweightPoint[];
  unit: BodyweightUnit;
}) {
  const { colors, styles } = useThemeStyles(createStyles);
  const [width, setWidth] = useState(0);
  const topPad = 12;
  const bottomPad = 8;
  const plotHeight = CHART_HEIGHT - topPad - bottomPad;

  const weights = points.map((point) => toDisplayBodyweight(point.weight_kg, unit));
  const max = Math.max(...weights);
  const min = Math.min(...weights);
  const span = max - min || 1;

  const coords = points.map((point, index) => ({
    x: points.length === 1 ? width / 2 : (index / (points.length - 1)) * width,
    y: topPad + ((max - toDisplayBodyweight(point.weight_kg, unit)) / span) * plotHeight,
  }));

  const segments = coords.slice(1).map((current, index) => {
    const previous = coords[index];
    const dx = current.x - previous.x;
    const dy = current.y - previous.y;
    const length = Math.hypot(dx, dy);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return (
      <View
        key={`segment-${index}`}
        style={{
          backgroundColor: colors.inverseSurface,
          height: 2,
          left: (previous.x + current.x) / 2 - length / 2,
          opacity: 0.35,
          position: 'absolute',
          top: (previous.y + current.y) / 2 - 1,
          transform: [{ rotate: `${angle}deg` }],
          width: length,
        }}
      />
    );
  });

  return (
    <View
      accessible
      accessibilityLabel={`Bodyweight chart. ${points.length} recorded measurements from ${formatCompactIsoDate(points[0].date)} to ${formatCompactIsoDate(points[points.length - 1].date)}. Low ${formatNumber(min)} ${bodyweightUnitName(unit)}, high ${formatNumber(max)} ${bodyweightUnitName(unit)}.`}
      style={styles.chartCanvas}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View
        style={[styles.gridLine, { top: topPad }]}
      />
      <View
        style={[styles.gridLine, { top: topPad + plotHeight }]}
      />
      {width > 0 ? segments : null}
      {coords.map((coord, index) => (
        <View
          key={`point-${index}`}
          style={{
            backgroundColor: colors.accent,
            height: 8,
            left: coord.x - 4,
            position: 'absolute',
            top: coord.y - 4,
            width: 8,
          }}
        />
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

function MacroStackChart({ summaries }: { summaries: ProgressNutritionBucket[] }) {
  const { colors, styles } = useThemeStyles(createStyles);
  const totals = summaries.map(
    (summary) =>
      (summary.protein_g ?? 0) + (summary.carbs_g ?? 0) + (summary.fat_g ?? 0),
  );
  const max = Math.max(1, ...totals);

  return (
    <View style={styles.chartCanvas}>
      <View style={styles.chartPlot}>
        {summaries.map((summary, index) => {
          const total = totals[index];
          if (summary.loggedDays === 0 || total <= 0) {
            return <View key={`macro-${index}`} style={styles.barSlot} />;
          }
          return (
            <View key={`macro-${index}`} style={styles.barSlot}>
              <View style={[styles.macroStack, { height: `${(total / max) * 100}%` }]}>
                <View
                  style={[
                    styles.macroSegment,
                    { backgroundColor: colors.error, height: `${((summary.protein_g ?? 0) / total) * 100}%` },
                  ]}
                />
                <View
                  style={[
                    styles.macroSegment,
                    { backgroundColor: colors.warning, height: `${((summary.carbs_g ?? 0) / total) * 100}%` },
                  ]}
                />
                <View
                  style={[
                    styles.macroSegment,
                    { backgroundColor: colors.info, height: `${((summary.fat_g ?? 0) / total) * 100}%` },
                  ]}
                />
              </View>
            </View>
          );
        })}
        <View style={styles.chartBaseline} />
      </View>
    </View>
  );
}

function MacroLegend() {
  const { colors, styles } = useThemeStyles(createStyles);
  const items = [
    { color: colors.error, label: 'PROTEIN' },
    { color: colors.warningText, label: 'CARBS' },
    { color: colors.infoText, label: 'FAT' },
  ];

  return (
    <View style={styles.legendRow}>
      {items.map((item) => (
        <View key={item.label} style={styles.legendItem}>
          <View style={[styles.legendMark, { backgroundColor: item.color }]} />
          <Text style={styles.legendText}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function ProgressRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const [todayIso] = useState(() => toIsoDateLocal(new Date()));
  const [range, setRange] = useState<ProgressRange>('30d');
  const [buckets, setBuckets] = useState<ProgressBucket[]>([]);
  const [bodyweight, setBodyweight] = useState<ProgressBodyweightEntry[]>([]);
  const [bodyweightUnit, setBodyweightUnit] = useState<BodyweightUnit>('kg');
  const [workouts, setWorkouts] = useState<CompletedWorkoutSummary[]>([]);
  const [exerciseProgress, setExerciseProgress] = useState<ExerciseProgressSummary[]>([]);
  const [nutritionDays, setNutritionDays] = useState<ProgressNutritionDay[]>([]);
  const [earliestIso, setEarliestIso] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [weightDraft, setWeightDraft] = useState('');
  const [dateDraft, setDateDraft] = useState(todayIso);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSavingWeight, setIsSavingWeight] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [showAllWeights, setShowAllWeights] = useState(false);

  const loadProgress = useCallback(
    async (refresh = false) => {
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const earliest = await getEarliestProgressDate(db);
        const { startDate, endDate } = getRangeBounds(range, todayIso, earliest);
        const queryStart = range === 'all' ? null : startDate;

        const [weightRows, workoutRows, exerciseRows, nutritionRows, weightUnit] =
          await Promise.all([
            getBodyweightSeries(db, queryStart, endDate),
            getCompletedWorkoutSummaries(db, queryStart, endDate),
            getExerciseProgressInRange(db, queryStart, endDate),
            getNutritionDaysInRange(db, queryStart, endDate),
            getBodyweightUnit(db),
          ]);

        setBodyweight(weightRows);
        setWorkouts(workoutRows);
        setExerciseProgress(exerciseRows);
        setNutritionDays(nutritionRows);
        setBodyweightUnit(weightUnit);
        setEarliestIso(earliest);
        setBuckets(buildProgressBuckets(range, startDate, endDate));
      } catch (error) {
        console.error('Progress load error:', error);
        setLoadError('Your progress could not be loaded. Try again.');
      } finally {
        if (refresh) {
          setIsRefreshing(false);
        } else {
          setIsLoading(false);
        }
      }
    },
    [db, range, todayIso],
  );

  const hasLoadedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      const isRefresh = hasLoadedRef.current;
      hasLoadedRef.current = true;
      void loadProgress(isRefresh);
    }, [loadProgress]),
  );

  const rangeOption = useMemo(
    () => PROGRESS_RANGES.find((option) => option.value === range) ?? PROGRESS_RANGES[1],
    [range],
  );
  const rangeBounds = useMemo(
    () => getRangeBounds(range, todayIso, earliestIso),
    [earliestIso, range, todayIso],
  );
  const dailyBuckets = buckets.length > 0 && buckets.every((bucket) => bucket.dayCount === 1);

  const chartPoints = useMemo(
    () => selectLatestPerDay(bodyweight),
    [bodyweight],
  );
  const weightChange = useMemo(() => getWeightChange(chartPoints), [chartPoints]);

  const entriesWithDelta = useMemo<WeightEntryWithDelta[]>(() => {
    return bodyweight
      .map((entry, index) => ({
        ...entry,
        delta:
          index === 0
            ? null
            : Math.round((entry.weight_kg - bodyweight[index - 1].weight_kg) * 100) / 100,
      }))
      .reverse();
  }, [bodyweight]);

  const visibleWeightEntries = showAllWeights
    ? entriesWithDelta
    : entriesWithDelta.slice(0, 6);

  const workoutDates = useMemo(() => workouts.map((workout) => workout.date), [workouts]);
  const workoutCounts = useMemo(
    () => aggregateCountsByBucket(buckets, workoutDates),
    [buckets, workoutDates],
  );
  const workoutVolume = useMemo(
    () => workouts.reduce((total, workout) => total + workout.volume, 0),
    [workouts],
  );
  const workoutActiveDays = useMemo(
    () => new Set(workouts.map((workout) => workout.date)).size,
    [workouts],
  );

  const nutritionSummaries = useMemo(
    () => aggregateNutritionByBucket(buckets, nutritionDays),
    [buckets, nutritionDays],
  );
  const rangeDayCount = useMemo(
    () => daysBetweenInclusive(rangeBounds.startDate, rangeBounds.endDate),
    [rangeBounds],
  );
  const missingFoodDays = Math.max(0, rangeDayCount - nutritionDays.length);
  const nutritionAverages = useMemo(() => {
    if (nutritionDays.length === 0) return null;
    const total = nutritionDays.reduce(
      (sum, day) => ({
        calories: sum.calories + day.calories,
        protein_g: sum.protein_g + day.protein_g,
        carbs_g: sum.carbs_g + day.carbs_g,
        fat_g: sum.fat_g + day.fat_g,
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
    );
    const count = nutritionDays.length;
    return {
      calories: Math.round(total.calories / count),
      protein_g: Math.round((total.protein_g / count) * 10) / 10,
      carbs_g: Math.round((total.carbs_g / count) * 10) / 10,
      fat_g: Math.round((total.fat_g / count) * 10) / 10,
    };
  }, [nutritionDays]);

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }, [router]);

  const handleSaveWeight = async () => {
    const parsedDate = parseWeightDateInput(dateDraft, todayIso);
    if ('error' in parsedDate) {
      setFormError(parsedDate.error);
      return;
    }
    const parsedWeight = parseBodyweightInputForUnit(weightDraft, bodyweightUnit);
    if ('error' in parsedWeight) {
      setFormError(parsedWeight.error);
      return;
    }

    setIsSavingWeight(true);
    setFormError(null);
    setActionMessage(null);
    try {
      const dayId = await getOrCreateDay(db, parsedDate.value);
      await addBodyweightEntry(db, dayId, parsedWeight.valueKg);
      setWeightDraft('');
      setDateDraft(todayIso);
      setIsFormOpen(false);
      setActionMessage(`Bodyweight saved for ${formatCompactIsoDate(parsedDate.value)}.`);
      await loadProgress(true);
    } catch (error) {
      console.error('Progress bodyweight save error:', error);
      setFormError('Bodyweight could not be saved. Try again.');
    } finally {
      setIsSavingWeight(false);
    }
  };

  const latestWeight = chartPoints[chartPoints.length - 1]?.weight_kg ?? null;

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Reading your progress</Text>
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
            PROGRESS UNAVAILABLE
          </Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading progress"
            accessibilityRole="button"
            onPress={() => void loadProgress()}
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={colors.statusBar} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
      >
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
          <Text style={styles.topActionText}>PROGRESS</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroKicker}>TRAINING SIGNAL</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>
            Progress
          </Text>
          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterLabel}>{rangeOption.description.toUpperCase()}</Text>
            <Text style={styles.heroFooterValue}>
              {formatRangeLabel(rangeBounds.startDate, rangeBounds.endDate).toUpperCase()}
            </Text>
          </View>
        </View>

        <RangeSwitcher
          isUpdating={isRefreshing}
          onChange={(nextRange) => {
            if (nextRange !== range) setRange(nextRange);
          }}
          range={range}
        />

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              BODYWEIGHT
            </Text>
            <Text style={styles.sectionAside}>{bodyweightUnit.toUpperCase()}</Text>
          </View>

          {chartPoints.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>NO BODYWEIGHT YET</Text>
              <Text style={styles.emptyText}>
                Log your first measurement to start the trend. Older entries are
                always kept.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.metricRow}>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>LATEST</Text>
                  <Text style={styles.metricValue}>
                    {formatNumber(toDisplayBodyweight(latestWeight ?? 0, bodyweightUnit))}{' '}
                    <Text style={styles.metricUnit}>{bodyweightUnit}</Text>
                  </Text>
                </View>
                <View style={[styles.metricCell, styles.metricCellMiddle]}>
                  <Text style={styles.metricLabel}>CHANGE</Text>
                  <Text
                    style={[
                      styles.metricValue,
                      weightChange && weightChange.delta < 0 ? styles.metricValueDown : null,
                    ]}
                  >
                    {weightChange
                      ? formatBodyweightDelta(weightChange.delta, bodyweightUnit)
                      : '—'}
                  </Text>
                </View>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>MEASUREMENTS</Text>
                  <Text style={styles.metricValue}>{bodyweight.length}</Text>
                </View>
              </View>

              <BodyweightChart points={chartPoints} unit={bodyweightUnit} />
              <AxisLabels buckets={chartPoints.map((point) => ({
                startDate: point.date,
                endDate: point.date,
                label: point.date,
                shortLabel: formatCompactIsoDate(point.date),
                dayCount: 1,
              }))} showEvery={false} />
              <Text style={styles.chartNote}>
                Only recorded measurements are plotted; the line connects them and
                never estimates missing days.
              </Text>
            </>
          )}

          <View style={styles.formBlock}>
            <Pressable
              accessibilityLabel={isFormOpen ? 'Close bodyweight entry' : 'Log bodyweight'}
              accessibilityRole="button"
              onPress={() => {
                setActionMessage(null);
                setFormError(null);
                setIsFormOpen((open) => !open);
              }}
              style={({ pressed }) => [styles.outlineButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.outlineButtonText}>
                {isFormOpen ? 'CANCEL ENTRY' : 'LOG WEIGHT'}
              </Text>
            </Pressable>

            {isFormOpen ? (
              <View style={styles.formPanel}>
                <View style={styles.formHeaderRow}>
                  <Text style={styles.formTitle}>LOG BODYWEIGHT</Text>
                  <Pressable
                    accessibilityLabel="Use today's date"
                    accessibilityRole="button"
                    onPress={() => setDateDraft(todayIso)}
                    style={({ pressed }) => [styles.formLinkButton, pressed && styles.buttonPressed]}
                  >
                    <Text style={styles.formLinkText}>TODAY</Text>
                  </Pressable>
                </View>

                <View style={styles.formGrid}>
                  <View style={styles.formField}>
                    <Text style={styles.inputLabel}>DATE</Text>
                    <TextInput
                      accessibilityLabel="Bodyweight date"
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={10}
                      onChangeText={(value) => {
                        setDateDraft(value);
                        setFormError(null);
                      }}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={colors.textMuted}
                      style={styles.textInput}
                      value={dateDraft}
                    />
                  </View>
                  <View style={styles.formField}>
                    <Text style={styles.inputLabel}>
                      WEIGHT ({bodyweightUnit.toUpperCase()})
                    </Text>
                    <TextInput
                      accessibilityLabel={`Bodyweight in ${bodyweightUnitName(bodyweightUnit)}`}
                      autoFocus
                      keyboardType="decimal-pad"
                      onChangeText={(value) => {
                        setWeightDraft(value);
                        setFormError(null);
                      }}
                      onSubmitEditing={() => void handleSaveWeight()}
                      placeholder={bodyweightUnit === 'kg' ? 'e.g. 72.5' : 'e.g. 160'}
                      placeholderTextColor={colors.textMuted}
                      returnKeyType="done"
                      style={styles.textInput}
                      value={weightDraft}
                    />
                  </View>
                </View>

                {formError ? <Text style={styles.formError}>{formError}</Text> : null}

                <Pressable
                  accessibilityLabel="Save bodyweight"
                  accessibilityRole="button"
                  disabled={isSavingWeight}
                  onPress={() => void handleSaveWeight()}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    isSavingWeight && styles.disabledControl,
                    pressed && !isSavingWeight && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>
                    {isSavingWeight ? 'SAVING' : 'SAVE WEIGHT'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {chartPoints.length > 0 ? (
            <>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitleSmall}>HISTORY</Text>
                <Text style={styles.sectionAside}>
                  {bodyweight.length} ENTR{bodyweight.length === 1 ? 'Y' : 'IES'}
                </Text>
              </View>

              {visibleWeightEntries.map((entry) => (
                <View key={entry.id} style={styles.historyRow}>
                  <View style={styles.historyMeta}>
                    <Text style={styles.historyDate}>{formatCompactIsoDate(entry.date)}</Text>
                    <Text style={styles.historyDelta}>
                      {entry.delta === null
                        ? 'FIRST ENTRY'
                        : formatBodyweightDelta(entry.delta, bodyweightUnit)}
                    </Text>
                  </View>
                  <Text style={styles.historyWeight}>
                    {formatBodyweightValue(entry.weight_kg, bodyweightUnit)}
                  </Text>
                </View>
              ))}

              {entriesWithDelta.length > 6 ? (
                <Pressable
                  accessibilityLabel={
                    showAllWeights ? 'Show fewer bodyweight entries' : 'Show all bodyweight entries'
                  }
                  accessibilityRole="button"
                  onPress={() => setShowAllWeights((shown) => !shown)}
                  style={({ pressed }) => [styles.textButton, pressed && styles.buttonPressed]}
                >
                  <Text style={styles.textButtonText}>
                    {showAllWeights
                      ? 'SHOW LESS'
                      : `SHOW ALL ${entriesWithDelta.length}`}
                  </Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              WORKOUTS
            </Text>
            <Text style={styles.sectionAside}>{rangeOption.description.toUpperCase()}</Text>
          </View>

          {workouts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>NO COMPLETED WORKOUTS</Text>
              <Text style={styles.emptyText}>
                Finish a session in the workout logger and it will appear here.
                Sessions without a completion are not counted.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.metricRow}>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>SESSIONS</Text>
                  <Text style={styles.metricValue}>{workouts.length}</Text>
                </View>
                <View style={[styles.metricCell, styles.metricCellMiddle]}>
                  <Text style={styles.metricLabel}>ACTIVE DAYS</Text>
                  <Text style={styles.metricValue}>{workoutActiveDays}</Text>
                </View>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>VOLUME</Text>
                  <Text style={styles.metricValueSmall}>{formatVolumeKg(workoutVolume)}</Text>
                </View>
              </View>

              <Text style={styles.chartTitle}>
                {dailyBuckets
                  ? 'COMPLETED SESSIONS PER DAY'
                  : 'COMPLETED SESSIONS PER WEEK'}
              </Text>
              <BarChart
                color={colors.accent}
                label={`Workout frequency chart. ${workouts.length} completed sessions across ${buckets.length} buckets.`}
                values={workoutCounts.map((count) => (count === 0 ? null : count))}
              />
              <AxisLabels buckets={buckets} showEvery={dailyBuckets} />
              <Text style={styles.chartNote}>
                Bars count completed sessions only. Days without a workout stay empty.
              </Text>

              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitleSmall}>RECENT SESSIONS</Text>
                <Text style={styles.sectionAside}>NEWEST FIRST</Text>
              </View>

              {workouts.slice(0, 5).map((workout) => (
                <View key={workout.id} style={styles.historyRow}>
                  <View style={styles.historyMeta}>
                    <Text style={styles.historyDate}>{formatCompactIsoDate(workout.date)}</Text>
                    <Text style={styles.historyDelta}>
                      {workout.title.trim() || 'Workout'} · {workout.exercise_count} EX ·{' '}
                      {workout.completed_set_count} SET
                      {workout.completed_set_count === 1 ? '' : 'S'}
                    </Text>
                  </View>
                  <Text style={styles.historyWeight}>
                    {workout.volume > 0
                      ? formatVolumeKg(workout.volume)
                      : `${workout.completed_set_count} sets`}
                  </Text>
                </View>
              ))}
            </>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              EXERCISE PROGRESS
            </Text>
            <Text style={styles.sectionAside}>FROM LOGGED SETS</Text>
          </View>

          {exerciseProgress.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>NO EXERCISE HISTORY</Text>
              <Text style={styles.emptyText}>
                Completed sets will build per-exercise trends here.
              </Text>
              <Pressable
                accessibilityLabel="Browse exercise history"
                accessibilityRole="button"
                onPress={() => router.push('/exercise-history')}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.primaryButtonText}>BROWSE EXERCISE HISTORY</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {exerciseProgress.slice(0, 6).map((exercise) => (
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
                  style={({ pressed }) => [styles.exerciseRow, pressed && styles.buttonPressed]}
                >
                  <View style={styles.historyMeta}>
                    <Text style={styles.exerciseName}>{exercise.exercise_name}</Text>
                    <Text style={styles.historyDelta}>
                      {exercise.session_count} SESSION{exercise.session_count === 1 ? '' : 'S'}{' '}
                      · LAST {formatCompactIsoDate(exercise.last_completed_date).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.exerciseMetric}>
                    {exercise.volume > 0
                      ? formatVolumeKg(exercise.volume)
                      : `${exercise.completed_set_count} sets`}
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
              NUTRITION
            </Text>
            <Text style={styles.sectionAside}>KCAL / G</Text>
          </View>

          {nutritionDays.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>NO FOOD LOGGED</Text>
              <Text style={styles.emptyText}>
                Add food in the nutrition log and calorie and macro trends will
                appear here.
              </Text>
              <Pressable
                accessibilityLabel="Open nutrition log"
                accessibilityRole="button"
                onPress={() => router.push('/nutrition')}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.primaryButtonText}>OPEN NUTRITION LOG</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.metricGrid}>
                <View style={styles.metricGridCell}>
                  <Text style={styles.metricLabel}>AVG KCAL</Text>
                  <Text style={styles.metricValue}>
                    {nutritionAverages ? nutritionAverages.calories : '—'}
                  </Text>
                </View>
                <View style={[styles.metricGridCell, styles.metricGridCellMiddle]}>
                  <Text style={styles.metricLabel}>PROTEIN</Text>
                  <Text style={styles.metricValue}>
                    {nutritionAverages ? `${formatNumber(nutritionAverages.protein_g)} g` : '—'}
                  </Text>
                </View>
                <View style={styles.metricGridCell}>
                  <Text style={styles.metricLabel}>CARBS</Text>
                  <Text style={styles.metricValue}>
                    {nutritionAverages ? `${formatNumber(nutritionAverages.carbs_g)} g` : '—'}
                  </Text>
                </View>
                <View style={[styles.metricGridCell, styles.metricGridCellMiddle]}>
                  <Text style={styles.metricLabel}>FAT</Text>
                  <Text style={styles.metricValue}>
                    {nutritionAverages ? `${formatNumber(nutritionAverages.fat_g)} g` : '—'}
                  </Text>
                </View>
              </View>

              <Text style={styles.chartTitle}>
                {dailyBuckets
                  ? 'CALORIES PER LOGGED DAY'
                  : 'AVERAGE DAILY CALORIES PER WEEK'}
              </Text>
              <BarChart
                color={colors.warning}
                label={`Calorie trend chart. Averages over ${nutritionDays.length} logged days in this range.`}
                values={nutritionSummaries.map((summary) => summary.calories)}
              />
              <AxisLabels buckets={buckets} showEvery={dailyBuckets} />
              <Text style={styles.chartNote}>
                {missingFoodDays === 0
                  ? `All ${rangeDayCount} days in this range have logged food.`
                  : `${nutritionDays.length} of ${rangeDayCount} days have logged food. ${missingFoodDays} day${missingFoodDays === 1 ? '' : 's'} without food are left blank.`}
              </Text>

              <Text style={styles.chartTitle}>MACRO SPLIT (AVERAGE GRAMS PER LOGGED DAY)</Text>
              <MacroStackChart summaries={nutritionSummaries} />
              <MacroLegend />
              <Text style={styles.chartNote}>
                Averages include only days with logged food; they are not filled in
                for missing days.
              </Text>
            </>
          )}
        </View>

        {actionMessage ? (
          <Text accessibilityLiveRegion="polite" style={styles.actionMessage}>
            {actionMessage}
          </Text>
        ) : null}

        <MotivationalQuote screen="progress" />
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
    backgroundColor: colors.accent,
    height: 10,
    position: 'absolute',
    right: -8,
    top: 18,
    transform: [{ rotate: '-18deg' }],
    width: 82,
  },
  heroKicker: {
    color: colors.secondary,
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
    marginBottom: 24,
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
  section: {
    marginBottom: 30,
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
  sectionTitleSmall: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  sectionAside: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    maxWidth: 160,
    textAlign: 'right',
  },
  metricRow: {
    borderColor: colors.border,
    borderWidth: 2,
    flexDirection: 'row',
    marginBottom: 14,
  },
  metricCell: {
    flex: 1,
    padding: 10,
  },
  metricCellMiddle: {
    borderLeftColor: colors.border,
    borderLeftWidth: 2,
    borderRightColor: colors.border,
    borderRightWidth: 2,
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
  metricValueSmall: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    marginTop: 8,
  },
  metricValueDown: {
    color: colors.infoText,
  },
  metricUnit: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
  },
  metricGrid: {
    borderColor: colors.border,
    borderWidth: 2,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  metricGridCell: {
    padding: 12,
    width: '50%',
  },
  metricGridCellMiddle: {
    borderLeftColor: colors.border,
    borderLeftWidth: 2,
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
  gridLine: {
    backgroundColor: colors.inverseSurface,
    height: 1,
    left: 0,
    opacity: 0.12,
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
  macroStack: {
    alignItems: 'center',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    width: '62%',
  },
  macroSegment: {
    width: '100%',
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
  legendRow: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 10,
  },
  legendItem: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  legendMark: {
    height: 8,
    marginRight: 6,
    width: 8,
  },
  legendText: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  historyRow: {
    alignItems: 'center',
    borderBottomColor: colors.separator,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingVertical: 9,
  },
  historyMeta: {
    flex: 1,
    paddingRight: 12,
  },
  historyDate: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  historyDelta: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 3,
  },
  historyWeight: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: '900',
  },
  exerciseRow: {
    alignItems: 'center',
    borderBottomColor: colors.separator,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingVertical: 10,
  },
  exerciseName: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.2,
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
  formBlock: {
    marginTop: 16,
  },
  formPanel: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderWidth: 1,
    marginTop: 12,
    padding: 14,
  },
  formHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  formTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  formLinkButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 4,
  },
  formLinkText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  formGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  formField: {
    flex: 1,
  },
  inputLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    color: colors.text,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  formError: {
    color: colors.error,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 12,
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
  actionMessage: {
    backgroundColor: colors.warning,
    color: colors.onAccent,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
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
    paddingHorizontal: 13,
  },
  outlineButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  disabledControl: {
    opacity: 0.5,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
