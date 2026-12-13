import { defineConfig } from 'vitest/config'

// Unit tests of every workspace package plus the workspace guards in test/guards.
export default defineConfig({
  test: {
    include: [
      'test/**/*.test.ts',
      'packages/*/test/**/*.test.ts',
      'rulesets/*/test/**/*.test.ts',
      'ui/*/test/**/*.test.ts',
      'pocs/*/test/**/*.test.ts'
    ],
    environment: 'node'
  }
})
