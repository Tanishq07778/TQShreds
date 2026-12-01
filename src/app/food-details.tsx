import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppFooter from '../components/AppFooter';
import MotivationalQuote from '../components/MotivationalQuote';
import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import { formatNumber } from '../lib/format';
import {
  addFoodToMeal,
  amountToQuantity,
  assertFoodQuantity,
  calculateScaledNutrition,
  getDayById,
  getFoodById,
  getOrCreateMeal,
  getServingStep,
  parseServingBasis,
  withFoodCategory,
  ValidationError,
  type FoodWithCategory,
  type ServingBasisInfo,
} from '../lib/data';

const MEAL_OPTIONS = [
  { name: 'Breakfast', sortOrder: 0 },
  { name: 'Lunch', sortOrder: 1 },
  { name: 'Dinner', sortOrder: 2 },
  { name: 'Snack', sortOrder: 3 },
] as const;

type MealName = (typeof MEAL_OPTIONS)[number]['name'];
type ScreenStatus =
  | 'loading'
  | 'ready'
  | 'error'
  | 'food-not-found'
  | 'invalid-food'
  | 'day-missing'
  | 'day-not-found';

interface Message {
  tone: 'success' | 'error';
  text: string;
}

const AUTO_RETURN_DELAY_MS = 1200;

