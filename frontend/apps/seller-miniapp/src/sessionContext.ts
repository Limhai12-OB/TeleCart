import { createContext, useContext } from 'react';
import type { TelegramWebApp } from '@telecart/telegram';

/**
 * Seller app session states (PROMPT-014A batch C; owner decisions Q1-Q3).
 * - outside: opened in a browser without Telegram launch data; nothing is sent to the server.
 * - starting: the launch data is being checked by the server.
 * - not-linked: the Telegram account has no seller sign-in yet; a single-use ticket allows creating
 *   an account or connecting an existing one.
 * - signed-in: the in-memory credential is set.
 * - expired: the session or ticket ended, or the launch data was already used. Only reopening the
 *   app from Telegram helps: launch data is accepted once and is never resent.
 * - locked, failed: the account is locked, or the request did not reach the server.
 * - signed-out: the seller signed out.
 */
export type SellerAppState =
  | { status: 'outside' }
  | { status: 'starting' }
  | { status: 'not-linked'; ticket: string }
  | { status: 'signed-in'; sellerId: string }
  | { status: 'expired' }
  | { status: 'locked' }
  | { status: 'failed' }
  | { status: 'signed-out' };

export interface SellerSessionValue {
  state: SellerAppState;
  webApp: TelegramWebApp | null;
  /** Creates a seller account from the ticket; the caller has shown and checked the terms. */
  register: (acceptedTermsVersion: string) => Promise<void>;
  /** Connects an existing account with its password; throws the server's error for the form. */
  link: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Call when any request answers 401: the credential is gone, the app must be reopened. */
  expire: () => void;
  retry: () => void;
}

export const SellerSessionContext = createContext<SellerSessionValue | null>(null);

export function useSellerSession(): SellerSessionValue {
  const value = useContext(SellerSessionContext);
  if (!value) throw new Error('useSellerSession outside SellerSessionProvider');
  return value;
}
