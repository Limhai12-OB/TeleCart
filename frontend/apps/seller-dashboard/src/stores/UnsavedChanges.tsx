import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import { useTranslation } from '@telecart/i18n';
import { Button, Dialog } from '@telecart/ui';
import { isLeavingNow, UnsavedContext } from './unsaved';

/**
 * Asks before typed changes are lost: links, the store switcher and the browser's back button open
 * our dialog; closing or reloading the tab shows the browser's own question.
 * `isDirty` is read at the moment of leaving, so saving and then navigating never asks.
 * Signing out and the session lock are never held up: the lock replaces the whole screen without
 * navigating, and sign-out navigates inside `leaveNow`.
 */
export function UnsavedChanges({
  dirty,
  isDirty,
  text,
}: {
  dirty: boolean;
  isDirty: () => boolean;
  /** What would be lost; the default text is about a product. */
  text?: string;
}) {
  const { t } = useTranslation();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname !== nextLocation.pathname && !isLeavingNow() && isDirty(),
  );

  useEffect(() => {
    if (!dirty) return undefined;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [dirty]);

  if (blocker.state !== 'blocked') return null;
  return (
    <Dialog
      title={t('catalog.leaveTitle')}
      description={text ?? t('catalog.leaveText')}
      closeLabel={t('catalog.close')}
      onClose={() => blocker.reset()}
      footer={
        <>
          <Button onClick={() => blocker.reset()}>{t('catalog.stay')}</Button>
          <Button variant="secondary" onClick={() => blocker.proceed()}>
            {t('catalog.leave')}
          </Button>
        </>
      }
    >
      {null}
    </Dialog>
  );
}

/**
 * One question for all forms of a store page (the router supports one blocker at a time). Parts
 * report with `useUnsavedChanges` or `useFormGuard`; the product editor has its own question.
 */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const parts = useRef(new Set<string>());
  const [dirty, setDirty] = useState(false);
  const report = useCallback((part: string, unsaved: boolean) => {
    if (unsaved) parts.current.add(part);
    else parts.current.delete(part);
    setDirty(parts.current.size > 0);
  }, []);
  return (
    <UnsavedContext.Provider value={report}>
      {children}
      {/* Last, so that the question is above an open dialog with typed text. */}
      {dirty ? (
        <UnsavedChanges dirty isDirty={() => parts.current.size > 0} text={t('form.leaveText')} />
      ) : null}
    </UnsavedContext.Provider>
  );
}