export default function FoodDetailsRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams<{ foodId?: string; dayId?: string }>();

  const foodId = useMemo(() => parsePositiveIntegerParam(params.foodId), [params.foodId]);
  const dayId = useMemo(() => parsePositiveIntegerParam(params.dayId), [params.dayId]);

  const [status, setStatus] = useState<ScreenStatus>('loading');
  const [food, setFood] = useState<FoodWithCategory | null>(null);
  const [dayDate, setDayDate] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [amountText, setAmountText] = useState('');
  const [selectedMeal, setSelectedMeal] = useState<MealName>('Breakfast');
  const [isAdding, setIsAdding] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [pendingNavigation, setPendingNavigation] = useState<'nutrition' | 'back' | null>(null);
  // Ref guard closes the gap between a tap and the `isAdding` state commit, so a
  // fast double-tap cannot insert the same food twice.
  const addLock = useRef(false);

  const basisInfo: ServingBasisInfo | null = food ? parseServingBasis(food.serving_basis) : null;

  const loadScreen = useCallback(async () => {
    setStatus('loading');
    setLoadError(null);
    try {
      if (foodId === null) {
        setStatus('invalid-food');
        return;
      }
      if (dayId === null) {
        setStatus('day-missing');
        return;
      }

      const [loadedFood, loadedDay] = await Promise.all([
        getFoodById(db, foodId),
        getDayById(db, dayId),
      ]);

      if (!loadedFood) {
        setStatus('food-not-found');
        return;
      }
      if (!loadedDay) {
        setStatus('day-not-found');
        return;
      }

      setFood(withFoodCategory(loadedFood));
      setDayDate(loadedDay.date);
      setAmountText(formatAmount(parseServingBasis(loadedFood.serving_basis).amount));
      setStatus('ready');
    } catch (error) {
      console.error('Food details load error:', error);
      setLoadError('This food could not be opened. Try again.');
      setStatus('error');
    }
  }, [db, foodId, dayId]);

  useFocusEffect(
    useCallback(() => {
      void loadScreen();
    }, [loadScreen]),
  );

  const parsedAmount = useMemo(() => {
    const value = Number(amountText);
    return Number.isFinite(value) && value > 0 ? value : null;
  }, [amountText]);

  const quantity = useMemo(() => {
    if (basisInfo === null || parsedAmount === null) return null;
    try {
      return amountToQuantity(parsedAmount, basisInfo);
    } catch {
      return null;
    }
  }, [basisInfo, parsedAmount]);

  const scaled = useMemo(() => {
    if (food === null || quantity === null) return null;
    try {
      return calculateScaledNutrition(food, quantity);
    } catch {
      return null;
    }
  }, [food, quantity]);

  const amountError = useMemo(() => {
    if (amountText.trim() === '') return 'Enter an amount.';
    if (parsedAmount === null) return 'Amount must be a number greater than zero.';
    try {
      assertFoodQuantity(parsedAmount);
    } catch {
      return 'Amount must be a number greater than zero.';
    }
    return null;
  }, [amountText, parsedAmount]);

  const canAdd = status === 'ready' && food !== null && quantity !== null && !isAdding && pendingNavigation === null;

  const updateAmount = useCallback(
    (next: number) => {
      if (!Number.isFinite(next) || next <= 0) return;
      setAmountText(formatAmount(next));
      setMessage(null);
    },
    [],
  );

  const handleStep = useCallback(
    (direction: -1 | 1) => {
      if (basisInfo === null) return;
      const step = getServingStep(basisInfo);
      const current = parsedAmount ?? basisInfo.amount;
      const next = direction === 1 ? current + step : Math.max(step, current - step);
      updateAmount(Math.round(next * 10000) / 10000);
    },
    [basisInfo, parsedAmount, updateAmount],
  );

  const handleReset = useCallback(() => {
    if (basisInfo === null) return;
    updateAmount(basisInfo.amount);
  }, [basisInfo, updateAmount]);

  const handleAdd = useCallback(async () => {
    if (
      addLock.current ||
      food === null ||
      dayId === null ||
      quantity === null ||
      isAdding ||
      pendingNavigation !== null
    ) {
      return;
    }
    const meal = MEAL_OPTIONS.find((option) => option.name === selectedMeal) ?? MEAL_OPTIONS[0];
    addLock.current = true;
    setIsAdding(true);
    setMessage(null);
    try {
      // Validate before writing so invalid quantities never reach SQLite.
      assertFoodQuantity(quantity);
      const mealId = await getOrCreateMeal(db, dayId, meal.name, meal.sortOrder);
      await addFoodToMeal(db, mealId, food.id, quantity);

      setMessage({ tone: 'success', text: `${food.name} added to ${meal.name}.` });

      const latestDay = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM days ORDER BY date DESC LIMIT 1',
      );
      setPendingNavigation(latestDay && latestDay.id === dayId ? 'nutrition' : 'back');
    } catch (error) {
      console.error('Add food to meal error:', error);
      setMessage({
        tone: 'error',
        text:
          error instanceof ValidationError
            ? error.message
            : `${food.name} could not be added. Try again.`,
      });
    } finally {
      addLock.current = false;
      setIsAdding(false);
    }
  }, [db, dayId, food, isAdding, pendingNavigation, quantity, selectedMeal]);

  useEffect(() => {
    if (pendingNavigation === null) return;
    const timeout = setTimeout(() => {
      if (pendingNavigation === 'nutrition') {
        if (dayId !== null) {
          router.replace({ pathname: '/nutrition', params: { dayId: String(dayId) } });
        } else {
          router.replace('/nutrition');
        }
      } else if (router.canGoBack()) {
        router.back();
      } else if (dayId !== null) {
        router.replace({ pathname: '/food-search', params: { dayId: String(dayId) } });
      } else {
        router.replace('/food-search');
      }
    }, AUTO_RETURN_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [dayId, pendingNavigation, router]);

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else if (dayId !== null) {
      router.replace({ pathname: '/food-search', params: { dayId: String(dayId) } });
    } else {
      router.replace('/food-search');
    }
  }, [dayId, router]);

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Opening food details</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>DETAILS UNAVAILABLE</Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry opening food details"
            accessibilityRole="button"
            onPress={() => void loadScreen()}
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

  if (status === 'invalid-food' || status === 'food-not-found') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.topBar}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.backButtonText}>‹ BACK</Text>
          </Pressable>
          <Text style={styles.topActionText}>FOOD DETAILS</Text>
        </View>
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>FOOD NOT FOUND</Text>
          <Text style={styles.errorText}>
            {status === 'invalid-food'
              ? 'That food link is not valid.'
              : 'This food is not in the local library. It may have been removed.'}
          </Text>
          <Pressable
            accessibilityLabel="Go back to the food library"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>BACK TO FOODS</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'day-missing' || status === 'day-not-found') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.topBar}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.backButtonText}>‹ BACK</Text>
          </Pressable>
          <Text style={styles.topActionText}>FOOD DETAILS</Text>
        </View>
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>
            {status === 'day-missing' ? 'DAY NOT SELECTED' : 'DAY NOT FOUND'}
          </Text>
          <Text style={styles.errorText}>
            {status === 'day-missing'
              ? 'Open the food from your journal so a day is selected first.'
              : 'That journal day no longer exists.'}
          </Text>
          <Pressable
            accessibilityLabel="Go back to the food library"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>BACK TO FOODS</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (food === null || basisInfo === null) {
    return null;
  }

  const unitLabel = basisInfo.unit === 'g' ? 'G' : basisInfo.unit === 'ml' ? 'ML' : 'SERVINGS';
  const servingSummary =
    basisInfo.unit === 'serving'
      ? `${formatAmount(quantity ?? 1)} ${unitLabel}`
      : `${formatAmount(parsedAmount ?? basisInfo.amount)} ${unitLabel}`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={colors.statusBar} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <View style={styles.topBarBrand}>
              <DrawerButton />
              <AppLogo style={styles.logo} />
              <Pressable
                accessibilityLabel="Go back to the food library"
                accessibilityRole="button"
                onPress={handleGoBack}
                style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.backButtonText}>‹ BACK</Text>
              </Pressable>
            </View>
            <Text style={styles.topActionText}>FOOD DETAILS</Text>
          </View>

          <View style={styles.hero}>
            <View style={styles.heroAccent} />
            <Text style={styles.heroKicker}>FUEL THE DAY</Text>
            <Text accessibilityRole="header" style={styles.heroTitle}>
              {food.name}
            </Text>
            <View style={styles.heroFooter}>
              <Text style={styles.heroFooterLabel}>{food.category.toUpperCase()}</Text>
              <Text style={[styles.heroFooterValue, food.source_type === 'custom' && styles.heroFooterCustom]}>
                {sourceLabel(food.source_type)}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaCell}>
              <Text style={styles.metaLabel}>SOURCE</Text>
              <Text style={styles.metaValue}>
                {food.confidence === null
                  ? 'USER ENTRY'
                  : food.confidence >= 0.9
                    ? 'REFERENCE'
                    : 'ESTIMATE'}
              </Text>
            </View>
            <View style={[styles.metaCell, styles.metaCellMiddle]}>
              <Text style={styles.metaLabel}>SERVING BASIS</Text>
              <Text style={styles.metaValue}>{food.serving_basis.toUpperCase()}</Text>
            </View>
            <View style={styles.metaCell}>
              <Text style={styles.metaLabel}>BASE SERVING</Text>
              <Text style={styles.metaValue}>{basisInfo.label.toUpperCase()}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>NUTRITION · BASE SERVING</Text>
          <View style={styles.baseGrid}>
            <View style={styles.baseCalories}>
              <Text style={styles.baseCaloriesValue}>{formatNumber(food.calories_per_serving)}</Text>
              <Text style={styles.baseCaloriesLabel}>KCAL</Text>
            </View>
            <View style={styles.baseMacroColumn}>
              <Text style={styles.baseMacroLine}>
                P {formatNumber(food.protein_g_per_serving)} g · C{' '}
                {formatNumber(food.carbs_g_per_serving)} g · F {formatNumber(food.fat_g_per_serving)} g
              </Text>
            </View>
          </View>

          {food.notes !== null && food.notes.trim().length > 0 ? (
            <Text numberOfLines={3} style={styles.footnote}>
              {food.notes}
            </Text>
          ) : null}

          <Text style={styles.sectionTitle}>QUANTITY</Text>
          <View style={styles.stepperRow}>
            <Pressable
              accessibilityLabel="Decrease quantity"
              accessibilityRole="button"
              onPress={() => handleStep(-1)}
              style={({ pressed }) => [styles.stepButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.stepButtonText}>−</Text>
            </Pressable>
            <View style={styles.amountFieldWrap}>
              <TextInput
                accessibilityLabel={`Quantity in ${basisInfo.unit === 'serving' ? 'servings' : basisInfo.unit}`}
                autoCorrect={false}
                keyboardType="decimal-pad"
                onChangeText={(value) => {
                  setAmountText(value);
                  setMessage(null);
                }}
                value={amountText}
                style={styles.amountInput}
              />
              <Text style={styles.amountUnit}>{unitLabel}</Text>
            </View>
            <Pressable
              accessibilityLabel="Increase quantity"
              accessibilityRole="button"
              onPress={() => handleStep(1)}
              style={({ pressed }) => [styles.stepButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.stepButtonText}>+</Text>
            </Pressable>
          </View>

          {amountError !== null ? (
            <Text style={styles.amountError}>{amountError}</Text>
          ) : (
            <Text style={styles.amountHint}>
              {formatAmount(quantity ?? 1)} × {basisInfo.label} · base values are always used for
              recalculation
            </Text>
          )}

          <Pressable
            accessibilityLabel="Reset quantity to one base serving"
            accessibilityRole="button"
            onPress={handleReset}
            style={({ pressed }) => [styles.resetButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.resetButtonText}>RESET</Text>
          </Pressable>

          <Text style={styles.sectionTitle}>YOUR SERVING</Text>
          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>CALORIES</Text>
              <Text style={styles.statValue}>
                {scaled === null ? '—' : formatNumber(Math.round(scaled.calories))}
              </Text>
            </View>
            <View style={[styles.statCell, styles.statCellMiddle]}>
              <Text style={styles.statLabel}>PROTEIN</Text>
              <Text style={styles.statValue}>
                {scaled === null ? '—' : `${formatNumber(scaled.protein_g)} g`}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>CARBS</Text>
              <Text style={styles.statValue}>
                {scaled === null ? '—' : `${formatNumber(scaled.carbs_g)} g`}
              </Text>
            </View>
            <View style={[styles.statCell, styles.statCellMiddle]}>
              <Text style={styles.statLabel}>FAT</Text>
              <Text style={styles.statValue}>
                {scaled === null ? '—' : `${formatNumber(scaled.fat_g)} g`}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>ADD TO MEAL</Text>
          <View style={styles.mealRow}>
            {MEAL_OPTIONS.map((meal) => {
              const mealSelected = selectedMeal === meal.name;
              return (
                <Pressable
                  accessibilityLabel={`Select ${meal.name} meal`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: mealSelected }}
                  key={meal.name}
                  onPress={() => setSelectedMeal(meal.name)}
                  style={({ pressed }) => [
                    styles.mealChip,
                    mealSelected && styles.mealChipActive,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={[styles.mealChipText, mealSelected && styles.mealChipTextActive]}>
                    {meal.name.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {dayDate !== null ? (
            <Text style={styles.dayHint}>JOURNAL DAY · {dayDate.toUpperCase()}</Text>
          ) : null}

          {message !== null ? (
            <View style={[styles.message, message.tone === 'success' ? styles.messageSuccess : styles.messageError]}>
              <Text style={styles.messageText}>{message.text}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityLabel={`${servingSummary} to ${selectedMeal}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canAdd }}
            disabled={!canAdd}
            onPress={() => void handleAdd()}
            style={({ pressed }) => [
              styles.addButton,
              !canAdd && styles.controlDisabled,
              pressed && canAdd && styles.buttonPressed,
            ]}
          >
            {isAdding ? (
              <ActivityIndicator color={colors.onAccent} size="small" />
            ) : (
              <Text style={styles.addButtonText}>
                ADD {servingSummary.toUpperCase()} TO {selectedMeal.toUpperCase()}
              </Text>
            )}
          </Pressable>

          <MotivationalQuote screen="food-details" />
          <AppFooter />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function parsePositiveIntegerParam(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Format an editable amount without losing quarter-serving precision.
 * `formatNumber` renders one decimal place, which would turn 0.25 into "0.3"
 * and corrupt the next stepper calculation.
 */
function formatAmount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return String(Math.round(value * 10000) / 10000);
}

function sourceLabel(sourceType: FoodWithCategory['source_type']): string {
  if (sourceType === 'custom') return 'CUSTOM';
  if (sourceType === 'built_in') return 'BUILT-IN';
  return 'AI EST.';
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  flex: {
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
    marginBottom: 20,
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
    fontSize: 28,
    fontWeight: 900,
    letterSpacing: -0.9,
    lineHeight: 32,
    marginTop: 4,
  },
  heroFooter: {
    alignItems: 'center',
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
  },
  heroFooterCustom: {
    color: colors.info,
  },
  metaRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  metaCell: {
    flex: 1,
    paddingRight: 8,
  },
  metaCellMiddle: {
    borderLeftColor: colors.separator,
    borderLeftWidth: 1,
    borderRightColor: colors.separator,
    borderRightWidth: 1,
    paddingHorizontal: 8,
  },
  metaLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: 900,
    letterSpacing: 0.9,
  },
  metaValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 0.3,
    marginTop: 3,
  },
  sectionTitle: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1.4,
    marginBottom: 8,
    marginTop: 22,
  },
  baseGrid: {
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    borderBottomRightRadius: 24,
    borderTopLeftRadius: 24,
    flexDirection: 'row',
    padding: 18,
  },
  baseCalories: {
    marginRight: 18,
  },
  baseCaloriesValue: {
    color: colors.warning,
    fontFamily: 'sans-serif-condensed',
    fontSize: 38,
    fontWeight: 900,
    letterSpacing: -1,
  },
  baseCaloriesLabel: {
    color: colors.secondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: 900,
    letterSpacing: 1.2,
  },
  baseMacroColumn: {
    flex: 1,
  },
  baseMacroLine: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: 800,
    letterSpacing: 0.3,
    lineHeight: 20,
  },
  footnote: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: 600,
    lineHeight: 16,
    marginTop: 10,
  },
  stepperRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  stepButton: {
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseBorder,
    borderRadius: 8,
    borderWidth: 2,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  stepButtonText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 24,
    fontWeight: 900,
  },
  amountFieldWrap: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 2,
    flex: 1,
    flexDirection: 'row',
    marginHorizontal: 12,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  amountInput: {
    color: colors.text,
    flex: 1,
    fontFamily: 'sans-serif-condensed',
    fontSize: 22,
    fontWeight: 900,
    paddingVertical: 0,
  },
  amountUnit: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: 900,
    letterSpacing: 0.6,
    marginLeft: 8,
  },
  amountError: {
    color: colors.error,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: 800,
    marginTop: 8,
  },
  amountHint: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: 700,
    marginTop: 8,
  },
  resetButton: {
    alignSelf: 'flex-end',
    marginTop: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  resetButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1,
  },
  statsRow: {
    flexDirection: 'row',
  },
  statCell: {
    flex: 1,
    paddingRight: 6,
  },
  statCellMiddle: {
    borderLeftColor: colors.separator,
    borderLeftWidth: 1,
    paddingHorizontal: 6,
  },
  statLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: 900,
    letterSpacing: 0.9,
  },
  statValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: 900,
    marginTop: 2,
  },
  mealRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mealChip: {
    borderColor: colors.border,
    borderRadius: 6,
    borderWidth: 2,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mealChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  mealChipText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 0.7,
  },
  mealChipTextActive: {
    color: colors.onAccent,
  },
  dayHint: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: 0.9,
    marginTop: 12,
  },
  message: {
    borderRadius: 8,
    marginBottom: 12,
    marginTop: 16,
    padding: 12,
  },
  messageSuccess: {
    backgroundColor: colors.successSurface,
    borderColor: colors.success,
    borderWidth: 1,
  },
  messageError: {
    backgroundColor: colors.errorSurface,
    borderColor: colors.error,
    borderWidth: 1,
  },
  messageText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: 800,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderBottomRightRadius: 20,
    borderTopLeftRadius: 20,
    justifyContent: 'center',
    marginBottom: 20,
    minHeight: 56,
    paddingHorizontal: 18,
  },
  addButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: 900,
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 22,
    marginTop: 18,
  },
  primaryButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: 900,
    letterSpacing: 0.8,
  },
  outlineButton: {
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 22,
    marginTop: 10,
  },
  outlineButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: 900,
    letterSpacing: 0.8,
  },
  controlDisabled: {
    opacity: 0.45,
  },
  buttonPressed: {
    opacity: 0.75,
  },
});