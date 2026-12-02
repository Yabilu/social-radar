import type {
  BirthdayHighlight,
  BirthdayInfo,
  CalendarDate,
  EnrichedContact,
  RawContactRow,
  UrgencyStatus,
} from '../types';

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  const table = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return table[month - 1] ?? 31;
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || year < 1900 || year > 2200) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

export function toEpochDays(date: CalendarDate): number {
  return Math.round(Date.UTC(date.year, date.month - 1, date.day) / 86_400_000);
}

export function diffCalendarDays(from: CalendarDate, target: CalendarDate): number {
  return toEpochDays(target) - toEpochDays(from);
}

export function getTodayInBerlin(now: Date = new Date()): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === 'year')?.value ?? now.getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? now.getMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? now.getDate());

  return { year, month, day };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatGermanDate(date: CalendarDate): string {
  return `${pad2(date.day)}.${pad2(date.month)}.${date.year}`;
}

export function formatIsoDate(date: CalendarDate): string {
  return `${date.year}-${pad2(date.month)}-${pad2(date.day)}`;
}

export function parseContactDate(raw: string): CalendarDate | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const deMatch = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (deMatch) {
    const day = Number(deMatch[1]);
    const month = Number(deMatch[2]);
    let year = Number(deMatch[3]);
    if (year < 100) year += 2000;
    if (isValidCalendarDate(year, month, day)) {
      return { year, month, day };
    }
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return { year, month, day };
    }
  }

  return null;
}

export function parseRhythmWeeks(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 4;
  }
  return parsed;
}

export function weeksToDays(weeks: number): number {
  return Math.max(1, Math.round(weeks * 7));
}

export function daysToWeeksForSheet(days: number): number {
  const safeDays = Math.max(1, Math.round(days));
  if (safeDays % 7 === 0) {
    return safeDays / 7;
  }
  return Math.round((safeDays / 7) * 1000) / 1000;
}

export function formatRhythmLabel(weeks: number, days: number): string {
  if (days % 7 === 0) {
    const w = days / 7;
    return w === 1 ? '1 Woche (7 T.)' : `${w} Wochen (${days} T.)`;
  }
  const formattedWeeks = weeks.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  return `${days} Tage (~${formattedWeeks} W.)`;
}

export function parseBirthday(raw: string, today: CalendarDate): BirthdayInfo | null {
  const trimmed = raw.trim();
  if (!trimmed || /^\?+$/.test(trimmed)) return null;

  const match = trimmed.match(/^(.*?)(?<!\d)(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4})|\.)?(?!\d)(.*)$/);
  if (!match) return null;

  const prefixRaw = match[1].trim();
  const day = Number(match[2]);
  const month = Number(match[3]);
  const yearStr = match[4];
  const suffixRaw = match[5].trim();

  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(2024, month)) {
    return null;
  }

  let birthYear: number | null = null;
  if (yearStr) {
    let parsedYear = Number(yearStr);
    if (yearStr.length === 2) {
      parsedYear += parsedYear > today.year % 100 ? 1900 : 2000;
    }
    if (parsedYear >= 1900 && parsedYear < Math.min(today.year, 2026)) {
      birthYear = parsedYear;
    }
  }

  let noteHint: string | null = null;
  const cleanedPrefix = prefixRaw.replace(/\s*\b(am|geb\.?|geburtstag)\s*$/i, '').trim();
  const combinedHint = [cleanedPrefix, suffixRaw].filter(Boolean).join(' ').trim();
  if (combinedHint) {
    noteHint = combinedHint;
  }

  const candidateForYear = (targetYear: number): CalendarDate => {
    const actualDay = month === 2 && day === 29 && !isLeapYear(targetYear) ? 28 : day;
    return { year: targetYear, month, day: actualDay };
  };

  let nextDate = candidateForYear(today.year);
  let daysUntil = diffCalendarDays(today, nextDate);
  if (daysUntil < 0) {
    nextDate = candidateForYear(today.year + 1);
    daysUntil = diffCalendarDays(today, nextDate);
  }

  const turningAge = birthYear !== null ? nextDate.year - birthYear : null;

  let highlight: BirthdayHighlight = 'later';
  if (daysUntil === 0) {
    highlight = 'today';
  } else if (daysUntil >= 3 && daysUntil <= 5) {
    highlight = 'heads_up';
  } else if (daysUntil <= 14) {
    highlight = 'upcoming';
  }

  return {
    day,
    month,
    birthYear,
    rawText: trimmed,
    noteHint,
    nextDate,
    daysUntil,
    turningAge,
    highlight,
    formattedDayMonth: `${pad2(day)}.${pad2(month)}.`,
  };
}

