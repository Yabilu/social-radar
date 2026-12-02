import { useState } from 'react';
import {
  Cake,
  Calendar,
  CheckCircle2,
  MessageSquareText,
  Save,
  Tag,
  Timer,
  X,
} from 'lucide-react';
import type { CalendarDate, EnrichedContact } from '../types';
import {
  daysToWeeksForSheet,
  formatGermanDate,
  formatIsoDate,
  parseContactDate,
} from '../utils/crmLogic';

interface ContactDetailModalProps {
  contact: EnrichedContact | null;
  todayBerlin: CalendarDate;
  existingCategories: string[];
  isSaving: boolean;
  onClose: () => void;
  onSave: (
    contact: EnrichedContact,
    updates: {
      lastContactRaw?: string;
      rhythmWeeks?: number;
      birthdayRaw?: string;
      notes?: string;
      category?: string;
    }
  ) => Promise<void>;
}

const PRESET_WEEKS = [
  { label: '1 W (7T)', weeks: 1, days: 7 },
  { label: '2 W (14T)', weeks: 2, days: 14 },
  { label: '4 W (28T)', weeks: 4, days: 28 },
  { label: '8 W (56T)', weeks: 8, days: 56 },
  { label: '12 W (84T)', weeks: 12, days: 84 },
  { label: '24 W', weeks: 24, days: 168 },
  { label: '52 W (1J)', weeks: 52, days: 364 },
];

const SUGGESTED_CATEGORIES = ['Familie', 'Enge Freunde', 'Freunde', 'Studium', 'Beruf'];

