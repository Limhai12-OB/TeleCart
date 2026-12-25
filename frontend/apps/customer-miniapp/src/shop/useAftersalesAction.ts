import { useRef, useState } from 'react';
import { ApiError, type CustomerOrder } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { hapticNotify } from '@telecart/telegram';
import { useCustomer } from '../customer/useCustomer';

/** Answers that mean the order moved on: explained, and the current order is loaded again. */
const RELOAD = new Set([
  'INVALID_STATE_TRANSITION',
  'CANCELLATION_NOT_ALLOWED_AFTER_HANDOVER',
  'CANCELLATION_REQUEST_EXISTS',
  'RETURN_REQUEST_EXISTS',
  'RETURN_NOT_ELIGIBLE',
  // PROMPT-017.1: the proposal lapsed or was already answered.
  'PROPOSAL_EXPIRED',
  'PROPOSAL_NOT_OPEN',
]);
const KNOWN = new Set([
  ...RELOAD,
  'RETURN_QUANTITY_EXCEEDED',
  'REPLACEMENT_UNAVAILABLE',
  'VALIDATION_FAILED',
  'RATE_LIMITED',
]);

/** One action at a time; one Idempotency-Key per attempt, reused when the same input is sent again after no answer. */
export function useAftersalesAction(
  onUpdated: (order: CustomerOrder, message: string) => void,
  onStale: (message: string) => void,
) {
  const { t } = useTranslation();
  const { webApp } = useCustomer();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const running = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);

  const run = async (
    fingerprint: string,
    call: (key: string) => Promise<CustomerOrder>,
    success: string,
  ): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setProblem(null);
    if (!attempt.current || attempt.current.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    try {
      const updated = await call(attempt.current.key);
      attempt.current = null;
      hapticNotify(webApp, 'success');
      onUpdated(updated, success);
      return true;
    } catch (e) {
      hapticNotify(webApp, 'error');
      const uncertain = !(e instanceof ApiError) || e.kind !== 'problem' || (e.status ?? 0) >= 500;
      if (uncertain) {
        setProblem(t('order017.problem.NETWORK'));
        return false;
      }
      attempt.current = null;
      const err = e as ApiError;
      const code =
        err.status === 401 ? 'AUTHENTICATION_REQUIRED' : KNOWN.has(err.code) ? err.code : 'GENERIC';
      if (RELOAD.has(code)) {
        onStale(t(`order017.problem.${code}`));
        return false;
      }
      setProblem(t(`order017.problem.${code}`));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, problem, run, clear: () => setProblem(null) };
}
