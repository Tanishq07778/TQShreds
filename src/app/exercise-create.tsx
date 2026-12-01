import { useCallback, useState } from 'react';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import MotivationalQuote from '../components/MotivationalQuote';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import {
  EXERCISE_CATEGORIES,
  createCustomExercise,
  isCardioExerciseCategory,
  type ExerciseCategory,
  ValidationError,
} from '../lib/data';

const DEFAULT_CATEGORY: ExerciseCategory = 'Chest';

export default function ExerciseCreateRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams<{ workoutId?: string }>();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExerciseCategory>(DEFAULT_CATEGORY);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isCardio = isCardioExerciseCategory(category);
  const workoutId =
    typeof params.workoutId === 'string' ? params.workoutId : undefined;

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else if (workoutId) {
      router.replace({ pathname: '/exercise-picker', params: { workoutId } });
    } else {
      router.replace('/home');
    }
  }, [router, workoutId]);

  const handleSave = useCallback(async () => {
    if (isSaving) return;
    const trimmed = name.trim();
    if (trimmed === '') {
      setError('Enter an exercise name.');
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await createCustomExercise(db, trimmed, category);
      router.back();
    } catch (caught) {
      if (caught instanceof ValidationError) {
        setError(caught.message);
      } else {
        console.error('Create exercise error:', caught);
        setError('The exercise could not be saved. Try again.');
      }
      setIsSaving(false);
    }
  }, [category, db, isSaving, name, router]);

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
                accessibilityLabel="Go back"
                accessibilityRole="button"
                onPress={handleGoBack}
                style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.backButtonText}>‹ BACK</Text>
              </Pressable>
            </View>
            <Text style={styles.topActionText}>NEW EXERCISE</Text>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.formKicker}>CUSTOM MOVEMENT</Text>
            <Text accessibilityRole="header" style={styles.formTitle}>
              ADD EXERCISE
            </Text>
            <Text style={styles.formIntro}>
              Custom exercises are saved on this device and appear in the library for every
              workout.
            </Text>

            {error !== null ? (
              <View style={[styles.message, styles.messageError]}>
                <Text style={styles.messageText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.fieldLabel}>EXERCISE NAME</Text>
            <TextInput
              accessibilityLabel="Exercise name"
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={120}
              onChangeText={(value) => {
                setName(value);
                if (error !== null) setError(null);
              }}
              placeholder="For example: Standing Calf Raises"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              style={styles.formInput}
              value={name}
            />

            <Text style={styles.fieldLabel}>MUSCLE GROUP</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipScroller}
              contentContainerStyle={styles.chipRow}
            >
              {EXERCISE_CATEGORIES.map((option) => {
                const selected = option === category;
                return (
                  <Pressable
                    accessibilityLabel={`Category ${option}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={option}
                    onPress={() => setCategory(option)}
                    style={({ pressed }) => [
                      styles.chip,
                      selected && styles.chipActive,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {option.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.typeCard}>
              <Text style={styles.typeLabel}>LOGGING TYPE</Text>
              <Text style={styles.typeValue}>{isCardio ? 'CARDIO' : 'STRENGTH'}</Text>
              <Text style={styles.typeHint}>
                {isCardio
                  ? 'Log duration and distance for each set.'
                  : 'Log weight and reps for each set.'}
              </Text>
            </View>

            <Pressable
              accessibilityLabel="Save custom exercise"
              accessibilityRole="button"
              accessibilityState={{ disabled: isSaving }}
              disabled={isSaving}
              onPress={() => void handleSave()}
              style={({ pressed }) => [
                styles.primaryButton,
                isSaving && styles.controlDisabled,
                pressed && !isSaving && styles.buttonPressed,
              ]}
            >
              {isSaving ? (
                <ActivityIndicator color={colors.onAccent} size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>SAVE EXERCISE</Text>
              )}
            </Pressable>

            <Pressable
              accessibilityLabel="Cancel"
              accessibilityRole="button"
              onPress={handleGoBack}
              style={({ pressed }) => [styles.outlineButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.outlineButtonText}>CANCEL</Text>
            </Pressable>
          </View>

          <MotivationalQuote screen="exercise-create" />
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
    paddingTop: 14,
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
  formCard: {
    borderColor: colors.border,
    borderWidth: 2,
    marginTop: 18,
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
  message: {
    borderLeftWidth: 6,
    marginTop: 14,
    padding: 12,
  },
  messageError: {
    backgroundColor: colors.errorSurface,
    borderLeftColor: colors.error,
  },
  messageText: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  fieldLabel: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 18,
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
  chipScroller: {
    marginTop: 10,
  },
  chipRow: {
    gap: 8,
    paddingRight: 4,
  },
  chip: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 1.5,
    justifyContent: 'center',
    minHeight: 42,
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
  typeCard: {
    backgroundColor: colors.inverseSurface,
    borderBottomRightRadius: 16,
    borderTopLeftRadius: 16,
    marginTop: 20,
    padding: 14,
  },
  typeLabel: {
    color: colors.secondaryText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  typeValue: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 4,
  },
  typeHint: {
    color: colors.inverseText,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
    opacity: 0.85,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    marginTop: 22,
    minHeight: 52,
    paddingHorizontal: 15,
  },
  primaryButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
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
    opacity: 0.55,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
