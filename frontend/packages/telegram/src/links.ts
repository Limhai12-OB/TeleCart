import { attempt, type TelegramWebApp } from './webapp';

/**
 * Telegram links that TeleCart opens or shares (PROMPT-014B batches E and J). Only https://t.me
 * links to a bot, optionally with one start or startapp value, are accepted, so no page can be
 * steered to another destination (no open redirect).
 */
const BOT_LINK = /^https:\/\/t\.me\/[A-Za-z][A-Za-z0-9_]{3,31}(\?(start|startapp)=[A-Za-z0-9_-]{1,64})?$/;

export function isTelegramBotLink(url: string | null | undefined): url is string {
  return typeof url === 'string' && BOT_LINK.test(url);
}

/** Opens a bot link inside Telegram, or in a new tab outside it. False when the link is refused. */
export function openTelegramLink(webApp: TelegramWebApp | null, url: string): boolean {
  if (!isTelegramBotLink(url)) return false;
  const open = webApp?.openTelegramLink;
  if (open && attempt(() => open(url))) return true;
  return globalThis.open?.(url, '_blank', 'noopener,noreferrer') != null;
}

/**
 * Shares a bot link through Telegram's share sheet (choose a chat), or the system share sheet
 * outside Telegram. False when neither is available; the caller then offers copying.
 */
export async function shareTelegramLink(
  webApp: TelegramWebApp | null,
  url: string,
  text: string,
): Promise<boolean> {
  if (!isTelegramBotLink(url)) return false;
  const share = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  const open = webApp?.openTelegramLink;
  if (open && attempt(() => open(share))) return true;
  const nav = globalThis.navigator as Navigator | undefined;
  if (nav?.share) {
    try {
      await nav.share({ url, text });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/** Asks Telegram to confirm before closing while a form has unsaved changes. Returns the undo. */
export function bindClosingConfirmation(webApp: TelegramWebApp | null, enabled: boolean): () => void {
  if (!enabled || !webApp?.enableClosingConfirmation) return () => undefined;
  attempt(() => webApp.enableClosingConfirmation?.());
  return () => {
    attempt(() => webApp.disableClosingConfirmation?.());
  };
}
