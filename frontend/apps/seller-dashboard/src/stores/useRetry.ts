import { useCallback, useState } from 'react';

/** A counter for a load effect's dependencies and the "Try again" handler that clears the error. */
export function useRetry(setError: (error: unknown) => void) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, [setError]);
  return { attempt, retry };
}
