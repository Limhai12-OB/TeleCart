import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from '@telecart/i18n';
import { ApiError } from '@telecart/api-client';
import { bindClosingConfirmation, hapticNotify } from '@telecart/telegram';
import { useSellerSession } from './sessionContext';

/** Problem codes with their own explanation in this app; anything else gets a generic message. */
const KNOWN_CODES = [
  'AUTHENTICATION_FAILED',
  'SELLER_ALREADY_LINKED',
  'TELEGRAM_ALREADY_LINKED',
  'TELEGRAM_IDENTITY_HAS_ACCOUNT',
  'RATE_LIMITED',
  'QUOTA_EXCEEDED',
  'SLUG_UNAVAILABLE',
  'SLUG_INVALID',
  'SLUG_RESERVED',
  'SELLER_RESTRICTED',
  'VERSION_CONFLICT',
  'PRECONDITION_REQUIRED',
  'INVALID_STATE_TRANSITION',
  'PASSWORD_NOT_SET',
  'PASSWORD_ALREADY_SET',
  'REGISTRATION_REFUSED',
  'TELEGRAM_SIGN_IN_REQUIRED',
  'NO_EMAIL_TO_CONFIRM',
  'CODE_INVALID',
  'VERIFICATION_INCOMPLETE',
  'PROVIDER_UNAVAILABLE',
  'PUBLICATION_REQUIREMENTS_UNMET',
  'POLICY_VERSION_CHANGED',
  'PLATFORM_POLICIES_UNAVAILABLE',
  'REAUTHENTICATION_REQUIRED',
  'REAUTHENTICATION_CANCELLED',
  'IDEMPOTENCY_KEY_IN_USE',
  // PROMPT-014C catalog and stock
  'CATEGORY_NOT_EMPTY',
  'ADJUSTMENT_BELOW_RESERVED',
  'MODERATION_HOLD',
  'SKU_DUPLICATE',
  'PRODUCT_HAS_HISTORY',
  'NOT_FOUND',
] as const;

/** A screen may explain a code in its own words (a product limit is not a store limit). */
export type CodeMessages = Partial<Record<string, string>>;

export function errorMessage(t: (key: string) => string, e: unknown, own: CodeMessages = {}): string {
  if (e instanceof ApiError) {
    if (e.kind === 'network') return t('errors.networkText');
    const mine = own[e.code];
    if (mine) return t(mine);
    if ((KNOWN_CODES as ReadonlyArray<string>).includes(e.code)) return t(`errors.${e.code}`);
    if (e.status === 422 && e.fieldErrors.length > 0) return t('errors.VALIDATION_FAILED');
  }
  return t('errors.genericText');
}

/** Field errors of a 422 answer, by field name, in the server's words (they are localized). */
export function fieldErrors(e: unknown): Record<string, string> {
  if (!(e instanceof ApiError)) return {};
  return Object.fromEntries(e.fieldErrors.map((f) => [f.field, f.message]));
}

/**
 * Loads with the seller's credential. A 401 ends the session (the app must be reopened). Answers of
 * an earlier key (another store, an older request) are ignored, so they never show under the
 * current one.
 */
export function useLoad<T>(load: (() => Promise<T>) | null, key: string) {
  const { expire } = useSellerSession();
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean }>({
    key,
    data: null,
    failed: false,
  });
  const [round, setRound] = useState(0);
  const loadRef = useRef(load);
  useLayoutEffect(() => {
    loadRef.current = load;
  });
  useEffect(() => {
    const run = loadRef.current;
    if (!run) return;
    let active = true;
    setState((s) => (s.key === key ? { ...s, failed: false } : { key, data: null, failed: false }));
    run()
      .then((data) => active && setState({ key, data, failed: false }))
      .catch((e: unknown) => {
        if (!active) return;
        if (e instanceof ApiError && e.status === 401) expire();
        else setState((s) => ({ key, data: s.key === key ? s.data : null, failed: true }));
      });
    return () => {
      active = false;
    };
  }, [key, round, expire]);
  const current = state.key === key;
  return {
    data: current ? state.data : null,
    failed: current && state.failed,
    reload: useCallback(() => setRound((r) => r + 1), []),
    replace: useCallback((data: T) => setState({ key, data, failed: false }), [key]),
  };
}

/**
 * One command at a time: a second tap while one runs does nothing (no duplicate submission). Field
 * errors and a general message are kept for the form; 401 ends the session.
 */
export function useAction() {
  const { t } = useTranslation();
  const { expire, webApp } = useSellerSession();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);
  const running = useRef(false);
  const run = useCallback(
    async <R>(
      name: string,
      work: () => Promise<R>,
      success?: string,
      own?: CodeMessages,
    ): Promise<R | undefined> => {
      if (running.current) return undefined;
      running.current = true;
      setBusy(name);
      setError(null);
      setFields({});
      setDone(null);
      try {
        const result = await work();
        if (success) setDone(success);
        hapticNotify(webApp, 'success');
        return result;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          expire();
          return undefined;
        }
        setFields(fieldErrors(e));
        setError(errorMessage(t, e, own));
        hapticNotify(webApp, 'error');
        throw e;
      } finally {
        running.current = false;
        setBusy(null);
      }
    },
    [t, expire, webApp],
  );
  return {
    busy,
    error,
    fields,
    done,
    running: busy !== null,
    run: useCallback(
      <R>(name: string, work: () => Promise<R>, success?: string, own?: CodeMessages) =>
        run(name, work, success, own).catch(() => undefined),
      [run],
    ),
    clear: useCallback(() => {
      setError(null);
      setDone(null);
      setFields({});
    }, []),
  };
}

/**
 * Unsaved changes: Telegram asks before closing, and the browser before leaving. Returns nothing; the
 * Back button of a form screen asks through confirmLeave.
 */
export function useUnsavedChanges(dirty: boolean) {
  const { webApp } = useSellerSession();
  useEffect(() => bindClosingConfirmation(webApp, dirty), [webApp, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    globalThis.addEventListener('beforeunload', warn);
    return () => globalThis.removeEventListener('beforeunload', warn);
  }, [dirty]);
}
