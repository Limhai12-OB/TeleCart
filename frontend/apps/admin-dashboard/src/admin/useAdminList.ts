import { useCallback, useEffect, useState } from 'react';
import { useAdminAuth } from '../auth/useAdminAuth';

type Page<T> = { items: T[]; nextCursor?: string | null };
type Result<T> = { load: () => Promise<Page<T>>; attempt: number; page?: Page<T>; error?: unknown };

/**
 * One administrator list. `load` must be stable (useCallback): a new `load` (other filter or search)
 * shows the loading state again and late answers to an older one are ignored. An ended session goes
 * to the sign-in gate; other errors are returned with a retry.
 */
export function useAdminList<T>(load: () => Promise<Page<T>>) {
  const { handleAuthError } = useAdminAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    let active = true;
    load()
      .then((page) => active && setResult({ load, attempt, page }))
      .catch((error: unknown) => {
        if (active && !handleAuthError(error)) setResult({ load, attempt, error });
      });
    return () => {
      active = false;
    };
  }, [load, attempt, handleAuthError]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  /** Refreshes the rows in place after a recorded decision (no loading state). */
  const reload = useCallback(async () => {
    // A failed refresh shows in the list; the decision before it was recorded all the same.
    const next: Partial<Result<T>> = await load().then(
      (page) => ({ page }),
      (error: unknown) => (handleAuthError(error) ? {} : { error }),
    );
    if (!next.page && !next.error) return;
    setResult((previous) =>
      previous?.load === load ? { load, attempt: previous.attempt, ...next } : previous,
    );
  }, [load, handleAuthError]);

  const current = result?.load === load && result.attempt === attempt ? result : null;
  return {
    items: current?.page?.items ?? null,
    hasMore: Boolean(current?.page?.nextCursor),
    error: current?.error,
    retry,
    reload,
  };
}
