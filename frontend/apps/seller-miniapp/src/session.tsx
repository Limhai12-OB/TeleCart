import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, type SellerAppSessionGrant } from '@telecart/api-client';
import { hapticNotify, type TelegramWebApp } from '@telecart/telegram';
import { api, setAccessToken } from './api';
import { remember } from './stores/storeState';
import { SellerSessionContext, type SellerAppState } from './sessionContext';

/** React may run effects twice (StrictMode): one request per launch data and attempt. */
const inflight = new Map<string, Promise<SellerAppSessionGrant>>();
function start(initData: string, attempt: number) {
  const key = `${attempt}:${initData}`;
  let request = inflight.get(key);
  if (!request) {
    request = api.sellerApp.start(initData);
    inflight.set(key, request);
  }
  return request;
}

function failureState(e: unknown): SellerAppState {
  if (e instanceof ApiError && e.kind === 'network') return { status: 'failed' };
  if (e instanceof ApiError && e.code === 'ACCOUNT_LOCKED_DOWN') return { status: 'locked' };
  return { status: 'expired' };
}

export function SellerSessionProvider({
  initData,
  webApp = null,
  children,
}: {
  initData: string | null;
  webApp?: TelegramWebApp | null;
  children: ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SellerAppState>(
    initData ? { status: 'starting' } : { status: 'outside' },
  );
  const ticketRef = useRef<string | null>(null);

  const apply = useCallback(
    (grant: SellerAppSessionGrant) => {
      if (grant.state === 'SIGNED_IN' && grant.accessToken && grant.sellerId) {
        ticketRef.current = null;
        setAccessToken(grant.accessToken);
        setState({ status: 'signed-in', sellerId: grant.sellerId });
        hapticNotify(webApp, 'success');
      } else if (grant.state === 'NOT_LINKED' && grant.enrolmentTicket) {
        ticketRef.current = grant.enrolmentTicket;
        setAccessToken(null);
        setState({ status: 'not-linked', ticket: grant.enrolmentTicket });
      } else {
        setAccessToken(null);
        setState({ status: 'expired' });
      }
    },
    [webApp],
  );

  useEffect(() => {
    if (!initData) return undefined;
    let active = true;
    start(initData, attempt)
      .then((grant) => {
        if (active) apply(grant);
      })
      .catch((e: unknown) => {
        if (!active) return;
        setAccessToken(null);
        setState(failureState(e));
        hapticNotify(webApp, 'error');
      });
    return () => {
      active = false;
    };
  }, [initData, attempt, apply, webApp]);

  const register = useCallback(
    async (acceptedTermsVersion: string) => {
      const ticket = ticketRef.current;
      if (!ticket) return setState({ status: 'expired' });
      try {
        apply(await api.sellerApp.register(ticket, acceptedTermsVersion));
      } catch (e) {
        if (
          e instanceof ApiError &&
          (e.code === 'ENROLMENT_TICKET_INVALID' || e.code === 'TELEGRAM_ALREADY_LINKED')
        ) {
          ticketRef.current = null;
          setState({ status: 'expired' });
        }
        throw e;
      }
    },
    [apply],
  );

  const link = useCallback(
    async (username: string, password: string) => {
      const ticket = ticketRef.current;
      if (!ticket) return setState({ status: 'expired' });
      try {
        apply(await api.sellerApp.linkAccount(ticket, username, password));
      } catch (e) {
        if (e instanceof ApiError && e.code === 'ENROLMENT_TICKET_INVALID') {
          ticketRef.current = null;
          setState({ status: 'expired' });
        }
        throw e;
      }
    },
    [apply],
  );

  const signOut = useCallback(async () => {
    try {
      await api.sellerApp.signOut();
    } catch {
      // Signing out locally is enough when the session already ended on the server.
    }
    setAccessToken(null);
    remember(null); // the last opened store is forgotten on sign-out (AC-014B-07)
    setState({ status: 'signed-out' });
  }, []);

  const expire = useCallback(() => {
    setAccessToken(null);
    ticketRef.current = null;
    setState({ status: 'expired' });
  }, []);

  // Only a request that never reached the server is retried; the server refuses reused launch data.
  const retry = useCallback(() => {
    setState({ status: 'starting' });
    setAttempt((a) => a + 1);
  }, []);

  const value = useMemo(
    () => ({ state, webApp, register, link, signOut, expire, retry }),
    [state, webApp, register, link, signOut, expire, retry],
  );
  return <SellerSessionContext.Provider value={value}>{children}</SellerSessionContext.Provider>;
}
