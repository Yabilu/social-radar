import {
  Cake,
  Check,
  CheckCircle2,
  ChevronRight,
  MessageSquareText,
  Sparkles,
} from 'lucide-react';
import type { EnrichedContact, FilterTab } from '../types';
import { formatRhythmLabel } from '../utils/crmLogic';

interface ContactCardProps {
  contact: EnrichedContact;
  activeTab: FilterTab;
  selectionMode: boolean;
  isSelected: boolean;
  isBusy: boolean;
  onToggleSelect: (contact: EnrichedContact) => void;
  onQuickLogToday: (contact: EnrichedContact) => void;
  onOpenDetail: (contact: EnrichedContact) => void;
}

export function ContactCard({
  contact,
  activeTab,
  selectionMode,
  isSelected,
  isBusy,
  onToggleSelect,
  onQuickLogToday,
  onOpenDetail,
}: ContactCardProps) {
  const { status, birthday } = contact;

  const statusConfig = {
    overdue: {
      borderLeft: 'border-l-4 border-l-rose-500',
      badgeBg: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
      barColor: 'bg-rose-500',
      label:
        contact.daysOverdue === 0
          ? 'Heute fällig'
          : `${contact.daysOverdue} ${contact.daysOverdue === 1 ? 'Tag' : 'Tage'} überfällig`,
    },
    due_soon: {
      borderLeft: 'border-l-4 border-l-amber-400',
      badgeBg: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
      barColor: 'bg-amber-400',
      label: `Bald fällig (noch ${Math.max(
        1,
        contact.rhythmDays - (contact.daysSinceContact ?? 0)
      )} T.)`,
    },
    on_track: {
      borderLeft: 'border-l-4 border-l-emerald-500',
      badgeBg:
        'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
      barColor: 'bg-emerald-500',
      label:
        contact.daysSinceContact === 0
          ? 'Heute kontaktiert'
          : `Im Plan (vor ${contact.daysSinceContact} T.)`,
    },
    never_logged: {
      borderLeft: 'border-l-4 border-l-indigo-400',
      badgeBg:
        'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300',
      barColor: 'bg-indigo-400/70',
      label: 'Noch kein Kontakt erfasst',
    },
  }[status];

  const handleCardClick = () => {
    if (selectionMode) {
      onToggleSelect(contact);
    } else {
      onOpenDetail(contact);
    }
  };

  return (
    <article
      className={`group relative rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition dark:border-slate-800 dark:bg-slate-900 ${
        statusConfig.borderLeft
      } ${
        selectionMode && isSelected
          ? 'ring-2 ring-indigo-500 dark:ring-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/30'
          : 'hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={handleCardClick}
          className="min-w-0 flex-1 text-left focus:outline-none"
        >
          <div className="flex flex-wrap items-center gap-2">
            {selectionMode && (
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                }`}
              >
                {isSelected && <Check className="h-4 w-4 stroke-[2.5]" />}
              </span>
            )}

            <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
              {contact.name}
            </h3>

            {contact.category && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {contact.category}
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold ${statusConfig.badgeBg}`}
            >
              {statusConfig.label}
            </span>

            <span className="text-slate-500 dark:text-slate-400">
              Rhythmus: {formatRhythmLabel(contact.rhythmWeeks, contact.rhythmDays)}
            </span>

            {contact.lastContactFormatted && (
              <span className="text-slate-500 dark:text-slate-400">
                · Zuletzt: {contact.lastContactFormatted}
              </span>
            )}
          </div>

          {birthday && (activeTab === 'birthdays' || birthday.daysUntil <= 14) && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-pink-50 px-2.5 py-1 text-xs font-medium text-pink-700 dark:bg-pink-500/15 dark:text-pink-300">
              <Cake className="h-3.5 w-3.5 shrink-0" />
              <span>
                {birthday.formattedDayMonth}
                {birthday.noteHint ? ` (${birthday.noteHint})` : ''}
                {birthday.turningAge !== null ? ` · wird ${birthday.turningAge}` : ''}
                {' · '}
                <strong>
                  {birthday.daysUntil === 0
                    ? 'Heute!'
                    : birthday.daysUntil === 1
                    ? 'Morgen'
                    : `in ${birthday.daysUntil} Tagen`}
                </strong>
              </span>
            </div>
          )}

          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                {contact.status === 'never_logged'
                  ? 'Startbereit – erstes Gespräch loggen'
                  : `Dringlichkeit: ${contact.urgencyPercent} %`}
              </span>
              {!selectionMode && (
                <span className="inline-flex items-center gap-0.5 font-medium text-indigo-600 dark:text-indigo-400">
                  Details <ChevronRight className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${statusConfig.barColor}`}
                style={{
                  width: `${
                    contact.status === 'never_logged' ? 100 : contact.progressBarPercent
                  }%`,
                }}
              />
            </div>
          </div>

          {contact.notes ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
              <p className="line-clamp-2 leading-relaxed">{contact.notes}</p>
            </div>
          ) : (
            !selectionMode && (
              <div className="mt-2.5 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-indigo-500 dark:text-slate-500">
                <Sparkles className="h-3 w-3" />
                <span>Aufhänger / letztes Thema notieren…</span>
              </div>
            )
          )}
        </button>
      </div>

      {!selectionMode && (
        <div className="mt-3.5 border-t border-slate-100 pt-3 dark:border-slate-800/80">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onQuickLogToday(contact)}
            className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-[0.99] disabled:opacity-50 ${
              contact.daysSinceContact === 0
                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25'
                : 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-500 dark:bg-indigo-600 dark:hover:bg-indigo-500'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {contact.daysSinceContact === 0 ? 'Heute bereits kontaktiert ✓' : 'Heute kontaktiert'}
            </span>
          </button>
        </div>
      )}
    </article>
  );
}
