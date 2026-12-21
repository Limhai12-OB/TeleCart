import { bindClosingConfirmation, isTelegramBotLink, openTelegramLink, shareTelegramLink } from './links';

describe('Telegram links', () => {
  it('accepts only bot links with at most one start value', () => {
    expect(isTelegramBotLink('https://t.me/TeleCartSellerTestBot?startapp=my-shop')).toBe(true);
    expect(isTelegramBotLink('https://t.me/TeleCartBot?start=p_abc_DEF-1')).toBe(true);
    for (const bad of [
      'http://t.me/TeleCartBot',
      'https://t.me.evil.example/TeleCartBot',
      'https://evil.example/?u=https://t.me/TeleCartBot',
      'https://t.me/TeleCartBot?startapp=a&redirect=https://evil.example',
      'javascript:alert(1)',
      'https://t.me/share/url?url=https://evil.example',
      '',
      null,
    ]) {
      expect(isTelegramBotLink(bad)).toBe(false);
    }
  });

  it('opens bot links through Telegram and refuses others', () => {
    const openTelegram = vi.fn();
    expect(openTelegramLink({ openTelegramLink: openTelegram }, 'https://t.me/TeleCartBot?start=p_x')).toBe(
      true,
    );
    expect(openTelegram).toHaveBeenCalledWith('https://t.me/TeleCartBot?start=p_x');
    expect(openTelegramLink({ openTelegramLink: openTelegram }, 'https://evil.example')).toBe(false);
    expect(openTelegram).toHaveBeenCalledTimes(1);
  });

  it('shares through Telegram’s share sheet with the link encoded', async () => {
    const openTelegram = vi.fn();
    await expect(
      shareTelegramLink(
        { openTelegramLink: openTelegram },
        'https://t.me/TeleCartBot?startapp=my-shop',
        'My shop',
      ),
    ).resolves.toBe(true);
    expect(openTelegram).toHaveBeenCalledWith(
      'https://t.me/share/url?url=https%3A%2F%2Ft.me%2FTeleCartBot%3Fstartapp%3Dmy-shop&text=My%20shop',
    );
    await expect(shareTelegramLink(null, 'https://evil.example', 'x')).resolves.toBe(false);
  });

  it('enables closing confirmation only while asked and undoes it', () => {
    const enable = vi.fn();
    const disable = vi.fn();
    const undo = bindClosingConfirmation(
      { enableClosingConfirmation: enable, disableClosingConfirmation: disable },
      true,
    );
    expect(enable).toHaveBeenCalledTimes(1);
    undo();
    expect(disable).toHaveBeenCalledTimes(1);
    bindClosingConfirmation({ enableClosingConfirmation: enable }, false)();
    expect(enable).toHaveBeenCalledTimes(1);
  });
});