export function enrichContact(row: RawContactRow, today: CalendarDate): EnrichedContact {
  const rhythmWeeks = parseRhythmWeeks(row.rhythmWeeksRaw);
  const rhythmDays = weeksToDays(rhythmWeeks);
  const lastContactDate = parseContactDate(row.lastContactRaw);
  const birthday = parseBirthday(row.birthdayRaw, today);

  if (!lastContactDate) {
    return {
      ...row,
      id: `row-${row.sheetRowNumber}`,
      lastContactDate: null,
      lastContactFormatted: null,
      rhythmWeeks,
      rhythmDays,
      daysSinceContact: null,
      daysOverdue: null,
      urgencyRatio: 1.0,
      urgencyPercent: 100,
      progressBarPercent: 100,
      status: 'never_logged',
      birthday,
    };
  }

  const rawDiff = diffCalendarDays(lastContactDate, today);
  const daysSinceContact = Math.max(0, rawDiff);
  const daysOverdue = daysSinceContact - rhythmDays;
  const urgencyRatio = daysSinceContact / rhythmDays;
  const urgencyPercent = Math.round(urgencyRatio * 100);
  const progressBarPercent = Math.min(100, Math.max(0, Math.round(urgencyRatio * 100)));

  let status: UrgencyStatus = 'on_track';
  if (urgencyRatio >= 1) {
    status = 'overdue';
  } else if (urgencyRatio >= 0.8) {
    status = 'due_soon';
  }

  return {
    ...row,
    id: `row-${row.sheetRowNumber}`,
    lastContactDate,
    lastContactFormatted: formatGermanDate(lastContactDate),
    rhythmWeeks,
    rhythmDays,
    daysSinceContact,
    daysOverdue,
    urgencyRatio,
    urgencyPercent,
    progressBarPercent,
    status,
    birthday,
  };
}

export function sortContactsByUrgency(contacts: EnrichedContact[]): EnrichedContact[] {
  const bucketRank: Record<UrgencyStatus, number> = {
    overdue: 0,
    due_soon: 1,
    never_logged: 2,
    on_track: 3,
  };

  return [...contacts].sort((a, b) => {
    const rankDiff = bucketRank[a.status] - bucketRank[b.status];
    if (rankDiff !== 0) return rankDiff;

    if (a.status === 'never_logged' && b.status === 'never_logged') {
      if (a.rhythmDays !== b.rhythmDays) return a.rhythmDays - b.rhythmDays;
      return a.name.localeCompare(b.name, 'de');
    }

    if (Math.abs(b.urgencyRatio - a.urgencyRatio) > 0.0001) {
      return b.urgencyRatio - a.urgencyRatio;
    }

    const bOver = b.daysOverdue ?? -9999;
    const aOver = a.daysOverdue ?? -9999;
    if (bOver !== aOver) return bOver - aOver;

    return a.name.localeCompare(b.name, 'de');
  });
}

export function getUpcomingBirthdays(
  contacts: EnrichedContact[],
  withinDays = 14
): EnrichedContact[] {
  return contacts
    .filter((c) => c.birthday !== null && c.birthday.daysUntil <= withinDays)
    .sort((a, b) => {
      const diff = (a.birthday?.daysUntil ?? 999) - (b.birthday?.daysUntil ?? 999);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name, 'de');
    });
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return urlMatch ? urlMatch[1] : trimmed;
}
