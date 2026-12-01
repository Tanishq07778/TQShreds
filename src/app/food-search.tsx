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
import { useCallback, useEffect, useMemo, useState } from 'react';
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
  createCustomFood,
  filterFoodsByCategory,
  FOOD_CATEGORIES,
  CUSTOM_FOOD_CATEGORY,
  getFoodLibrary,
  getDayById,
  getOrCreateMeal,
  getRecentFoods,
  getTodayDayId,
  searchFoods,
  withFoodCategory,
  ValidationError,
  type FoodCategoryFilter,
  type FoodWithCategory,
} from '../lib/data';

const MEAL_OPTIONS = [
  { name: 'Breakfast', sortOrder: 0 },
  { name: 'Lunch', sortOrder: 1 },
  { name: 'Dinner', sortOrder: 2 },
  { name: 'Snack', sortOrder: 3 },
] as const;

type MealName = (typeof MEAL_OPTIONS)[number]['name'];
type Mode = 'browse' | 'create';
type MessageTone = 'success' | 'error';

interface Message {
  tone: MessageTone;
  text: string;
}

interface FoodForm {
  name: string;
  servingBasis: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}

const EMPTY_FORM: FoodForm = {
  name: '',
  servingBasis: '',
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
};

const CATEGORY_FILTERS: FoodCategoryFilter[] = [
  'All',
  ...FOOD_CATEGORIES,
  CUSTOM_FOOD_CATEGORY,
];

