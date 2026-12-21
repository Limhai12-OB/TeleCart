// Isolation check for the Seller Mini App test environment (scripts/seller-test.sh verify).
// Launch data correctly signed by the DEVELOPMENT bot must be refused by the isolated backend, and
// launch data signed by the configured test bot must be accepted. Tokens are read from the
// environment only and never printed.
import { createHmac } from "node:crypto";

const gateway = process.env.SELLER_TEST_GATEWAY;
const sign = (token, userId) => {
  const fields = {
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: `AAH${Date.now().toString(16)}`,
    user: JSON.stringify({
      id: userId,
      first_name: "Isolation",
      language_code: "en",
    }),
  };
  const check = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  return new URLSearchParams({
    ...fields,
    hash: createHmac("sha256", secret).update(check).digest("hex"),
  }).toString();
};
const start = async (initData) => {
  const r = await fetch(`${gateway}/api/v1/seller/telegram-auth/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ initData }),
  });
  const body = await r.json().catch(() => ({}));
  return { status: r.status, code: body.code ?? body.state };
};

let failed = false;
const report = (ok, text) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${text}`);
  if (!ok) failed = true;
};
const userId = 600_000_000 + Math.floor(Math.random() * 1e8);
if (process.env.SELLER_TEST_DEV_TOKEN) {
  const dev = await start(sign(process.env.SELLER_TEST_DEV_TOKEN, userId));
  report(
    dev.status === 401 && dev.code === "TELEGRAM_INIT_DATA_INVALID",
    `launch data signed by the development bot is refused (${dev.status} ${dev.code})`,
  );
} else {
  console.log("SKIP  no development bot token in .env");
}
const own = await start(sign(process.env.SELLER_TEST_TOKEN, userId + 1));
report(
  own.status === 200 && own.code === "NOT_LINKED",
  `launch data signed by the configured test bot reaches enrolment (${own.status} ${own.code})`,
);
process.exit(failed ? 1 : 0);
