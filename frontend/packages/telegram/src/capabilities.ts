import { supportsVersion, type TelegramWebApp } from './webapp';

/**
 * What the current client can do, by Bot API version and by the members that really exist. Use it
 * to choose the web fallback (for example an in-page back link when `backButton` is false). It
 * reports documented availability; it is not proof of behaviour on a device (OI-076).
 */
export interface TelegramCapabilities {
  readonly insideTelegram: boolean;
  readonly close: boolean;
  readonly backButton: boolean;
  readonly mainButton: boolean;
  readonly secondaryButton: boolean;
  readonly settingsButton: boolean;
  readonly haptics: boolean;
  readonly headerColor: boolean;
  readonly backgroundColor: boolean;
  readonly bottomBarColor: boolean;
  readonly viewport: boolean;
  readonly safeArea: boolean;
}

export function telegramCapabilities(webApp: TelegramWebApp | null): TelegramCapabilities {
  const since = (version: string, member: unknown) =>
    webApp !== null && member !== undefined && member !== null && supportsVersion(webApp, version);
  return {
    insideTelegram: webApp !== null,
    close: typeof webApp?.close === 'function',
    backButton: since('6.1', webApp?.BackButton),
    // Part of the first Mini App release, so there is no version to check.
    mainButton: Boolean(webApp?.MainButton),
    secondaryButton: since('7.10', webApp?.SecondaryButton),
    settingsButton: since('7.0', webApp?.SettingsButton),
    haptics: since('6.1', webApp?.HapticFeedback),
    headerColor: since('6.1', webApp?.setHeaderColor),
    backgroundColor: since('6.1', webApp?.setBackgroundColor),
    bottomBarColor: since('7.10', webApp?.setBottomBarColor),
    viewport: typeof webApp?.viewportStableHeight === 'number',
    safeArea: since('8.0', webApp?.safeAreaInset),
  };
}
