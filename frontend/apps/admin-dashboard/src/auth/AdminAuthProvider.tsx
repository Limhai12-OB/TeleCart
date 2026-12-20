import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, type AdminAuthState } from '@telecart/api-client';
import { api, setCsrfToken } from '../api';
import { AdminAuthContext, type AdminStatus } from './useAdminAuth';

function statusOf(state: AdminAuthState): AdminStatus {
  switch (state.state) {
    case 'ACTIVE':
      return 'active';
    case 'MFA_REQUIRED':
      return 'mfa';
    case 'MFA_ENROLMENT_REQUIRED':
      return 'enrolment';
    default:
      return 'anonymous';
  }
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AdminStatus>('loading');
  const [state, setState] = useState<AdminAuthState | null>(null);
  const [newRecoveryCodes, setNewRecoveryCodes] = useState<string[] | null>(null);

  const apply = useCallback((next: AdminAuthState) => {
    setCsrfToken(next.csrfToken);
    if (next.recoveryCodes?.length) setNewRecoveryCodes(next.recoveryCodes);
    setState(next);
    setStatus(statusOf(next));
  }, []);

  const refresh = useCallback(async () => {
    try {
      apply(await api.admin.session());
    } catch {
      setStatus('unavailable');
    }
  }, [apply]);

  const handleAuthError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        void refresh();
        return true;
      }
      return false;
    },
    [refresh],
  );

  const signOut = useCallback(async () => {
    setNewRecoveryCodes(null);
    try {
      await api.admin.logout();
    } catch (error) {
      // Only the server knows whether the session ended: its answer may have been lost on the way.
      const next = await api.admin.session().catch(() => null);
      const ended = next ? statusOf(next) === 'anonymous' : error instanceof ApiError && error.status === 401;
      if (!ended) {
        // A retry needs the current CSRF token.
        if (next) setCsrfToken(next.csrfToken);
        setState(null);
        setStatus('sign-out-unconfirmed');
        return;
      }
    }
    await refresh();
  }, [refresh]);

  useEffect(() => {
    const controller = new AbortController();
    api.admin
      .session({ signal: controller.signal })
      .then(apply)
      .catch((error: unknown) => {
        if (!(error instanceof ApiError && error.kind === 'aborted')) setStatus('unavailable');
      });
    return () => controller.abort();
  }, [apply]);

  const value = useMemo(
    () => ({
      status,
      state,
      newRecoveryCodes,
      acknowledgeRecoveryCodes: () => setNewRecoveryCodes(null),
      apply,
      refresh,
      handleAuthError,
      signOut,
    }),
    [status, state, newRecoveryCodes, apply, refresh, handleAuthError, signOut],
  );
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}
