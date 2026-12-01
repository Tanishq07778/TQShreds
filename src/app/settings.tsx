import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import Constants from 'expo-constants';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import { APP_LICENSE_LABEL, resolveAppVersion } from '../constants/app';
import { THEME_MODE_LABELS, THEME_MODES, type ThemeColors, type ThemeMode } from '../constants/theme';
import { useTheme, useThemeStyles } from '../lib/theme';
import {
  describeBackupAge,
  formatBackupTimestamp,
  isBackupDue,
  restoreBackup,
  type BackupDocument,
} from '../lib/backup';
import {
  exportBackupToDirectory,
  listBackupFiles,
  loadBackupFromUri,
  pickBackupFile,
  requestBackupDirectory,
  writeBackupFile,
  type BackupFileInfo,
} from '../lib/backup-files';
import {
  getBodyweightUnit,
  getLastBackupAt,
  getReminderPreferences,
  getSettingsMacroTargets,
  getSettingsWaterTarget,
  getStorageInfo,
  setBodyweightUnit,
  setLastBackupAt,
  setReminderEnabled,
  setSettingsMacroTargets,
  setSettingsWaterTarget,
  type StorageInfo,
} from '../lib/data';
import { formatNumber } from '../lib/format';
import {
  DEFAULT_MACRO_TARGETS,
  DEFAULT_REMINDER_PREFERENCES,
  DEFAULT_WATER_TARGET_ML,
  formatBytes,
  parseMacroTargetsInput,
  parseWaterTargetInput,
  type MacroTargetDrafts,
  type ReminderKind,
  type ReminderPreferences,
} from '../lib/settings';
import {
  bodyweightUnitName,
  type BodyweightUnit,
} from '../lib/units';

const APP_VERSION = resolveAppVersion(Constants.expoConfig?.version);

const BODYWEIGHT_UNITS: BodyweightUnit[] = ['kg', 'lb'];

const FIXED_UNITS = [
  { label: 'WORKOUT', value: 'KG' },
  { label: 'FOOD', value: 'G' },
  { label: 'LIQUID', value: 'ML' },
  { label: 'HEIGHT', value: 'CM' },
  { label: 'DISTANCE', value: 'KM' },
] as const;

const REMINDER_ROWS: {
  kind: ReminderKind;
  label: string;
  description: string;
}[] = [
  {
    kind: 'water',
    label: 'WATER REMINDERS',
    description: 'Nudge me to log hydration through the day.',
  },
  {
    kind: 'food',
    label: 'FOOD REMINDERS',
    description: 'Prompt me to log meals and snacks.',
  },
  {
    kind: 'workout',
    label: 'WORKOUT REMINDERS',
    description: 'Remind me to train on planned days.',
  },
];

type ScreenStatus = 'loading' | 'ready' | 'error';

function macroDraftsFromTargets(targets: typeof DEFAULT_MACRO_TARGETS): MacroTargetDrafts {
  return {
    calories: String(targets.calories),
    protein: String(targets.protein_g),
    carbs: String(targets.carbs_g),
    fat: String(targets.fat_g),
  };
}

function describeBackupError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return `${fallback} ${error.message}`;
  }
  return fallback;
}

function formatFileCount(count: number): string {
  if (count === 0) return 'NO FILES';
  return count === 1 ? '1 FILE' : `${count} FILES`;
}

