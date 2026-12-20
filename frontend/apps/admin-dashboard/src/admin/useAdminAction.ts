import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@telecart/api-client';
import { useFocusReturn } from '@telecart/ui';
import { useAdminAuth } from '../auth/useAdminAuth';

/** `isCurrent()` is false once another command started or another item was opened. */
type Command = (isCurrent: () => boolean) => Promise<void>;
interface Options {
  success?: string;
  /** Names the decision and its item in the step-up prompt, e.g. "Restrict: sokha.crafts". */
  label?: string;
}
/** A decision the server refused until the administrator confirms with the authenticator (RD-J05). */
export interface PendingDecision extends Options {
  key: string;
  command: Command;
}

/** Key of commands that only open an item; every other key is a decision. */
export const OPEN = 'open';

/**
 * Administrator commands: busy flag, localized errors and the MFA step-up prompt (RD-J05, 5 minutes).
 * A code must only ever confirm the decision that is shown. So only the newest command may change the
 * page or ask for a code, opening another item drops what was waiting, and pages disable their
 * other commands while `deciding`.
 */
export function useAdminAction() {
  const { handleAuthError } = useAdminAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingDecision | null>(null);
  const sequence = useRef(0);
  const waiting = useRef<PendingDecision | null>(null);

  const hold = useCallback((decision: PendingDecision | null) => {
    waiting.current = decision;
    setPending(decision);
  }, []);

  // A code that is still being checked when the page closes confirms nothing.
  useEffect(
    () => () => {
      sequence.current += 1;
      waiting.current = null;
    },
    [],
  );

  const send = useCallback(
    async (key: string, command: Command, options: Options = {}) => {
      const mine = ++sequence.current;
      const isCurrent = () => sequence.current === mine;
      setBusy(key);
      setError(null);
      setNotice(null);
      hold(null);
      try {
        await command(isCurrent);
        if (isCurrent() && options.success) setNotice(options.success);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'MFA_STEP_UP_REQUIRED') {
          if (isCurrent()) hold({ key, command, ...options });
        } else if (!handleAuthError(e) && isCurrent()) {
          setError(e);
        }
      } finally {
        if (isCurrent()) setBusy(null);
      }
    },
    [handleAuthError, hold],
  );

  const deciding = busy !== null && busy !== OPEN;
  /** Reasons and amounts are locked while sent or waiting for the code: what is shown is recorded. */
  const locked = deciding || pending !== null;
  const keepFocus = useFocusReturn(locked);
  const run = useCallback(
    (key: string, command: Command, options?: Options) => {
      keepFocus();
      return send(key, command, options);
    },
    [keepFocus, send],
  );

  /** Sends the decision whose prompt was answered, unless it was dropped or replaced meanwhile. */
  const confirm = useCallback(
    (decision: PendingDecision) => {
      if (waiting.current !== decision) return;
      const { key, command, ...options } = decision;
      void send(key, command, options);
    },
    [send],
  );

  /** Another item was opened: forget the waiting decision, messages and late responses. */
  const reset = useCallback(() => {
    sequence.current += 1;
    hold(null);
    setBusy(null);
    setError(null);
    setNotice(null);
  }, [hold]);

  const cancel = useCallback(() => hold(null), [hold]);

  return { busy, deciding, locked, error, notice, run, pending, confirm, cancel, reset };
}

export type AdminAction = ReturnType<typeof useAdminAction>;
