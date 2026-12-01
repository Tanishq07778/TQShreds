import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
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
  addWorkoutSet,
  completeWorkout,
  deleteWorkoutExercise,
  deleteWorkoutSet,
  getActiveWorkoutForDay,
  getDayById,
  getLastWorkoutForExercise,
  getNextSetNumber,
  getWorkoutById,
  startWorkoutForDay,
  updateWorkoutSet,
} from '../lib/data';
import type {
  WorkoutExercise,
  WorkoutSet,
  WorkoutSetInput,
  WorkoutWithExercises,
} from '../lib/data/workouts';
import { formatIsoDate, formatNumber, formatWorkoutSet } from '../lib/format';

interface SetDraft {
  weight: string;
  reps: string;
  minutes: string;
  distance: string;
}

interface EditorState {
  exerciseId: number;
  setId: number | null;
  draft: SetDraft;
  error: string | null;
}

interface ActionMessage {
  tone: 'error' | 'success';
  text: string;
}

const EMPTY_DRAFT: SetDraft = {
  weight: '',
  reps: '',
  minutes: '',
  distance: '',
};

function isCardioExercise(exercise: WorkoutExercise): boolean {
  return exercise.exercise_category === 'Cardio';
}

function toDraft(set: WorkoutSet): SetDraft {
  return {
    weight: set.weight_kg != null ? formatNumber(set.weight_kg) : '',
    reps: set.reps != null ? String(set.reps) : '',
    minutes: set.duration_seconds != null ? formatNumber(set.duration_seconds / 60) : '',
    distance: set.distance_meters != null ? formatNumber(set.distance_meters / 1000) : '',
  };
}

function draftForExercise(
  exercise: WorkoutExercise,
  lastTime: WorkoutExercise | null,
): SetDraft {
  const currentSet = exercise.sets[exercise.sets.length - 1];
  if (currentSet) return toDraft(currentSet);

  const previousSet = lastTime?.sets[lastTime.sets.length - 1];
  if (previousSet) return toDraft(previousSet);

  return { ...EMPTY_DRAFT };
}