export function ContactDetailModal({
  contact,
  todayBerlin,
  existingCategories,
  isSaving,
  onClose,
  onSave,
}: ContactDetailModalProps) {
  if (!contact) return null;

  return (
    <ContactDetailForm
      key={`${contact.id}-${contact.lastContactRaw}-${contact.rhythmWeeksRaw}-${contact.notes}-${contact.category}`}
      contact={contact}
      todayBerlin={todayBerlin}
      existingCategories={existingCategories}
      isSaving={isSaving}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function ContactDetailForm({
  contact,
  todayBerlin,
  existingCategories,
  isSaving,
  onClose,
  onSave,
}: Omit<ContactDetailModalProps, 'contact'> & { contact: EnrichedContact }) {
  const initialIsoDate = contact.lastContactDate
    ? formatIsoDate(contact.lastContactDate)
    : '';

  const [dateIso, setDateIso] = useState(initialIsoDate);
  const [unit, setUnit] = useState<'days' | 'weeks'>(
    contact.rhythmDays % 7 === 0 ? 'weeks' : 'days'
  );
  const [rhythmInput, setRhythmInput] = useState<string>(
    contact.rhythmDays % 7 === 0
      ? String(contact.rhythmDays / 7)
      : String(contact.rhythmDays)
  );
  const [notes, setNotes] = useState(contact.notes);
  const [category, setCategory] = useState(contact.category);
  const [editBirthday, setEditBirthday] = useState(false);
  const [birthdayRaw, setBirthdayRaw] = useState(contact.birthdayRaw);

  const allCategoryChips = Array.from(
    new Set([...existingCategories, ...SUGGESTED_CATEGORIES].filter(Boolean))
  );

  const parsedInputNum = Number.parseFloat(rhythmInput.replace(',', '.'));
  const effectiveDays =
    Number.isFinite(parsedInputNum) && parsedInputNum > 0
      ? unit === 'weeks'
        ? Math.max(1, Math.round(parsedInputNum * 7))
        : Math.max(1, Math.round(parsedInputNum))
      : contact.rhythmDays;

  const handleSelectPreset = (weeks: number, days: number) => {
    if (unit === 'weeks') {
      setRhythmInput(String(weeks));
    } else {
      setRhythmInput(String(days));
    }
  };

  const handleSwitchUnit = (nextUnit: 'days' | 'weeks') => {
    if (nextUnit === unit) return;
    setUnit(nextUnit);
    if (nextUnit === 'days') {
      setRhythmInput(String(effectiveDays));
    } else {
      const w = daysToWeeksForSheet(effectiveDays);
      setRhythmInput(String(w));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let nextLastContactRaw = '';
    if (dateIso.trim()) {
      const parsed = parseContactDate(dateIso.trim());
      nextLastContactRaw = parsed ? formatGermanDate(parsed) : dateIso.trim();
    }

    const nextRhythmWeeks = daysToWeeksForSheet(effectiveDays);

    const updates: {
      lastContactRaw?: string;
      rhythmWeeks?: number;
      birthdayRaw?: string;
      notes?: string;
      category?: string;
    } = {};

    if (nextLastContactRaw !== contact.lastContactRaw) {
      updates.lastContactRaw = nextLastContactRaw;
    }
    if (Math.abs(nextRhythmWeeks - contact.rhythmWeeks) > 0.0005) {
      updates.rhythmWeeks = nextRhythmWeeks;
    }
    if (notes.trim() !== contact.notes) {
      updates.notes = notes.trim();
    }
    if (category.trim() !== contact.category) {
      updates.category = category.trim();
    }
    if (editBirthday && birthdayRaw.trim() !== contact.birthdayRaw) {
      updates.birthdayRaw = birthdayRaw.trim();
    }

    await onSave(contact, updates);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
              Google Sheet Zeile #{contact.sheetRowNumber}
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {contact.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Detailansicht schließen"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Calendar className="h-3.5 w-3.5 text-indigo-500" />
              Letzter Kontakt (Spalte B)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setDateIso(formatIsoDate(todayBerlin))}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300"
              >
                <CheckCircle2 className="h-4 w-4" />
                Heute
              </button>
              {dateIso && (
                <button
                  type="button"
                  onClick={() => setDateIso('')}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Leeren
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <Timer className="h-3.5 w-3.5 text-indigo-500" />
                Kontakt-Rhythmus (Spalte C)
              </label>

              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => handleSwitchUnit('weeks')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    unit === 'weeks'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Wochen
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchUnit('days')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    unit === 'days'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Tage
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <input
                type="number"
                min="1"
                max="1000"
                step={unit === 'weeks' ? 'any' : '1'}
                value={rhythmInput}
                onChange={(e) => setRhythmInput(e.target.value)}
                className="min-h-[44px] w-28 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <span className="text-sm text-slate-600 dark:text-slate-300">
                {unit === 'weeks'
                  ? `Wochen (= alle ${effectiveDays} Tage)`
                  : `Tage (= ${daysToWeeksForSheet(effectiveDays)} Wochen im Sheet)`}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_WEEKS.map((preset) => {
                const active = effectiveDays === preset.days;
                return (
                  <button
                    key={preset.weeks}
                    type="button"
                    onClick={() => handleSelectPreset(preset.weeks, preset.days)}
                    className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <MessageSquareText className="h-3.5 w-3.5 text-indigo-500" />
              Letztes Thema / Nächster Aufhänger (Spalte E)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="z. B. Neuer Job ab Januar, Hausbau, Urlaub in Portugal, Geschenkidee…"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Tag className="h-3.5 w-3.5 text-indigo-500" />
              Kategorie / Gruppe (Spalte F)
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="z. B. Familie, Enge Freunde, Studium…"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {allCategoryChips.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(category === cat ? '' : cat)}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    category === cat
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <Cake className="h-4 w-4 text-pink-500" />
                <span>
                  <strong>Geburtstag:</strong>{' '}
                  {contact.birthday
                    ? `${contact.birthday.formattedDayMonth}${
                        contact.birthday.turningAge !== null
                          ? ` (wird ${contact.birthday.turningAge} in ${contact.birthday.daysUntil} T.)`
                          : ` (in ${contact.birthday.daysUntil} T.)`
                      }`
                    : contact.birthdayRaw || 'Nicht hinterlegt'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setEditBirthday((prev) => !prev)}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {editBirthday ? 'Abbrechen' : 'Ändern'}
              </button>
            </div>

            {editBirthday && (
              <input
                type="text"
                value={birthdayRaw}
                onChange={(e) => setBirthdayRaw(e.target.value)}
                placeholder="z. B. 14.07.1996 oder 08.12."
                className="mt-2 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            )}
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? 'Speichert…' : 'Speichern'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
