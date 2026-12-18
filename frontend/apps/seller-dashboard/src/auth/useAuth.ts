import { createContext, useContext } from 'react';
import type { SellerSessionState } from '@telecart/api-client';

export type AuthStatus = 'loading' | 'anonymous' | 'locked' | 'active' | 'unavailable';

export interface AuthState {
  status: AuthStatus;
  session: SellerSessionState | null;
}

export interface AuthContextValue extends AuthState {
  /** Re-reads the server-side session state (never extends the idle window). */
  refresh: () => Promise<void>;
  /** Applies a session state returned by login, registration, unlock or re-authentication. */
  apply: (session: SellerSessionState) => void;
  /** Reacts to API errors: locked or ended sessions update the state. Returns true if handled. */
  handleAuthError: (error: unknown) => boolean;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth outside AuthProvider');
  return value;
}
