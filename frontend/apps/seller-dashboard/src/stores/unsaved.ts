import { createContext, useCallback, useContext, useEffect, useId, useState } from 'react';

let leavingNow = false;

/** True only while {@link leaveNow} navigates. */
export const isLeavingNow = () => leavingNow;

/**
 * A navigation that unsaved changes never hold up (after signing out). The permission ends with
 * the navigation; nothing is kept in the browser history, so a later Back is asked about again.
 */
export async function leaveNow(navigate: () => void | Promise<void>) {
  leavingNow = true;
  try {
    await navigate();
  } finally {
    leavingNow = false;
  }
}

/** Tells the page's guard whether one part of the page has unsaved typing. */
export type ReportUnsaved = (part: string, unsaved: boolean) => void;
export const UnsavedContext = createContext<ReportUnsaved>(() => undefined);

/** Registers one part of a store page with the question asked before typed changes are lost. */
export function useUnsavedChanges(unsaved: boolean) {
  const part = useId();
  const report = useContext(UnsavedContext);
  useEffect(() => {
    report(part, unsaved);
    return () => report(part, false);
  }, [report, part, unsaved]);
}

/** The same text for the same content: empty text equals no text, whatever was typed first. */
function snapshot(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v === '') return undefined;
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return v;
    return Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)));
  });
}

/**
 * Guards a form: it is unsaved while `values` differ from the last loaded or saved values.
 * Call the returned function with the values after loading and after each successful save.
 */
export function useFormGuard(values: unknown) {
  const current = snapshot(values);
  const [saved, setSaved] = useState(current);
  useUnsavedChanges(current !== saved);
  return useCallback((v: unknown) => setSaved(snapshot(v)), []);
}
