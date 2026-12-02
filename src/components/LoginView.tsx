import { useState } from 'react';
import { Eye, KeyRound, Lock, Radar, ShieldCheck } from 'lucide-react';
import type { AppSettings } from '../types';

interface LoginViewProps {
  settings: AppSettings;
  isLoggingIn: boolean;
  authError: string | null;
  onLogin: (clientIdOverride?: string) => void;
  onEnterDemo: () => void;
}

export function LoginView({
  settings,
  isLoggingIn,
  authError,
  onLogin,
  onEnterDemo,
}: LoginViewProps) {
  const [clientIdDraft, setClientIdDraft] = useState(settings.clientId);
  const effectiveClientId = (clientIdDraft || settings.clientId).trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLogin(effectiveClientId);
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-72px)] max-w-md flex-col justify-center px-4 py-8">
      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none sm:p-8">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-lg shadow-indigo-500/30">
          <Radar className="h-9 w-9" />
        </div>

        <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Dein Social Radar
        </h2>
        <p className="mt-2 text-center text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          100 % serverlos verbunden mit deiner Google-Sheets-Datei{' '}
          <strong className="text-slate-800 dark:text-slate-200">„Social List“</strong>.
        </p>

        {authError && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
            {authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {!settings.clientId && (
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/30">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-300">
                <KeyRound className="h-3.5 w-3.5" />
                Einmalig: Google OAuth Client-ID
              </label>
              <input
                type="text"
                value={clientIdDraft}
                onChange={(e) => setClientIdDraft(e.target.value)}
                placeholder="...apps.googleusercontent.com"
                className="min-h-[44px] w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                Trage deine Web-Client-ID hier ein (wird auf dem Gerät gemerkt) oder hinterlege
                sie dauerhaft als GitHub Repository Variable <code>VITE_GOOGLE_CLIENT_ID</code>.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoggingIn || !effectiveClientId}
            className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            <span>
              {isLoggingIn ? 'Verbinde mit Google…' : 'Mit Google anmelden'}
            </span>
          </button>
        </form>

        <div className="mt-3">
          <button
            type="button"
            onClick={onEnterDemo}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Eye className="h-4 w-4 text-indigo-500" />
            <span>Vorschau im Demo-Modus öffnen</span>
          </button>
        </div>

        <div className="mt-6 flex items-start gap-2.5 rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
          <p className="leading-relaxed">
            <strong>100 % Privat:</strong> Kein eigener Backend-Server, keine Datenbank-Kopie.
            Dein Browser spricht per OAuth 2.0 direkt mit deinem privaten Google Sheet.
          </p>
        </div>
      </div>
    </main>
  );
}
