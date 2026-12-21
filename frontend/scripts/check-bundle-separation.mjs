// Fails when Seller Mini App code reaches the customer Mini App build, or customer app code reaches
// the seller one (PROMPT-014A batch C). Run after `pnpm build`. The shared API client carries every
// route path into both builds; paths are not secret (the server authorizes every request), so only
// app-specific code and text are checked here.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (app) => {
  const dir = join(import.meta.dirname, '..', 'apps', app, 'dist', 'assets');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(join(dir, f), 'utf8'))
    .join('\n');
};

const checks = [
  [
    'customer-miniapp',
    [
      'Sell with TeleCart',
      'TeleCart Seller',
      'Connect my account',
      'useSellerSession outside',
      '--tc-color-on-primary',
    ],
  ],
  ['seller-miniapp', ['Open a store link to start', 'Browsing as a guest', 'Opening store']],
];
let failed = false;
for (const [app, markers] of checks) {
  const bundle = read(app);
  for (const marker of markers) {
    if (bundle.includes(marker)) {
      console.error(`${app} build contains "${marker}", which belongs to the other Mini App`);
      failed = true;
    }
  }
}
if (failed) process.exit(1);
console.log(
  'Mini App builds are separate: no seller app code in the customer build, and none the other way.',
);