export default function FoodSearchRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams<{ dayId?: string }>();
  const requestedDayId = useMemo(() => {
    if (typeof params.dayId !== 'string') return null;
    const parsed = Number(params.dayId);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [params.dayId]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [library, setLibrary] = useState<FoodWithCategory[]>([]);
  const [recents, setRecents] = useState<FoodWithCategory[]>([]);
  const [dayId, setDayId] = useState<number | null>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoodWithCategory[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchNonce, setSearchNonce] = useState(0);
  const [category, setCategory] = useState<FoodCategoryFilter>('All');

  const [selectedFoodId, setSelectedFoodId] = useState<number | null>(null);
  const [selectedMeal, setSelectedMeal] = useState<MealName>('Breakfast');
  const [addingFoodId, setAddingFoodId] = useState<number | null>(null);

  const [mode, setMode] = useState<Mode>('browse');
  const [form, setForm] = useState<FoodForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSavingFood, setIsSavingFood] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const refreshLibrary = useCallback(async () => {
    const [foods, recentFoods] = await Promise.all([
      getFoodLibrary(db),
      getRecentFoods(db, 8),
    ]);
    setLibrary(foods.map(withFoodCategory));
    setRecents(recentFoods.map(withFoodCategory));
  }, [db]);

  const loadScreen = useCallback(async () => {
    setLoadError(null);
    try {
      // Keep the day the user came from (e.g. a historical nutrition log);
      // otherwise resolve today's journal day.
      const requestedDay =
        requestedDayId === null ? null : await getDayById(db, requestedDayId);
      const resolvedDayId = requestedDay?.id ?? (await getTodayDayId(db));
      setDayId(resolvedDayId);
      await refreshLibrary();
    } catch (error) {
      console.error('Food search initialization error:', error);
      setLoadError('The local food library could not be opened. Try again.');
    } finally {
      setIsLoading(false);
    }
  }, [db, refreshLibrary, requestedDayId]);

  useFocusEffect(
    useCallback(() => {
      void loadScreen();
    }, [loadScreen]),
  );

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (trimmedQuery === '') return;

    let cancelled = false;
    const timeout = setTimeout(() => {
      searchFoods(db, trimmedQuery, 50)
        .then((foods) => {
          if (cancelled) return;
          setResults(foods.map(withFoodCategory));
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          console.error('Food search error:', error);
          setResults([]);
          setSearchError('Search failed. The local database did not respond.');
        })
        .finally(() => {
          if (!cancelled) setIsSearching(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [db, trimmedQuery, searchNonce]);

  const groups = useMemo(() => {
    if (trimmedQuery !== '') {
      if (isSearching) return [];
      return [{ title: 'SEARCH RESULTS', foods: results }];
    }
    if (category === 'All') {
      return [
        ...FOOD_CATEGORIES.map((name) => ({
          title: name,
          foods: library.filter((food) => food.category === name),
        })),
        {
          title: CUSTOM_FOOD_CATEGORY,
          foods: library.filter((food) => food.category === CUSTOM_FOOD_CATEGORY),
        },
      ].filter((group) => group.foods.length > 0);
    }
    return [
      {
        title: category,
        foods: filterFoodsByCategory(library, category),
      },
    ].filter((group) => group.foods.length > 0);
  }, [trimmedQuery, isSearching, results, category, library]);

  const visibleCount = useMemo(
    () => groups.reduce((total, group) => total + group.foods.length, 0),
    [groups],
  );

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else if (dayId !== null) {
      router.replace({ pathname: '/nutrition', params: { dayId: String(dayId) } });
    } else {
      router.replace('/nutrition');
    }
  }, [dayId, router]);

  const handleQueryChange = (value: string) => {
    const nextTrimmed = value.trim();
    setQuery(value);
    setSelectedFoodId(null);
    setSearchError(null);
    if (nextTrimmed === '') {
      setResults([]);
      setIsSearching(false);
    } else {
      setIsSearching(true);
    }
  };

  const handleCategoryChange = (next: FoodCategoryFilter) => {
    setCategory(next);
    setSelectedFoodId(null);
  };

  const handleAddFood = async (food: FoodWithCategory) => {
    if (dayId === null || addingFoodId !== null) return;
    const meal = MEAL_OPTIONS.find((option) => option.name === selectedMeal) ?? MEAL_OPTIONS[0];
    setAddingFoodId(food.id);
    setMessage(null);
    try {
      const mealId = await getOrCreateMeal(db, dayId, meal.name, meal.sortOrder);
      await addFoodToMeal(db, mealId, food.id, 1);
      setSelectedFoodId(null);
      setMessage({ tone: 'success', text: `${food.name} added to ${meal.name}.` });
      try {
        await refreshLibrary();
      } catch (refreshError) {
        console.error('Recent foods refresh error:', refreshError);
      }
    } catch (error) {
      console.error('Add food error:', error);
      setMessage({ tone: 'error', text: `${food.name} could not be added. Try again.` });
    } finally {
      setAddingFoodId(null);
    }
  };

  const updateForm = (field: keyof FoodForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFormError(null);
  };

  const handleSaveCustomFood = async () => {
    if (isSavingFood) return;
    setFormError(null);

    if (form.name.trim() === '') {
      setFormError('Give the food a name.');
      return;
    }
    if (form.servingBasis.trim() === '') {
      setFormError('Describe the serving basis, for example "Per 100 g".');
      return;
    }
    const numericFields = [form.calories, form.protein, form.carbs, form.fat];
    if (numericFields.some((value) => value.trim() === '')) {
      setFormError('Enter calories, protein, carbs and fat.');
      return;
    }
    const [calories, protein, carbs, fat] = numericFields.map(Number);
    if (![calories, protein, carbs, fat].every(Number.isFinite)) {
      setFormError('Nutrition values must be numbers.');
      return;
    }
    if ([calories, protein, carbs, fat].some((value) => value < 0)) {
      setFormError('Nutrition values cannot be negative.');
      return;
    }

    setIsSavingFood(true);
    try {
      await createCustomFood(db, {
        name: form.name,
        serving_basis: form.servingBasis,
        calories_per_serving: calories,
        protein_g_per_serving: protein,
        carbs_g_per_serving: carbs,
        fat_g_per_serving: fat,
        source_type: 'custom',
        confidence: null,
        notes: null,
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        setFormError(error.message);
      } else {
        console.error('Custom food save error:', error);
        setFormError('The food could not be saved. Try again.');
      }
      setIsSavingFood(false);
      return;
    }
    setIsSavingFood(false);

    setForm(EMPTY_FORM);
    setMode('browse');
    setCategory(CUSTOM_FOOD_CATEGORY);
    setQuery('');
    setSelectedFoodId(null);
    setMessage({ tone: 'success', text: `${form.name.trim()} saved to your foods.` });

    try {
      await refreshLibrary();
    } catch (error) {
      console.error('Food library refresh error:', error);
      setLoadError('The food was saved, but the library could not be refreshed.');
    }
  };

  if (isLoading && library.length === 0 && loadError === null) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Opening the food library</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError !== null && library.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.stateTitle}>
            LIBRARY UNAVAILABLE
          </Text>
          <Text style={styles.stateText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading the food library"
            accessibilityRole="button"
            onPress={() => {
              setIsLoading(true);
              void loadScreen();
            }}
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

  const isSearchMode = trimmedQuery !== '';
  const hasVisibleFoods = visibleCount > 0;
  const showRecents = !isSearchMode && category === 'All' && recents.length > 0;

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
                accessibilityLabel="Go back to nutrition"
                accessibilityRole="button"
                onPress={handleGoBack}
                style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.backButtonText}>‹ BACK</Text>
              </Pressable>
            </View>
            <Text style={styles.topActionText}>OFFLINE FOOD LIBRARY</Text>
          </View>

          <View style={styles.hero}>
            <View style={styles.heroAccent} />
            <Text style={styles.heroKicker}>FUEL THE DAY</Text>
            <Text accessibilityRole="header" style={styles.heroTitle}>
              FOOD SEARCH
            </Text>
            <Text style={styles.heroFooter}>
              {library.length} foods · built-in and custom · works offline
            </Text>
          </View>

          <View style={styles.modeRow}>
            <Pressable
              accessibilityLabel="Browse foods"
              accessibilityRole="button"
              accessibilityState={{ selected: mode === 'browse' }}
              onPress={() => setMode('browse')}
              style={({ pressed }) => [
                styles.modeButton,
                mode === 'browse' && styles.modeButtonActive,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text
                style={[styles.modeButtonText, mode === 'browse' && styles.modeButtonTextActive]}
              >
                BROWSE
              </Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Create a custom food"
              accessibilityRole="button"
              accessibilityState={{ selected: mode === 'create' }}
              onPress={() => {
                setMode('create');
                setMessage(null);
                setFormError(null);
              }}
              style={({ pressed }) => [
                styles.modeButton,
                mode === 'create' && styles.modeButtonActive,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text
                style={[styles.modeButtonText, mode === 'create' && styles.modeButtonTextActive]}
              >
                NEW FOOD
              </Text>
            </Pressable>
          </View>

          {message !== null ? (
            <View
              accessibilityLiveRegion="polite"
              style={[
                styles.message,
                message.tone === 'error' ? styles.messageError : styles.messageSuccess,
              ]}
            >
              <Text style={styles.messageText}>{message.text}</Text>
            </View>
          ) : null}

          {loadError !== null && library.length > 0 ? (
            <View style={[styles.message, styles.messageError]}>
              <Text style={styles.messageText}>{loadError}</Text>
            </View>
          ) : null}

          {mode === 'browse' ? (
            <>
              <View style={styles.searchRow}>
                <TextInput
                  accessibilityLabel="Search foods"
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={handleQueryChange}
                  placeholder="Search foods by name"
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="search"
                  style={styles.searchInput}
                  value={query}
                />
                {isSearchMode ? (
                  <Pressable
                    accessibilityLabel="Clear food search"
                    accessibilityRole="button"
                    onPress={() => handleQueryChange('')}
                    style={({ pressed }) => [styles.clearButton, pressed && styles.buttonPressed]}
                  >
                    <Text style={styles.clearButtonText}>CLEAR</Text>
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                contentContainerStyle={styles.chipRow}
                horizontal
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
              >
                {CATEGORY_FILTERS.map((filter) => {
                  const selected = category === filter;
                  const count =
                    filter === 'All'
                      ? library.length
                      : filterFoodsByCategory(library, filter).length;
                  return (
                    <Pressable
                      accessibilityLabel={`Show ${filter} foods, ${count} available`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={filter}
                      onPress={() => handleCategoryChange(filter)}
                      style={({ pressed }) => [
                        styles.chip,
                        selected && styles.chipActive,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {filter.toUpperCase()} {count}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {showRecents ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>RECENTLY LOGGED</Text>
                  <ScrollView
                    contentContainerStyle={styles.recentRow}
                    horizontal
                    keyboardShouldPersistTaps="handled"
                    showsHorizontalScrollIndicator={false}
                  >
                    {recents.map((food) => (
                      <Pressable
                        accessibilityLabel={`Add ${food.name} to a meal`}
                        accessibilityRole="button"
                        key={`recent-${food.id}`}
                        onPress={() => {
                          setCategory('All');
                          handleQueryChange(food.name);
                          setSelectedFoodId(food.id);
                        }}
                        style={({ pressed }) => [
                          styles.recentCard,
                          pressed && styles.buttonPressed,
                        ]}
                      >
                        <Text numberOfLines={1} style={styles.recentName}>
                          {food.name}
                        </Text>
                        <Text style={styles.recentMeta}>
                          {formatNumber(food.calories_per_serving)} kcal ·{' '}
                          {food.serving_basis.replace(/^Per /i, '')}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : !isSearchMode && category === 'All' ? (
                <Text style={styles.recentEmpty}>
                  No recent foods yet. Foods you log will appear here.
                </Text>
              ) : null}

              {isSearchMode && isSearching ? (
                <View style={styles.searchStatus}>
                  <ActivityIndicator color={colors.accent} size="small" />
                  <Text style={styles.searchStatusText}>Searching the local library…</Text>
                </View>
              ) : null}

              {isSearchMode && searchError !== null ? (
                <View style={[styles.message, styles.messageError]}>
                  <Text style={styles.messageText}>{searchError}</Text>
                  <Pressable
                    accessibilityLabel="Retry food search"
                    accessibilityRole="button"
                    onPress={() => {
                      setIsSearching(true);
                      setSearchError(null);
                      setSearchNonce((value) => value + 1);
                    }}
                    style={({ pressed }) => [
                      styles.retryButton,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <Text style={styles.retryButtonText}>RETRY SEARCH</Text>
                  </Pressable>
                </View>
              ) : null}

              {!hasVisibleFoods && !isSearching && searchError === null ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>
                    {isSearchMode
                      ? 'NO MATCHES'
                      : library.length === 0
                        ? 'CATALOGUE EMPTY'
                        : 'NOTHING HERE'}
                  </Text>
                  <Text style={styles.emptyText}>
                    {isSearchMode
                      ? `No food matches “${trimmedQuery}”. Try a shorter name or another spelling.`
                      : library.length === 0
                        ? 'The local food catalogue is empty. Retry loading it, or create a custom food.'
                        : `No foods in ${category}. Choose another category.`}
                  </Text>
                  {!isSearchMode && library.length === 0 ? (
                    <Pressable
                      accessibilityLabel="Retry loading the food library"
                      accessibilityRole="button"
                      onPress={() => {
                        setIsLoading(true);
                        void loadScreen();
                      }}
                      style={({ pressed }) => [
                        styles.primaryButton,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <Text style={styles.primaryButtonText}>RETRY</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {groups.map((group) => (
                <View key={group.title} style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {group.title.toUpperCase()} · {group.foods.length}
                  </Text>
                  {group.foods.map((food) => {
                    const isSelected = selectedFoodId === food.id;
                    const isAdding = addingFoodId === food.id;
                    return (
                      <View key={food.id}>
                        <View style={styles.foodRowWrap}>
                          <Pressable
                            accessibilityLabel={`${food.name}, ${food.serving_basis}, ${formatNumber(
                              food.calories_per_serving,
                            )} calories. View food details`}
                            accessibilityRole="button"
                            onPress={() =>
                              router.navigate({
                                pathname: '/food-details',
                                params: {
                                  foodId: String(food.id),
                                  ...(dayId !== null ? { dayId: String(dayId) } : {}),
                                },
                              })
                            }
                            style={({ pressed }) => [
                              styles.foodRow,
                              pressed && styles.foodRowPressed,
                            ]}
                          >
                          <View style={styles.foodBody}>
                            <View style={styles.foodTitleRow}>
                              <Text numberOfLines={2} style={styles.foodName}>
                                {food.name}
                              </Text>
                              <Text
                                style={[
                                  styles.sourceBadge,
                                  food.source_type === 'custom' && styles.sourceBadgeCustom,
                                ]}
                              >
                                {food.source_type === 'custom'
                                  ? 'CUSTOM'
                                  : food.source_type === 'built_in'
                                    ? 'BUILT-IN'
                                    : 'AI EST.'}
                              </Text>
                            </View>
                            <Text style={styles.foodServing}>
                              {food.serving_basis.toUpperCase()} ·{' '}
                              {formatNumber(food.calories_per_serving)} KCAL
                            </Text>
                            <Text style={styles.foodMacros}>
                              P {formatNumber(food.protein_g_per_serving)} g · C{' '}
                              {formatNumber(food.carbs_g_per_serving)} g · F{' '}
                              {formatNumber(food.fat_g_per_serving)} g
                            </Text>
                          </View>
                          <Text style={styles.chevron}>›</Text>
                          </Pressable>

                          <Pressable
                            accessibilityLabel={`Quick add ${food.name} to a meal`}
                            accessibilityRole="button"
                            accessibilityState={{ expanded: isSelected }}
                            onPress={() =>
                              setSelectedFoodId((current) => (current === food.id ? null : food.id))
                            }
                            style={({ pressed }) => [
                              styles.quickAddButton,
                              isSelected && styles.quickAddButtonActive,
                              pressed && styles.buttonPressed,
                            ]}
                          >
                            <Text
                              style={[
                                styles.quickAddText,
                                isSelected && styles.quickAddTextActive,
                              ]}
                            >
                              {isSelected ? '−' : '+'}
                            </Text>
                          </Pressable>
                        </View>

                        {isSelected ? (
                          <View style={styles.addPanel}>
                            <Text style={styles.addPanelLabel}>
                              ADD 1 SERVING TO
                            </Text>
                            <View style={styles.mealRow}>
                              {MEAL_OPTIONS.map((meal) => {
                                const mealSelected = selectedMeal === meal.name;
                                return (
                                  <Pressable
                                    accessibilityLabel={`Add to ${meal.name}`}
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
                                    <Text
                                      style={[
                                        styles.mealChipText,
                                        mealSelected && styles.mealChipTextActive,
                                      ]}
                                    >
                                      {meal.name.toUpperCase()}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                            <Text style={styles.addPanelServing}>
                              1 × {food.serving_basis.replace(/^Per /i, '')} ·{' '}
                              {formatNumber(food.calories_per_serving)} kcal
                            </Text>
                            {food.notes !== null ? (
                              <Text numberOfLines={2} style={styles.addPanelNotes}>
                                {food.notes}
                              </Text>
                            ) : null}
                            <Pressable
                              accessibilityLabel={`Add ${food.name} to ${selectedMeal}`}
                              accessibilityRole="button"
                              accessibilityState={{ disabled: isAdding || dayId === null }}
                              disabled={isAdding || dayId === null}
                              onPress={() => void handleAddFood(food)}
                              style={({ pressed }) => [
                                styles.addButton,
                                (isAdding || dayId === null) && styles.controlDisabled,
                                pressed && !isAdding && styles.buttonPressed,
                              ]}
                            >
                              {isAdding ? (
                                <ActivityIndicator color={colors.onAccent} size="small" />
                              ) : (
                                <Text style={styles.addButtonText}>
                                  ADD TO {selectedMeal.toUpperCase()}
                                </Text>
                              )}
                            </Pressable>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ))}
            </>
          ) : (
            <View style={styles.formCard}>
              <Text style={styles.formKicker}>YOUR OWN FOOD</Text>
              <Text style={styles.formTitle}>CREATE CUSTOM FOOD</Text>
              <Text style={styles.formIntro}>
                Values apply to one serving. Use the serving basis to say exactly what that
                serving is.
              </Text>

              {formError !== null ? (
                <View style={[styles.message, styles.messageError, styles.formMessage]}>
                  <Text style={styles.messageText}>{formError}</Text>
                </View>
              ) : null}

              <Text style={styles.fieldLabel}>FOOD NAME</Text>
              <TextInput
                accessibilityLabel="Food name"
                autoCapitalize="words"
                onChangeText={(value) => updateForm('name', value)}
                placeholder="For example: Homemade granola"
                placeholderTextColor={colors.textMuted}
                style={styles.formInput}
                value={form.name}
              />

              <Text style={styles.fieldLabel}>SERVING BASIS</Text>
              <TextInput
                accessibilityLabel="Serving basis"
                autoCapitalize="sentences"
                onChangeText={(value) => updateForm('servingBasis', value)}
                placeholder="For example: Per 100 g or Per 1 bowl"
                placeholderTextColor={colors.textMuted}
                style={styles.formInput}
                value={form.servingBasis}
              />

              <View style={styles.formGrid}>
                <View style={styles.formHalf}>
                  <Text style={styles.fieldLabel}>CALORIES (KCAL)</Text>
                  <TextInput
                    accessibilityLabel="Calories per serving"
                    keyboardType="decimal-pad"
                    onChangeText={(value) => updateForm('calories', value)}
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    style={styles.formInput}
                    value={form.calories}
                  />
                </View>
                <View style={styles.formHalf}>
                  <Text style={styles.fieldLabel}>PROTEIN (G)</Text>
                  <TextInput
                    accessibilityLabel="Protein grams per serving"
                    keyboardType="decimal-pad"
                    onChangeText={(value) => updateForm('protein', value)}
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    style={styles.formInput}
                    value={form.protein}
                  />
                </View>
                <View style={styles.formHalf}>
                  <Text style={styles.fieldLabel}>CARBS (G)</Text>
                  <TextInput
                    accessibilityLabel="Carbohydrate grams per serving"
                    keyboardType="decimal-pad"
                    onChangeText={(value) => updateForm('carbs', value)}
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    style={styles.formInput}
                    value={form.carbs}
                  />
                </View>
                <View style={styles.formHalf}>
                  <Text style={styles.fieldLabel}>FAT (G)</Text>
                  <TextInput
                    accessibilityLabel="Fat grams per serving"
                    keyboardType="decimal-pad"
                    onChangeText={(value) => updateForm('fat', value)}
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    style={styles.formInput}
                    value={form.fat}
                  />
                </View>
              </View>

              <Pressable
                accessibilityLabel="Save custom food"
                accessibilityRole="button"
                accessibilityState={{ disabled: isSavingFood }}
                disabled={isSavingFood}
                onPress={() => void handleSaveCustomFood()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  isSavingFood && styles.controlDisabled,
                  pressed && !isSavingFood && styles.buttonPressed,
                ]}
              >
                {isSavingFood ? (
                  <ActivityIndicator color={colors.onAccent} size="small" />
                ) : (
                  <Text style={styles.primaryButtonText}>SAVE FOOD</Text>
                )}
              </Pressable>
              <Pressable
                accessibilityLabel="Cancel custom food"
                accessibilityRole="button"
                onPress={() => {
                  setMode('browse');
                  setFormError(null);
                }}
                style={({ pressed }) => [styles.outlineButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.outlineButtonText}>CANCEL</Text>
              </Pressable>
            </View>
          )}

          <MotivationalQuote screen="food-search" />
          <AppFooter />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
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
    paddingBottom: 48,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  centeredState: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 28,
  },
  loadingText: {
    color: colors.inverseMuted,
    fontSize: 15,
    marginTop: 14,
  },
  stateTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
    textAlign: 'center',
  },
  stateText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
    maxWidth: 320,
    textAlign: 'center',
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
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  hero: {
    backgroundColor: colors.inverseSurface,
    borderBottomRightRadius: 28,
    borderTopLeftRadius: 28,
    marginBottom: 16,
    marginTop: 16,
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
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -1,
    lineHeight: 34,
    marginTop: 4,
  },
  heroFooter: {
    borderTopColor: colors.inverseBorder,
    borderTopWidth: 1,
    color: colors.secondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 16,
    paddingTop: 10,
  },
  modeRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  modeButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 2,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
  },
  modeButtonActive: {
    backgroundColor: colors.inverseSurface,
  },
  modeButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  modeButtonTextActive: {
    color: colors.inverseText,
  },
  message: {
    borderLeftWidth: 6,
    marginBottom: 16,
    padding: 12,
  },
  messageError: {
    backgroundColor: colors.errorSurface,
    borderLeftColor: colors.error,
  },
  messageSuccess: {
    backgroundColor: colors.successSurface,
    borderLeftColor: colors.success,
  },
  messageText: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  searchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  searchInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderWidth: 2,
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 6,
  },
  clearButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  chipRow: {
    gap: 8,
    paddingBottom: 4,
    paddingRight: 20,
  },
  chip: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 1.5,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  chipTextActive: {
    color: colors.onAccent,
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  recentRow: {
    gap: 8,
    paddingRight: 20,
  },
  recentCard: {
    backgroundColor: colors.inverseSurface,
    minHeight: 66,
    padding: 12,
    width: 168,
  },
  recentName: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '800',
  },
  recentMeta: {
    color: colors.secondaryText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginTop: 6,
  },
  recentEmpty: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 16,
  },
  searchStatus: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  searchStatusText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  foodRowWrap: {
    alignItems: 'stretch',
    flexDirection: 'row',
  },
  foodRow: {
    alignItems: 'center',
    borderBottomColor: colors.separator,
    borderBottomWidth: 1,
    flex: 1,
    flexDirection: 'row',
    minHeight: 84,
    paddingVertical: 12,
  },
  foodRowPressed: {
    backgroundColor: colors.surfaceAlt,
  },
  foodBody: {
    flex: 1,
    paddingRight: 10,
  },
  foodTitleRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  foodName: {
    color: colors.text,
    flex: 1,
    fontFamily: 'sans-serif-condensed',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 21,
  },
  sourceBadge: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.7,
    marginTop: 3,
  },
  sourceBadgeCustom: {
    color: colors.accent,
  },
  foodServing: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 5,
  },
  foodMacros: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  chevron: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 28,
    width: 24,
  },
  quickAddButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center',
    marginLeft: 10,
    minHeight: 52,
    minWidth: 52,
  },
  quickAddButtonActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  quickAddText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 24,
  },
  quickAddTextActive: {
    color: colors.onAccent,
  },
  addPanel: {
    backgroundColor: colors.inverseSurface,
    marginBottom: 10,
    padding: 16,
  },
  addPanelLabel: {
    color: colors.secondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  mealRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  mealChip: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 1.5,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
  },
  mealChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  mealChipText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  mealChipTextActive: {
    color: colors.onAccent,
  },
  addPanelServing: {
    color: colors.inverseText,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 14,
  },
  addPanelNotes: {
    color: colors.secondaryText,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 6,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 50,
    paddingHorizontal: 12,
  },
  addButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  emptyCard: {
    borderColor: colors.border,
    borderWidth: 2,
    marginTop: 20,
    padding: 18,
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
    marginTop: 8,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    marginTop: 16,
    minHeight: 50,
    paddingHorizontal: 15,
  },
  primaryButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  outlineButton: {
    alignItems: 'center',
    borderColor: colors.accent,
    borderWidth: 2,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 48,
    paddingHorizontal: 15,
  },
  outlineButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  retryButton: {
    alignItems: 'center',
    borderColor: colors.error,
    borderWidth: 1.5,
    justifyContent: 'center',
    marginTop: 10,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  retryButtonText: {
    color: colors.error,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  formCard: {
    borderColor: colors.border,
    borderWidth: 2,
    marginTop: 4,
    padding: 16,
  },
  formKicker: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  formTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.6,
    marginTop: 4,
  },
  formIntro: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  formMessage: {
    marginTop: 14,
  },
  fieldLabel: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 16,
  },
  formInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderWidth: 2,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 6,
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  formGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  formHalf: {
    width: '48%',
  },
  controlDisabled: {
    opacity: 0.55,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
