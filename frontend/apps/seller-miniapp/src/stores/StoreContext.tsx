import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api';
import { useLoad } from '../lib';
import { chooseStore, remember, remembered, StoreContext, type StoreState } from './storeState';

export function StoreProvider({ children }: { children: ReactNode }) {
  const list = useLoad(() => api.seller.stores(), 'stores');
  const quota = useLoad(() => api.seller.quotas(), 'quota');
  const [preferred, setPreferred] = useState<string | null>(remembered);
  const stores = list.data?.items ?? null;
  const current = stores ? chooseStore(stores, preferred) : undefined;
  const select = useCallback((storeId: string) => {
    setPreferred(storeId);
    remember(storeId);
  }, []);
  const reloadList = list.reload;
  const reloadQuota = quota.reload;
  const reload = useCallback(() => {
    reloadList();
    reloadQuota();
  }, [reloadList, reloadQuota]);
  const counter = quota.data?.stores;
  const value = useMemo<StoreState>(
    () => ({
      stores,
      quota: quota.data,
      failed: list.failed,
      current,
      select,
      reload,
      canCreate: counter ? counter.counted < counter.limit : false,
    }),
    [stores, quota.data, list.failed, current, select, reload, counter],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
