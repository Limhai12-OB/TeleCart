import { useCallback, useState } from 'react';
import { ApiError } from '@telecart/api-client';
import { useAuth } from '../auth/useAuth';

/** Runs seller commands with one busy flag, localized errors and the re-authentication prompt. */
export function useAction() {
  const { handleAuthError } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [retry, setRetry] = useState<null | (() => Promise<void>)>(null);

  const run = useCallback(
    async (key: string, action: () => Promise<void>, success?: string) => {
      setBusy(key);
      setError(null);
      setNotice(null);
      try {
        await action();
        if (success) setNotice(success);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'REAUTHENTICATION_REQUIRED') {
          setRetry(() => async () => {
            await action();
            if (success) setNotice(success);
          });
        } else if (!handleAuthError(e)) {
          setError(e);
        }
      } finally {
        setBusy(null);
      }
    },
    [handleAuthError],
  );

  return { busy, error, notice, run, retry, clearRetry: () => setRetry(null), setError, setNotice };
}

export type Action = ReturnType<typeof useAction>;

/** The localized text of a {km, en} value, falling back to the other language. */
export function localized(value: { km?: string; en?: string } | undefined | null, language: string) {
  if (!value) return '';
  const first = language === 'en' ? value.en : value.km;
  const second = language === 'en' ? value.km : value.en;
  return first?.trim() ? first : (second ?? '');
}
