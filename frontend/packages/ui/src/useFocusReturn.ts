import { useCallback, useEffect, useRef } from 'react';

/**
 * Gives keyboard focus back after a form was locked (R-2). Browsers drop the focus to the page when
 * the focused control becomes `disabled`, for example after Enter in a field. Call the returned
 * function just before locking; when `locked` ends, focus goes to the first refused field of the
 * form, or else to the control that had it. Focus that is somewhere else by then is never moved.
 */
export function useFocusReturn(locked: boolean): () => void {
  const origin = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (locked) return;
    const element = origin.current;
    origin.current = null;
    if (!element?.isConnected) return;
    const active = document.activeElement;
    if (active && active !== document.body && active !== element) return;
    const lost = active !== element;
    const invalid = lost
      ? element.closest('form')?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled)')
      : null;
    (invalid ?? element).focus();
  }, [locked]);

  return useCallback(() => {
    const active = document.activeElement;
    origin.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, []);
}
