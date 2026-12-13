// The workshop keeps its data in the browser (IndexedDB), so the app is a static, client-side site
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@pinia/nuxt', '@pinia/colada-nuxt', '@sfxcode/rpg-ai-workshop-ui'],
  ssr: false,
  devtools: { enabled: false },
  app: { baseURL: process.env.NUXT_APP_BASE_URL || '/' },
  css: ['~/assets/css/main.css'],
  compatibilityDate: '2026-12-01'
})
