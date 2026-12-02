import { useState } from 'react';
import { ExternalLink, KeyRound, LogOut, Save, Sheet, X } from 'lucide-react';
import type { AppSettings } from '../types';
import { extractSpreadsheetId } from '../utils/crmLogic';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  onClose: () => void;
  onSaveSettings: (next: AppSettings) => void;
  onLogout: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  isAuthenticated,
  isDemoMode,
  onClose,
  onSaveSettings,
  onLogout,
}: SettingsModalProps) {
  if (!isOpen) return null;

  return (
    <SettingsModalForm
      key={`${settings.clientId}-${settings.spreadsheetId}-${settings.sheetName}`}
      settings={settings}
      isAuthenticated={isAuthenticated}
      isDemoMode={isDemoMode}
      onClose={onClose}
      onSaveSettings={onSaveSettings}
      onLogout={onLogout}
    />
  );
}

function SettingsModalForm({
  settings,
  isAuthenticated,
  isDemoMode,
  onClose,
  onSaveSettings,
  onLogout,
}: Omit<SettingsModalProps, 'isOpen'>) {
  const [clientId, setClientId] = useState(settings.clientId);
  const [spreadsheetInput, setSpreadsheetInput] = useState(settings.spreadsheetId);
  const [sheetName, setSheetName] = useState(settings.sheetName);

  const resolvedSpreadsheetId = extractSpreadsheetId(spreadsheetInput);
  const sheetUrl = `https://docs.google.com/spreadsheets/d/${resolvedSpreadsheetId}/edit`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      clientId: clientId.trim(),
      spreadsheetId: resolvedSpreadsheetId,
      sheetName: sheetName.trim() || 'Tabellenblatt1',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Verbindung & Einstellungen
          </h2>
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
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <KeyRound className="h-3.5 w-3.5 text-indigo-500" />
              Google OAuth 2.0 Client-ID
            </label>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="123456789-abc...apps.googleusercontent.com"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Wird lokal auf diesem Gerät gespeichert (oder fest über die GitHub Variable{' '}
              <code>VITE_GOOGLE_CLIENT_ID</code> eingebunden).
            </p>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Sheet className="h-3.5 w-3.5 text-emerald-500" />
              Spreadsheet-ID oder Link („Social List“)
            </label>
            <input
              type="text"
              value={spreadsheetInput}
              onChange={(e) => setSpreadsheetInput(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {resolvedSpreadsheetId && (
              <a
                href={sheetUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                <span>„Social List“ in Google Sheets öffnen</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Tabellenblatt-Name
            </label>
            <input
              type="text"
              value={sheetName}
              onChange={(e) => setSheetName(e.target.value)}
              placeholder="Tabellenblatt1"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            {(isAuthenticated || isDemoMode) && (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
                <span>{isDemoMode ? 'Demo beenden' : 'Abmelden'}</span>
              </button>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-500"
            >
              <Save className="h-4 w-4" />
              <span>Einstellungen speichern</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
