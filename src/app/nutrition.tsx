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
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppFooter from '../components/AppFooter';
import MotivationalQuote from '../components/MotivationalQuote';
import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import GearButton from '../components/GearButton';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import { formatCompactIsoDate, formatNumber, formatQuantity, getProgressPercent } from '../lib/format';
import {
  calculateNutritionTotals,
  calculateScaledNutrition,
  getDailyNutritionTotals,
  getDayById,
  getMacroTargets,
  getMealsForDay,
  getTodayDayId,
  type MealItem,
  type MealWithItems,
  type NutritionTotals,
} from '../lib/data';

const MEAL_OPTIONS = [
  { name: 'Breakfast', sortOrder: 0 },
  { name: 'Lunch', sortOrder: 1 },
  { name: 'Dinner', sortOrder: 2 },
  { name: 'Snack', sortOrder: 3 },
] as const;

const DEFAULT_MACRO_TARGETS: NutritionTotals = {
  calories: 2500,
  protein_g: 150,
  carbs_g: 250,
  fat_g: 80,
};

const EMPTY_TOTALS: NutritionTotals = {
  calories: 0,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
};

type ScreenStatus = 'loading' | 'ready' | 'error' | 'day-not-found';

interface MealSection {
  key: string;
  name: string;
  items: MealItem[];
}

interface MacroRowProps {
  label: string;
  value: number;
  target: number;
  unit: string;
}

