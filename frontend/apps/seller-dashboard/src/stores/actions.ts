import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@telecart/api-client';
import { useFocusReturn } from '@telecart/ui';
import { useAuth } from '../auth/useAuth';

/** `isCurrent()` is false once another command started or the seller left the page. */
type Command = (isCurrent: () => boolean) => Promise<void>;
interface Options {
  success?: string;
  /** Names the command and its item in the password prompt, e.g. "Close store: Dara Shop". */
  label?: string;
}
/** A command the server refused until the seller enters the password again. */
export interface PendingCommand extends Options {
  key: string;
  command: Command;
}

/**
 * Runs seller commands with one busy flag, localized errors and the re-authentication prompt.
 * A password must only ever confirm the command that is shown. So only the newest command may
 * change the messages or ask for the password, a new command drops a waiting prompt, and screens
 * disable the other commands of the same hook while `running` (same rules as the administrator app).
 */
export function useAction() {
  const { handleAuthError } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingCommand | null>(null);
  const sequence = useRef(0);
  const waiting = useRef<PendingCommand | null>(null);

  const hold = useCallback((next: PendingCommand | null) => {
    waiting.current = next;
    setPending(next);
  }, []);

  // A password that is still being checked when the page closes confirms nothing.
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
        if (e instanceof ApiError && e.code === 'REAUTHENTICATION_REQUIRED') {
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

  const running = busy !== null;
  /** Forms are locked while sent or waiting for the password, so the values shown are the ones saved. */
  const locked = running || pending !== null;
  const keepFocus = useFocusReturn(locked);
  const run = useCallback(
    (key: string, command: Command, options?: Options) => {
      keepFocus();
      return send(key, command, options);
    },
    [keepFocus, send],
  );

  /** Sends the command whose prompt was answered, unless it was cancelled or replaced meanwhile. */
  const confirm = useCallback(
    (answered: PendingCommand) => {
      if (waiting.current !== answered) return;
      const { key, command, ...options } = answered;
      void send(key, command, options);
    },
    [send],
  );
  const cancel = useCallback(() => hold(null), [hold]);
  const clearError = useCallback(() => setError(null), []);

  return { busy, running, locked, error, notice, run, pending, confirm, cancel, clearError };
}

export type Action = ReturnType<typeof useAction>;

/** The localized text of a {km, en} value, falling back to the other language. */
export function localized(value: { km?: string; en?: string } | undefined | null, language: string) {
  if (!value) return '';
  const first = language === 'en' ? value.en : value.km;
  const second = language === 'en' ? value.km : value.en;
  return first?.trim() ? first : (second ?? '');
}
