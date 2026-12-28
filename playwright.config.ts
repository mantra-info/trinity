import { defineConfig, devices } from '@playwright/test';

// E2E_PORT and E2E_DATA_DIR let groups of tests run side by side, each with its own server and database.
const PORT = Number(process.env.E2E_PORT ?? 3150);
export const TEST_DATA_DIR = process.env.E2E_DATA_DIR ?? 'storage/test-data';

/**
 * End-to-end tests run against a production build in TEST MODE with an isolated
 * data directory. Third-party tags are blocked in the tests, so nothing is sent
 * to Google, Meta or a CRM and no real prospect is contacted.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    command: `rm -rf ${TEST_DATA_DIR} && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/homes`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      DATA_DIR: TEST_DATA_DIR,
      SITE_URL: `http://localhost:${PORT}`,
      WHATSAPP_NUMBER: '919846011111',
      GTM_ID: 'GTM-TEST000',
      META_PIXEL_ID: '000000000000000',
      CRON_SECRET: 'test-cron',
      ADMIN_TOKEN: 'test-admin',
      CRM_INBOUND_SECRET: 'test-crm',
      RATE_LIMIT_IP_10MIN: '500',
      RATE_LIMIT_IP_DAY: '1000',
      RATE_LIMIT_PHONE_HOUR: '5',
      CRM_WEBHOOK_URL: '',
    },
  },
  projects: [
    { name: 'chrome-desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } } },
    { name: 'chrome-mobile', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'webkit-mobile', use: { ...devices['iPhone 13'] } },
  ],
});
