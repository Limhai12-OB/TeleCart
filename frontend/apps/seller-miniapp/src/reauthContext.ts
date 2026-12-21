import { createContext, useContext } from 'react';

export type Confirm = <R>(work: () => Promise<R>) => Promise<R>;

/** Runs a change and, when the server asks for it, confirms the password first (see ReauthProvider). */
export const ReauthContext = createContext<Confirm>((work) => work());

export function usePasswordConfirmation(): Confirm {
  return useContext(ReauthContext);
}
