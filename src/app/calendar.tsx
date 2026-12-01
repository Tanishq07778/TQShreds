import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogo from '../components/brand/AppLogo';
import DrawerButton from '../components/DrawerButton';
import AppFooter from '../components/AppFooter';
import MotivationalQuote from '../components/MotivationalQuote';
import { type ThemeColors } from '../constants/theme';
import { useThemeStyles } from '../lib/theme';
import {
  getDayOverviewPath,
  getMonthGrid,
  isIsoDateInMonth,
  isIsoDateToday,
  shiftMonth,
  toIsoDate,
  type CalendarCell,
  type CalendarMonth,
} from '../lib/calendar';
import { getCalendarDaysForMonth, type CalendarDayActivity } from '../lib/data/calendar';
import { getOrCreateDay } from '../lib/data/days';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

function getToday(): { date: string; month: CalendarMonth } {
  const now = new Date();
  return {
    date: toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()),
    month: { year: now.getFullYear(), monthIndex: now.getMonth() },
  };
}

function formatSelectedDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${day}, ${year}`;
}

function ActivityDots({ activity }: { activity: CalendarDayActivity | undefined }) {
  const { colors, styles } = useThemeStyles(createStyles);
  const dots = [
    { active: activity?.hasWorkout, color: colors.accent, label: 'Workout logged' },
    { active: activity?.hasNutrition, color: colors.warningText, label: 'Nutrition logged' },
    { active: activity?.hasWater, color: colors.secondaryText, label: 'Water logged' },
    { active: activity?.hasBodyweight, color: colors.error, label: 'Bodyweight logged' },
    { active: activity?.hasNote, color: colors.infoText, label: 'Note saved' },
  ].filter((dot) => dot.active);

  return (
    <View accessibilityLabel={dots.filter((dot) => dot.active).map((dot) => dot.label).join(', ')} style={styles.activityDots}>
      {dots.map((dot) => (
        <View
          key={dot.label}
          style={[styles.activityDot, { backgroundColor: dot.color }]}
        />
      ))}
    </View>
  );
}

export default function CalendarRoute() {
  const { colors, styles } = useThemeStyles(createStyles);
  const db = useSQLiteContext();
  const router = useRouter();
  const [initialToday] = useState(getToday);
  const [visibleMonth, setVisibleMonth] = useState(initialToday.month);
  const [selectedDate, setSelectedDate] = useState(initialToday.date);
  const [activities, setActivities] = useState<CalendarDayActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOpeningDay, setIsOpeningDay] = useState(false);

  const loadMonth = useCallback(async () => {
    try {
      const monthActivities = await getCalendarDaysForMonth(
        db,
        visibleMonth.year,
        visibleMonth.monthIndex,
      );
      setActivities(monthActivities);
      setLoadError(null);
    } catch (error) {
      console.error('Calendar initialization error:', error);
      setLoadError('The calendar could not be loaded. Try again.');
    } finally {
      setIsLoading(false);
    }
  }, [db, visibleMonth]);

  // Re-read the visible month on focus so activity dots stay in sync with
  // workouts, food, water, bodyweight, and notes logged on other screens.
  useFocusEffect(
    useCallback(() => {
      void loadMonth();
    }, [loadMonth]),
  );

  const activityByDate = useMemo(
    () => new Map(activities.map((activity) => [activity.date, activity])),
    [activities],
  );
  const selectedActivity = activityByDate.get(selectedDate);
  const selectedHasActivity = selectedActivity
    ? selectedActivity.hasWorkout ||
      selectedActivity.hasNutrition ||
      selectedActivity.hasWater ||
      selectedActivity.hasBodyweight ||
      selectedActivity.hasNote
    : false;
  const calendarCells = getMonthGrid(visibleMonth.year, visibleMonth.monthIndex);

  const changeMonth = (amount: number) => {
    const nextMonth = shiftMonth(visibleMonth, amount);
    const currentToday = getToday();

    setVisibleMonth(nextMonth);
    setSelectedDate((date) => {
      if (isIsoDateInMonth(date, nextMonth)) return date;
      if (isIsoDateInMonth(currentToday.date, nextMonth)) return currentToday.date;
      return toIsoDate(nextMonth.year, nextMonth.monthIndex, 1);
    });
  };

  const selectDay = (cell: CalendarCell) => {
    setSelectedDate(cell.date);
  };

  const openSelectedDay = async () => {
    setIsOpeningDay(true);
    setLoadError(null);
    try {
      // Resolve the day from the selected date so a day from another month can
      // never be opened after browsing the calendar.
      const dayId = await getOrCreateDay(db, selectedDate);
      router.push(getDayOverviewPath(dayId));
    } catch (error) {
      console.error('Day overview navigation error:', error);
      setLoadError('This day could not be opened. Try again.');
    } finally {
      setIsOpeningDay(false);
    }
  };

  const goToToday = () => {
    // Read the clock at press time so TODAY stays correct if the screen was
    // left mounted across midnight.
    const currentToday = getToday();
    setVisibleMonth(currentToday.month);
    setSelectedDate(currentToday.date);
  };

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }, [router]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={colors.statusBar} />
      <ScrollView contentContainerStyle={styles.content}>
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
          <Pressable
            accessibilityLabel="Return to today"
            accessibilityRole="button"
            onPress={goToToday}
            style={({ pressed }) => [styles.todayButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.todayButtonText}>TODAY</Text>
          </Pressable>
        </View>

        <Text accessibilityRole="header" style={styles.title}>CALENDAR</Text>

        <View style={styles.monthBand}>
          <View style={styles.monthHeadingRow}>
            <View>
              <Text style={styles.monthLabel}>TRAINING MONTH</Text>
              <Text style={styles.monthTitle}>
                {MONTH_NAMES[visibleMonth.monthIndex]} {visibleMonth.year}
              </Text>
            </View>
            <View style={styles.monthControls}>
              <Pressable
                accessibilityLabel="Show previous month"
                accessibilityRole="button"
                hitSlop={4}
                onPress={() => changeMonth(-1)}
                style={({ pressed }) => [styles.monthControl, pressed && styles.buttonPressed]}
              >
                <Text style={styles.monthControlText}>‹</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="Show next month"
                accessibilityRole="button"
                hitSlop={4}
                onPress={() => changeMonth(1)}
                style={({ pressed }) => [styles.monthControl, pressed && styles.buttonPressed]}
              >
                <Text style={styles.monthControlText}>›</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAYS.map((weekday) => (
              <Text key={weekday} style={styles.weekday}>{weekday}</Text>
            ))}
          </View>

          {isLoading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.loadingText}>READING YOUR JOURNAL</Text>
            </View>
          ) : (
            <View style={styles.calendarGrid}>
              {calendarCells.map((cell, index) => {
                if (!cell) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />;
                }

                const activity = activityByDate.get(cell.date);
                const isSelected = cell.date === selectedDate;
                const isToday = isIsoDateToday(cell.date, new Date());

                return (
                  <Pressable
                    accessibilityLabel={`${formatSelectedDate(cell.date)}${isToday ? ', today' : ''}${isSelected ? ', selected' : ''}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    hitSlop={6}
                    key={cell.date}
                    onPress={() => selectDay(cell)}
                    style={({ pressed }) => [
                      styles.dayCell,
                      isToday && styles.todayCell,
                      isSelected && styles.selectedCell,
                      isToday && isSelected && styles.todaySelectedCell,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <Text style={[styles.dayNumber, isSelected && styles.selectedDayNumber]}>
                      {cell.dayNumber}
                    </Text>
                    <ActivityDots activity={activity} />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.legendRow}>
          <Text style={styles.legendTitle}>DAY SIGNAL</Text>
          <Text style={styles.legendText}>ORANGE WORKOUT · GOLD FOOD · BLUE WATER · RED WEIGHT · AQUA NOTE</Text>
        </View>

        <View style={styles.summary}>
          <View style={styles.summaryRule} />
          <Text style={styles.summaryKicker}>SELECTED DAY</Text>
          <Text style={styles.summaryTitle}>{formatSelectedDate(selectedDate)}</Text>
          <Text style={styles.summaryCopy}>
            {selectedHasActivity
              ? 'Your journal has activity here. Open the day to inspect the full snapshot.'
              : 'No journal entries yet. Start here when you are ready to log this day.'}
          </Text>
          <Pressable
            accessibilityLabel={`Open ${formatSelectedDate(selectedDate)} day overview`}
            accessibilityRole="button"
            disabled={isOpeningDay}
            onPress={() => void openSelectedDay()}
            style={({ pressed }) => [
              styles.openButton,
              isOpeningDay && styles.disabledControl,
              pressed && !isOpeningDay && styles.buttonPressed,
            ]}
          >
            {isOpeningDay ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.openButtonText}>VIEW DAY OVERVIEW</Text>
            )}
          </Pressable>
        </View>

        {loadError ? (
          <View style={styles.errorRow}>
            <Text style={styles.errorText}>{loadError}</Text>
            <Pressable
              accessibilityLabel="Retry loading the calendar"
              accessibilityRole="button"
              onPress={() => void loadMonth()}
              style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.retryButtonText}>TRY AGAIN</Text>
            </Pressable>
          </View>
        ) : null}

        <MotivationalQuote screen="calendar" />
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
    paddingBottom: 32,
    paddingHorizontal: 16,
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 4,
    paddingTop: 10,
  },
  topBarBrand: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  backButton: {
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 4,
  },
  backButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  title: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -1.5,
    lineHeight: 38,
    marginBottom: 16,
  },
  todayButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 72,
    paddingHorizontal: 12,
  },
  todayButtonText: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  monthBand: {
    backgroundColor: colors.inverseSurface,
    padding: 16,
  },
  monthHeadingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  monthLabel: {
    color: colors.secondary,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  monthTitle: {
    color: colors.inverseText,
    flexShrink: 1,
    fontFamily: 'sans-serif-condensed',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 2,
  },
  monthControls: {
    flexDirection: 'row',
    gap: 8,
  },
  monthControl: {
    alignItems: 'center',
    borderColor: colors.inverseBorder,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  monthControlText: {
    color: colors.inverseText,
    fontSize: 32,
    fontWeight: '300',
    lineHeight: 34,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginTop: 24,
  },
  weekday: {
    color: colors.inverseMuted,
    flex: 1,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  dayCell: {
    alignItems: 'center',
    height: 58,
    justifyContent: 'center',
    width: '14.2857%',
  },
  todayCell: {
    borderColor: colors.secondary,
    borderWidth: 1,
  },
  selectedCell: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  todaySelectedCell: {
    borderColor: colors.secondary,
  },
  dayNumber: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 18,
    fontWeight: '800',
  },
  selectedDayNumber: {
    color: colors.onAccent,
  },
  activityDots: {
    flexDirection: 'row',
    gap: 2,
    height: 6,
    marginTop: 5,
  },
  activityDot: {
    borderRadius: 2,
    height: 4,
    width: 4,
  },
  loadingState: {
    alignItems: 'center',
    height: 406,
    justifyContent: 'center',
  },
  loadingText: {
    color: colors.inverseText,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 10,
  },
  legendRow: {
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    paddingVertical: 14,
  },
  legendTitle: {
    color: colors.accent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  legendText: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.15,
    marginTop: 3,
  },
  summary: {
    paddingBottom: 8,
    paddingTop: 24,
  },
  summaryRule: {
    backgroundColor: colors.accent,
    height: 6,
    marginBottom: 16,
    width: 56,
  },
  summaryKicker: {
    color: colors.textMuted,
    fontFamily: 'sans-serif-condensed',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  summaryTitle: {
    color: colors.text,
    fontFamily: 'sans-serif-condensed',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 4,
  },
  summaryCopy: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    maxWidth: 340,
  },
  openButton: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    justifyContent: 'center',
    marginTop: 18,
    minHeight: 52,
    paddingHorizontal: 18,
  },
  openButtonText: {
    color: colors.onAccent,
    fontFamily: 'sans-serif-condensed',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  errorRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  errorText: {
    color: colors.error,
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  retryButton: {
    alignItems: 'center',
    borderColor: colors.error,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  retryButtonText: {
    color: colors.error,
    fontFamily: 'sans-serif-condensed',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  disabledControl: {
    opacity: 0.6,
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
});
