import { telegramCapabilities } from './capabilities';
import {
  attempt,
  type TelegramBottomButton,
  type TelegramBottomButtonParams,
  type TelegramWebApp,
} from './webapp';

type NativeButton = {
  show: () => void;
  hide: () => void;
  onClick: (handler: () => void) => void;
  offClick: (handler: () => void) => void;
};

/**
 * The binding that currently owns each native button. Telegram adds every onClick handler to a
 * list, so a missed offClick would run an action twice. A new binding replaces the previous one,
 * and the cleanup of a replaced binding does nothing (it must not hide the new owner's button).
 */
const owners = new WeakMap<NativeButton, { handler: () => void }>();

function bind(button: NativeButton, onClick: () => void, onRelease?: () => void): () => void {
  const previous = owners.get(button);
  if (previous) attempt(() => button.offClick(previous.handler));
  const binding = { handler: onClick };
  owners.set(button, binding);
  attempt(() => button.onClick(onClick));
  attempt(() => button.show());
  return () => {
    if (owners.get(button) !== binding) return;
    owners.delete(button);
    attempt(() => button.offClick(onClick));
    onRelease?.();
    attempt(() => button.hide());
  };
}

/** Hides a button that must not show on this screen and drops a handler that was left behind. */
function clear(button: NativeButton) {
  const previous = owners.get(button);
  if (previous) attempt(() => button.offClick(previous.handler));
  owners.delete(button);
  attempt(() => button.hide());
}

/** Shows Telegram's native back button while `onBack` is set (Bot API 6.1+). Returns cleanup. */
export function bindBackButton(webApp: TelegramWebApp | null, onBack: (() => void) | null): () => void {
  const button = telegramCapabilities(webApp).backButton ? webApp?.BackButton : undefined;
  if (!button) return () => undefined;
  if (onBack) return bind(button, onBack);
  clear(button);
  return () => undefined;
}

/** Shows "Settings" in Telegram's context menu while `onOpen` is set (Bot API 7.0+). Returns cleanup. */
export function bindSettingsButton(webApp: TelegramWebApp | null, onOpen: (() => void) | null): () => void {
  const button = telegramCapabilities(webApp).settingsButton ? webApp?.SettingsButton : undefined;
  if (!button) return () => undefined;
  if (onOpen) return bind(button, onOpen);
  clear(button);
  return () => undefined;
}

export interface BottomButtonOptions {
  /** Already translated label. */
  text: string;
  onClick: () => void;
  /** Default true. When false, say why on the page: the native button cannot. */
  enabled?: boolean;
  /** Shows Telegram's progress indicator and ignores taps until the work is done. */
  loading?: boolean;
  /** `#rrggbb`; the button keeps Telegram's colour when omitted or malformed. */
  color?: string;
  textColor?: string;
}

const HEX = /^#[0-9a-f]{6}$/i;

function bindBottomButton(
  button: TelegramBottomButton | undefined,
  options: BottomButtonOptions | null,
  extra: TelegramBottomButtonParams = {},
): () => void {
  if (!button) return () => undefined;
  if (!options) {
    attempt(() => button.hideProgress?.());
    clear(button);
    return () => undefined;
  }
  const { text, onClick, enabled = true, loading = false, color, textColor } = options;
  const params: TelegramBottomButtonParams = { ...extra, text, is_active: enabled && !loading };
  if (color && HEX.test(color)) params.color = color;
  if (textColor && HEX.test(textColor)) params.text_color = textColor;
  attempt(() => button.setParams(params));
  attempt(() => (loading ? button.showProgress?.(false) : button.hideProgress?.()));
  // Taps that arrive while the button is disabled or busy are ignored, whatever the client does.
  const guarded = () => {
    if (enabled && !loading) onClick();
  };
  return bind(button, guarded, () => attempt(() => button.hideProgress?.()));
}

/**
 * Binds Telegram's native bottom (main) button to the action of a task screen; null hides it.
 * Returns cleanup. DD-07: do not use it on tab home screens and never repeat an action that is also
 * on the page. When `telegramCapabilities().mainButton` is false, render an in-page button instead.
 */
export function bindMainButton(
  webApp: TelegramWebApp | null,
  options: BottomButtonOptions | null,
): () => void {
  return bindBottomButton(webApp?.MainButton, options);
}

/** The alternative beside the main action, for example "Save as draft" (Bot API 7.10+). DD-07 applies. */
export function bindSecondaryButton(
  webApp: TelegramWebApp | null,
  options: (BottomButtonOptions & { position?: TelegramBottomButtonParams['position'] }) | null,
): () => void {
  const button = telegramCapabilities(webApp).secondaryButton ? webApp?.SecondaryButton : undefined;
  return bindBottomButton(button, options, options?.position ? { position: options.position } : {});
}
