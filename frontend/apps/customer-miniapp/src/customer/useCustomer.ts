import { createContext, useContext } from 'react';
import type { CustomerProfile } from '@telecart/api-client';
import type { TelegramWebApp } from '@telecart/telegram';

export type CustomerStatus = 'guest' | 'signing-in' | 'signed-in' | 'failed';

export interface CustomerContextValue {
  status: CustomerStatus;
  profile: CustomerProfile | null;
  errorCode: string | null;
  /** Retries sign-in after a network failure (a consumed payload is still refused by the server). */
  retry: () => void;
  webApp: TelegramWebApp | null;
}

export const CustomerContext = createContext<CustomerContextValue>({
  status: 'guest',
  profile: null,
  errorCode: null,
  retry: () => undefined,
  webApp: null,
});

export function useCustomer(): CustomerContextValue {
  return useContext(CustomerContext);
}
