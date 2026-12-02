export interface CalendarDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export type UrgencyStatus = 'overdue' | 'due_soon' | 'on_track' | 'never_logged';

export type BirthdayHighlight = 'today' | 'heads_up' | 'upcoming' | 'later';

export interface BirthdayInfo {
  day: number;
  month: number;
  birthYear: number | null;
  rawText: string;
  noteHint: string | null;
  nextDate: CalendarDate;
  daysUntil: number;
  turningAge: number | null;
  highlight: BirthdayHighlight;
  formattedDayMonth: string;
}

export interface RawContactRow {
  sheetRowNumber: number;
  name: string;
  lastContactRaw: string;
  rhythmWeeksRaw: string;
  birthdayRaw: string;
  notes: string;
  category: string;
}

export interface EnrichedContact extends RawContactRow {
  id: string;
  lastContactDate: CalendarDate | null;
  lastContactFormatted: string | null;
  rhythmWeeks: number;
  rhythmDays: number;
  daysSinceContact: number | null;
  daysOverdue: number | null;
  urgencyRatio: number;
  urgencyPercent: number;
  progressBarPercent: number;
  status: UrgencyStatus;
  birthday: BirthdayInfo | null;
}

export type FilterTab = 'all' | 'due' | 'birthdays';

export interface AppSettings {
  clientId: string;
  spreadsheetId: string;
  sheetName: string;
}

export interface UndoAction {
  id: string;
  label: string;
  previousValues: Array<{
    sheetRowNumber: number;
    previousLastContactRaw: string;
  }>;
  expiresAt: number;
}