/** One compact macro line with a correctly scaled progress bar. */
function MacroRow({ label, value, target, unit }: MacroRowProps) {
  const { styles } = useThemeStyles(createStyles);
  const percent = getProgressPercent(value, target);
  return (
    <View style={styles.macroRow}>
      <View style={styles.macroHeader}>
        <Text style={styles.macroLabel}>{label}</Text>
        <Text style={styles.macroValue}>
          {formatNumber(value)}
          {unit} / {formatNumber(target)}
          {unit}
        </Text>
        <Text style={styles.macroPercent}>{Math.round(percent)}%</Text>
      </View>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${percent}%` }]} />
      </View>
    </View>
  );
}

/** Per-entry calories come from the shared Stage 8 scaling function. */
function entryCalories(item: MealItem): number | null {
  try {
    return Math.round(calculateScaledNutrition(item.food, item.quantity).calories);
  } catch {
    return null;
  }
}

function parsePositiveIntegerParam(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function todayIsoDate(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

export default function NutritionRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams<{ dayId?: string }>();
  const requestedDayId = useMemo(() => parsePositiveIntegerParam(params.dayId), [params.dayId]);

  const [status, setStatus] = useState<ScreenStatus>('loading');
  const [dayId, setDayId] = useState<number | null>(null);
  const [dayDate, setDayDate] = useState<string | null>(null);
  const [meals, setMeals] = useState<MealWithItems[]>([]);
  const [macroTargets, setMacroTargets] = useState(DEFAULT_MACRO_TARGETS);
  const [dailyTotals, setDailyTotals] = useState(EMPTY_TOTALS);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Refresh silently after the first load so returning from an edit does not
  // flash the full-screen spinner.
  const loadedOnce = useRef(false);

  const loadNutrition = useCallback(async () => {
    if (!loadedOnce.current) setStatus('loading');
    setLoadError(null);
    try {
      const resolvedDayId = requestedDayId ?? (await getTodayDayId(db));
      const day = await getDayById(db, resolvedDayId);
      if (!day) {
        setStatus('day-not-found');
        return;
      }

      const [targets, dayMeals, totals] = await Promise.all([
        getMacroTargets(db),
        getMealsForDay(db, day.id),
        getDailyNutritionTotals(db, day.id),
      ]);

      setDayId(day.id);
      setDayDate(day.date);
      setMeals(dayMeals);
      setMacroTargets(targets ?? DEFAULT_MACRO_TARGETS);
      setDailyTotals(totals);
      loadedOnce.current = true;
      setStatus('ready');
    } catch (error) {
      console.error('Nutrition load error:', error);
      setLoadError('Your nutrition log could not be opened. Try again.');
      setStatus('error');
    }
  }, [db, requestedDayId]);

  useFocusEffect(
    useCallback(() => {
      void loadNutrition();
    }, [loadNutrition]),
  );

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }, [router]);

  const handleFindFood = useCallback(() => {
    if (dayId === null) return;
    router.push({ pathname: '/food-search', params: { dayId: String(dayId) } });
  }, [dayId, router]);

  const mealSections = useMemo<MealSection[]>(() => {
    const remaining = new Map(meals.map((meal) => [meal.name.toLowerCase(), meal]));
    const sections: MealSection[] = [];

    for (const option of MEAL_OPTIONS) {
      const meal = remaining.get(option.name.toLowerCase());
      if (meal) {
        remaining.delete(option.name.toLowerCase());
        sections.push({ key: `meal-${meal.id}`, name: meal.name, items: meal.items });
      } else {
        sections.push({ key: `empty-${option.name}`, name: option.name, items: [] });
      }
    }

    // Never hide a meal row that exists in the journal under another name.
    for (const meal of remaining.values()) {
      sections.push({ key: `meal-${meal.id}`, name: meal.name, items: meal.items });
    }

    return sections;
  }, [meals]);

  const entryCount = useMemo(
    () => meals.reduce((total, meal) => total + meal.items.length, 0),
    [meals],
  );

  const isToday = dayDate !== null && dayDate === todayIsoDate();
  const caloriePercent = getProgressPercent(dailyTotals.calories, macroTargets.calories);

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.text} />
          <Text style={styles.loadingText}>Loading nutrition…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>LOG UNAVAILABLE</Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading the nutrition log"
            accessibilityRole="button"
            onPress={() => void loadNutrition()}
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

  if (status === 'day-not-found') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={[styles.topBar, styles.stateTopBar]}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.backButtonText}>‹ BACK</Text>
          </Pressable>
          <Text style={styles.topActionText}>NUTRITION</Text>
        </View>
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>DAY NOT FOUND</Text>
          <Text style={styles.errorText}>That journal day no longer exists.</Text>
          <Pressable
            accessibilityLabel="Go back to the journal"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>BACK TO JOURNAL</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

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
          <View style={styles.topBarActions}>
            <Text style={styles.topActionText}>NUTRITION</Text>
            <GearButton onPress={() => router.push('/settings')} />
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroKicker}>{isToday ? "TODAY'S FUEL" : 'SAVED DAY'}</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>
            NUTRITION LOG
          </Text>
          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterLabel}>
              {dayDate === null ? 'JOURNAL DAY' : formatCompactIsoDate(dayDate).toUpperCase()}
            </Text>
            <Text style={styles.heroFooterValue}>
              {formatNumber(dailyTotals.calories)} / {formatNumber(macroTargets.calories)} ·{' '}
              {Math.round(caloriePercent)}%
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityLabel={`Find food to add to ${isToday ? "today's" : 'this day'}`}
          accessibilityRole="button"
          disabled={dayId === null}
          onPress={handleFindFood}
          style={({ pressed }) => [
            styles.findFoodButton,
            dayId === null && styles.controlDisabled,
            pressed && styles.buttonPressed,
          ]}
        >
          <View style={styles.findFoodText}>
            <Text style={styles.findFoodTitle}>FIND FOOD</Text>
            <Text style={styles.findFoodSubtitle}>
              Search the offline library, recent foods and custom foods
            </Text>
          </View>
          <Text style={styles.findFoodChevron}>›</Text>
        </Pressable>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>{isToday ? "TODAY'S MEALS" : 'MEALS'}</Text>
          <Text style={styles.sectionMeta}>
            {entryCount} {entryCount === 1 ? 'entry' : 'entries'}
          </Text>
        </View>

        {entryCount === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>NO FOOD LOGGED</Text>
            <Text style={styles.emptyText}>
              {isToday
                ? 'Find a food to start today’s log.'
                : 'Nothing was logged for this day.'}
            </Text>
            <Pressable
              accessibilityLabel="Find food for this day"
              accessibilityRole="button"
              disabled={dayId === null}
              onPress={handleFindFood}
              style={({ pressed }) => [
                styles.emptyAction,
                dayId === null && styles.controlDisabled,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.emptyActionText}>ADD FOOD</Text>
            </Pressable>
          </View>
        ) : (
          mealSections.map((section) => {
            const sectionTotals = calculateNutritionTotals(section.items);
            return (
              <View key={section.key} style={styles.mealCard}>
                <View style={styles.mealHeader}>
                  <Text style={styles.mealName}>{section.name}</Text>
                  <Text style={styles.mealCalories}>
                    {formatNumber(sectionTotals.calories)} cal
                  </Text>
                </View>

                {section.items.length > 0 ? (
                  section.items.map((item) => {
                    const calories = entryCalories(item);
                    return (
                      <Pressable
                        accessibilityLabel={`Edit ${item.food.name}`}
                        accessibilityRole="button"
                        key={item.id}
                        onPress={() =>
                          router.push({
                            pathname: '/meal-entry',
                            params: { itemId: String(item.id) },
                          })
                        }
                        style={({ pressed }) => [
                          styles.entryRow,
                          pressed && styles.entryRowPressed,
                        ]}
                      >
                        <View style={styles.entryText}>
                          <Text numberOfLines={1} style={styles.entryName}>
                            {item.food.name}
                          </Text>
                          <Text numberOfLines={1} style={styles.entryMeta}>
                            {formatQuantity(item.quantity)}× {item.food.serving_basis}
                            {calories === null ? '' : ` · ${formatNumber(calories)} cal`}
                          </Text>
                        </View>
                        <Text style={styles.entryEdit}>EDIT</Text>
                      </Pressable>
                    );
                  })
                ) : (
                  <Text style={styles.mealEmpty}>Nothing logged yet.</Text>
                )}

                {section.items.length > 0 ? (
                  <View style={styles.mealFooter}>
                    <Text style={styles.mealMacro}>
                      P {formatNumber(sectionTotals.protein_g)}g
                    </Text>
                    <Text style={styles.mealMacro}>
                      C {formatNumber(sectionTotals.carbs_g)}g
                    </Text>
                    <Text style={styles.mealMacro}>
                      F {formatNumber(sectionTotals.fat_g)}g
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}

        {macroTargets.calories > 0 ? (
          <View style={styles.totalsSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>DAILY TOTALS</Text>
              <Text style={styles.sectionMeta}>{Math.round(caloriePercent)}%</Text>
            </View>
            <MacroRow
              label="CALORIES"
              value={dailyTotals.calories}
              target={macroTargets.calories}
              unit=""
            />
            <MacroRow
              label="PROTEIN"
              value={dailyTotals.protein_g}
              target={macroTargets.protein_g}
              unit="g"
            />
            <MacroRow
              label="CARBS"
              value={dailyTotals.carbs_g}
              target={macroTargets.carbs_g}
              unit="g"
            />
            <MacroRow
              label="FAT"
              value={dailyTotals.fat_g}
              target={macroTargets.fat_g}
              unit="g"
            />
          </View>
        ) : null}

        <MotivationalQuote screen="nutrition" />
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
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: -1.4,
  },
  errorText: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 10,
    maxWidth: 320,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 18,
    minHeight: 50,
    paddingHorizontal: 22,
  },
  primaryButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  outlineButton: {
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 2,
    justifyContent: 'center',
    marginTop: 10,
    minHeight: 50,
    paddingHorizontal: 22,
  },
  outlineButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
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
  stateTopBar: {
    paddingHorizontal: 20,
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
    marginBottom: 20,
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
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -1,
    lineHeight: 34,
    marginTop: 4,
  },
  heroFooter: {
    alignItems: 'baseline',
    borderTopColor: colors.inverseBorder,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    paddingTop: 12,
  },
  heroFooterLabel: {
    color: colors.secondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroFooterValue: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  findFoodButton: {
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    borderBottomRightRadius: 20,
    borderTopLeftRadius: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 26,
    minHeight: 76,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  findFoodText: {
    flex: 1,
    paddingRight: 12,
  },
  findFoodTitle: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  findFoodSubtitle: {
    color: colors.secondaryText,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  findFoodChevron: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 32,
  },
  sectionHeaderRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  sectionMeta: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  mealCard: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.separator,
    borderLeftWidth: 3,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  mealHeader: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  mealName: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 17,
    fontWeight: '800',
  },
  mealCalories: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '800',
  },
  entryRow: {
    alignItems: 'center',
    borderTopColor: colors.separator,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    minHeight: 44,
    paddingTop: 8,
  },
  entryRowPressed: {
    opacity: 0.6,
  },
  entryText: {
    flex: 1,
    paddingRight: 10,
  },
  entryName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  entryMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  entryEdit: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  mealEmpty: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 5,
  },
  mealFooter: {
    borderTopColor: colors.separator,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 16,
    marginTop: 10,
    paddingTop: 8,
  },
  mealMacro: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.separator,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  emptyAction: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: 6,
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 44,
    paddingHorizontal: 18,
  },
  emptyActionText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  totalsSection: {
    marginTop: 20,
  },
  macroRow: {
    marginBottom: 14,
  },
  macroHeader: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  macroLabel: {
    color: colors.text,
    flex: 1,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  macroValue: {
    color: colors.textMuted,
    fontSize: 13,
    marginRight: 10,
  },
  macroPercent: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    minWidth: 38,
    textAlign: 'right',
  },
  progressBar: {
    backgroundColor: colors.warning,
    borderRadius: 4,
    height: 8,
    marginTop: 6,
    overflow: 'hidden',
  },
  progressFill: {
    backgroundColor: colors.success,
    height: '100%',
  },
  controlDisabled: {
    opacity: 0.45,
  },
  buttonPressed: {
    transform: [{ scale: 0.98 }],
  },
});
