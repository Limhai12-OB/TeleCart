// Consolidated QA summary (PROMPT-009.1 Batch G): reads the Playwright JSON results and the backend
// surefire XML reports that exist locally and writes <reports>/QA_SUMMARY.md. Counts come only from
// those files; nothing is estimated. Usage: node scripts/qa-summary.mjs <reports dir> [surefire dir]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const reports = process.argv[2] ?? 'qa-reports';
const surefire = process.argv[3];
const lines = ['# TeleCart QA summary', '', `Generated: ${new Date().toISOString()}`, ''];

const playwrightFile = path.join(reports, 'playwright-results.json');
if (existsSync(playwrightFile)) {
  const data = JSON.parse(readFileSync(playwrightFile, 'utf8'));
  const outcome = { expected: 0, unexpected: 0, skipped: 0, flaky: 0 };
  const failures = [];
  const byFile = new Map();
  const walk = (suite, file) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        outcome[t.status] = (outcome[t.status] ?? 0) + 1;
        const f = byFile.get(file) ?? { expected: 0, unexpected: 0, skipped: 0, flaky: 0 };
        f[t.status] = (f[t.status] ?? 0) + 1;
        byFile.set(file, f);
        if (t.status === 'unexpected' || t.status === 'flaky')
          failures.push(`${t.projectName} › ${file} › ${spec.title} (${t.status})`);
      }
    }
    for (const child of suite.suites ?? []) walk(child, file);
  };
  for (const suite of data.suites ?? []) walk(suite, suite.file ?? suite.title);
  lines.push('## Browser acceptance (Playwright)', '');
  lines.push(
    `Passed ${outcome.expected} · Failed ${outcome.unexpected} · Flaky ${outcome.flaky} · Skipped ${outcome.skipped}`,
    '',
  );
  lines.push('| Spec file | Passed | Failed | Flaky | Skipped |', '|---|---|---|---|---|');
  for (const [file, f] of [...byFile].sort())
    lines.push(`| ${file} | ${f.expected} | ${f.unexpected} | ${f.flaky} | ${f.skipped} |`);
  lines.push('');
  if (failures.length) lines.push('### Failures', '', ...failures.map((f) => `- ${f}`), '');
  lines.push(
    'Skipped tests are not passes: they are switched off by design (screenshot or viewport switches, per-project checks) or need a precondition.',
    '',
  );
  lines.push(
    'HTML report: `qa-reports/playwright-html/index.html` (failure screenshots, traces and videos are attached there).',
    '',
  );
} else {
  lines.push(
    '## Browser acceptance (Playwright)',
    '',
    'No results file found: the browser suites were not run.',
    '',
  );
}

if (surefire && existsSync(surefire)) {
  const totals = { tests: 0, failures: 0, errors: 0, skipped: 0 };
  const failed = [];
  for (const f of readdirSync(surefire).filter((n) => n.startsWith('TEST-') && n.endsWith('.xml'))) {
    const xml = readFileSync(path.join(surefire, f), 'utf8');
    const head = /<testsuite\b[^>]*>/.exec(xml)?.[0] ?? '';
    const num = (k) => Number(new RegExp(`${k}="(\\d+)"`).exec(head)?.[1] ?? 0);
    for (const k of Object.keys(totals)) totals[k] += num(k);
    if (num('failures') + num('errors') > 0) failed.push(f.replace(/^TEST-|\.xml$/g, ''));
  }
  lines.push('## Backend (JUnit, Testcontainers)', '');
  lines.push(
    `Tests ${totals.tests} · Failures ${totals.failures} · Errors ${totals.errors} · Skipped ${totals.skipped}`,
    '',
  );
  lines.push(
    'These are the reports present in `backend/target/surefire-reports`; they may be from an earlier run.',
    '',
  );
  if (failed.length) lines.push('### Failing classes', '', ...failed.map((f) => `- ${f}`), '');
}

lines.push('## What this does not prove', '');
lines.push(
  '- Live Telegram clients, real devices and external providers (see docs/05-implementation-planning/MANUAL_VERIFICATION_REQUIREMENTS.md).',
);
lines.push('- Automated accessibility checks are not a full WCAG conformance evaluation.');
lines.push(
  '- Acceptance criteria coverage: docs/05-implementation-planning/ACCEPTANCE_TEST_COVERAGE_MATRIX.md.',
  '',
);
writeFileSync(path.join(reports, 'QA_SUMMARY.md'), lines.join('\n'));
console.log(`QA summary written to ${path.join(reports, 'QA_SUMMARY.md')}`);
