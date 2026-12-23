import { fileURLToPath } from 'node:url'

const baseURL = process.env.NUXT_APP_BASE_URL || '/'

// The workshop keeps its data in the browser (IndexedDB), so the apps are static, client-side sites
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@pinia/nuxt', '@pinia/colada-nuxt', '@sfxcode/quillmancer-workshop-ui'],
  ssr: false,
  devtools: { enabled: false },
  app: {
    baseURL,
    head: {
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: `${baseURL}favicon.svg` },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: `${baseURL}favicon-32.png` }
      ]
    }
  },
  css: [fileURLToPath(new URL('./app/assets/css/main.css', import.meta.url))],
  // Private, server only (nothing public): override with NUXT_AI_* variables, see .env.example
  runtimeConfig: {
    ai: {
      defaultProvider: '',
      openrouterApiKey: '',
      anthropicApiKey: '',
      ollamaUrl: '',
      openrouterModels: '',
      anthropicModels: '',
      ollamaModels: '',
      openrouterBaseUrl: '',
      anthropicBaseUrl: '',
      openrouterServiceTier: '',
      maxPromptChars: 400000,
      rateLimitPerHour: 60
    }
  },
  compatibilityDate: '2026-12-01'
})
