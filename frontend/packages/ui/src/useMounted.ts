import { useEffect, useRef } from 'react';

/** `current` is false once the component left the page: its late answers must then be ignored. */
export function useMounted() {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}