function parseDecimal(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (normalized === '') return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseWholeNumber(value: string): number | null {
  const normalized = value.trim();
  if (!/^\d+$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isInteger(parsed) ? parsed : null;
}

function buildSetInput(
  exercise: WorkoutExercise,
  draft: SetDraft,
  setNumber: number,
  completed: boolean,
): { input: WorkoutSetInput } | { error: string } {
  if (isCardioExercise(exercise)) {
    const minutes = parseDecimal(draft.minutes);
    const distanceKm = parseDecimal(draft.distance);

    if (draft.minutes.trim() !== '' && (minutes === null || minutes <= 0)) {
      return { error: 'Duration must be greater than zero.' };
    }
    if (draft.distance.trim() !== '' && (distanceKm === null || distanceKm <= 0)) {
      return { error: 'Distance must be greater than zero.' };
    }
    if (minutes === null && distanceKm === null) {
      return { error: 'Enter a duration, a distance, or both.' };
    }

    const durationSeconds = minutes === null ? null : Math.round(minutes * 60);
    const distanceMeters = distanceKm === null ? null : Math.round(distanceKm * 1000);

    if (durationSeconds !== null && durationSeconds <= 0) {
      return { error: 'Duration is too short.' };
    }
    if (distanceMeters !== null && distanceMeters <= 0) {
      return { error: 'Distance is too short.' };
    }

    return {
      input: {
        set_number: setNumber,
        duration_seconds: durationSeconds,
        distance_meters: distanceMeters,
        completed,
      },
    };
  }

  const reps = parseWholeNumber(draft.reps);
  if (reps === null || reps <= 0) {
    return { error: 'Enter a whole number of repetitions.' };
  }

  let weightKg: number | null = null;
  if (draft.weight.trim() !== '') {
    weightKg = parseDecimal(draft.weight);
    if (weightKg === null || weightKg < 0) {
      return { error: 'Weight must be zero or greater.' };
    }
  }

  return {
    input: {
      set_number: setNumber,
      weight_kg: weightKg,
      reps,
      completed,
    },
  };
}

function formatLastTime(lastTime: WorkoutExercise | null): string | null {
  if (!lastTime || lastTime.sets.length === 0) return null;
  return lastTime.sets.map((set) => formatWorkoutSet(set)).join('  ·  ');
}

function ExerciseCard({
  exercise,
  lastTime,
  isBusy,
  editor,
  onOpenAdd,
  onOpenEdit,
  onOpenHistory,
  onDraftChange,
  onSave,
  onCancel,
  onToggleSet,
  onDeleteSet,
  onRemoveExercise,
}: {
  exercise: WorkoutExercise;
  lastTime: WorkoutExercise | null;
  isBusy: boolean;
  editor: EditorState | null;
  onOpenAdd: (exercise: WorkoutExercise) => void;
  onOpenEdit: (exercise: WorkoutExercise, set: WorkoutSet) => void;
  onOpenHistory: (exercise: WorkoutExercise) => void;
  onDraftChange: (field: keyof SetDraft, value: string) => void;
  onSave: (exercise: WorkoutExercise) => void;
  onCancel: () => void;
  onToggleSet: (exercise: WorkoutExercise, set: WorkoutSet) => void;
  onDeleteSet: (exercise: WorkoutExercise, set: WorkoutSet) => void;
  onRemoveExercise: (exercise: WorkoutExercise) => void;
}) {
  const { colors, styles } = useThemeStyles(createStyles);
  const cardio = isCardioExercise(exercise);
  const lastTimeText = formatLastTime(lastTime);
  const activeEditor =
    editor !== null && editor.exerciseId === exercise.id ? editor : null;

  return (
    <View style={styles.exerciseCard}>
      <View style={styles.exerciseHeader}>
        <View style={styles.exerciseNameWrap}>
          <Text style={styles.exerciseName}>{exercise.exercise_name}</Text>
          <Text style={styles.exerciseCategory}>
            {cardio ? 'CARDIO' : exercise.exercise_category.toUpperCase()}
          </Text>
        </View>
        <View style={styles.exerciseHeaderActions}>
          <Pressable
            accessibilityLabel={`View history for ${exercise.exercise_name}`}
            accessibilityRole="button"
            onPress={() => onOpenHistory(exercise)}
            style={({ pressed }) => [
              styles.historyButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.historyButtonText}>HISTORY ›</Text>
          </Pressable>
          <Pressable
            accessibilityLabel={`Remove ${exercise.exercise_name} from this workout`}
            accessibilityRole="button"
            disabled={isBusy}
            onPress={() => onRemoveExercise(exercise)}
            style={({ pressed }) => [
              styles.removeButton,
              isBusy && styles.controlDisabled,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.removeButtonText}>REMOVE</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.lastTimeRow}>
        <Text style={styles.lastTimeLabel}>LAST TIME</Text>
        <Text style={styles.lastTimeValue}>
          {lastTimeText ?? 'No previous session'}
        </Text>
      </View>

      {exercise.sets.length === 0 ? (
        <Text style={styles.emptyText}>No sets yet. Log the first one.</Text>
      ) : (
        exercise.sets.map((set) => (
          <View key={set.id} style={styles.setRow}>
            <View style={styles.setMain}>
              <Text style={styles.setNumber}>{set.set_number}</Text>
              <Text style={styles.setDetail}>{formatWorkoutSet(set)}</Text>
            </View>
            <View style={styles.setActions}>
              <Pressable
                accessibilityLabel={
                  set.completed === 1
                    ? `Mark set ${set.set_number} as pending`
                    : `Mark set ${set.set_number} as done`
                }
                accessibilityRole="button"
                disabled={isBusy}
                onPress={() => onToggleSet(exercise, set)}
                style={({ pressed }) => [
                  styles.statusButton,
                  set.completed === 1 ? styles.statusButtonDone : styles.statusButtonPending,
                  isBusy && styles.controlDisabled,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  style={[
                    styles.statusButtonText,
                    set.completed === 1
                      ? styles.statusButtonTextDone
                      : styles.statusButtonTextPending,
                  ]}
                >
                  {set.completed === 1 ? 'DONE' : 'PENDING'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityLabel={`Edit set ${set.set_number}`}
                accessibilityRole="button"
                disabled={isBusy}
                onPress={() => onOpenEdit(exercise, set)}
                style={({ pressed }) => [
                  styles.smallButton,
                  isBusy && styles.controlDisabled,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.smallButtonText}>EDIT</Text>
              </Pressable>
              <Pressable
                accessibilityLabel={`Delete set ${set.set_number}`}
                accessibilityRole="button"
                disabled={isBusy}
                onPress={() => onDeleteSet(exercise, set)}
                style={({ pressed }) => [
                  styles.smallButton,
                  isBusy && styles.controlDisabled,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={[styles.smallButtonText, styles.deleteButtonText]}>✕</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      {activeEditor ? (
        <View style={styles.editor}>
          <Text style={styles.editorTitle}>
            {activeEditor.setId === null
              ? 'NEW SET'
              : `EDIT SET ${exercise.sets.find((set) => set.id === activeEditor.setId)?.set_number ?? ''}`}
          </Text>
          <View style={styles.fieldRow}>
            {cardio ? (
              <>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>MINUTES</Text>
                  <TextInput
                    accessibilityLabel="Set duration in minutes"
                    keyboardType="decimal-pad"
                    maxLength={6}
                    onChangeText={(value) => onDraftChange('minutes', value)}
                    placeholder="20"
                    placeholderTextColor={colors.textMuted}
                    selectTextOnFocus
                    style={styles.fieldInput}
                    value={activeEditor.draft.minutes}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>DISTANCE (KM)</Text>
                  <TextInput
                    accessibilityLabel="Set distance in kilometers"
                    keyboardType="decimal-pad"
                    maxLength={6}
                    onChangeText={(value) => onDraftChange('distance', value)}
                    placeholder="3"
                    placeholderTextColor={colors.textMuted}
                    selectTextOnFocus
                    style={styles.fieldInput}
                    value={activeEditor.draft.distance}
                  />
                </View>
              </>
            ) : (
              <>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>WEIGHT (KG)</Text>
                  <TextInput
                    accessibilityLabel="Set weight in kilograms"
                    keyboardType="decimal-pad"
                    maxLength={7}
                    onChangeText={(value) => onDraftChange('weight', value)}
                    placeholder="60"
                    placeholderTextColor={colors.textMuted}
                    selectTextOnFocus
                    style={styles.fieldInput}
                    value={activeEditor.draft.weight}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>REPS</Text>
                  <TextInput
                    accessibilityLabel="Set repetitions"
                    keyboardType="number-pad"
                    maxLength={4}
                    onChangeText={(value) => onDraftChange('reps', value)}
                    placeholder="10"
                    placeholderTextColor={colors.textMuted}
                    selectTextOnFocus
                    style={styles.fieldInput}
                    value={activeEditor.draft.reps}
                  />
                </View>
              </>
            )}
          </View>
          {activeEditor.error ? (
            <Text style={styles.editorError}>{activeEditor.error}</Text>
          ) : null}
          <View style={styles.editorActions}>
            <Pressable
              accessibilityLabel={activeEditor.setId === null ? 'Save new set' : 'Save set changes'}
              accessibilityRole="button"
              disabled={isBusy}
              onPress={() => onSave(exercise)}
              style={({ pressed }) => [
                styles.saveButton,
                isBusy && styles.controlDisabled,
                pressed && styles.buttonPressed,
              ]}
            >
              {isBusy ? (
                <ActivityIndicator color={colors.inverseText} />
              ) : (
                <Text style={styles.saveButtonText}>
                  {activeEditor.setId === null ? 'SAVE SET' : 'UPDATE SET'}
                </Text>
              )}
            </Pressable>
            <Pressable
              accessibilityLabel="Cancel set editing"
              accessibilityRole="button"
              disabled={isBusy}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.cancelButton,
                isBusy && styles.controlDisabled,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.cancelButtonText}>CANCEL</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityLabel={`Add a set to ${exercise.exercise_name}`}
          accessibilityRole="button"
          disabled={isBusy}
          onPress={() => onOpenAdd(exercise)}
          style={({ pressed }) => [
            styles.addSetButton,
            isBusy && styles.controlDisabled,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.addSetButtonText}>+ ADD SET</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function WorkoutRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const { dayId: dayIdParam } = useLocalSearchParams<{ dayId?: string }>();
  const parsedDayId =
    typeof dayIdParam === 'string' ? Number.parseInt(dayIdParam, 10) : NaN;
  const dayId = Number.isInteger(parsedDayId) && parsedDayId > 0 ? parsedDayId : null;

  const [day, setDay] = useState<{ id: number; date: string } | null>(null);
  const [workout, setWorkout] = useState<WorkoutWithExercises | null>(null);
  const [lastTimes, setLastTimes] = useState<Record<number, WorkoutExercise | null>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<ActionMessage | null>(null);

  const loadWorkout = useCallback(async () => {
    if (dayId === null) {
      setLoadError('No day was selected. Open the workout from home or a day overview.');
      setIsNotFound(false);
      setIsLoading(false);
      return;
    }

    setLoadError(null);
    setIsNotFound(false);

    try {
      const dayRecord = await getDayById(db, dayId);
      if (!dayRecord) {
        setDay(null);
        setWorkout(null);
        setLastTimes({});
        setIsNotFound(true);
        return;
      }

      setDay(dayRecord);
      const active = await getActiveWorkoutForDay(db, dayId);
      if (!active) {
        setWorkout(null);
        setLastTimes({});
        return;
      }

      const full = await getWorkoutById(db, active.id);
      if (!full) {
        setWorkout(null);
        setLastTimes({});
        return;
      }

      setWorkout(full);

      const historyEntries = await Promise.all(
        full.exercises.map(async (exercise) => {
          const last = await getLastWorkoutForExercise(
            db,
            exercise.exercise_id,
            dayRecord.date,
          );
          const match =
            last?.exercises.find((item) => item.exercise_id === exercise.exercise_id) ?? null;
          return [exercise.exercise_id, match] as const;
        }),
      );

      const history: Record<number, WorkoutExercise | null> = {};
      for (const [exerciseId, entry] of historyEntries) {
        history[exerciseId] = entry;
      }
      setLastTimes(history);
    } catch (error) {
      console.error('Workout load error:', error);
      setLoadError('This workout could not be loaded. Try again.');
    } finally {
      setIsLoading(false);
    }
  }, [db, dayId]);

  useFocusEffect(
    useCallback(() => {
      void loadWorkout();
    }, [loadWorkout]),
  );

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else if (dayId !== null) {
      router.replace({ pathname: '/day-overview', params: { dayId: String(dayId) } });
    } else {
      router.replace('/home');
    }
  }, [dayId, router]);

  const handleStart = async () => {
    if (dayId === null || busyKey !== null) return;

    setBusyKey('start');
    setMessage(null);
    try {
      const result = await startWorkoutForDay(db, dayId, titleDraft);
      setTitleDraft('');
      setMessage({
        tone: 'success',
        text: result.created ? 'Workout started.' : 'Resumed the active workout.',
      });
      await loadWorkout();
    } catch (error) {
      console.error('Workout start error:', error);
      setMessage({ tone: 'error', text: 'The workout could not be started. Try again.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddExercise = () => {
    if (!workout) return;
    router.push({
      pathname: '/exercise-picker',
      params: { workoutId: String(workout.id) },
    });
  };

  const handleOpenAddSet = (exercise: WorkoutExercise) => {
    if (busyKey !== null) return;
    setMessage(null);
    setEditor({
      exerciseId: exercise.id,
      setId: null,
      draft: draftForExercise(exercise, lastTimes[exercise.exercise_id] ?? null),
      error: null,
    });
  };

  const handleOpenEditSet = (exercise: WorkoutExercise, set: WorkoutSet) => {
    if (busyKey !== null) return;
    setMessage(null);
    setEditor({
      exerciseId: exercise.id,
      setId: set.id,
      draft: toDraft(set),
      error: null,
    });
  };

  const handleDraftChange = (field: keyof SetDraft, value: string) => {
    setEditor((current) =>
      current
        ? {
            ...current,
            draft: { ...current.draft, [field]: value },
            error: null,
          }
        : current,
    );
  };

  const handleSaveSet = async (exercise: WorkoutExercise) => {
    if (!editor || editor.exerciseId !== exercise.id || busyKey !== null) return;

    const existing =
      editor.setId === null
        ? null
        : exercise.sets.find((set) => set.id === editor.setId) ?? null;

    setBusyKey(`save-${exercise.id}`);
    try {
      const setNumber =
        existing?.set_number ?? (await getNextSetNumber(db, exercise.id));
      const built = buildSetInput(
        exercise,
        editor.draft,
        setNumber,
        existing ? existing.completed === 1 : true,
      );

      if ('error' in built) {
        setEditor((current) => (current ? { ...current, error: built.error } : current));
        return;
      }

      if (existing) {
        await updateWorkoutSet(db, existing.id, built.input);
      } else {
        await addWorkoutSet(db, exercise.id, built.input);
      }

      setEditor(null);
      Keyboard.dismiss();
      await loadWorkout();
    } catch (error) {
      console.error('Workout set save error:', error);
      setEditor((current) =>
        current ? { ...current, error: 'This set could not be saved. Try again.' } : current,
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleSet = async (exercise: WorkoutExercise, set: WorkoutSet) => {
    if (busyKey !== null) return;

    setBusyKey(`set-${set.id}`);
    setMessage(null);
    try {
      await updateWorkoutSet(db, set.id, {
        set_number: set.set_number,
        weight_kg: set.weight_kg,
        reps: set.reps,
        duration_seconds: set.duration_seconds,
        distance_meters: set.distance_meters,
        completed: set.completed !== 1,
      });
      await loadWorkout();
    } catch (error) {
      console.error('Workout set update error:', error);
      setMessage({ tone: 'error', text: 'The set could not be updated. Try again.' });
    } finally {
      setBusyKey(null);
    }
  };

  const confirmDeleteSet = async (set: WorkoutSet) => {
    setBusyKey(`set-${set.id}`);
    setMessage(null);
    try {
      await deleteWorkoutSet(db, set.id);
      setEditor((current) => (current?.setId === set.id ? null : current));
      await loadWorkout();
    } catch (error) {
      console.error('Workout set delete error:', error);
      setMessage({ tone: 'error', text: 'The set could not be removed. Try again.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteSet = (exercise: WorkoutExercise, set: WorkoutSet) => {
    if (busyKey !== null) return;
    Alert.alert(
      'Delete this set?',
      `Set ${set.set_number} of ${exercise.exercise_name} will be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void confirmDeleteSet(set);
          },
        },
      ],
    );
  };

  const confirmRemoveExercise = async (exercise: WorkoutExercise) => {
    setBusyKey(`exercise-${exercise.id}`);
    setMessage(null);
    try {
      await deleteWorkoutExercise(db, exercise.id);
      setEditor((current) => (current?.exerciseId === exercise.id ? null : current));
      await loadWorkout();
    } catch (error) {
      console.error('Workout exercise delete error:', error);
      setMessage({
        tone: 'error',
        text: 'The exercise could not be removed. Try again.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveExercise = (exercise: WorkoutExercise) => {
    if (busyKey !== null) return;
    Alert.alert(
      'Remove this exercise?',
      `${exercise.exercise_name} and all of its sets will be removed from this workout.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void confirmRemoveExercise(exercise);
          },
        },
      ],
    );
  };

  const handleOpenHistory = useCallback(
    (exercise: WorkoutExercise) => {
      router.push({
        pathname: '/exercise-history',
        params: { exerciseId: String(exercise.exercise_id) },
      });
    },
    [router],
  );

  const confirmCompleteWorkout = async () => {
    if (!workout || dayId === null) return;

    setBusyKey('complete');
    setMessage(null);
    try {
      await completeWorkout(db, workout.id);
      // Return to this day's overview without leaving the finished logger in
      // the Back stack, and without stacking a second overview when one is
      // already beneath us (expo-router REPLACE would duplicate it).
      router.dismissTo({
        pathname: '/day-overview',
        params: { dayId: String(dayId) },
      });
    } catch (error) {
      console.error('Workout completion error:', error);
      setMessage({ tone: 'error', text: 'The workout could not be completed. Try again.' });
      setBusyKey(null);
    }
  };

  const handleCompleteWorkout = () => {
    if (!workout || busyKey !== null) return;
    if (workout.exercises.length === 0) {
      setMessage({ tone: 'error', text: 'Add at least one exercise before completing.' });
      return;
    }
    Alert.alert(
      'Complete this workout?',
      'Every logged set is kept and the session is closed.',
      [
        { text: 'Not yet', style: 'cancel' },
        {
          text: 'Complete',
          onPress: () => {
            void confirmCompleteWorkout();
          },
        },
      ],
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Preparing the workout</Text>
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
            WORKOUT UNAVAILABLE
          </Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading the workout"
            accessibilityRole="button"
            onPress={() => void loadWorkout()}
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

  if (isNotFound || day === null) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            DAY NOT FOUND
          </Text>
          <Text style={styles.errorText}>
            This day does not exist in the journal. Open a valid day first.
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

  const isBusy = busyKey !== null;
  const isActive = workout !== null && workout.completed_at === null;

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
              onPress={handleGoBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.backButtonText}>‹ BACK</Text>
            </Pressable>
          </View>
          <Text style={styles.topActionText}>WORKOUT LOGGER</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroKicker}>
            {isActive ? 'ACTIVE SESSION' : 'NEW SESSION'}
          </Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>
            {workout ? workout.title.trim() || 'Workout' : 'Ready to train?'}
          </Text>
          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterLabel}>{formatIsoDate(day.date)}</Text>
            <Text style={styles.heroFooterValue}>
              {workout
                ? `${workout.exercises.length} EXERCISE${workout.exercises.length === 1 ? '' : 'S'}`
                : 'NO SESSION'}
            </Text>
          </View>
        </View>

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

        {workout === null ? (
          <View style={styles.startPanel}>
            <Text style={styles.sectionTitle}>START WORKOUT</Text>
            <Text style={styles.startCopy}>
              Name the session, then add exercises and log every set. Nothing leaves this device.
            </Text>
            <Text style={styles.fieldLabel}>WORKOUT TITLE</Text>
            <TextInput
              accessibilityLabel="Workout title"
              autoCapitalize="sentences"
              maxLength={120}
              onChangeText={setTitleDraft}
              placeholder="Push day, Legs, Morning run…"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              style={styles.titleInput}
              value={titleDraft}
            />
            <Pressable
              accessibilityLabel="Start workout"
              accessibilityRole="button"
              disabled={isBusy}
              onPress={() => void handleStart()}
              style={({ pressed }) => [
                styles.primaryButton,
                isBusy && styles.controlDisabled,
                pressed && styles.buttonPressed,
              ]}
            >
              {busyKey === 'start' ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Text style={styles.primaryButtonText}>START WORKOUT</Text>
              )}
            </Pressable>
            <Text style={styles.helperText}>
              An active session is reused if one already exists for this day.
            </Text>
            <Pressable
              accessibilityLabel="Browse exercise history"
              accessibilityRole="button"
              onPress={() => router.push('/exercise-history')}
              style={({ pressed }) => [styles.outlineButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.outlineButtonText}>EXERCISE HISTORY ›</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                EXERCISES
              </Text>
              <Text style={styles.sectionAside}>
                {workout.exercises.length} TOTAL
              </Text>
            </View>

            {workout.exercises.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>NO EXERCISES YET</Text>
                <Text style={styles.emptyText}>
                  Add your first movement, then log a set with weight and reps or time and distance.
                </Text>
              </View>
            ) : (
              workout.exercises.map((exercise) => (
                <ExerciseCard
                  key={exercise.id}
                  editor={editor}
                  exercise={exercise}
                  isBusy={isBusy}
                  lastTime={lastTimes[exercise.exercise_id] ?? null}
                  onCancel={() => setEditor(null)}
                  onDeleteSet={handleDeleteSet}
                  onDraftChange={handleDraftChange}
                  onOpenAdd={handleOpenAddSet}
                  onOpenEdit={handleOpenEditSet}
                  onOpenHistory={handleOpenHistory}
                  onRemoveExercise={handleRemoveExercise}
                  onSave={(item) => void handleSaveSet(item)}
                  onToggleSet={(item, set) => void handleToggleSet(item, set)}
                />
              ))
            )}

            <Pressable
              accessibilityLabel="Add an exercise"
              accessibilityRole="button"
              disabled={isBusy}
              onPress={handleAddExercise}
              style={({ pressed }) => [
                styles.addExerciseButton,
                isBusy && styles.controlDisabled,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.addExerciseButtonText}>+ ADD EXERCISE</Text>
            </Pressable>

            <Pressable
              accessibilityLabel="Complete workout"
              accessibilityRole="button"
              disabled={isBusy}
              onPress={handleCompleteWorkout}
              style={({ pressed }) => [
                styles.completeButton,
                isBusy && styles.controlDisabled,
                pressed && styles.buttonPressed,
              ]}
            >
              {busyKey === 'complete' ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Text style={styles.completeButtonText}>COMPLETE WORKOUT</Text>
              )}
            </Pressable>
            <Text style={styles.completeHint}>
              Completing closes the session. Every logged set stays in the journal.
            </Text>
          </>
        )}

        <MotivationalQuote screen="workout" />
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
    borderBottomRightRadius: 34,
    borderTopLeftRadius: 34,
    marginBottom: 24,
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
    flexShrink: 1,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroFooterValue: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  message: {
    borderLeftWidth: 6,
    marginBottom: 20,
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
  startPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    padding: 18,
  },
  startCopy: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 20,
    marginTop: 8,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },
  titleInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderWidth: 2,
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
  helperText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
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
  emptyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    marginBottom: 12,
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
  exerciseCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    marginBottom: 12,
    padding: 16,
  },
  exerciseHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  exerciseHeaderActions: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  historyButton: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    minHeight: 48,
    paddingHorizontal: 4,
  },
  historyButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  exerciseNameWrap: {
    flex: 1,
    paddingRight: 10,
  },
  exerciseName: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  exerciseCategory: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 2,
  },
  removeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
    paddingHorizontal: 4,
  },
  removeButtonText: {
    color: colors.error,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  lastTimeRow: {
    borderTopColor: colors.warning,
    borderTopWidth: 2,
    marginTop: 12,
    paddingTop: 9,
  },
  lastTimeLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  lastTimeValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19,
    marginTop: 2,
  },
  setRow: {
    alignItems: 'center',
    borderBottomColor: colors.separator,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingBottom: 10,
  },
  setMain: {
    alignItems: 'baseline',
    flex: 1,
    flexDirection: 'row',
    paddingRight: 8,
  },
  setNumber: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    width: 24,
  },
  setDetail: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  setActions: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  statusButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    minWidth: 66,
    paddingHorizontal: 8,
  },
  statusButtonDone: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
    borderWidth: 2,
  },
  statusButtonPending: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
  },
  statusButtonText: {
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  statusButtonTextDone: {
    color: colors.onAccent,
  },
  statusButtonTextPending: {
    color: colors.text,
  },
  smallButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    minWidth: 40,
    paddingHorizontal: 2,
  },
  smallButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  deleteButtonText: {
    color: colors.error,
    fontSize: 16,
  },
  editor: {
    backgroundColor: colors.surfaceAlt,
    marginTop: 14,
    padding: 14,
  },
  editorTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  field: {
    flex: 1,
  },
  fieldInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderWidth: 2,
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    minHeight: 52,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  editorError: {
    color: colors.error,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
    marginTop: 10,
  },
  editorActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 10,
  },
  saveButtonText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  cancelButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  cancelButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  addSetButton: {
    alignItems: 'center',
    borderColor: colors.accent,
    borderWidth: 2,
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  addSetButtonText: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  addExerciseButton: {
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    justifyContent: 'center',
    marginTop: 6,
    minHeight: 52,
    paddingHorizontal: 15,
  },
  addExerciseButtonText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  completeButton: {
    alignItems: 'center',
    backgroundColor: colors.warning,
    borderColor: colors.border,
    borderWidth: 2,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 52,
    paddingHorizontal: 15,
  },
  completeButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  completeHint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
  },
  controlDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
