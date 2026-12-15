import { defineConfig } from '@playwright/test'

// Browser smoke test of the playground: the module and its components in a real Nuxt application with Nuxt UI.
// It uses the Chrome that is installed (GitHub's runners have one), so no browser is downloaded.
const port = 3791
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://localhost:${port}`, channel: 'chrome', trace: 'retain-on-failure' },
  webServer: {
    command: `pnpm exec nuxt dev playground --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
})
