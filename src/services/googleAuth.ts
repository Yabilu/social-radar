const TOKEN_STORAGE_KEY = 'social_radar_oauth_session_v1';
const SCOPES = 'https://www.googleapis.com/auth/spreadsheets';

interface StoredSession {
  accessToken: string;
  expiresAt: number;
}

export function getValidStoredToken(): string | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed.accessToken && parsed.expiresAt > Date.now() + 60_000) {
      return parsed.accessToken;
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

export function saveTokenSession(accessToken: string, expiresInSeconds: number): void {
  const session: StoredSession = {
    accessToken,
    expiresAt: Date.now() + expiresInSeconds * 1000,
  };
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(session));
}

export function clearTokenSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function revokeGoogleToken(token: string | null): void {
  clearTokenSession();
  if (token && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(token);
    } catch {
      // Ignore revoke errors
    }
  }
}

export function requestGoogleAccessToken(
  clientId: string,
  promptMode: '' | 'select_account' | 'consent' = ''
): Promise<{ accessToken: string; expiresIn: number }> {
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(
        new Error(
          'Google Identity Services konnten nicht geladen werden. Bitte prüfe deine Internetverbindung oder Adblocker.'
        )
      );
      return;
    }

    const trimmedClientId = clientId.trim();
    if (!trimmedClientId) {
      reject(new Error('Bitte hinterlege zuerst deine Google OAuth Client-ID.'));
      return;
    }

    const tokenClient = oauth2.initTokenClient({
      client_id: trimmedClientId,
      scope: SCOPES,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Anmeldung fehlgeschlagen oder abgebrochen.'
            )
          );
          return;
        }
        const expiresIn = response.expires_in ?? 3599;
        saveTokenSession(response.access_token, expiresIn);
        resolve({ accessToken: response.access_token, expiresIn });
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Das Google-Anmeldefenster wurde geschlossen.'));
        } else if (err?.type === 'popup_failed_to_open') {
          reject(
            new Error('Pop-up blockiert. Bitte erlaube Pop-ups für diese Seite im Browser.')
          );
        } else {
          reject(new Error(err?.message || 'OAuth-Anmeldung fehlgeschlagen.'));
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: promptMode });
  });
}
