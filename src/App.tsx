import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  CheckCheck,
  CheckSquare,
  Flame,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  EnrichedContact,
  FilterTab,
  RawContactRow,
  UndoAction,
} from './types';
import {
  DEFAULT_CLIENT_ID,
  DEFAULT_SHEET_NAME,
  DEFAULT_SPREADSHEET_ID,
  AuthExpiredError,
  addNewContactRow,
  batchUpdateLastContact,
  fetchContactRows,
  updateContactCells,
} from './services/sheetsApi';
import {
  getValidStoredToken,
  requestGoogleAccessToken,
  revokeGoogleToken,
} from './services/googleAuth';
import {
  enrichContact,
  formatGermanDate,
  getTodayInBerlin,
  getUpcomingBirthdays,
  sortContactsByUrgency,
} from './utils/crmLogic';
import { buildDemoRows } from './utils/demoData';
import { HeaderBar } from './components/HeaderBar';
import { BirthdayRadar } from './components/BirthdayRadar';
import { ContactCard } from './components/ContactCard';
import { ContactDetailModal } from './components/ContactDetailModal';
import { NewContactModal } from './components/NewContactModal';
import { SettingsModal } from './components/SettingsModal';
import { LoginView } from './components/LoginView';
import { UndoToast } from './components/UndoToast';

const SETTINGS_STORAGE_KEY = 'social_radar_settings_v1';
const THEME_STORAGE_KEY = 'social_radar_theme_v1';

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        clientId: parsed.clientId?.trim() || DEFAULT_CLIENT_ID,
        spreadsheetId: parsed.spreadsheetId?.trim() || DEFAULT_SPREADSHEET_ID,
        sheetName: parsed.sheetName?.trim() || DEFAULT_SHEET_NAME,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    clientId: DEFAULT_CLIENT_ID,
    spreadsheetId: DEFAULT_SPREADSHEET_ID,
    sheetName: DEFAULT_SHEET_NAME,
  };
}

function loadInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(loadInitialTheme);
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    getValidStoredToken()
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);

  const [rawRows, setRawRows] = useState<RawContactRow[]>([]);
  const [maxSheetRow, setMaxSheetRow] = useState<number>(49);

  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectionMode, setSelectionMode] = useState<boolean>(false);
  const [selectedRowNums, setSelectedRowNums] = useState<Set<number>>(new Set());

  const [detailContactRow, setDetailContactRow] = useState<number | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isNewContactOpen, setIsNewContactOpen] = useState<boolean>(false);
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0f172a' : '#4f46e5');
    }
  }, [isDark]);

  const persistSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const syncFromGoogleSheet = useCallback(
    async (tokenToUse: string, currentSettings: AppSettings) => {
      setIsSyncing(true);
      setErrorMessage(null);
      setSessionExpired(false);
      try {
        const result = await fetchContactRows(
          tokenToUse,
          currentSettings.spreadsheetId,
          currentSettings.sheetName
        );
        setRawRows(result.rows);
        setMaxSheetRow(result.maxSheetRow);

        if (result.resolvedSheetName !== currentSettings.sheetName) {
          persistSettings({
            ...currentSettings,
            sheetName: result.resolvedSheetName,
          });
        }
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          setSessionExpired(true);
          setErrorMessage(err.message);
        } else {
          setErrorMessage(
            err instanceof Error ? err.message : 'Fehler beim Laden der Kontakte.'
          );
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [persistSettings]
  );

  useEffect(() => {
    if (accessToken && !isDemoMode) {
      void syncFromGoogleSheet(accessToken, settings);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const scheduleUndoToast = (action: UndoAction) => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoAction(action);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoAction(null);
      undoTimerRef.current = null;
    }, 5000);
  };

  const dismissUndoToast = () => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoAction(null);
  };

  const handleLogin = async (clientIdOverride?: string) => {
    const nextClientId = (clientIdOverride ?? settings.clientId).trim();
    if (!nextClientId) {
      setErrorMessage('Bitte gib zuerst deine Google OAuth Client-ID ein.');
      return;
    }

    const updatedSettings: AppSettings = {
      ...settings,
      clientId: nextClientId,
    };
    persistSettings(updatedSettings);

    setIsLoggingIn(true);
    setErrorMessage(null);
    try {
      const { accessToken: freshToken } = await requestGoogleAccessToken(
        nextClientId,
        accessToken ? '' : 'select_account'
      );
      setIsDemoMode(false);
      setAccessToken(freshToken);
      setSessionExpired(false);
      await syncFromGoogleSheet(freshToken, updatedSettings);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleEnterDemo = () => {
    const today = getTodayInBerlin();
    setIsDemoMode(true);
    setErrorMessage(null);
    setSessionExpired(false);
    setRawRows(buildDemoRows(today));
    setMaxSheetRow(10);
  };

  const handleLogout = () => {
    revokeGoogleToken(accessToken);
    setAccessToken(null);
    setIsDemoMode(false);
    setRawRows([]);
    setSelectionMode(false);
    setSelectedRowNums(new Set());
    setErrorMessage(null);
  };

  const handleRefresh = () => {
    if (isDemoMode) {
      handleEnterDemo();
      return;
    }
    if (accessToken) {
      void syncFromGoogleSheet(accessToken, settings);
    }
  };

  const todayBerlin = getTodayInBerlin();

  const enrichedContacts = useMemo(() => {
    const enriched = rawRows.map((r) => enrichContact(r, todayBerlin));
    return sortContactsByUrgency(enriched);
  }, [rawRows, todayBerlin]);

  const upcomingBirthdays = useMemo(
    () => getUpcomingBirthdays(enrichedContacts, 14),
    [enrichedContacts]
  );

  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const c of enrichedContacts) {
      if (c.category) set.add(c.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'de'));
  }, [enrichedContacts]);

  const dueCount = useMemo(
    () =>
      enrichedContacts.filter(
        (c) =>
          c.status === 'overdue' ||
          c.status === 'due_soon' ||
          c.status === 'never_logged'
      ).length,
    [enrichedContacts]
  );

  const birthdayContactsCount = useMemo(
    () => enrichedContacts.filter((c) => c.birthday !== null).length,
    [enrichedContacts]
  );

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let list = enrichedContacts.filter((c) => {
      if (activeTab === 'due') {
        if (
          c.status !== 'overdue' &&
          c.status !== 'due_soon' &&
          c.status !== 'never_logged'
        ) {
          return false;
        }
      } else if (activeTab === 'birthdays') {
        if (!c.birthday) return false;
      }

      if (selectedCategory !== 'ALL') {
        if (selectedCategory === '__NONE__') {
          if (c.category) return false;
        } else if (c.category !== selectedCategory) {
          return false;
        }
      }

      if (q) {
        const haystack = `${c.name} ${c.notes} ${c.category} ${c.birthdayRaw}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (activeTab === 'birthdays') {
      list = [...list].sort(
        (a, b) => (a.birthday?.daysUntil ?? 999) - (b.birthday?.daysUntil ?? 999)
      );
    }

    return list;
  }, [enrichedContacts, activeTab, selectedCategory, searchQuery]);

  const activeDetailContact = useMemo(
    () =>
      detailContactRow !== null
        ? enrichedContacts.find((c) => c.sheetRowNumber === detailContactRow) ?? null
        : null,
    [detailContactRow, enrichedContacts]
  );

  const markContactsToday = async (targets: EnrichedContact[]) => {
    if (targets.length === 0) return;

    const todayStr = formatGermanDate(getTodayInBerlin());
    const previousValues = targets.map((t) => ({
      sheetRowNumber: t.sheetRowNumber,
      previousLastContactRaw: t.lastContactRaw,
    }));
    const targetRowSet = new Set(targets.map((t) => t.sheetRowNumber));

    setRawRows((prev) =>
      prev.map((row) =>
        targetRowSet.has(row.sheetRowNumber)
          ? { ...row, lastContactRaw: todayStr }
          : row
      )
    );

    const label =
      targets.length === 1
        ? `${targets[0].name} auf heute gesetzt`
        : `${targets.length} Kontakte auf heute gesetzt`;

    scheduleUndoToast({
      id: `${Date.now()}`,
      label,
      previousValues,
      expiresAt: Date.now() + 5000,
    });

    if (selectionMode) {
      setSelectionMode(false);
      setSelectedRowNums(new Set());
    }

    if (isDemoMode) return;

    if (!accessToken) {
      setSessionExpired(true);
      return;
    }

    setIsMutating(true);
    try {
      await batchUpdateLastContact(
        accessToken,
        settings.spreadsheetId,
        settings.sheetName,
        targets.map((t) => ({
          sheetRowNumber: t.sheetRowNumber,
          dateValue: todayStr,
        }))
      );
    } catch (err) {
      const prevMap = new Map(
        previousValues.map((p) => [p.sheetRowNumber, p.previousLastContactRaw])
      );
      setRawRows((prev) =>
        prev.map((row) =>
          prevMap.has(row.sheetRowNumber)
            ? { ...row, lastContactRaw: prevMap.get(row.sheetRowNumber)! }
            : row
        )
      );
      dismissUndoToast();

      if (err instanceof AuthExpiredError) {
        setSessionExpired(true);
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Fehler beim Speichern im Google Sheet.'
        );
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleUndo = async () => {
    if (!undoAction) return;
    const toRestore = undoAction.previousValues;
    dismissUndoToast();

    const restoreMap = new Map(
      toRestore.map((item) => [item.sheetRowNumber, item.previousLastContactRaw])
    );

    setRawRows((prev) =>
      prev.map((row) =>
        restoreMap.has(row.sheetRowNumber)
          ? { ...row, lastContactRaw: restoreMap.get(row.sheetRowNumber)! }
          : row
      )
    );

    if (isDemoMode || !accessToken) return;

    setIsMutating(true);
    try {
      await batchUpdateLastContact(
        accessToken,
        settings.spreadsheetId,
        settings.sheetName,
        toRestore.map((item) => ({
          sheetRowNumber: item.sheetRowNumber,
          dateValue: item.previousLastContactRaw,
        }))
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Rückgängig konnte nicht ins Sheet geschrieben werden.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveContactDetail = async (
    contact: EnrichedContact,
    updates: {
      lastContactRaw?: string;
      rhythmWeeks?: number;
      birthdayRaw?: string;
      notes?: string;
      category?: string;
    }
  ) => {
    if (Object.keys(updates).length === 0) {
      setDetailContactRow(null);
      return;
    }

    const previousRow = rawRows.find(
      (r) => r.sheetRowNumber === contact.sheetRowNumber
    );

    setRawRows((prev) =>
      prev.map((row) => {
        if (row.sheetRowNumber !== contact.sheetRowNumber) return row;
        return {
          ...row,
          lastContactRaw: updates.lastContactRaw ?? row.lastContactRaw,
          rhythmWeeksRaw:
            updates.rhythmWeeks !== undefined
              ? String(updates.rhythmWeeks)
              : row.rhythmWeeksRaw,
          birthdayRaw: updates.birthdayRaw ?? row.birthdayRaw,
          notes: updates.notes ?? row.notes,
          category: updates.category ?? row.category,
        };
      })
    );

    setDetailContactRow(null);

    if (isDemoMode) return;
    if (!accessToken) {
      setSessionExpired(true);
      return;
    }

    setIsMutating(true);
    try {
      await updateContactCells(
        accessToken,
        settings.spreadsheetId,
        settings.sheetName,
        contact.sheetRowNumber,
        updates
      );
    } catch (err) {
      if (previousRow) {
        setRawRows((prev) =>
          prev.map((r) =>
            r.sheetRowNumber === previousRow.sheetRowNumber ? previousRow : r
          )
        );
      }
      if (err instanceof AuthExpiredError) {
        setSessionExpired(true);
      }
      setErrorMessage(
        err instanceof Error ? err.message : 'Änderungen konnten nicht gespeichert werden.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleCreateContact = async (payload: {
    name: string;
    lastContactRaw: string;
    rhythmWeeks: number;
    birthdayRaw: string;
    notes: string;
    category: string;
  }) => {
    const nextRowNumber = maxSheetRow + 1;
    const newRow: RawContactRow = {
      sheetRowNumber: nextRowNumber,
      name: payload.name,
      lastContactRaw: payload.lastContactRaw,
      rhythmWeeksRaw: String(payload.rhythmWeeks),
      birthdayRaw: payload.birthdayRaw,
      notes: payload.notes,
      category: payload.category,
    };

    if (isDemoMode) {
      setRawRows((prev) => [...prev, newRow]);
      setMaxSheetRow(nextRowNumber);
      setIsNewContactOpen(false);
      return;
    }

    if (!accessToken) {
      setSessionExpired(true);
      return;
    }

    setIsMutating(true);
    try {
      await addNewContactRow(
        accessToken,
        settings.spreadsheetId,
        settings.sheetName,
        nextRowNumber,
        payload
      );
      setRawRows((prev) => [...prev, newRow]);
      setMaxSheetRow(nextRowNumber);
      setIsNewContactOpen(false);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        setSessionExpired(true);
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Neuer Kontakt konnte nicht angelegt werden.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const toggleSelectContact = (contact: EnrichedContact) => {
    setSelectedRowNums((prev) => {
      const next = new Set(prev);
      if (next.has(contact.sheetRowNumber)) {
        next.delete(contact.sheetRowNumber);
      } else {
        next.add(contact.sheetRowNumber);
      }
      return next;
    });
  };

  const isAuthenticated = Boolean(accessToken);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <HeaderBar
        isDark={isDark}
        onToggleDark={() => setIsDark((d) => !d)}
        isSyncing={isSyncing}
        isDemoMode={isDemoMode}
        isAuthenticated={isAuthenticated}
        onRefresh={handleRefresh}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenNewContact={() => setIsNewContactOpen(true)}
      />

      {!isAuthenticated && !isDemoMode ? (
        <LoginView
          settings={settings}
          isLoggingIn={isLoggingIn}
          authError={errorMessage}
          onLogin={handleLogin}
          onEnterDemo={handleEnterDemo}
        />
      ) : (
        <main className="mx-auto max-w-3xl px-4 pb-28 pt-4">
          {(sessionExpired || errorMessage) && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
                <span>{errorMessage || 'Deine Google-Sitzung ist abgelaufen.'}</span>
              </div>
              {sessionExpired && !isDemoMode && (
                <button
                  type="button"
                  onClick={() => void handleLogin()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 font-bold text-white hover:bg-rose-500"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Neu verbinden
                </button>
              )}
            </div>
          )}

          <BirthdayRadar
            upcomingBirthdays={upcomingBirthdays}
            onSelectContact={(c) => setDetailContactRow(c.sheetRowNumber)}
          />

          <div className="mb-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Name, Aufhänger oder Kategorie suchen…"
                className="min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Suche löschen"
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectionMode((prev) => !prev);
                setSelectedRowNums(new Set());
              }}
              className={`inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                selectionMode
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <CheckSquare className="h-4 w-4" />
              <span className="hidden sm:inline">Gruppen-Reset</span>
              <span className="sm:hidden">Auswahl</span>
            </button>
          </div>

          <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-200/70 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                activeTab === 'all'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Alle ({enrichedContacts.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('due')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                activeTab === 'due'
                  ? 'bg-white text-rose-600 shadow-sm dark:bg-slate-800 dark:text-rose-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Fällig ({dueCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('birthdays')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                activeTab === 'birthdays'
                  ? 'bg-white text-pink-600 shadow-sm dark:bg-slate-800 dark:text-pink-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Cake className="h-3.5 w-3.5" />
              <span>Geburtstage ({birthdayContactsCount})</span>
            </button>
          </div>

          {existingCategories.length > 0 && (
            <div className="no-scrollbar mb-4 flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`min-h-[36px] shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  selectedCategory === 'ALL'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Alle Kategorien
              </button>
              {existingCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setSelectedCategory(selectedCategory === cat ? 'ALL' : cat)
                  }
                  className={`min-h-[36px] shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setSelectedCategory(
                    selectedCategory === '__NONE__' ? 'ALL' : '__NONE__'
                  )
                }
                className={`min-h-[36px] shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  selectedCategory === '__NONE__'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-500 border border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                Ohne Kategorie
              </button>
            </div>
          )}

          {isSyncing && enrichedContacts.length === 0 ? (
            <div className="space-y-3 py-6">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                />
              ))}
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900/50">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Keine passenden Kontakte gefunden.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Passe den Filter oder Suchbegriff an – oder lege oben über „+“ jemanden neu an.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredContacts.map((contact) => (
                <ContactCard
                  key={contact.id}
                  contact={contact}
                  activeTab={activeTab}
                  selectionMode={selectionMode}
                  isSelected={selectedRowNums.has(contact.sheetRowNumber)}
                  isBusy={isMutating}
                  onToggleSelect={toggleSelectContact}
                  onQuickLogToday={(c) => void markContactsToday([c])}
                  onOpenDetail={(c) => setDetailContactRow(c.sheetRowNumber)}
                />
              ))}
            </div>
          )}
        </main>
      )}

      {selectionMode && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-lg px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700 bg-slate-900 p-3 text-white shadow-2xl dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (selectedRowNums.size === filteredContacts.length) {
                    setSelectedRowNums(new Set());
                  } else {
                    setSelectedRowNums(
                      new Set(filteredContacts.map((c) => c.sheetRowNumber))
                    );
                  }
                }}
                className="min-h-[42px] rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 dark:bg-slate-700"
              >
                {selectedRowNums.size === filteredContacts.length
                  ? 'Auswahl aufheben'
                  : 'Alle wählen'}
              </button>
              <span className="text-xs font-medium text-slate-300">
                {selectedRowNums.size} gewählt
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectionMode(false);
                  setSelectedRowNums(new Set());
                }}
                className="min-h-[42px] rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={selectedRowNums.size === 0 || isMutating}
                onClick={() => {
                  const chosen = enrichedContacts.filter((c) =>
                    selectedRowNums.has(c.sheetRowNumber)
                  );
                  void markContactsToday(chosen);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-400 disabled:opacity-40"
              >
                <CheckCheck className="h-4 w-4" />
                <span>Heute kontaktiert ({selectedRowNums.size})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <UndoToast
        undoAction={undoAction}
        isUndoing={isMutating}
        onUndo={() => void handleUndo()}
        onDismiss={dismissUndoToast}
      />

      <ContactDetailModal
        contact={activeDetailContact}
        todayBerlin={todayBerlin}
        existingCategories={existingCategories}
        isSaving={isMutating}
        onClose={() => setDetailContactRow(null)}
        onSave={handleSaveContactDetail}
      />

      <NewContactModal
        isOpen={isNewContactOpen}
        todayBerlin={todayBerlin}
        existingCategories={existingCategories}
        isSaving={isMutating}
        onClose={() => setIsNewContactOpen(false)}
        onCreate={handleCreateContact}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        isAuthenticated={isAuthenticated}
        isDemoMode={isDemoMode}
        onClose={() => setIsSettingsOpen(false)}
        onSaveSettings={(next) => {
          persistSettings(next);
          if (accessToken && !isDemoMode) {
            void syncFromGoogleSheet(accessToken, next);
          }
        }}
        onLogout={handleLogout}
      />
    </div>
  );
}
