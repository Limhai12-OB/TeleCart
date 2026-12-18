import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, type CustomerProfile } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { api, setAccessToken } from '../api';
import { CustomerContext, type CustomerStatus } from './useCustomer';

/**
 * Signs the customer in with the raw Telegram initData (validated by the server). Outside
 * Telegram, or when validation fails, the customer continues as a guest.
 */
export function CustomerProvider({
  initData,
  startParam,
  children,
}: {
  initData: string | null;
  startParam: string | null;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  const [status, setStatus] = useState<CustomerStatus>(initData ? 'signing-in' : 'guest');
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  useEffect(() => {
    if (!initData) return undefined;
    let active = true;
    api.customer
      .createSession(initData, startParam ?? undefined)
      .then((session) => {
        if (!active) return;
        setAccessToken(session.accessToken);
        setProfile(session.customer);
        setStatus('signed-in');
      })
      .catch((e: unknown) => {
        if (!active) return;
        setAccessToken(null);
        setErrorCode(e instanceof ApiError ? e.code : 'GENERIC');
        setStatus('failed');
      });
    return () => {
      active = false;
    };
  }, [initData, startParam]);

  // Saves the language chosen in the Mini App as the customer's preference.
  useEffect(() => {
    if (status !== 'signed-in') return undefined;
    const onChange = (language: string) => {
      if (language !== 'km' && language !== 'en') return;
      api.customer
        .updatePreferences(language)
        .then(setProfile)
        .catch(() => undefined);
    };
    i18n.on('languageChanged', onChange);
    return () => i18n.off('languageChanged', onChange);
  }, [status, i18n]);

  return (
    <CustomerContext.Provider value={{ status, profile, errorCode }}>{children}</CustomerContext.Provider>
  );
}
