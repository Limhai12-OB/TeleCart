// Seeds the isolated Seller Mini App test environment (scripts/seller-test.sh seed, PROMPT-014A.1).
// Creates one synthetic website seller (username, generated password, synthetic email), confirms the
// recovery email through the isolated Mailpit and creates a draft store, all through the real API.
// The credentials go to a git-ignored file (mode 600) and are never printed. Nothing real is used.
import { writeFileSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";

const API = process.env.SELLER_TEST_API;
const MAILPIT = process.env.SELLER_TEST_MAILPIT;
const OUT = process.env.SELLER_TEST_OUT;
if (!API || !MAILPIT || !OUT || !/^http:\/\/127\.0\.0\.1:\d+/.test(API)) {
  throw new Error("Run through scripts/seller-test.sh seed");
}

const cookies = new Map();
let csrf = "";

async function call(method, path, body, headers = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(csrf && method !== "GET" ? { "X-CSRF-Token": csrf } : {}),
      ...(cookies.size
        ? { Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; ") }
        : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  for (const line of response.headers.getSetCookie()) {
    const [pair] = line.split(";");
    const index = pair.indexOf("=");
    cookies.set(pair.slice(0, index), pair.slice(index + 1));
  }
  const text = await response.text();
  if (!response.ok)
    throw new Error(
      `${method} ${path} → ${response.status}: ${text.slice(0, 200)}`,
    );
  const json = text ? JSON.parse(text) : {};
  if (typeof json.csrfToken === "string") csrf = json.csrfToken;
  return json;
}

async function verificationToken(email) {
  for (let i = 0; i < 30; i += 1) {
    const search = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
    );
    const id = (await search.json()).messages?.[0]?.ID;
    if (id) {
      const message = await (
        await fetch(`${MAILPIT}/api/v1/message/${id}`)
      ).json();
      const match = /#token=([A-Za-z0-9_-]+)/.exec(message.Text);
      if (match) return match[1];
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("verification email did not arrive in the isolated Mailpit");
}

const suffix = randomBytes(3).toString("hex");
const username = `synthetic_seller_${suffix}`;
const email = `${username}@example.test`;
// Synthetic random password (at least 15 characters, the password policy minimum).
const password = `synthetic-${randomBytes(12).toString("base64url")}`;

await call("GET", "/seller/auth/session");
await call("POST", "/seller/registrations", {
  username,
  password,
  recoveryEmail: email,
  acceptedTermsVersion: "provisional-2026-12",
});
await call("POST", "/seller/account/recovery-email/confirmations", {
  token: await verificationToken(email),
});
const store = await call(
  "POST",
  "/seller/stores",
  {
    name: `Synthetic Test Shop ${suffix}`,
    slug: `synthetic-shop-${suffix}`,
    primaryCurrency: "USD",
  },
  { "Idempotency-Key": randomUUID() },
);

writeFileSync(
  OUT,
  `# Synthetic seller for the isolated Seller Mini App test environment (not real data).\n` +
    `# Use it for "I already have an account" in the test bot's Seller Mini App.\n` +
    `username=${username}\npassword=${password}\nrecovery_email=${email} (verified)\n` +
    `store=${store.name} (${store.status})\n\n`,
  { flag: "a", mode: 0o600 },
);
console.log(
  `Created synthetic seller ${username} with a verified email and a draft store.`,
);
console.log(
  `Credentials appended to ${OUT} (git-ignored, mode 600; the password is not printed).`,
);
