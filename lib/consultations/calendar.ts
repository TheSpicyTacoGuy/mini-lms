import { type ConsultationRecord } from "@/types/consultations";

export interface CalendarCell {
  dateKey: string;
  year: number;
  monthIndex: number;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
}

export const WEEKDAY_LABELS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

const pad2 = (value: number) => String(value).padStart(2, "0");

export function toLocalDateKey(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Builds a Monday-first calendar grid (35 or 42 cells) covering the requested month.
 */
export function buildMonthGrid(
  year: number,
  monthIndex: number,
  today: Date = new Date(),
): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Convert JS Sun=0..Sat=6 into Mon=0..Sun=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

  const todayKey = toLocalDateKey(today);
  const cells: CalendarCell[] = [];

  for (let index = 0; index < totalCells; index++) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + index);
    const dateKey = toLocalDateKey(cellDate);
    cells.push({
      dateKey,
      year: cellDate.getFullYear(),
      monthIndex: cellDate.getMonth(),
      dayNumber: cellDate.getDate(),
      isCurrentMonth:
        cellDate.getFullYear() === year && cellDate.getMonth() === monthIndex,
      isToday: dateKey === todayKey,
      isPast: dateKey < todayKey,
    });
  }

  return cells;
}

/**
 * Returns the UTC ISO start/end timestamps spanning every visible cell
 * in a Monday-first month grid, allowing indexed date-range queries.
 */
export function getMonthGridRangeUtc(
  year: number,
  monthIndex: number,
): { from: string; to: string } {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

  const gridStart = new Date(year, monthIndex, 1 - startOffset, 0, 0, 0, 0);
  const gridEnd = new Date(
    year,
    monthIndex,
    1 - startOffset + totalCells - 1,
    23,
    59,
    59,
    999,
  );

  return {
    from: gridStart.toISOString(),
    to: gridEnd.toISOString(),
  };
}

export function groupConsultationsByDate(
  items: ConsultationRecord[],
): Map<string, ConsultationRecord[]> {
  const map = new Map<string, ConsultationRecord[]>();
  for (const item of items) {
    const key = toLocalDateKey(item.scheduledAt);
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }

  // Sort each day's sessions chronologically (earliest time first)
  for (const list of map.values()) {
    list.sort(
      (a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt),
    );
  }

  return map;
}

export function formatMonthHeading(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat("en-AU", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
}

export function formatSelectedDayHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Intl.DateTimeFormat("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

export function formatShortTime(isoUtc: string, timeZone?: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-AU", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(date);
}

export function formatDateStamp(
  isoUtc: string,
  timeZone?: string,
): { month: string; day: string; weekday: string } {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return { month: "---", day: "--", weekday: "---" };
  }

  const month = new Intl.DateTimeFormat("en-AU", {
    month: "short",
    timeZone,
  })
    .format(date)
    .toUpperCase();
  const day = new Intl.DateTimeFormat("en-AU", {
    day: "2-digit",
    timeZone,
  }).format(date);
  const weekday = new Intl.DateTimeFormat("en-AU", {
    weekday: "short",
    timeZone,
  }).format(date);

  return { month, day, weekday };
}

/**
 * Returns a local `YYYY-MM-DDTHH:mm` default when booking from a selected calendar date.
 * Uses 10:00 for future dates, or the next rounded hour if the selected date is today.
 */
export function defaultLocalDateTimeForDateKey(
  dateKey: string,
  now: Date = new Date(),
): string {
  const todayKey = toLocalDateKey(now);
  if (dateKey === todayKey) {
    const nextHour = new Date(now.getTime() + 60 * 60_000);
    nextHour.setMinutes(0, 0, 0);
    return `${toLocalDateKey(nextHour)}T${pad2(nextHour.getHours())}:00`;
  }
  return `${dateKey}T10:00`;
}
