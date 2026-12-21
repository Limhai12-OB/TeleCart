import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext } from '@playwright/test';

/** Base URLs of the three apps (ports configurable, see playwright.config.ts). */
export const URLS = {
  customer: `http://127.0.0.1:${process.env.TELECART_E2E_CUSTOMER_PORT ?? 3000}`,
  seller: `http://127.0.0.1:${process.env.TELECART_E2E_SELLER_PORT ?? 3001}`,
  admin: `http://127.0.0.1:${process.env.TELECART_E2E_ADMIN_PORT ?? 3002}`,
  sellerApp: `http://127.0.0.1:${process.env.TELECART_E2E_SELLER_APP_PORT ?? 3003}`,
};

/** The size class of a project: `mobile` and the opt-in `*-phone` projects are phones. */
export function sizeClass(project: string): 'mobile' | 'desktop' {
  return project === 'mobile' || project.endsWith('-phone') ? 'mobile' : 'desktop';
}

export const MAILPIT = process.env.TELECART_E2E_MAILPIT_URL ?? 'http://127.0.0.1:8025';
export const STRONG_PASSWORD = 'lantern orbit cashew 2026';

export function uniqueName(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`.slice(0, 32);
}

/** Waits for an email to arrive in Mailpit and returns the first link in its text body. */
export async function linkFromMail(request: APIRequestContext, to: string, subject: string): Promise<URL> {
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const r = await request.get(
          `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}" subject:"${subject}"`)}`,
        );
        const body = (await r.json()) as { messages: { ID: string }[] };
        id = body.messages[0]?.ID;
        return id;
      },
      { timeout: 30_000, message: `email "${subject}" to ${to}` },
    )
    .toBeTruthy();
  const message = (await (await request.get(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string };
  const match = /https?:\/\/\S+#token=[A-Za-z0-9_-]+/.exec(message.Text);
  if (!match) throw new Error('no link in email');
  return new URL(match[0]);
}

/** RFC 6238 TOTP (SHA-1, 6 digits, 30 s) computed independently of the backend. */
export function totp(base32Secret: string, at = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = base32Secret.replace(/[\s=]/g, '').toUpperCase();
  let bits = '';
  for (const c of clean) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)?.map((b) => parseInt(b, 2)) ?? []);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const hmac = createHmac('sha1', key).update(counter).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0xf;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, '0');
}

/**
 * Signs Mini App initData exactly as Telegram does (core.telegram.org/bots/webapps), with the
 * SYNTHETIC local bot token. The backend validates it through its normal path.
 */
export function signInitData(
  userId: number,
  firstName: string,
  authDate = Math.floor(Date.now() / 1000),
): string {
  const token = process.env.TELECART_TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('TELECART_TELEGRAM_BOT_TOKEN (synthetic) is required for Telegram e2e tests');
  const fields: Record<string, string> = {
    auth_date: String(authDate),
    query_id: `AAH${Date.now().toString(16)}`,
    user: JSON.stringify({ id: userId, first_name: firstName, language_code: 'en' }),
  };
  const dataCheck = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = createHmac('sha256', secret).update(dataCheck).digest('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}
