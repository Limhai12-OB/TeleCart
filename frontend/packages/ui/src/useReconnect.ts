import { useEffect, useRef } from 'react';

/** Runs `onReconnect` when the browser reports its connection back (PAT-23: reads retry on their own). */
export function useReconnect(onReconnect: () => void) {
  const latest = useRef(onReconnect);
  useEffect(() => {
    latest.current = onReconnect;
  }, [onReconnect]);
  useEffect(() => {
    const online = () => latest.current();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, []);
}
