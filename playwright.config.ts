import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './test/browser', workers: 1, retries: 0, timeout: 30000,
  use: {
    headless: true, serviceWorkers: 'block', locale: 'en-US',
    launchOptions: { args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
      ...(process.env.TAVERN_CHROMIUM ? { executablePath: process.env.TAVERN_CHROMIUM } : {}) }
  }
})
