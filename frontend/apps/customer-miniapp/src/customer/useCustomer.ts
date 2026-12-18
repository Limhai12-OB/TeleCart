import { createContext, useContext } from 'react';
import type { CustomerProfile } from '@telecart/api-client';

export type CustomerStatus = 'guest' | 'signing-in' | 'signed-in' | 'failed';

export interface CustomerContextValue {
  status: CustomerStatus;
  profile: CustomerProfile | null;
  errorCode: string | null;
}

export const CustomerContext = createContext<CustomerContextValue>({
  status: 'guest',
  profile: null,
  errorCode: null,
});

export function useCustomer(): CustomerContextValue {
  return useContext(CustomerContext);
}
