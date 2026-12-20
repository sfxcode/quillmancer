import { fileURLToPath } from 'node:url'

// The playground runs the module with the registered rulesets only, no application around it.
// By default it uses the sources; with PLAYGROUND_PACKED=1 (see scripts/verify-pack.ts) it uses the package as a
// consumer gets it: the unpacked tarball in playground/node_modules.
const packed = process.env.PLAYGROUND_PACKED === '1'
const name = '@sfxcode/quillmancer-workshop-ui'
const src = (file: string) => fileURLToPath(new URL(`../src/${file}`, import.meta.url))

export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@pinia/nuxt', '@pinia/colada-nuxt', packed ? name : src('module.ts')],
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  alias: packed ? {} : { [`${name}/editor`]: src('editor.ts'), [`${name}/storage`]: src('storage.ts') },
  compatibilityDate: '2026-12-01'
})
