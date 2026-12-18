import { defineConfig } from '@playwright/test'

// Dedicated fresh DB and running local servers; never run against a hosted HOA.
export default defineConfig({
  testDir: './first-run-e2e',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
})
