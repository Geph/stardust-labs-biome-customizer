import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  timeout: 20000,
  use: {
    baseURL: 'http://127.0.0.1:5217',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    viewport: { width: 1366, height: 850 },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5217 --strictPort',
    url: 'http://127.0.0.1:5217/',
    reuseExistingServer: true,
  },
})
