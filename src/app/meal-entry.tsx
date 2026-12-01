import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppFooter from '../components/AppFooter';
import MotivationalQuote from '../components/MotivationalQuote';
import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import { formatCompactIsoDate, formatNumber, formatQuantity } from '../lib/format';
import {
  amountToQuantity,
  assertFoodQuantity,
  calculateScaledNutrition,
  deleteMealItem,
  getDayById,
  getMealById,
  getMealItemById,
  getMealsForDay,
  getOrCreateMeal,
  getServingStep,
  parseServingBasis,
  quantityToAmount,
  updateMealItem,
  ValidationError,
  type MealItem,
  type ServingBasisInfo,
} from '../lib/data';

const MEAL_OPTIONS = [
  { name: 'Breakfast', sortOrder: 0 },
  { name: 'Lunch', sortOrder: 1 },
  { name: 'Dinner', sortOrder: 2 },
  { name: 'Snack', sortOrder: 3 },
] as const;

type ScreenStatus = 'loading' | 'ready' | 'error' | 'invalid' | 'not-found';

interface MealChip {
  name: string;
  sortOrder: number;
}

export default function MealEntryRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams<{ itemId?: string }>();
  const itemId = useMemo(() => parsePositiveIntegerParam(params.itemId), [params.itemId]);

  const [status, setStatus] = useState<ScreenStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [item, setItem] = useState<MealItem | null>(null);
  const [dayId, setDayId] = useState<number | null>(null);
  const [dayDate, setDayDate] = useState<string | null>(null);
  const [mealChips, setMealChips] = useState<MealChip[]>([]);
  const [selectedMeal, setSelectedMeal] = useState<string>('Breakfast');
  const [originalMeal, setOriginalMeal] = useState<string>('');

  const [amountText, setAmountText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // Ref guard closes the tap-to-state-commit gap so a double tap cannot save twice.
  const actionLock = useRef(false);

  const basisInfo: ServingBasisInfo | null = item
    ? parseServingBasis(item.food.serving_basis)
    : null;

  const loadEntry = useCallback(async () => {
    setStatus('loading');
    setLoadError(null);
    try {
      if (itemId === null) {
        setStatus('invalid');
        return;
      }

      const loadedItem = await getMealItemById(db, itemId);
      if (!loadedItem) {
        setStatus('not-found');
        return;
      }
      const meal = await getMealById(db, loadedItem.meal_id);
      if (!meal) {
        setStatus('not-found');
        return;
      }
      const day = await getDayById(db, meal.day_id);
      if (!day) {
        setStatus('not-found');
        return;
      }

      const chips: MealChip[] = MEAL_OPTIONS.map((option) => ({
        name: option.name,
        sortOrder: option.sortOrder,
      }));
      if (!chips.some((chip) => chip.name === meal.name)) {
        chips.push({ name: meal.name, sortOrder: meal.sort_order });
      }

      const loadedBasis = parseServingBasis(loadedItem.food.serving_basis);
      setItem(loadedItem);
      setDayId(day.id);
      setDayDate(day.date);
      setMealChips(chips);
      setSelectedMeal(meal.name);
      setOriginalMeal(meal.name);
      // Show the logged amount, not the base serving, so editing starts from
      // the value the user actually recorded.
      setAmountText(formatAmount(quantityToAmount(loadedItem.quantity, loadedBasis)));
      setStatus('ready');
    } catch (error) {
      console.error('Meal entry load error:', error);
      setLoadError('This meal entry could not be opened. Try again.');
      setStatus('error');
    }
  }, [db, itemId]);

  useFocusEffect(
    useCallback(() => {
      void loadEntry();
    }, [loadEntry]),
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
    if (item === null || quantity === null) return null;
    try {
      return calculateScaledNutrition(item.food, quantity);
    } catch {
      return null;
    }
  }, [item, quantity]);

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

  const isBusy = isSaving || isDeleting;
  const canSave =
    status === 'ready' && item !== null && quantity !== null && !isBusy && dayId !== null;

  const updateAmount = useCallback((next: number) => {
    if (!Number.isFinite(next) || next <= 0) return;
    setAmountText(formatAmount(next));
    setMessage(null);
  }, []);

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

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else if (dayId !== null) {
      router.replace({ pathname: '/nutrition', params: { dayId: String(dayId) } });
    } else {
      router.replace('/home');
    }
  }, [dayId, router]);

  const handleSave = useCallback(async () => {
    if (actionLock.current || item === null || dayId === null || quantity === null || isBusy) {
      return;
    }
    const chip = mealChips.find((option) => option.name === selectedMeal);
    if (!chip) return;

    actionLock.current = true;
    setIsSaving(true);
    setMessage(null);
    try {
      assertFoodQuantity(quantity);
      const existingMeals = await getMealsForDay(db, dayId);
      const target = existingMeals.find((meal) => meal.name === chip.name);
      const targetMealId =
        target?.id ?? (await getOrCreateMeal(db, dayId, chip.name, chip.sortOrder));

      await updateMealItem(db, item.id, { mealId: targetMealId, quantity });
      leave();
    } catch (error) {
      console.error('Save meal entry error:', error);
      setMessage(
        error instanceof ValidationError
          ? error.message
          : 'This entry could not be saved. Try again.',
      );
    } finally {
      actionLock.current = false;
      setIsSaving(false);
    }
  }, [db, dayId, isBusy, item, leave, mealChips, quantity, selectedMeal]);

  const performDelete = useCallback(async () => {
    if (item === null) return;
    actionLock.current = true;
    setIsDeleting(true);
    setMessage(null);
    try {
      await deleteMealItem(db, item.id);
      leave();
    } catch (error) {
      console.error('Delete meal entry error:', error);
      setMessage('This entry could not be deleted. Try again.');
    } finally {
      actionLock.current = false;
      setIsDeleting(false);
    }
  }, [db, item, leave]);

  const handleDelete = useCallback(() => {
    if (item === null || isBusy) return;
    Alert.alert(
      'Delete entry?',
      `Remove ${item.food.name} from ${originalMeal || selectedMeal}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void performDelete() },
      ],
    );
  }, [isBusy, item, originalMeal, performDelete, selectedMeal]);

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      leave();
    }
  }, [leave, router]);

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Opening meal entry</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>ENTRY UNAVAILABLE</Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry opening the meal entry"
            accessibilityRole="button"
            onPress={() => void loadEntry()}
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

  if (status === 'invalid' || status === 'not-found') {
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
          <Text style={styles.topActionText}>EDIT ENTRY</Text>
        </View>
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>ENTRY NOT FOUND</Text>
          <Text style={styles.errorText}>
            {status === 'invalid'
              ? 'That meal entry link is not valid.'
              : 'This entry is no longer in your log. It may have been deleted.'}
          </Text>
          <Pressable
            accessibilityLabel="Go back to the nutrition log"
            accessibilityRole="button"
            onPress={handleGoBack}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>BACK TO LOG</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (item === null || basisInfo === null) {
    return null;
  }

  const unitLabel = basisInfo.unit === 'g' ? 'G' : basisInfo.unit === 'ml' ? 'ML' : 'SERVINGS';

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
                accessibilityLabel="Go back to the nutrition log"
                accessibilityRole="button"
                onPress={handleGoBack}
                style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.backButtonText}>‹ BACK</Text>
              </Pressable>
            </View>
            <Text style={styles.topActionText}>EDIT ENTRY</Text>
          </View>

          <View style={styles.hero}>
            <View style={styles.heroAccent} />
            <Text style={styles.heroKicker}>LOGGED FOOD</Text>
            <Text accessibilityRole="header" style={styles.heroTitle}>
              {item.food.name}
            </Text>
            <View style={styles.heroFooter}>
              <Text style={styles.heroFooterLabel}>{selectedMeal.toUpperCase()}</Text>
              <Text style={styles.heroFooterValue}>
                {dayDate === null ? 'JOURNAL DAY' : formatCompactIsoDate(dayDate).toUpperCase()}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>BASE SERVING</Text>
          <View style={styles.baseRow}>
            <Text style={styles.baseValue}>
              {formatNumber(item.food.calories_per_serving)} kcal
            </Text>
            <Text style={styles.baseMeta}>
              P {formatNumber(item.food.protein_g_per_serving)} g · C{' '}
              {formatNumber(item.food.carbs_g_per_serving)} g · F{' '}
              {formatNumber(item.food.fat_g_per_serving)} g
            </Text>
          </View>
          <Text style={styles.baseHint}>{item.food.serving_basis.toUpperCase()}</Text>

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
              {formatQuantity(quantity ?? 1)} × {basisInfo.label}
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

          <Text style={styles.sectionTitle}>THIS ENTRY</Text>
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

          <Text style={styles.sectionTitle}>MEAL</Text>
          <View style={styles.mealRow}>
            {mealChips.map((chip) => {
              const chipSelected = selectedMeal === chip.name;
              return (
                <Pressable
                  accessibilityLabel={`Move entry to ${chip.name}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: chipSelected }}
                  key={chip.name}
                  onPress={() => {
                    setSelectedMeal(chip.name);
                    setMessage(null);
                  }}
                  style={({ pressed }) => [
                    styles.mealChip,
                    chipSelected && styles.mealChipActive,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text
                    style={[styles.mealChipText, chipSelected && styles.mealChipTextActive]}
                  >
                    {chip.name.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {message !== null ? (
            <View style={styles.message}>
              <Text style={styles.messageText}>{message}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityLabel="Save meal entry changes"
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
            disabled={!canSave}
            onPress={() => void handleSave()}
            style={({ pressed }) => [
              styles.saveButton,
              !canSave && styles.controlDisabled,
              pressed && canSave && styles.buttonPressed,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator color={colors.onAccent} size="small" />
            ) : (
              <Text style={styles.saveButtonText}>SAVE CHANGES</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityLabel="Delete this meal entry"
            accessibilityRole="button"
            accessibilityState={{ disabled: isBusy }}
            disabled={isBusy}
            onPress={handleDelete}
            style={({ pressed }) => [
              styles.deleteButton,
              isBusy && styles.controlDisabled,
              pressed && isBusy === false && styles.buttonPressed,
            ]}
          >
            {isDeleting ? (
              <ActivityIndicator color={colors.error} size="small" />
            ) : (
              <Text style={styles.deleteButtonText}>DELETE ENTRY</Text>
            )}
          </Pressable>

          <MotivationalQuote screen="meal-entry" />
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

/** Preserve quarter-serving precision in the editable field. */
function formatAmount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return String(Math.round(value * 10000) / 10000);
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
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -1.3,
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
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -0.9,
    lineHeight: 31,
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
  sectionTitle: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
    marginBottom: 8,
    marginTop: 22,
  },
  baseRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  baseValue: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 20,
    fontWeight: '900',
  },
  baseMeta: {
    color: colors.inverseMuted,
    fontSize: 12,
    flexShrink: 1,
    textAlign: 'right',
  },
  baseHint: {
    color: colors.inverseMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginTop: 4,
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
    fontWeight: '900',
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
    fontWeight: '900',
    paddingVertical: 0,
  },
  amountUnit: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.6,
    marginLeft: 8,
  },
  amountError: {
    color: colors.error,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 8,
  },
  amountHint: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 8,
  },
  resetButton: {
    alignSelf: 'flex-end',
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 44,
  },
  resetButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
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
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  statValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: '900',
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
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  mealChipTextActive: {
    color: colors.onAccent,
  },
  message: {
    backgroundColor: colors.errorSurface,
    borderColor: colors.error,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 16,
    padding: 12,
  },
  messageText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '800',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderBottomRightRadius: 20,
    borderTopLeftRadius: 20,
    justifyContent: 'center',
    marginTop: 20,
    minHeight: 56,
    paddingHorizontal: 18,
  },
  saveButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  deleteButton: {
    alignItems: 'center',
    borderColor: colors.error,
    borderRadius: 8,
    borderWidth: 2,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 52,
    paddingHorizontal: 18,
  },
  deleteButtonText: {
    color: colors.error,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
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
  controlDisabled: {
    opacity: 0.45,
  },
  buttonPressed: {
    opacity: 0.75,
  },
});
