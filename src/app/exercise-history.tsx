import { useCallback, useMemo, useState } from 'react';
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
  calculateWorkoutVolume,
  getExerciseById,
  getExerciseHistorySessions,
  getExerciseHistorySummaries,
  getExerciseHistoryTotals,
  getExercises,
} from '../lib/data';
import type {
  Exercise,
  ExerciseHistorySession,
  ExerciseHistorySummary,
  ExerciseHistoryTotals,
} from '../lib/data';
import {
  formatCompactIsoDate,
  formatVolumeKg,
  formatWorkoutSet,
} from '../lib/format';

interface ExerciseGroup {
  category: string;
  items: Exercise[];
}

export default function ExerciseHistoryRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const { exerciseId: exerciseIdParam } = useLocalSearchParams<{
    exerciseId?: string;
  }>();

  const parsedExerciseId = useMemo(() => {
    if (typeof exerciseIdParam !== 'string' || !/^\d+$/.test(exerciseIdParam)) {
      return null;
    }
    const value = Number(exerciseIdParam);
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }, [exerciseIdParam]);
  const hasExerciseParam = exerciseIdParam !== undefined;

  const [mode, setMode] = useState<'history' | 'select'>(
    hasExerciseParam ? 'history' : 'select',
  );
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [sessions, setSessions] = useState<ExerciseHistorySession[]>([]);
  const [totals, setTotals] = useState<ExerciseHistoryTotals | null>(null);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [summaries, setSummaries] = useState<
    Record<number, ExerciseHistorySummary>
  >({});
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(hasExerciseParam);
  const [isLibraryLoading, setIsLibraryLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);

  const loadLibrary = useCallback(async () => {
    setIsLibraryLoading(true);
    try {
      const [items, summaryRows] = await Promise.all([
        getExercises(db),
        getExerciseHistorySummaries(db),
      ]);
      const summaryMap: Record<number, ExerciseHistorySummary> = {};
      for (const summary of summaryRows) {
        summaryMap[summary.exercise_id] = summary;
      }
      setLibrary(items);
      setSummaries(summaryMap);
      setLibraryError(null);
    } catch {
      setLibraryError('Could not read the local exercise library.');
    } finally {
      setIsLibraryLoading(false);
    }
  }, [db]);

  const loadHistory = useCallback(async () => {
    if (parsedExerciseId === null) {
      setExercise(null);
      setSessions([]);
      setTotals(null);
      setIsNotFound(false);
      setLoadError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    setIsNotFound(false);
    try {
      const [found, history, aggregate] = await Promise.all([
        getExerciseById(db, parsedExerciseId),
        getExerciseHistorySessions(db, parsedExerciseId),
        getExerciseHistoryTotals(db, parsedExerciseId),
      ]);
      if (!found) {
        setExercise(null);
        setSessions([]);
        setTotals(null);
        setIsNotFound(true);
        return;
      }
      setExercise(found);
      setSessions(history);
      setTotals(aggregate);
    } catch {
      setLoadError('Could not read this exercise history.');
    } finally {
      setIsLoading(false);
    }
  }, [db, parsedExerciseId]);

  useFocusEffect(
    useCallback(() => {
      void loadLibrary();
    }, [loadLibrary]),
  );

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory]),
  );

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }, [router]);

  const handleSelectionBack = useCallback(() => {
    if (hasExerciseParam && parsedExerciseId !== null) {
      setMode('history');
    } else {
      handleGoBack();
    }
  }, [hasExerciseParam, parsedExerciseId, handleGoBack]);

  const handleSelect = useCallback(
    (item: Exercise) => {
      setQuery('');
      setMode('history');
      if (parsedExerciseId === item.id) return;
      router.setParams({ exerciseId: String(item.id) });
    },
    [parsedExerciseId, router],
  );

  const filteredExercises = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return library;
    return library.filter((item) =>
      item.name.toLowerCase().includes(normalizedQuery),
    );
  }, [library, query]);

  const groups = useMemo<ExerciseGroup[]>(() => {
    const grouped = new Map<string, Exercise[]>();
    for (const item of filteredExercises) {
      const existing = grouped.get(item.category);
      if (existing) existing.push(item);
      else grouped.set(item.category, [item]);
    }
    return Array.from(grouped, ([category, items]) => ({ category, items }));
  }, [filteredExercises]);

  const isCardio = exercise?.category === 'Cardio';
  const isSelectionMode = mode === 'select';

  if (isSelectionMode) {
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
                accessibilityLabel="Go back"
                accessibilityRole="button"
                onPress={handleSelectionBack}
                style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.backButtonText}>‹ BACK</Text>
              </Pressable>
            </View>
            <Text style={styles.topActionText}>EXERCISE HISTORY</Text>
          </View>

          <View style={styles.hero}>
            <View style={styles.heroAccent} />
            <Text style={styles.heroKicker}>TRAINING ARCHIVE</Text>
            <Text accessibilityRole="header" style={styles.heroTitle}>
              Choose a movement
            </Text>
            <View style={styles.heroFooter}>
              <Text style={styles.heroFooterLabel}>
                {library.length} EXERCISE{library.length === 1 ? '' : 'S'}
              </Text>
              <Text style={styles.heroFooterValue}>LOCAL LIBRARY</Text>
            </View>
          </View>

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
            {query.trim() !== '' ? (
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

          {isLibraryLoading ? (
            <View style={styles.inlineLoading}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.inlineLoadingText}>READING LIBRARY</Text>
            </View>
          ) : libraryError ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>LIBRARY UNAVAILABLE</Text>
              <Text style={styles.emptyText}>{libraryError}</Text>
              <Pressable
                accessibilityLabel="Retry loading the exercise library"
                accessibilityRole="button"
                onPress={() => void loadLibrary()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>TRY AGAIN</Text>
              </Pressable>
            </View>
          ) : groups.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>NO MATCHES</Text>
              <Text style={styles.emptyText}>
                No exercise matches “{query.trim()}”. Try a shorter name.
              </Text>
            </View>
          ) : (
            groups.map((group) => (
              <View key={group.category} style={styles.group}>
                <Text style={styles.groupTitle}>{group.category.toUpperCase()}</Text>
                {group.items.map((item) => {
                  const summary = summaries[item.id];
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityLabel={`View history for ${item.name}`}
                      accessibilityRole="button"
                      onPress={() => handleSelect(item)}
                      style={({ pressed }) => [
                        styles.exerciseRow,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <View style={styles.exerciseMeta}>
                        <Text style={styles.exerciseName}>{item.name}</Text>
                        <Text style={styles.exerciseHint}>
                          {summary
                            ? `${summary.session_count} SESSION${
                                summary.session_count === 1 ? '' : 'S'
                              } · ${formatCompactIsoDate(summary.last_completed_date).toUpperCase()}`
                            : 'NO SESSIONS YET'}
                        </Text>
                      </View>
                      <Text style={styles.chevron}>›</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))
          )}

          <MotivationalQuote screen="exercise-history" />
          <AppFooter />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (hasExerciseParam && parsedExerciseId === null) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            EXERCISE NOT FOUND
          </Text>
          <Text style={styles.errorText}>
            That exercise link is not valid. Choose an exercise from the archive.
          </Text>
          <Pressable
            accessibilityLabel="Choose an exercise"
            accessibilityRole="button"
            onPress={() => setMode('select')}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>CHOOSE AN EXERCISE</Text>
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

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Reading training history</Text>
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
            HISTORY UNAVAILABLE
          </Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading the exercise history"
            accessibilityRole="button"
            onPress={() => void loadHistory()}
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

  if (isNotFound || exercise === null) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            EXERCISE NOT FOUND
          </Text>
          <Text style={styles.errorText}>
            This exercise is not in the local library. It may have been removed.
          </Text>
          <Pressable
            accessibilityLabel="Choose an exercise"
            accessibilityRole="button"
            onPress={() => setMode('select')}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>CHOOSE AN EXERCISE</Text>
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

  const sessionCount = totals?.session_count ?? 0;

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
            <AppLogo height={26} style={styles.logo} />
            <Pressable
              accessibilityLabel="Go back"
              accessibilityRole="button"
              onPress={handleGoBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.backButtonText}>‹ BACK</Text>
            </Pressable>
          </View>
          <Text style={styles.topActionText}>EXERCISE HISTORY</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroKicker}>TRAINING ARCHIVE</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>
            {exercise.name}
          </Text>
          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterLabel}>
              {exercise.category.toUpperCase()}
            </Text>
            <Text style={styles.heroFooterValue}>
              {sessionCount} SESSION{sessionCount === 1 ? '' : 'S'}
            </Text>
          </View>
        </View>

        {sessions.length > 0 ? (
          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>SESSIONS</Text>
              <Text style={styles.statValue}>{sessionCount}</Text>
            </View>
            <View style={[styles.statCell, styles.statCellMiddle]}>
              <Text style={styles.statLabel}>
                {isCardio ? 'DONE SETS' : 'TOTAL VOLUME'}
              </Text>
              <Text style={styles.statValue}>
                {isCardio
                  ? String(totals?.completed_set_count ?? 0)
                  : formatVolumeKg(totals?.total_volume ?? 0)}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>LAST</Text>
              <Text style={styles.statValueSmall}>
                {totals?.last_completed_date
                  ? formatCompactIsoDate(totals.last_completed_date)
                  : '—'}
              </Text>
            </View>
          </View>
        ) : null}

        <Pressable
          accessibilityLabel={`Change exercise from ${exercise.name}`}
          accessibilityRole="button"
          onPress={() => setMode('select')}
          style={({ pressed }) => [styles.changeButton, pressed && styles.buttonPressed]}
        >
          <Text style={styles.changeButtonText}>CHANGE EXERCISE</Text>
        </Pressable>

        {sessions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>NO SESSIONS YET</Text>
            <Text style={styles.emptyText}>
              No completed workout includes {exercise.name} yet. Finish a session
              with this exercise to start building its history.
            </Text>
            <Pressable
              accessibilityLabel="Choose another exercise"
              accessibilityRole="button"
              onPress={() => setMode('select')}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.primaryButtonText}>CHOOSE ANOTHER EXERCISE</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                SESSIONS
              </Text>
              <Text style={styles.sectionAside}>NEWEST FIRST</Text>
            </View>

            {sessions.map((session, index) => {
              const title = session.workout_title.trim();
              const volume = calculateWorkoutVolume(session.sets);
              return (
                <View key={session.workout_id} style={styles.sessionCard}>
                  <View style={styles.sessionHeader}>
                    <View style={styles.sessionHeading}>
                      <View style={styles.sessionDateRow}>
                        <Text style={styles.sessionDate}>
                          {formatCompactIsoDate(session.workout_date)}
                        </Text>
                        {index === 0 ? (
                          <Text style={styles.latestTag}>LATEST</Text>
                        ) : null}
                      </View>
                      {title ? (
                        <Text style={styles.sessionTitle}>{title}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.sessionMetric}>
                      {isCardio
                        ? `${session.sets.length} SET${
                            session.sets.length === 1 ? '' : 'S'
                          }`
                        : formatVolumeKg(volume)}
                    </Text>
                  </View>

                  {session.sets.map((set) => (
                    <View key={set.id} style={styles.setRow}>
                      <Text style={styles.setNumber}>{set.set_number}</Text>
                      <Text style={styles.setDetail}>{formatWorkoutSet(set)}</Text>
                      <Text
                        style={[
                          styles.setStatus,
                          set.completed === 1
                            ? styles.setStatusDone
                            : styles.setStatusPending,
                        ]}
                      >
                        {set.completed === 1 ? 'DONE' : 'PENDING'}
                      </Text>
                    </View>
                  ))}
                </View>
              );
            })}

            <Text style={styles.footnote}>
              Only completed sessions appear here. Pending sets stay visible but are
              excluded from volume.
            </Text>
          </>
        )}

        <MotivationalQuote screen="exercise-history" />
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
  searchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 18,
  },
  searchInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderWidth: 2,
    color: colors.text,
    flex: 1,
    fontSize: 15,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  clearButton: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    minHeight: 48,
    paddingHorizontal: 6,
  },
  clearButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  inlineLoading: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  inlineLoadingText: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 10,
  },
  group: {
    marginBottom: 20,
  },
  groupTitle: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
    marginBottom: 6,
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
  exerciseHint: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginTop: 3,
  },
  chevron: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 24,
    fontWeight: '900',
  },
  statsRow: {
    borderColor: colors.border,
    borderWidth: 2,
    flexDirection: 'row',
    marginBottom: 14,
  },
  statCell: {
    flex: 1,
    padding: 12,
  },
  statCellMiddle: {
    borderLeftColor: colors.border,
    borderLeftWidth: 2,
    borderRightColor: colors.border,
    borderRightWidth: 2,
  },
  statLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  statValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginTop: 4,
  },
  statValueSmall: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    marginTop: 7,
  },
  changeButton: {
    alignItems: 'center',
    borderColor: colors.accent,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 48,
    marginBottom: 20,
  },
  changeButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sectionHeaderRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  sectionAside: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sessionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    marginBottom: 12,
    padding: 16,
  },
  sessionHeader: {
    alignItems: 'flex-start',
    borderBottomColor: colors.warning,
    borderBottomWidth: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 10,
  },
  sessionHeading: {
    flex: 1,
    paddingRight: 10,
  },
  sessionDateRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  sessionDate: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  latestTag: {
    backgroundColor: colors.accent,
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginLeft: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sessionTitle: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  sessionMetric: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.4,
    paddingTop: 3,
  },
  setRow: {
    alignItems: 'center',
    borderBottomColor: colors.separator,
    borderBottomWidth: 1,
    flexDirection: 'row',
    minHeight: 42,
    paddingVertical: 8,
  },
  setNumber: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    width: 26,
  },
  setDetail: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  setStatus: {
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  setStatusDone: {
    color: colors.textMuted,
  },
  setStatusPending: {
    color: colors.accent,
  },
  footnote: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  emptyCard: {
    backgroundColor: colors.surfaceAlt,
    borderLeftColor: colors.accent,
    borderLeftWidth: 6,
    marginBottom: 16,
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
    marginBottom: 14,
    marginTop: 8,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    justifyContent: 'center',
    marginTop: 10,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  outlineButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 2,
    justifyContent: 'center',
    marginTop: 10,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  outlineButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
