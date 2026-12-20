import { onTelegramEvents, type TelegramInsets, type TelegramWebApp } from './webapp';

export interface TelegramViewport {
  /** Visible height now; it changes while the sheet is dragged or the keyboard opens. */
  readonly height: number;
  /** Height without transient changes: use it for layout. */
  readonly stableHeight: number;
  readonly expanded: boolean;
  /** System bars plus Telegram's own controls, in CSS pixels. */
  readonly insets: Readonly<Required<TelegramInsets>>;
}

/**
 * Viewport and safe areas. In a browser the window height is used and the insets are 0 (CSS
 * `env(safe-area-inset-*)` applies there). For styling prefer the CSS tokens `--tc-safe-top` and
 * `--tc-safe-bottom`, which read the variables Telegram's script sets.
 */
export function readTelegramViewport(
  webApp: TelegramWebApp | null,
  win: Pick<Window, 'innerHeight'> = window,
): TelegramViewport {
  const inset = (side: keyof TelegramInsets) =>
    (webApp?.safeAreaInset?.[side] ?? 0) + (webApp?.contentSafeAreaInset?.[side] ?? 0);
  const height = webApp?.viewportHeight ?? win.innerHeight;
  return {
    height,
    stableHeight: webApp?.viewportStableHeight ?? height,
    expanded: webApp?.isExpanded ?? true,
    insets: { top: inset('top'), right: inset('right'), bottom: inset('bottom'), left: inset('left') },
  };
}

/** Reports viewport and safe-area changes (window resize in a browser). Returns cleanup. */
export function watchTelegramViewport(
  webApp: TelegramWebApp | null,
  onChange: (viewport: TelegramViewport) => void,
  win: Window = window,
): () => void {
  const report = () => onChange(readTelegramViewport(webApp, win));
  if (!webApp) {
    win.addEventListener('resize', report);
    return () => win.removeEventListener('resize', report);
  }
  return onTelegramEvents(webApp, ['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged'], report);
}
