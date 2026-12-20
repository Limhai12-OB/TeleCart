import { telegramCapabilities } from './capabilities';
import { attempt, type TelegramImpact, type TelegramWebApp } from './webapp';

/** Haptic feedback for meaningful outcomes only (Bot API 6.1+); silently ignored elsewhere. */
export function hapticNotify(webApp: TelegramWebApp | null, type: 'error' | 'success' | 'warning') {
  if (!telegramCapabilities(webApp).haptics) return;
  attempt(() => webApp?.HapticFeedback?.notificationOccurred(type));
}

/** Light tap for a completed direct action (add, save). */
export function hapticImpact(webApp: TelegramWebApp | null, style: TelegramImpact = 'light') {
  if (!telegramCapabilities(webApp).haptics) return;
  attempt(() => webApp?.HapticFeedback?.impactOccurred?.(style));
}

/** A changed choice in a list or segmented control. */
export function hapticSelection(webApp: TelegramWebApp | null) {
  if (!telegramCapabilities(webApp).haptics) return;
  attempt(() => webApp?.HapticFeedback?.selectionChanged());
}
