import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, type CustomerProfile, type CustomerSession } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { hapticNotify, type TelegramWebApp } from '@telecart/telegram';
import { api, setAccessToken } from '../api';
import { CustomerContext, type CustomerStatus } from './useCustomer';

/**
 * One sign-in request per payload and attempt. React may mount effects twice (StrictMode); a
 * second POST of the same initData would be refused as a replay, so concurrent mounts share
 * the request. The raw payload is never logged.
 */
const inflight = new Map<string, Promise<CustomerSession>>();
function signIn(initData: string, startParam: string | null, attempt: number) {
  const key = `${attempt}:${initData}`;
  let request = inflight.get(key);
  if (!request) {
    request = api.customer.createSession(initData, startParam ?? undefined);
    inflight.set(key, request);
  }
  return request;
}

/**
 * Signs the customer in with the raw Telegram initData (validated by the server). Outside
 * Telegram, or when validation fails, the customer continues as a guest.
 */
export function CustomerProvider({
  initData,
  startParam,
  webApp = null,
  children,
}: {
  initData: string | null;
  startParam: string | null;
  webApp?: TelegramWebApp | null;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<CustomerStatus>(initData ? 'signing-in' : 'guest');
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  useEffect(() => {
    if (!initData) return undefined;
    let active = true;
    signIn(initData, startParam, attempt)
      .then((session) => {
        if (!active) return;
        setAccessToken(session.accessToken);
        setProfile(session.customer);
        setStatus('signed-in');
        hapticNotify(webApp, 'success');
      })
      .catch((e: unknown) => {
        if (!active) return;
        setAccessToken(null);
        setErrorCode(e instanceof ApiError ? (e.kind === 'network' ? 'NETWORK' : e.code) : 'GENERIC');
        setStatus('failed');
        hapticNotify(webApp, 'error');
      });
    return () => {
      active = false;
    };
  }, [initData, startParam, attempt, webApp]);

  const retry = useCallback(() => {
    setStatus('signing-in');
    setErrorCode(null);
    setAttempt((a) => a + 1);
  }, []);

  // Saves the language chosen in the Mini App as the customer's preference.
  useEffect(() => {
    if (status !== 'signed-in') return undefined;
    const onChange = (language: string) => {
      if (language !== 'km' && language !== 'en') return;
      api.customer
        .updatePreferences(language)
        .then(setProfile)
        .catch((e: unknown) => {
          if (e instanceof ApiError && e.status === 401) {
            setAccessToken(null);
            setErrorCode('SESSION_EXPIRED');
            setStatus('failed');
          }
        });
    };
    i18n.on('languageChanged', onChange);
    return () => i18n.off('languageChanged', onChange);
  }, [status, i18n]);

  const value = useMemo(
    () => ({ status, profile, errorCode, retry, webApp }),
    [status, profile, errorCode, retry, webApp],
  );
  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}
