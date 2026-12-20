import { useCallback, useState } from 'react';
import { ApiError } from '@telecart/api-client';
import { useAdminAuth } from '../auth/useAdminAuth';

/** Administrator commands: busy flag, localized errors and the MFA step-up prompt (RD-J05, 5 minutes). */
export function useAdminAction() {
  const { handleAuthError } = useAdminAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<null | (() => Promise<void>)>(null);

  const run = useCallback(
    async (key: string, action: () => Promise<void>, success?: string) => {
      setBusy(key);
      setError(null);
      setNotice(null);
      // A new command replaces one that still waits for the authenticator code, so a later code can
      // never confirm a decision about another item.
      setPending(null);
      try {
        await action();
        if (success) setNotice(success);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'MFA_STEP_UP_REQUIRED') {
          setPending(() => async () => {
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
  return { busy, error, notice, run, pending, clearPending: () => setPending(null), setError };
}

export type AdminAction = ReturnType<typeof useAdminAction>;
