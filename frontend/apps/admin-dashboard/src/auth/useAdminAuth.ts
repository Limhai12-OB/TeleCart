import { createContext, useContext } from 'react';
import type { AdminAuthState } from '@telecart/api-client';

export type AdminStatus = 'loading' | 'unavailable' | 'anonymous' | 'mfa' | 'enrolment' | 'active';

export interface AdminAuthContextValue {
  status: AdminStatus;
  state: AdminAuthState | null;
  /** Recovery codes returned once after enrolment, kept in memory only until acknowledged. */
  newRecoveryCodes: string[] | null;
  acknowledgeRecoveryCodes: () => void;
  apply: (state: AdminAuthState) => void;
  refresh: () => Promise<void>;
  handleAuthError: (error: unknown) => boolean;
  signOut: () => Promise<void>;
}

export const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function useAdminAuth(): AdminAuthContextValue {
  const value = useContext(AdminAuthContext);
  if (!value) throw new Error('useAdminAuth outside AdminAuthProvider');
  return value;
}
