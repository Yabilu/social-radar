import { useEffect, useState } from 'react';
import {
  Clock,
  Moon,
  Plus,
  Radar,
  RefreshCw,
  Settings,
  Sun,
} from 'lucide-react';

interface HeaderBarProps {
  isDark: boolean;
  onToggleDark: () => void;
  isSyncing: boolean;
  isDemoMode: boolean;
  isAuthenticated: boolean;
  onRefresh: () => void;
  onOpenSettings: () => void;
  onOpenNewContact: () => void;
}

function getTimezoneComparison(now: Date): {
  berlinTime: string;
  localTime: string;
  diffLabel: string | null;
} {
  const berlinTime = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);

  const localTime = new Intl.DateTimeFormat('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);

  const berlinDateStr = now.toLocaleString('en-US', { timeZone: 'Europe/Berlin' });
  const localDateStr = now.toLocaleString('en-US');
  const diffMinutes = Math.round(
    (new Date(localDateStr).getTime() - new Date(berlinDateStr).getTime()) / 60_000
  );

  if (Math.abs(diffMinutes) < 1) {
    return { berlinTime, localTime, diffLabel: null };
  }

  const sign = diffMinutes > 0 ? '+' : '-';
  const absMins = Math.abs(diffMinutes);
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const diffLabel = mins === 0 ? `${sign}${hours}h` : `${sign}${hours}h${mins}m`;

  return { berlinTime, localTime, diffLabel };
}

export function HeaderBar({
  isDark,
  onToggleDark,
  isSyncing,
  isDemoMode,
  isAuthenticated,
  onRefresh,
  onOpenSettings,
  onOpenNewContact,
}: HeaderBarProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const tz = getTimezoneComparison(now);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/85">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
              <Radar className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                  Social Radar
                </h1>
                {isDemoMode && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    Demo
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="h-3 w-3 shrink-0 text-indigo-500 dark:text-indigo-400" />
                {tz.diffLabel ? (
                  <span className="truncate">
                    DE <strong className="font-medium text-slate-700 dark:text-slate-200">{tz.berlinTime}</strong>
                    {' · '}Lokal{' '}
                    <strong className="font-medium text-slate-700 dark:text-slate-200">{tz.localTime}</strong>{' '}
                    <span className="rounded bg-indigo-50 px-1 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                      {tz.diffLabel}
                    </span>
                  </span>
                ) : (
                  <span className="truncate">
                    DE <strong className="font-medium text-slate-700 dark:text-slate-300">{tz.berlinTime}</strong>{' '}
                    <span className="opacity-75">(Europe/Berlin = Lokal)</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {(isAuthenticated || isDemoMode) && (
            <>
              <button
                type="button"
                onClick={onOpenNewContact}
                title="Neuen Kontakt hinzufügen"
                aria-label="Neuen Kontakt hinzufügen"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={onRefresh}
                disabled={isSyncing}
                title="Mit Google Sheet synchronisieren"
                aria-label="Mit Google Sheet synchronisieren"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 active:scale-95 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`h-5 w-5 ${isSyncing ? 'animate-spin text-indigo-500' : ''}`} />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleDark}
            title={isDark ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'}
            aria-label={isDark ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Einstellungen & Verbindung"
            aria-label="Einstellungen & Verbindung"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
