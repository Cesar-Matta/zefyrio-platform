import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  testMatch: 'reliability.spec.ts',
  use: { ...base.use, baseURL: 'http://localhost:3018', channel: 'msedge', launchOptions: { timeout: 20_000 } },
  webServer: {
    command: 'npx next dev --webpack -p 3018',
    url: 'http://localhost:3018',
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_DEV_BYPASS_AUTH: 'true' },
  },
});
