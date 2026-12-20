import { createContext, useContext } from 'react';
import type { AdminAuthState } from '@telecart/api-client';

/** `sign-out-unconfirmed`: the server did not confirm the end of the session, so it may still exist. */
export type AdminStatus =
  'loading' | 'unavailable' | 'anonymous' | 'mfa' | 'enrolment' | 'active' | 'sign-out-unconfirmed';

export interface AdminAuthContextValue {
  status: AdminStatus;
  state: AdminAuthState | null;
  /** Recovery codes returned once after enrolment, kept in memory only until acknowledged. */
  newRecoveryCodes: string[] | null;
  acknowledgeRecoveryCodes: () => void;
  apply: (state: AdminAuthState) => void;
  refresh: () => Promise<void>;
  handleAuthError: (error: unknown) => boolean;
  /** Ends in `anonymous`, or in `sign-out-unconfirmed` when the server did not confirm it. Never throws. */
  signOut: () => Promise<void>;
}

export const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function useAdminAuth(): AdminAuthContextValue {
  const value = useContext(AdminAuthContext);
  if (!value) throw new Error('useAdminAuth outside AdminAuthProvider');
  return value;
}
