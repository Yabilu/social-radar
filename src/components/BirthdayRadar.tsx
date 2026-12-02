import { BellRing, Cake, PartyPopper, Sparkles } from 'lucide-react';
import type { EnrichedContact } from '../types';

interface BirthdayRadarProps {
  upcomingBirthdays: EnrichedContact[];
  onSelectContact: (contact: EnrichedContact) => void;
}

function formatDaysUntilBadge(daysUntil: number): string {
  if (daysUntil === 0) return 'HEUTE 🎉';
  if (daysUntil === 1) return 'Morgen!';
  if (daysUntil === 2) return 'Übermorgen';
  return `in ${daysUntil} Tagen`;
}

export function BirthdayRadar({
  upcomingBirthdays,
  onSelectContact,
}: BirthdayRadarProps) {
  if (upcomingBirthdays.length === 0) {
    return (
      <section
        aria-label="Geburtstags-Radar"
        className="mb-4 flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
      >
        <Sparkles className="h-4 w-4 shrink-0 text-indigo-500" />
        <span>Keine Geburtstage in den nächsten 14 Tagen.</span>
      </section>
    );
  }

  return (
    <section
      aria-label="Geburtstags-Radar (nächste 14 Tage)"
      className="mb-5 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-amber-50/50 p-3.5 shadow-sm dark:border-indigo-900/50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cake className="h-4 w-4 text-pink-500 dark:text-pink-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Geburtstags-Radar · Nächste 14 Tage
          </h2>
        </div>
        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
          {upcomingBirthdays.length}
        </span>
      </div>

      <div className="no-scrollbar -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
        {upcomingBirthdays.map((contact) => {
          const bday = contact.birthday!;
          const isToday = bday.highlight === 'today';
          const isHeadsUp = bday.highlight === 'heads_up';

          let cardStyle =
            'border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-800/80 dark:hover:border-indigo-700';
          let badgeStyle =
            'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200';

          if (isToday) {
            cardStyle =
              'border-pink-400 bg-gradient-to-r from-pink-500/15 via-rose-500/10 to-amber-500/15 ring-2 ring-pink-400/50 dark:border-pink-500 dark:from-pink-500/25 dark:to-amber-500/20';
            badgeStyle = 'bg-pink-600 text-white shadow-sm';
          } else if (isHeadsUp) {
            cardStyle =
              'border-amber-400 bg-amber-50/90 ring-2 ring-amber-400/40 dark:border-amber-500/80 dark:bg-amber-950/40';
            badgeStyle = 'bg-amber-500 text-slate-950 font-bold';
          }

          return (
            <button
              key={contact.id}
              type="button"
              onClick={() => onSelectContact(contact)}
              className={`flex min-h-[64px] min-w-[205px] shrink-0 flex-col justify-between rounded-xl border p-3 text-left transition active:scale-[0.98] ${cardStyle}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
                  {contact.name}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeStyle}`}
                >
                  {isToday && <PartyPopper className="h-3 w-3" />}
                  {isHeadsUp && <BellRing className="h-3 w-3" />}
                  {formatDaysUntilBadge(bday.daysUntil)}
                </span>
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  {bday.formattedDayMonth}
                  {bday.noteHint ? ` (${bday.noteHint})` : ''}
                </span>
                {bday.turningAge !== null && (
                  <span className="font-semibold text-indigo-600 dark:text-indigo-300">
                    wird {bday.turningAge}
                  </span>
                )}
              </div>

              {isHeadsUp && (
                <div className="mt-1 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  Vorwarnung (3–5 Tage) · Gruß/Geschenk planen
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
