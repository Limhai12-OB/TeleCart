// Fails when packages/api-client/src/generated/schema.d.ts is stale relative to the contract.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const out = path.join(mkdtempSync(path.join(tmpdir(), 'tc-types-')), 'schema.d.ts');
execFileSync(
  'pnpm',
  [
    'exec',
    'openapi-typescript',
    '../docs/04-technical-design/contracts/telecart-api-v1.openapi.yaml',
    '-o',
    out,
  ],
  { stdio: 'ignore' },
);
const fresh = readFileSync(out, 'utf8');
const committed = readFileSync('packages/api-client/src/generated/schema.d.ts', 'utf8');
if (fresh !== committed) {
  console.error('Generated API types are stale. Run: pnpm contract:types');
  process.exit(1);
}
console.log('Generated API types are up to date.');
