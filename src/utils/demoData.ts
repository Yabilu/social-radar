import type { CalendarDate, RawContactRow } from '../types';
import { formatGermanDate, pad2, toEpochDays } from './crmLogic';

function shiftDate(base: CalendarDate, deltaDays: number): CalendarDate {
  const ms = (toEpochDays(base) + deltaDays) * 86_400_000;
  const d = new Date(ms);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export function buildDemoRows(today: CalendarDate): RawContactRow[] {
  const bdayToday = shiftDate(today, 0);
  const bdayIn4Days = shiftDate(today, 4);
  const bdayIn11Days = shiftDate(today, 11);

  return [
    {
      sheetRowNumber: 2,
      name: 'Max Beispiel (Überfällig)',
      lastContactRaw: formatGermanDate(shiftDate(today, -36)),
      rhythmWeeksRaw: '4',
      birthdayRaw: `${pad2(bdayIn11Days.day)}.${pad2(bdayIn11Days.month)}.1996`,
      notes: 'Neuer Job in München – nach erstem Monat fragen!',
      category: 'Enge Freunde',
    },
    {
      sheetRowNumber: 3,
      name: 'Sarah Weber (Vorwarnung 4 Tage)',
      lastContactRaw: formatGermanDate(shiftDate(today, -24)),
      rhythmWeeksRaw: '4',
      birthdayRaw: `${pad2(bdayIn4Days.day)}.${pad2(bdayIn4Days.month)}.1998`,
      notes: 'Plant Skitrip im Januar, Geschenkidee: Buchgutschein',
      category: 'Enge Freunde',
    },
    {
      sheetRowNumber: 4,
      name: 'Tom Becker (Heute Geburtstag!)',
      lastContactRaw: formatGermanDate(shiftDate(today, -12)),
      rhythmWeeksRaw: '8',
      birthdayRaw: `${pad2(bdayToday.day)}.${pad2(bdayToday.month)}.`,
      notes: 'Letzter Spieleabend war super',
      category: 'Spieleabend',
    },
    {
      sheetRowNumber: 6,
      name: 'Mama',
      lastContactRaw: formatGermanDate(shiftDate(today, -5)),
      rhythmWeeksRaw: '2',
      birthdayRaw: '05.02.',
      notes: 'Rezept für Apfelkuchen schicken',
      category: 'Familie',
    },
    {
      sheetRowNumber: 8,
      name: 'Jan & Lisa',
      lastContactRaw: '',
      rhythmWeeksRaw: '12',
      birthdayRaw: 'Jan am 10.05',
      notes: 'Umzug in neue Wohnung abgeschlossen?',
      category: 'Studium',
    },
  ];
}
