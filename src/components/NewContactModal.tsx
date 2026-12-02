import { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { CalendarDate } from '../types';
import { formatGermanDate, formatIsoDate, parseContactDate } from '../utils/crmLogic';

interface NewContactModalProps {
  isOpen: boolean;
  todayBerlin: CalendarDate;
  existingCategories: string[];
  isSaving: boolean;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    lastContactRaw: string;
    rhythmWeeks: number;
    birthdayRaw: string;
    notes: string;
    category: string;
  }) => Promise<void>;
}

export function NewContactModal({
  isOpen,
  todayBerlin,
  existingCategories,
  isSaving,
  onClose,
  onCreate,
}: NewContactModalProps) {
  const [name, setName] = useState('');
  const [rhythmWeeks, setRhythmWeeks] = useState('4');
  const [lastContactIso, setLastContactIso] = useState(formatIsoDate(todayBerlin));
  const [birthdayRaw, setBirthdayRaw] = useState('');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    let lastContactRaw = '';
    if (lastContactIso.trim()) {
      const parsed = parseContactDate(lastContactIso.trim());
      lastContactRaw = parsed ? formatGermanDate(parsed) : '';
    }

    const weeksNum = Math.max(
      0.2,
      Number.parseFloat(rhythmWeeks.replace(',', '.')) || 4
    );

    await onCreate({
      name: name.trim(),
      lastContactRaw,
      rhythmWeeks: weeksNum,
      birthdayRaw: birthdayRaw.trim(),
      notes: notes.trim(),
      category: category.trim(),
    });

    setName('');
    setBirthdayRaw('');
    setNotes('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Neuen Kontakt anlegen
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Vor- und Nachname"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Rhythmus (Wochen)
              </label>
              <input
                type="number"
                min="0.5"
                step="any"
                value={rhythmWeeks}
                onChange={(e) => setRhythmWeeks(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Letzter Kontakt
              </label>
              <input
                type="date"
                value={lastContactIso}
                onChange={(e) => setLastContactIso(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Geburtstag
              </label>
              <input
                type="text"
                value={birthdayRaw}
                onChange={(e) => setBirthdayRaw(e.target.value)}
                placeholder="z. B. 14.07.1996 oder 08.12."
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Kategorie
              </label>
              <input
                type="text"
                list="existing-categories"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="z. B. Freunde"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <datalist id="existing-categories">
                {existingCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Aufhänger / Kommentar
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Gesprächsaufhänger fürs nächste Mal…"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={isSaving || !name.trim()}
              className="min-h-[48px] flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {isSaving ? 'Wird angelegt…' : 'Ins Sheet eintragen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
