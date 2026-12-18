import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, type SellerSessionState } from '@telecart/api-client';
import { api, setCsrfToken } from '../api';
import { forgetActiveStore } from '../stores/activeStore';

import { AuthContext, type AuthState, type AuthStatus } from './useAuth';

function statusOf(session: SellerSessionState): AuthStatus {
  switch (session.state) {
    case 'ACTIVE':
    case 'REAUTHENTICATED':
      return 'active';
    case 'LOCKED':
      return 'locked';
    default:
      return 'anonymous';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', session: null });

  const apply = useCallback((session: SellerSessionState) => {
    setCsrfToken(session.csrfToken);
    setState({ status: statusOf(session), session });
  }, []);

  const refresh = useCallback(async () => {
    try {
      apply(await api.seller.session());
    } catch {
      setState({ status: 'unavailable', session: null });
    }
  }, [apply]);

  const handleAuthError = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) return false;
      if (['SESSION_LOCKED', 'SESSION_EXPIRED', 'AUTHENTICATION_REQUIRED'].includes(error.code)) {
        void refresh();
        return true;
      }
      return false;
    },
    [refresh],
  );

  const signOut = useCallback(async () => {
    try {
      await api.seller.logout();
    } finally {
      // The remembered store belongs to this seller's session only (A6: no carry-over to the next sign-in).
      forgetActiveStore();
      await refresh();
    }
  }, [refresh]);

  useEffect(() => {
    const controller = new AbortController();
    api.seller
      .session({ signal: controller.signal })
      .then(apply)
      .catch((error: unknown) => {
        if (!(error instanceof ApiError && error.kind === 'aborted')) {
          setState({ status: 'unavailable', session: null });
        }
      });
    return () => controller.abort();
  }, [apply]);

  // Client-side timer is only a convenience: the server enforces the idle lock (RD-B03).
  const idleExpiresAt = state.status === 'active' ? state.session?.idleExpiresAt : undefined;
  useEffect(() => {
    if (!idleExpiresAt) return undefined;
    const delay = Math.max(1000, new Date(idleExpiresAt).getTime() - Date.now() + 1000);
    const timer = setTimeout(() => void refresh(), Math.min(delay, 2_147_000_000));
    return () => clearTimeout(timer);
  }, [idleExpiresAt, refresh]);

  const value = useMemo(
    () => ({ ...state, refresh, apply, handleAuthError, signOut }),
    [state, refresh, apply, handleAuthError, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
