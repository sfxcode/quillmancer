import { fileURLToPath } from 'node:url'

// The workshop keeps its data in the browser (IndexedDB), so the apps are static, client-side sites
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@pinia/nuxt', '@pinia/colada-nuxt', '@sfxcode/quillmancer-workshop-ui'],
  ssr: false,
  devtools: { enabled: false },
  app: { baseURL: process.env.NUXT_APP_BASE_URL || '/' },
  css: [fileURLToPath(new URL('./app/assets/css/main.css', import.meta.url))],
  compatibilityDate: '2026-12-01'
})
