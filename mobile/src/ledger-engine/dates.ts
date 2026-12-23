import { LedgerError, PlanFrequency } from './types';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface ParsedIsoDate {
  readonly year: number;
  readonly month: number; // 1..12
  readonly day: number;   // 1..31
}

/** Return true when a Gregorian year is a leap year. */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Return total days in a given (year, month 1..12). */
export function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

/** Parse and strictly validate an ISO calendar string "YYYY-MM-DD". */
export function parseIsoDate(dateStr: string, field = 'date'): ParsedIsoDate {
  const match = ISO_DATE_RE.exec(dateStr);
  if (!match) {
    throw new LedgerError('INVALID_DATE', `Invalid ISO date "${dateStr}", expected YYYY-MM-DD`, field);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12) {
    throw new LedgerError('INVALID_DATE', `Invalid month in "${dateStr}"`, field);
  }

  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    throw new LedgerError('INVALID_DATE', `Invalid day in "${dateStr}"`, field);
  }

  return { year, month, day };
}

/** Validate an ISO calendar string and return it unchanged. */
export function assertValidIsoDate(dateStr: string, field = 'date'): string {
  parseIsoDate(dateStr, field);
  return dateStr;
}

/** Format integer (year, month 1..12, day 1..31) to "YYYY-MM-DD". */
export function formatIsoDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Add an integer number of days to a validated "YYYY-MM-DD" string using UTC math. */
export function addDays(dateStr: string, days: number, field = 'date'): string {
  if (!Number.isSafeInteger(days)) {
    throw new LedgerError('INVALID_INPUT', 'days must be an integer', 'days');
  }
  const { year, month, day } = parseIsoDate(dateStr, field);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return formatIsoDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

/**
 * Add months to an anchor "YYYY-MM-DD", clamping day to the target month's last day
 * if the anchor day does not exist in that month (e.g. 31 Jan -> 28/29 Feb).
 */
export function addMonthsClamped(anchorDateStr: string, monthsToAdd: number, field = 'date'): string {
  if (!Number.isSafeInteger(monthsToAdd)) {
    throw new LedgerError('INVALID_INPUT', 'monthsToAdd must be an integer', 'monthsToAdd');
  }
  const { year, month, day } = parseIsoDate(anchorDateStr, field);
  const zeroBasedMonth = year * 12 + (month - 1) + monthsToAdd;
  const targetMonthIndex = ((zeroBasedMonth % 12) + 12) % 12;
  const targetYear = (zeroBasedMonth - targetMonthIndex) / 12;
  const targetMonth = targetMonthIndex + 1;
  const clampedDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  return formatIsoDate(targetYear, targetMonth, clampedDay);
}

/** Return signed integer days between fromDateStr and toDateStr (to - from). */
export function diffDaysIso(fromDateStr: string, toDateStr: string): number {
  const a = parseIsoDate(fromDateStr, 'fromDate');
  const b = parseIsoDate(toDateStr, 'toDate');
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return (utcB - utcA) / MS_PER_DAY;
}

/** Generate due date sequence for weekly, monthly, or custom-day installment plans. */
export function generateScheduleDates(
  firstDueDate: string,
  count: number,
  frequency: PlanFrequency,
  customDay?: number | null
): readonly string[] {
  const firstParsed = parseIsoDate(firstDueDate, 'firstDueDate');
  const dates: string[] = [];

  if (frequency === 'weekly') {
    for (let i = 0; i < count; i += 1) {
      dates.push(addDays(firstDueDate, i * 7, 'firstDueDate'));
    }
    return dates;
  }

  if (frequency === 'monthly') {
    for (let i = 0; i < count; i += 1) {
      dates.push(addMonthsClamped(firstDueDate, i, 'firstDueDate'));
    }
    return dates;
  }

  if (
    customDay === undefined ||
    customDay === null ||
    !Number.isSafeInteger(customDay) ||
    customDay < 1 ||
    customDay > 31
  ) {
    throw new LedgerError(
      'INVALID_PLAN_PARAMS',
      'customDay must be an integer between 1 and 31 for custom frequency',
      'customDay'
    );
  }

  const firstMonthClampedDay = Math.min(
    customDay,
    daysInMonth(firstParsed.year, firstParsed.month)
  );
  const startMonthOffset = firstParsed.day > firstMonthClampedDay ? 1 : 0;

  for (let i = 0; i < count; i += 1) {
    const zeroBased = firstParsed.year * 12 + (firstParsed.month - 1) + startMonthOffset + i;
    const targetMonthIndex = ((zeroBased % 12) + 12) % 12;
    const targetYear = (zeroBased - targetMonthIndex) / 12;
    const targetMonth = targetMonthIndex + 1;
    const targetDay = Math.min(customDay, daysInMonth(targetYear, targetMonth));
    dates.push(formatIsoDate(targetYear, targetMonth, targetDay));
  }

  return dates;
}
