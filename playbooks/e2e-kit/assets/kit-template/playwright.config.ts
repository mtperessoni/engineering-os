// One config for every target: a local stack from any worktree or a deployed environment, chosen by E2E_BASE_URL.
// The specs import no application code, so the kit never lives in, or is copied into, a worktree.
import path from 'node:path';
import { defineConfig } from '@playwright/test';
import { BASE_URL, OUT_DIR, statePath } from './support/env';
import { DEFAULT_IDENTITY } from './identities';

const signedIn = { storageState: statePath(DEFAULT_IDENTITY) };

export default defineConfig({
  outputDir: path.join(OUT_DIR, 'test-results'),
  // Each spec makes its own tagged data, so specs run in any order; raise E2E_WORKERS only while the machine has room.
  fullyParallel: true,
  workers: Number(process.env.E2E_WORKERS ?? 1),
  // No retries: a proof needs N of N, and stability is measured with --repeat-each, never hidden by a retry.
  retries: 0,
  forbidOnly: true,
  timeout: 60_000,
  // 10 s: long enough for a slow screen, short enough that a red at the base does not wait out 15 s per assertion.
  // A screen known to be slower gets its own timeout on that assertion, with the catalog's trap line.
  expect: { timeout: 10_000 },
  // The evidence reporter writes evidence.json (one row per test run), so a run cites it instead of parsing the log;
  // it comes before the scrub reporter, which removes the trace of a test that signed in and redacts passwords from
  // every text file of the output, evidence.json included.
  reporter: [['list'], ['json', { outputFile: path.join(OUT_DIR, 'results.json') }], ['./support/evidence-reporter.mjs'], ['./support/scrub-reporter.mjs']],
  use: {
    baseURL: BASE_URL,
    headless: true,
    // Bounded, so a missing element or a hung navigation fails in seconds instead of waiting out the test timeout
    // (plan 071: a red took 79 s against 43 s for a green, the specs waiting out 90 to 600 s). Playwright's defaults
    // are no limit. A screen known to be slower gets its own timeout on that action, with the catalog's trap line.
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    timezoneId: process.env.E2E_TIMEZONE,
    serviceWorkers: process.env.E2E_BLOCK_SERVICE_WORKERS ? 'block' : 'allow',
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_PATH || undefined },
  },
  // Each project has its own folder, so a harvested file elsewhere never runs as setup, and quarantine never runs
  // with the specs. The quarantine project exists only for a promotion: E2E_QUARANTINE=1 --project=quarantine.
  projects: [
    // The setup types passwords, so it records no trace: a trace keeps every `fill`.
    { name: 'setup', testDir: './setup', testMatch: /auth\.setup\.ts$/, teardown: 'teardown', use: { trace: 'off' } },
    { name: 'teardown', testDir: './setup', testMatch: /cleanup\.teardown\.ts$/ },
    { name: 'specs', testDir: './specs', testMatch: /\.spec\.ts$/, testIgnore: '**/quarantine/**', dependencies: ['setup'], use: signedIn },
    // `npm run session -- <identity>`: the saved login and the init script the browser tool loads (plan 071). It
    // signs in, so it records no trace, like the setup.
    ...(process.env.E2E_SESSION_IDENTITY ? [{ name: 'session', testDir: './setup', testMatch: /session\.setup\.ts$/, use: { trace: 'off' as const } }] : []),
    ...(process.env.E2E_QUARANTINE
      ? [{ name: 'quarantine', testDir: './specs/quarantine', testMatch: /\.spec\.ts$/, dependencies: ['setup'], use: signedIn }]
      : []),
  ],
});
