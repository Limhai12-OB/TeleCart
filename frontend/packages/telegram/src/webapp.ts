/**
 * Typed, optional view of `window.Telegram.WebApp`. Every member is optional because older clients
 * lack many of them; callers go through the version-checked helpers of this package.
 */
export interface TelegramBackButton {
  show: () => void;
  hide: () => void;
  onClick: (handler: () => void) => void;
  offClick: (handler: () => void) => void;
}

/** Settings item of Telegram's context menu (Bot API 7.0+): the same four members as BackButton. */
export type TelegramSettingsButton = TelegramBackButton;

export interface TelegramBottomButtonParams {
  text?: string;
  color?: string;
  text_color?: string;
  has_shine_effect?: boolean;
  position?: 'left' | 'right' | 'top' | 'bottom';
  is_active?: boolean;
  is_visible?: boolean;
}

/** MainButton, and SecondaryButton (Bot API 7.10+). */
export interface TelegramBottomButton {
  setParams: (params: TelegramBottomButtonParams) => void;
  show: () => void;
  hide: () => void;
  onClick: (handler: () => void) => void;
  offClick: (handler: () => void) => void;
  showProgress?: (leaveActive?: boolean) => void;
  hideProgress?: () => void;
}

export interface TelegramInsets {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export type TelegramImpact = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft';

export interface TelegramWebApp {
  initData?: string;
  version?: string;
  platform?: string;
  colorScheme?: 'light' | 'dark';
  isExpanded?: boolean;
  viewportHeight?: number;
  viewportStableHeight?: number;
  safeAreaInset?: TelegramInsets;
  contentSafeAreaInset?: TelegramInsets;
  themeParams?: Record<string, string | undefined>;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string) => void;
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  onEvent?: (event: string, handler: (...args: unknown[]) => void) => void;
  offEvent?: (event: string, handler: (...args: unknown[]) => void) => void;
  BackButton?: TelegramBackButton;
  MainButton?: TelegramBottomButton;
  SecondaryButton?: TelegramBottomButton;
  SettingsButton?: TelegramSettingsButton;
  HapticFeedback?: {
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
    impactOccurred?: (style: TelegramImpact) => void;
  };
}

/** Feature detection by Bot API version (isVersionAtLeast exists from 6.1). */
export function supportsVersion(webApp: TelegramWebApp, version: string): boolean {
  try {
    return typeof webApp.isVersionAtLeast === 'function' && webApp.isVersionAtLeast(version);
  } catch {
    return false;
  }
}

/** Calls into Telegram's script; a client that rejects the call keeps its own default. */
export function attempt(call: () => void): boolean {
  try {
    call();
    return true;
  } catch {
    return false;
  }
}

/** Subscribes to one or more Telegram events. Returns an idempotent cleanup. */
export function onTelegramEvents(
  webApp: TelegramWebApp | null,
  events: readonly string[],
  handler: (...args: unknown[]) => void,
): () => void {
  if (!webApp?.onEvent) return () => undefined;
  for (const event of events) attempt(() => webApp.onEvent?.(event, handler));
  return () => {
    for (const event of events) attempt(() => webApp.offEvent?.(event, handler));
  };
}
