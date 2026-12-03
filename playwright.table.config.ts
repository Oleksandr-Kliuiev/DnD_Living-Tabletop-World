import { defineConfig, devices } from '@playwright/test';

/**
 * Journeys of the local client `apps/table` (offline Stages 1210-1260): the built app served as
 * static files, no server behind it. Run `pnpm run table:packs && pnpm run table:build` first (CI's
 * "Table" job does), then `pnpm run test:table`. Chromium on a laptop and WebKit on an iPad, the
 * DM's main device (the owner's answer of 2026-11-29).
 */
export default defineConfig({
  testDir: './tests/table',
  outputDir: './test-results/table',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: 0,
  workers: 2,
  timeout: process.env['CI'] ? 90_000 : 45_000,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4620',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'ipad', use: { ...devices['iPad Pro 11 landscape'] } },
  ],
  webServer: [
    {
      command:
        'node_modules/.bin/vite preview --config apps/table/vite.config.ts --host 127.0.0.1 --port 4620 --strictPort',
      url: 'http://127.0.0.1:4620/',
      reuseExistingServer: !process.env['CI'],
      timeout: 60_000,
    },
    {
      // Players' rolls on the TV (ADR 0077): the relay the preview proxies `/relay` to.
      command: 'node apps/relay/src/main.ts',
      env: {
        RELAY_ORIGINS: 'http://127.0.0.1:4620',
        PORT: '4621',
        HOST: '127.0.0.1',
        // Tables kept by a code (offline Stage 1710), in a folder the journeys may lose.
        RELAY_TABLES: 'test-results/relay-tables',
      },
      url: 'http://127.0.0.1:4621/relay/healthz',
      reuseExistingServer: !process.env['CI'],
      timeout: 30_000,
    },
  ],
});
