import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// `#imports` and `#app` only exist inside a Nuxt application; the mount tests of the UI module get a small stand-in
const nuxtShim = fileURLToPath(new URL('ui/workshop-ui/test/shims/nuxt.ts', import.meta.url))

// Unit tests of every workspace package plus the workspace guards in test/guards.
export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '#imports': nuxtShim, '#app': nuxtShim } },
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
