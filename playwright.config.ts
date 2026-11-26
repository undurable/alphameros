import { defineConfig, devices } from '@playwright/test';

const PORT = 8788;
export const E2E_DIR = 'test-results/e2e-server';

/**
 * E2E runs against the production build served by the API process itself
 * (STATIC_DIR), with a fresh database and a file mailer for magic links.
 * Build first: npm run e2e
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `rm -rf ${E2E_DIR} && node api/index.ts`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'test',
      PORT: String(PORT),
      PUBLIC_ORIGIN: `http://localhost:${PORT}`,
      DATABASE_PATH: `${E2E_DIR}/e2e.db`,
      MAILER: 'file',
      MAIL_FILE: `${E2E_DIR}/mail.jsonl`,
      STATIC_DIR: 'dist',
    },
  },
});
