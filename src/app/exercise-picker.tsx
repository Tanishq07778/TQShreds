import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppFooter from '../components/AppFooter';
import MotivationalQuote from '../components/MotivationalQuote';
import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import {
  addExerciseToWorkout,
  getExercises,
  getNextExerciseSortOrder,
  getWorkoutById,
  searchExercises,
} from '../lib/data';
import type { Exercise } from '../lib/data/exercises';
import type { WorkoutWithExercises } from '../lib/data/workouts';

interface ExerciseGroup {
  category: string;
  items: Exercise[];
}

interface ActionMessage {
  tone: 'error' | 'success';
  text: string;
}

function groupExercises(exercises: Exercise[]): ExerciseGroup[] {
  const groups = new Map<string, Exercise[]>();
  for (const exercise of exercises) {
    const existing = groups.get(exercise.category);
    if (existing) {
      existing.push(exercise);
    } else {
      groups.set(exercise.category, [exercise]);
    }
  }
  return Array.from(groups.entries()).map(([category, items]) => ({ category, items }));
}

export default function ExercisePickerRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const { workoutId: workoutIdParam } = useLocalSearchParams<{ workoutId?: string }>();
  const parsedWorkoutId =
    typeof workoutIdParam === 'string' ? Number.parseInt(workoutIdParam, 10) : NaN;
  const workoutId =
    Number.isInteger(parsedWorkoutId) && parsedWorkoutId > 0 ? parsedWorkoutId : null;

  const [workout, setWorkout] = useState<WorkoutWithExercises | null>(null);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [results, setResults] = useState<Exercise[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<ActionMessage | null>(null);

  const loadPicker = useCallback(async () => {
    if (workoutId === null) {
      setLoadError('No workout was selected. Open the logger first.');
      setIsLoading(false);
      return;
    }

    setLoadError(null);
    setIsNotFound(false);

    try {
      const [full, library] = await Promise.all([
        getWorkoutById(db, workoutId),
        getExercises(db),
      ]);
      if (!full) {
        setIsNotFound(true);
        return;
      }
      setWorkout(full);
      setAllExercises(library);
      setResults(library);
    } catch (error) {
      console.error('Exercise picker load error:', error);
      setLoadError('The exercise library could not be loaded. Try again.');
    } finally {
      setIsLoading(false);
    }
  }, [db, workoutId]);

  // Reload on focus so a newly created custom exercise appears immediately
  // when the user returns from /exercise-create.
  useFocusEffect(
    useCallback(() => {
      void loadPicker();
    }, [loadPicker]),
  );

  useEffect(() => {
    let cancelled = false;

    const runSearch = async () => {
      const normalized = query.trim();

      if (normalized === '') {
        if (!cancelled) setResults(allExercises);
        return;
      }

      try {
        const found = await searchExercises(db, normalized, 50);
        if (!cancelled) setResults(found);
      } catch (error) {
        console.error('Exercise search error:', error);
        if (!cancelled) {
          setMessage({ tone: 'error', text: 'Search is unavailable right now. Try again.' });
        }
      }
    };

    void runSearch();
    return () => {
      cancelled = true;
    };
  }, [allExercises, db, query]);

  const addedExerciseIds = useMemo(
    () => new Set((workout?.exercises ?? []).map((entry) => entry.exercise_id)),
    [workout],
  );

  const groups = useMemo<ExerciseGroup[]>(() => {
    if (query.trim() !== '') return [{ category: 'SEARCH RESULTS', items: results }];
    return groupExercises(results);
  }, [query, results]);

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }, [router]);

  const handleCreatePress = useCallback(() => {
    if (workoutId === null) return;
    router.push({
      pathname: '/exercise-create',
      params: { workoutId: String(workoutId) },
    });
  }, [router, workoutId]);

  const handleAdd = async (exercise: Exercise) => {
    if (!workout || busyId !== null) return;
    if (workout.completed_at !== null) {
      setMessage({ tone: 'error', text: 'This workout is already completed.' });
      return;
    }
    if (addedExerciseIds.has(exercise.id)) {
      setMessage({ tone: 'error', text: 'That exercise is already in this workout.' });
      return;
    }

    setBusyId(exercise.id);
    setMessage(null);
    try {
      const sortOrder = await getNextExerciseSortOrder(db, workout.id);
      await addExerciseToWorkout(db, workout.id, exercise.id, sortOrder);
      router.back();
    } catch (error) {
      console.error('Add exercise error:', error);
      setMessage({
        tone: 'error',
        text: `${exercise.name} could not be added. Try again.`,
      });
      setBusyId(null);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Opening the exercise library</Text>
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
            LIBRARY UNAVAILABLE
          </Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading the exercise library"
            accessibilityRole="button"
            onPress={() => void loadPicker()}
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

  if (isNotFound || workout === null) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            WORKOUT NOT FOUND
          </Text>
          <Text style={styles.errorText}>
            This workout no longer exists. Return to the logger and try again.
          </Text>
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

  const isBusy = busyId !== null;
  const hasResults = results.length > 0;
  const isSearching = query.trim() !== '';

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
            <AppLogo style={styles.logo} />
            <Pressable
              accessibilityLabel="Go back to the workout"
              accessibilityRole="button"
              onPress={handleGoBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.backButtonText}>‹ BACK</Text>
            </Pressable>
          </View>
          <Text style={styles.topActionText}>EXERCISE LIBRARY</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroKicker}>ADD TO SESSION</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>
            {workout.title.trim() || 'Workout'}
          </Text>
          <Text style={styles.heroFooter}>
            {workout.exercises.length} exercise{workout.exercises.length === 1 ? '' : 's'} already
            logged
          </Text>
        </View>

        <Pressable
          accessibilityLabel="Create a custom exercise"
          accessibilityRole="button"
          onPress={handleCreatePress}
          style={({ pressed }) => [styles.createButton, pressed && styles.buttonPressed]}
        >
          <Text style={styles.createButtonPlus}>+</Text>
          <Text style={styles.createButtonText}>ADD EXERCISE</Text>
        </Pressable>

        {message ? (
          <View
            style={[
              styles.message,
              message.tone === 'error' ? styles.messageError : styles.messageSuccess,
            ]}
          >
            <Text style={styles.messageText}>{message.text}</Text>
          </View>
        ) : null}

        <View style={styles.searchRow}>
          <TextInput
            accessibilityLabel="Search exercises"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setQuery}
            placeholder="Search by exercise name"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={styles.searchInput}
            value={query}
          />
          {isSearching ? (
            <Pressable
              accessibilityLabel="Clear exercise search"
              accessibilityRole="button"
              onPress={() => setQuery('')}
              style={({ pressed }) => [styles.clearButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.clearButtonText}>CLEAR</Text>
            </Pressable>
          ) : null}
        </View>

        {!hasResults ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {isSearching ? 'NO MATCHES' : 'LIBRARY EMPTY'}
            </Text>
            <Text style={styles.emptyText}>
              {isSearching
                ? `No exercise matches “${query.trim()}”. Try a shorter name.`
                : 'The local exercise library has no entries yet.'}
            </Text>
          </View>
        ) : (
          groups.map((group) => (
            <View key={group.category} style={styles.group}>
              <Text style={styles.groupTitle}>{group.category.toUpperCase()}</Text>
              {group.items.map((exercise) => {
                const isAdded = addedExerciseIds.has(exercise.id);
                const isAdding = busyId === exercise.id;
                const isDisabled = isBusy || isAdded || workout.completed_at !== null;

                return (
                  <View key={exercise.id} style={styles.exerciseRow}>
                    <View style={styles.exerciseMeta}>
                      <Text style={styles.exerciseName}>{exercise.name}</Text>
                      <Text style={styles.exerciseCategory}>
                        {exercise.is_custom === 1 ? 'CUSTOM · ' : ''}
                        {exercise.category.toUpperCase()}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityLabel={
                        isAdded
                          ? `${exercise.name} is already added`
                          : `Add ${exercise.name} to the workout`
                      }
                      accessibilityRole="button"
                      accessibilityState={{ disabled: isDisabled }}
                      disabled={isDisabled}
                      onPress={() => void handleAdd(exercise)}
                      style={({ pressed }) => [
                        styles.addButton,
                        isAdded && styles.addedButton,
                        isDisabled && !isAdded && styles.controlDisabled,
                        pressed && !isDisabled && styles.buttonPressed,
                      ]}
                    >
                      {isAdding ? (
                        <ActivityIndicator color={colors.onAccent} size="small" />
                      ) : (
                        <Text
                          style={[styles.addButtonText, isAdded && styles.addedButtonText]}
                        >
                          {isAdded ? 'ADDED' : 'ADD'}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ))
        )}

        <MotivationalQuote screen="exercise-picker" />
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
  createButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderBottomRightRadius: 14,
    borderTopLeftRadius: 14,
    flexDirection: 'row',
    marginBottom: 18,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  createButtonPlus: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 22,
    fontWeight: '900',
    marginRight: 8,
  },
  createButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.8,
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
    fontWeight: '900',
    letterSpacing: -0.9,
    lineHeight: 32,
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
    marginBottom: 20,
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
  group: {
    marginBottom: 22,
  },
  groupTitle: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  exerciseRow: {
    alignItems: 'center',
    borderBottomColor: colors.separator,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 62,
    paddingVertical: 8,
  },
  exerciseMeta: {
    flex: 1,
    paddingRight: 12,
  },
  exerciseName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  exerciseCategory: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 66,
    paddingHorizontal: 10,
  },
  addedButton: {
    backgroundColor: 'transparent',
    borderColor: colors.textMuted,
    borderWidth: 2,
  },
  addButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  addedButtonText: {
    color: colors.textMuted,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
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
  controlDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
