export interface CalendarMonth {
  year: number;
  monthIndex: number;
}

export interface CalendarCell {
  date: string;
  dayNumber: number;
}

export function toIsoDate(year: number, monthIndex: number, day: number): string {
  const date = new Date(year, monthIndex, day);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function getMonthGrid(year: number, monthIndex: number): (CalendarCell | null)[] {
  const firstDayOffset = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (CalendarCell | null)[] = Array.from(
    { length: firstDayOffset },
    () => null,
  );

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      date: toIsoDate(year, monthIndex, day),
      dayNumber: day,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
}

export function shiftMonth(month: CalendarMonth, amount: number): CalendarMonth {
  const shifted = new Date(month.year, month.monthIndex + amount, 1);
  return {
    year: shifted.getFullYear(),
    monthIndex: shifted.getMonth(),
  };
}

export function isIsoDateToday(isoDate: string, now = new Date()): boolean {
  return isoDate === toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Whether an ISO date belongs to the given calendar month. Used to keep the
 * selected day inside the month the user is browsing.
 */
export function isIsoDateInMonth(isoDate: string, month: CalendarMonth): boolean {
  const [year, monthNumber] = isoDate.split('-').map(Number);
  return year === month.year && monthNumber - 1 === month.monthIndex;
}

export function getDayOverviewPath(dayId: number): `/day-overview?dayId=${number}` {
  return `/day-overview?dayId=${dayId}`;
}
