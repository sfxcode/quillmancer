import { fileURLToPath } from 'node:url'

// The playground runs the module with the registered rulesets only, no application around it
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@pinia/nuxt', '@pinia/colada-nuxt', fileURLToPath(new URL('../src/module.ts', import.meta.url))],
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  compatibilityDate: '2026-12-01'
})
