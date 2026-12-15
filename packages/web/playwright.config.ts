import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  workers: 2,
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [320, 375, 980, 981, 1440].map((width) => ({
    name: 'chromium-' + width,
    use: { viewport: { width, height: 850 } },
  })),
  webServer: {
    command: 'npm run preview:test',
    url: baseURL,
    reuseExistingServer: false,
  },
})
