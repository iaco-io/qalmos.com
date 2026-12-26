import { defineConfig } from '@playwright/test'

// the app, used as a person would, in the three engines: chromium, webkit (safari, and every browser on
// an iphone) and gecko (firefox), on a phone-sized screen. it runs against the built app (npm run build)
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 4 : undefined, // github's machine has 4 cores (playwright would use half): all of them
  forbidOnly: !!process.env.CI,
  // a failure fails fast: no second try (but in the engines, below), and short waits (the app answers in well
  // under a second)
  retries: 0,
  timeout: 15_000, // the longest test takes about 4s, but the first ones wait for a cold start (the engines, slower, get 20s)
  expect: { timeout: 6_000 },
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 390, height: 844 },
    trace: 'retain-on-failure'
  },
  projects: [
    // on github, the google chrome already there (no download); here, playwright's full chromium
    { name: 'chromium', use: { browserName: 'chromium', channel: process.env.CI ? 'chrome' : 'chromium' } },
    // the engines run beside the deploy (not before it), slower and now and then stuck: one more try each,
    // on github
    { name: 'webkit', use: { browserName: 'webkit' }, timeout: 20_000, retries: process.env.CI ? 1 : 0 },
    { name: 'firefox', use: { browserName: 'firefox' }, timeout: 20_000, retries: process.env.CI ? 1 : 0 }
  ],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI
  }
})