export default function SettingsRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const { mode: themeMode, setMode: applyThemeMode } = useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string; at?: string }>();
  const requestedSection =
    typeof params.section === 'string' ? params.section : null;
  // The drawer passes a fresh token so re-selecting the same entry while this
  // screen is already focused still scrolls back to that section.
  const requestToken = typeof params.at === 'string' ? params.at : '';
  const scrollRef = useRef<ScrollViewInstance>(null);
  const sectionOffsets = useRef<Record<string, number>>({});
  const pendingSection = useRef<string | null>(null);

  const scrollToSection = useCallback((key: string): boolean => {
    const offset = sectionOffsets.current[key];
    if (offset === undefined) return false;
    scrollRef.current?.scrollTo({ y: Math.max(0, offset - 12), animated: true });
    return true;
  }, []);

  const registerSection = useCallback(
    (keys: string[], offset: number) => {
      keys.forEach((key) => {
        sectionOffsets.current[key] = offset;
      });
      const pending = pendingSection.current;
      if (pending !== null && keys.includes(pending) && scrollToSection(pending)) {
        pendingSection.current = null;
      }
    },
    [scrollToSection],
  );

  useEffect(() => {
    if (requestedSection === null) return;
    if (scrollToSection(requestedSection)) {
      pendingSection.current = null;
      return;
    }
    pendingSection.current = requestedSection;
  }, [requestedSection, requestToken, scrollToSection]);

  const [status, setStatus] = useState<ScreenStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bodyweightUnit, setBodyweightUnitState] = useState<BodyweightUnit>('kg');
  const [waterTarget, setWaterTargetState] = useState(DEFAULT_WATER_TARGET_ML);
  const [waterDraft, setWaterDraft] = useState(String(DEFAULT_WATER_TARGET_ML));
  const [macroTargets, setMacroTargetsState] = useState(DEFAULT_MACRO_TARGETS);
  const [macroDrafts, setMacroDrafts] = useState<MacroTargetDrafts>(
    macroDraftsFromTargets(DEFAULT_MACRO_TARGETS),
  );
  const [reminders, setReminders] = useState<ReminderPreferences>(
    DEFAULT_REMINDER_PREFERENCES,
  );
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lastBackupAt, setLastBackupAtState] = useState<string | null>(null);
  const [backupFiles, setBackupFiles] = useState<BackupFileInfo[]>([]);
  const [backupBusy, setBackupBusy] = useState<null | 'create' | 'export' | 'restore'>(
    null,
  );
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setStatus('loading');
    setLoadError(null);

    try {
      const [unit, water, macros, reminderPreferences, storageInfo, lastBackup] =
        await Promise.all([
          getBodyweightUnit(db),
          getSettingsWaterTarget(db),
          getSettingsMacroTargets(db),
          getReminderPreferences(db),
          getStorageInfo(db),
          getLastBackupAt(db),
        ]);

      setBodyweightUnitState(unit);
      setWaterTargetState(water);
      setWaterDraft(String(water));
      setMacroTargetsState(macros);
      setMacroDrafts(macroDraftsFromTargets(macros));
      setReminders(reminderPreferences);
      setStorage(storageInfo);
      setLastBackupAtState(lastBackup);
      try {
        setBackupFiles(await listBackupFiles());
      } catch (backupListError) {
        // A missing or unreadable backup folder must not break Settings.
        console.error('Backup folder read error:', backupListError);
        setBackupFiles([]);
      }
      setStatus('ready');
    } catch (error) {
      console.error('Settings load error:', error);
      setLoadError('Settings could not be loaded. Try again.');
      setStatus('error');
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void loadSettings();
    }, [loadSettings]),
  );

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }, [router]);

  const handleUnitChange = async (unit: BodyweightUnit) => {
    if (unit === bodyweightUnit || savingKey !== null) return;

    setSavingKey('unit');
    setMessage(null);
    setActionError(null);
    try {
      await setBodyweightUnit(db, unit);
      setBodyweightUnitState(unit);
      setMessage(`Bodyweight will now display in ${bodyweightUnitName(unit)}.`);
    } catch (error) {
      console.error('Bodyweight unit save error:', error);
      setActionError('The bodyweight unit could not be saved. Try again.');
    } finally {
      setSavingKey(null);
    }
  };

  const handleThemeChange = async (next: ThemeMode) => {
    if (next === themeMode || savingKey !== null) return;

    setSavingKey('theme');
    setMessage(null);
    setActionError(null);
    try {
      await applyThemeMode(next);
      setMessage(
        next === 'system'
          ? 'Theme follows the Android appearance setting.'
          : `Theme set to ${THEME_MODE_LABELS[next]}.`,
      );
    } catch (error) {
      console.error('Theme mode save error:', error);
      setActionError('The theme could not be saved. Try again.');
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveWaterTarget = async () => {
    const parsed = parseWaterTargetInput(waterDraft);
    if ('error' in parsed) {
      setMessage(null);
      setActionError(parsed.error);
      return;
    }

    setSavingKey('water');
    setMessage(null);
    setActionError(null);
    try {
      await setSettingsWaterTarget(db, parsed.value);
      setWaterTargetState(parsed.value);
      setWaterDraft(String(parsed.value));
      setMessage(`Daily water target set to ${formatNumber(parsed.value)} ml.`);
    } catch (error) {
      console.error('Water target save error:', error);
      setActionError('The water target could not be saved. Try again.');
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveMacroTargets = async () => {
    const parsed = parseMacroTargetsInput(macroDrafts);
    if ('error' in parsed) {
      setMessage(null);
      setActionError(parsed.error);
      return;
    }

    setSavingKey('macros');
    setMessage(null);
    setActionError(null);
    try {
      await setSettingsMacroTargets(db, parsed.targets);
      setMacroTargetsState(parsed.targets);
      setMacroDrafts(macroDraftsFromTargets(parsed.targets));
      setMessage('Daily macro targets saved.');
    } catch (error) {
      console.error('Macro targets save error:', error);
      setActionError('The macro targets could not be saved. Try again.');
    } finally {
      setSavingKey(null);
    }
  };

  const handleToggleReminder = async (kind: ReminderKind, enabled: boolean) => {
    if (savingKey !== null) return;

    setSavingKey(kind);
    setMessage(null);
    setActionError(null);
    try {
      await setReminderEnabled(db, kind, enabled);
      setReminders((current) => ({ ...current, [kind]: enabled }));
      const label =
        REMINDER_ROWS.find((row) => row.kind === kind)?.label.toLowerCase() ?? 'Reminder';
      setMessage(`${label} ${enabled ? 'enabled' : 'disabled'}.`);
    } catch (error) {
      console.error('Reminder preference save error:', error);
      setActionError('The reminder preference could not be saved. Try again.');
    } finally {
      setSavingKey(null);
    }
  };

  const refreshBackupState = useCallback(async () => {
    try {
      const [last, files] = await Promise.all([getLastBackupAt(db), listBackupFiles()]);
      setLastBackupAtState(last);
      setBackupFiles(files);
    } catch (error) {
      console.error('Backup state refresh error:', error);
    }
  }, [db]);

  const handleCreateBackup = async () => {
    if (backupBusy !== null) return;

    setBackupBusy('create');
    setBackupMessage(null);
    setBackupError(null);
    try {
      const written = await writeBackupFile(db, 'manual');
      const completedAt = new Date().toISOString();
      await setLastBackupAt(db, completedAt);
      setLastBackupAtState(completedAt);
      setBackupMessage(
        `Backup saved on this device (${formatBytes(written.sizeBytes)}). Save a copy to a folder to keep it outside the app.`,
      );
      await refreshBackupState();
    } catch (error) {
      console.error('Backup creation error:', error);
      setBackupError(describeBackupError(error, 'The backup could not be created.'));
    } finally {
      setBackupBusy(null);
    }
  };

  const handleExportBackup = async () => {
    if (backupBusy !== null) return;

    setBackupBusy('export');
    setBackupMessage(null);
    setBackupError(null);
    try {
      const directory = await requestBackupDirectory();
      if (!directory) {
        setBackupMessage('Export cancelled. Nothing was written.');
        return;
      }
      const written = await exportBackupToDirectory(db, directory);
      setBackupMessage(
        `Backup copy saved to the selected folder (${formatBytes(written.sizeBytes)}).`,
      );
      await refreshBackupState();
    } catch (error) {
      console.error('Backup export error:', error);
      setBackupError(describeBackupError(error, 'The backup could not be exported.'));
    } finally {
      setBackupBusy(null);
    }
  };

  const runRestore = useCallback(
    async (document: BackupDocument, fileName: string) => {
      setBackupBusy('restore');
      setBackupMessage(null);
      setBackupError(null);
      try {
        // Keep a safety copy before touching the current journal.
        const safety = await writeBackupFile(db, 'pre_restore');
        await restoreBackup(db, document, { mode: 'replace' });
        setBackupMessage(
          `Restore complete from ${fileName}. A safety copy of your previous data is stored as ${safety.fileName}.`,
        );
        await loadSettings();
      } catch (error) {
        console.error('Restore error:', error);
        setBackupError(
          describeBackupError(
            error,
            'Restore failed. Your existing journal was kept.',
          ),
        );
        await refreshBackupState();
      } finally {
        setBackupBusy(null);
      }
    },
    [db, loadSettings, refreshBackupState],
  );

  const handleRestoreBackup = async () => {
    if (backupBusy !== null) return;

    setBackupBusy('restore');
    setBackupMessage(null);
    setBackupError(null);
    try {
      const picked = await pickBackupFile();
      if (!picked) {
        setBackupMessage('Restore cancelled. Nothing was changed.');
        return;
      }
      const loaded = await loadBackupFromUri(picked.uri, picked.fileName);
      setBackupBusy(null);
      Alert.alert(
        'Replace all journal data?',
        `This backup was exported on ${formatBackupTimestamp(
          loaded.summary.exportedAt,
        )} and contains ${loaded.summary.counts.workouts} workouts, ${
          loaded.summary.counts.mealItems
        } food entries, ${loaded.summary.counts.waterEntries} water entries, and ${
          loaded.summary.counts.notes
        } notes.\n\nRestoring replaces your current journal. A safety copy is saved on this device first.`,
        [
          { text: 'CANCEL', style: 'cancel' },
          {
            text: 'REPLACE DATA',
            style: 'destructive',
            onPress: () => {
              void runRestore(loaded.document, loaded.fileName);
            },
          },
        ],
      );
    } catch (error) {
      console.error('Restore file error:', error);
      setBackupError(describeBackupError(error, 'That backup file could not be used.'));
    } finally {
      setBackupBusy(null);
    }
  };

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Loading settings</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={colors.statusBar} />
        <View style={styles.centeredState}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            SETTINGS UNAVAILABLE
          </Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityLabel="Retry loading settings"
            accessibilityRole="button"
            onPress={() => void loadSettings()}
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
        ref={scrollRef}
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
          <Text style={styles.topActionText}>SETTINGS</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroAccent} />
          <Text style={styles.heroKicker}>MAKE IT YOURS</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>
            Settings
          </Text>
          <Text style={styles.heroCopy}>
            Units, reminders, and the local data that powers your journal.
          </Text>
        </View>

        {message ? <Text style={styles.successMessage}>{message}</Text> : null}
        {actionError ? <Text style={styles.errorMessage}>{actionError}</Text> : null}

        <View
          onLayout={(event) => registerSection(['units', 'appearance'], event.nativeEvent.layout.y)}
          style={styles.section}
        >
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              PREFERENCES
            </Text>
            <Text style={styles.sectionAside}>ON THIS DEVICE</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>BODYWEIGHT UNIT</Text>
                <Text style={styles.rowDescription}>
                  Stored in kilograms; converted only for display and entry.
                </Text>
              </View>
              <View style={styles.segmented}>
                {BODYWEIGHT_UNITS.map((unit) => {
                  const selected = bodyweightUnit === unit;
                  return (
                    <Pressable
                      accessibilityLabel={`Use ${bodyweightUnitName(unit)}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={savingKey !== null}
                      key={unit}
                      onPress={() => void handleUnitChange(unit)}
                      style={({ pressed }) => [
                        styles.segmentOption,
                        selected && styles.segmentOptionActive,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <Text
                        style={[styles.segmentText, selected && styles.segmentTextActive]}
                      >
                        {unit.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>APPEARANCE</Text>
                <Text style={styles.rowDescription}>
                  Light and dark follow this app only. System matches the Android
                  appearance while TQ Shreds is open.
                </Text>
              </View>
              <View style={styles.segmented}>
                {THEME_MODES.map((mode) => {
                  const selected = themeMode === mode;
                  return (
                    <Pressable
                      accessibilityLabel={`Use ${THEME_MODE_LABELS[mode].toLowerCase()} theme`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={savingKey !== null}
                      key={mode}
                      onPress={() => void handleThemeChange(mode)}
                      style={({ pressed }) => [
                        styles.segmentOption,
                        selected && styles.segmentOptionActive,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <Text
                        style={[styles.segmentText, selected && styles.segmentTextActive]}
                      >
                        {THEME_MODE_LABELS[mode]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={styles.fixedUnitRow}>
            {FIXED_UNITS.map((unit) => (
              <View key={unit.label} style={styles.fixedUnitCell}>
                <Text style={styles.fixedUnitLabel}>{unit.label}</Text>
                <Text style={styles.fixedUnitValue}>{unit.value}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.footnote}>
            Workout weight, food weight, liquid volume, height, and distance stay in
            their stored units. The current data layer has no safe conversion for them.
          </Text>

          <Text style={styles.subheading}>DAILY TARGETS</Text>

          <View style={styles.card}>
            <View style={styles.targetBlock}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>WATER TARGET</Text>
                <Text style={styles.rowDescription}>
                  Current: {formatNumber(waterTarget)} ml per day.
                </Text>
              </View>
              <View style={styles.inlineField}>
                <TextInput
                  accessibilityLabel="Daily water target in millilitres"
                  keyboardType="number-pad"
                  maxLength={5}
                  onChangeText={(value) => {
                    setWaterDraft(value);
                    setActionError(null);
                  }}
                  onSubmitEditing={() => void handleSaveWaterTarget()}
                  placeholder="2500"
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="done"
                  style={styles.smallInput}
                  value={waterDraft}
                />
                <Pressable
                  accessibilityLabel="Save water target"
                  accessibilityRole="button"
                  disabled={savingKey !== null}
                  onPress={() => void handleSaveWaterTarget()}
                  style={({ pressed }) => [
                    styles.smallButton,
                    savingKey !== null && styles.disabledControl,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.smallButtonText}>
                    {savingKey === 'water' ? 'SAVING' : 'SAVE'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          <View style={[styles.card, styles.cardSpacing]}>
            <View style={styles.macroGrid}>
              <View style={styles.macroField}>
                <Text style={styles.inputLabel}>CALORIES</Text>
                <TextInput
                  accessibilityLabel="Daily calorie target"
                  keyboardType="decimal-pad"
                  onChangeText={(value) => {
                    setMacroDrafts((current) => ({ ...current, calories: value }));
                    setActionError(null);
                  }}
                  placeholder="2500"
                  placeholderTextColor={colors.textMuted}
                  style={styles.macroInput}
                  value={macroDrafts.calories}
                />
              </View>
              <View style={styles.macroField}>
                <Text style={styles.inputLabel}>PROTEIN (G)</Text>
                <TextInput
                  accessibilityLabel="Daily protein target in grams"
                  keyboardType="decimal-pad"
                  onChangeText={(value) => {
                    setMacroDrafts((current) => ({ ...current, protein: value }));
                    setActionError(null);
                  }}
                  placeholder="150"
                  placeholderTextColor={colors.textMuted}
                  style={styles.macroInput}
                  value={macroDrafts.protein}
                />
              </View>
              <View style={styles.macroField}>
                <Text style={styles.inputLabel}>CARBS (G)</Text>
                <TextInput
                  accessibilityLabel="Daily carbohydrate target in grams"
                  keyboardType="decimal-pad"
                  onChangeText={(value) => {
                    setMacroDrafts((current) => ({ ...current, carbs: value }));
                    setActionError(null);
                  }}
                  placeholder="250"
                  placeholderTextColor={colors.textMuted}
                  style={styles.macroInput}
                  value={macroDrafts.carbs}
                />
              </View>
              <View style={styles.macroField}>
                <Text style={styles.inputLabel}>FAT (G)</Text>
                <TextInput
                  accessibilityLabel="Daily fat target in grams"
                  keyboardType="decimal-pad"
                  onChangeText={(value) => {
                    setMacroDrafts((current) => ({ ...current, fat: value }));
                    setActionError(null);
                  }}
                  placeholder="80"
                  placeholderTextColor={colors.textMuted}
                  style={styles.macroInput}
                  value={macroDrafts.fat}
                />
              </View>
            </View>
            <Text style={styles.macroSummary}>
              Current: {formatNumber(macroTargets.calories)} kcal ·{' '}
              {formatNumber(macroTargets.protein_g)}P /{' '}
              {formatNumber(macroTargets.carbs_g)}C /{' '}
              {formatNumber(macroTargets.fat_g)}F
            </Text>
            <Pressable
              accessibilityLabel="Save macro targets"
              accessibilityRole="button"
              disabled={savingKey !== null}
              onPress={() => void handleSaveMacroTargets()}
              style={({ pressed }) => [
                styles.primaryButton,
                savingKey !== null && styles.disabledControl,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.primaryButtonText}>
                {savingKey === 'macros' ? 'SAVING' : 'SAVE TARGETS'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              REMINDERS
            </Text>
            <Text style={styles.sectionAside}>OPTIONAL</Text>
          </View>

          <View style={styles.notice}>
            <Text style={styles.noticeTitle}>DELIVERY NOT ACTIVE YET</Text>
            <Text style={styles.noticeText}>
              This build does not schedule Android notifications. Your choices are
              saved on this device and will apply when reminders ship.
            </Text>
          </View>

          <View style={styles.card}>
            {REMINDER_ROWS.map((row, index) => (
              <View key={row.kind} style={[styles.row, index > 0 && styles.rowBorder]}>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowLabel}>{row.label}</Text>
                  <Text style={styles.rowDescription}>{row.description}</Text>
                </View>
                <Switch
                  accessibilityLabel={row.label.toLowerCase()}
                  disabled={savingKey !== null}
                  onValueChange={(value) => void handleToggleReminder(row.kind, value)}
                  thumbColor={
                    reminders[row.kind] ? colors.onAccent : colors.switchThumbOff
                  }
                  trackColor={{ false: colors.switchTrackOff, true: colors.accent }}
                  value={reminders[row.kind]}
                />
              </View>
            ))}
          </View>
        </View>

        <View
          onLayout={(event) => registerSection(['backup'], event.nativeEvent.layout.y)}
          style={styles.section}
        >
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              DATA & STORAGE
            </Text>
            <Text style={styles.sectionAside}>LOCAL ONLY</Text>
          </View>

          <View style={styles.dataGrid}>
            <View style={styles.dataCell}>
              <Text style={styles.dataLabel}>DATABASE</Text>
              <Text style={styles.dataValue}>{storage?.databaseName ?? '—'}</Text>
            </View>
            <View style={styles.dataCell}>
              <Text style={styles.dataLabel}>ON-DEVICE SIZE</Text>
              <Text style={styles.dataValue}>
                {storage ? formatBytes(storage.sizeBytes) : '—'}
              </Text>
            </View>
            <View style={styles.dataCell}>
              <Text style={styles.dataLabel}>SCHEMA</Text>
              <Text style={styles.dataValue}>
                {storage ? `v${storage.schemaVersion}` : '—'}
              </Text>
            </View>
            <View style={styles.dataCell}>
              <Text style={styles.dataLabel}>MODE</Text>
              <Text style={styles.dataValue}>OFFLINE-FIRST</Text>
            </View>
          </View>

          <Text style={styles.footnote}>
            Your journal lives in a local SQLite database on this device. No account,
            no cloud sync, and no data leaves the phone.
          </Text>

          <Text style={styles.subheading}>BACKUP & RESTORE</Text>

          <View style={styles.card}>
            <View style={styles.backupStatusRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>
                  {isBackupDue(lastBackupAt) ? 'BACKUP DUE' : 'BACKUP UP TO DATE'}
                </Text>
                <Text style={styles.rowDescription}>
                  {describeBackupAge(lastBackupAt)}
                </Text>
              </View>
              <Text style={styles.backupCount}>{formatFileCount(backupFiles.length)}</Text>
            </View>

            <View style={styles.backupActions}>
              <Pressable
                accessibilityLabel="Create a backup on this device"
                accessibilityRole="button"
                disabled={backupBusy !== null}
                onPress={() => void handleCreateBackup()}
                style={({ pressed }) => [
                  styles.backupButton,
                  styles.backupButtonPrimary,
                  backupBusy !== null && styles.disabledControl,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={[styles.backupButtonText, styles.backupButtonTextPrimary]}>
                  {backupBusy === 'create' ? 'SAVING…' : 'CREATE BACKUP'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityLabel="Save a backup copy to a folder"
                accessibilityRole="button"
                disabled={backupBusy !== null}
                onPress={() => void handleExportBackup()}
                style={({ pressed }) => [
                  styles.backupButton,
                  backupBusy !== null && styles.disabledControl,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.backupButtonText}>
                  {backupBusy === 'export' ? 'EXPORTING…' : 'SAVE COPY TO FOLDER'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityLabel="Restore the journal from a backup file"
                accessibilityRole="button"
                disabled={backupBusy !== null}
                onPress={() => void handleRestoreBackup()}
                style={({ pressed }) => [
                  styles.backupButton,
                  styles.backupButtonDanger,
                  backupBusy !== null && styles.disabledControl,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={[styles.backupButtonText, styles.backupButtonTextDanger]}>
                  {backupBusy === 'restore' ? 'RESTORING…' : 'RESTORE FROM FILE'}
                </Text>
              </Pressable>
            </View>
          </View>

          {backupMessage ? (
            <Text style={styles.successMessage}>{backupMessage}</Text>
          ) : null}
          {backupError ? <Text style={styles.errorMessage}>{backupError}</Text> : null}

          <Text style={styles.footnote}>
            Aim for one backup a month. On-device backups live in app storage and are
            deleted if TQ Shreds is uninstalled — save a copy to a folder to keep one
            outside the app.
          </Text>
          <Text style={styles.footnote}>
            Restoring replaces the current journal after a confirmation prompt and
            keeps a safety copy of the previous data.
          </Text>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              ABOUT TQ SHREDS
            </Text>
            <Text style={styles.sectionAside}>V{APP_VERSION}</Text>
          </View>

          <View style={styles.aboutCard}>
            <AppLogo height={52} />
            <Text style={styles.aboutName}>TQ SHREDS</Text>
            <Text style={styles.aboutCopy}>
              A local-first training and nutrition journal built for daily use.
            </Text>

            <View style={styles.aboutMetaRow}>
              <Text style={styles.aboutMetaLabel}>VERSION</Text>
              <Text style={styles.aboutMetaValue}>{APP_VERSION}</Text>
            </View>
            {APP_LICENSE_LABEL ? (
              <View style={styles.aboutMetaRow}>
                <Text style={styles.aboutMetaLabel}>LICENSE</Text>
                <Text style={styles.aboutMetaValue}>{APP_LICENSE_LABEL}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityLabel="Open licences and third-party notices"
              accessibilityRole="button"
              onPress={() => router.push('/licences')}
              style={({ pressed }) => [
                styles.aboutLinkRow,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.aboutLinkText}>LICENCES &amp; NOTICES</Text>
              <Text style={styles.aboutLinkChevron}>{'>'}</Text>
            </Pressable>
          </View>
        </View>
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
    paddingBottom: 48,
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
    marginBottom: 18,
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
    gap: 10,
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
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  hero: {
    backgroundColor: colors.inverseSurface,
    borderBottomRightRadius: 30,
    borderTopLeftRadius: 30,
    marginBottom: 22,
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
    top: 20,
    transform: [{ rotate: '-18deg' }],
    width: 82,
  },
  heroKicker: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  heroTitle: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: -1.2,
    lineHeight: 44,
    marginTop: 4,
  },
  heroCopy: {
    color: colors.inverseText,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
    maxWidth: 300,
    opacity: 0.82,
  },
  section: {
    marginBottom: 28,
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
    maxWidth: 150,
    textAlign: 'right',
  },
  card: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderWidth: 1.5,
  },
  cardSpacing: {
    marginTop: 12,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: 64,
    padding: 15,
  },
  rowBorder: {
    borderTopColor: colors.separator,
    borderTopWidth: 1,
  },
  rowCopy: {
    flex: 1,
    gap: 3,
  },
  rowLabel: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  rowDescription: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  segmented: {
    borderColor: colors.border,
    borderWidth: 1.5,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  segmentOption: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    minWidth: 48,
    paddingHorizontal: 12,
  },
  segmentOptionActive: {
    backgroundColor: colors.inverseSurface,
  },
  segmentText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  segmentTextActive: {
    color: colors.inverseText,
  },
  fixedUnitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  fixedUnitCell: {
    borderColor: colors.textMuted,
    borderWidth: 1,
    flexGrow: 1,
    minWidth: 92,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  fixedUnitLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  fixedUnitValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  footnote: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
  },
  subheading: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginBottom: 8,
    marginTop: 24,
  },
  targetBlock: {
    gap: 10,
    padding: 15,
  },
  inlineField: {
    flexDirection: 'row',
    gap: 8,
  },
  smallInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderWidth: 1,
    color: colors.text,
    flex: 1,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 16,
  },
  smallButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  macroGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    padding: 15,
    paddingBottom: 8,
  },
  macroField: {
    flexBasis: '46%',
    flexGrow: 1,
    gap: 5,
  },
  inputLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  macroInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  macroSummary: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 15,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    margin: 15,
    minHeight: 48,
    paddingHorizontal: 15,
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
    marginTop: 10,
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
  notice: {
    backgroundColor: colors.warning,
    borderLeftColor: colors.accent,
    borderLeftWidth: 5,
    marginBottom: 12,
    padding: 14,
  },
  noticeTitle: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  noticeText: {
    color: colors.onAccent,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  dataGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dataCell: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderWidth: 1.5,
    flexBasis: '46%',
    flexGrow: 1,
    gap: 4,
    padding: 12,
  },
  dataLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  dataValue: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: '900',
  },
  backupStatusRow: {
    alignItems: 'center',
    borderBottomColor: colors.separator,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    padding: 15,
  },
  backupCount: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  backupActions: {
    gap: 8,
    padding: 15,
  },
  backupButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  backupButtonPrimary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  backupButtonDanger: {
    borderColor: colors.error,
  },
  backupButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  backupButtonTextPrimary: {
    color: colors.onAccent,
  },
  backupButtonTextDanger: {
    color: colors.error,
  },
  aboutCard: {
    backgroundColor: colors.surfaceRaised,
    borderBottomRightRadius: 28,
    borderColor: colors.border,
    borderTopLeftRadius: 28,
    borderWidth: 2,
    padding: 18,
  },
  aboutName: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.6,
    marginTop: 12,
  },
  aboutCopy: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  aboutMetaRow: {
    borderTopColor: colors.separator,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
  },
  aboutMetaLabel: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  aboutMetaValue: {
    color: colors.text,
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
  },
  aboutLinkRow: {
    alignItems: 'center',
    borderTopColor: colors.separator,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    minHeight: 44,
    paddingTop: 10,
  },
  aboutLinkText: {
    color: colors.textSecondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  aboutLinkChevron: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 16,
    fontWeight: '900',
  },
  successMessage: {
    backgroundColor: colors.secondary,
    color: colors.onSecondary,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
    marginBottom: 14,
    padding: 12,
  },
  errorMessage: {
    backgroundColor: colors.error,
    color: colors.onError,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
    marginBottom: 14,
    padding: 12,
  },
  disabledControl: {
    opacity: 0.55,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
  },
});
