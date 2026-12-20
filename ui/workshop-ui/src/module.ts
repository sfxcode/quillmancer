// Nuxt module of the campaign workshop. It knows no game system: the application registers its rulesets
// (`WorkshopRuleset` of @sfxcode/quillmancer-story-format) in a plugin and the components work with what is registered.
import type { NuxtModule } from '@nuxt/schema'
import { addComponentsDir, addImports, addPlugin, createResolver, defineNuxtModule, hasNuxtModule, useLogger } from '@nuxt/kit'

export interface ModuleOptions {
  // Register the system-neutral workshop (general building blocks) next to the application's rulesets
  neutral: boolean
}

const workshopModule: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@sfxcode/quillmancer-workshop-ui',
    configKey: 'workshopUi',
    compatibility: { nuxt: '>=4.0.0' }
  },
  defaults: { neutral: true },
  setup(options, nuxt) {
    const { resolve } = createResolver(import.meta.url)
    const logger = useLogger('quillmancer-workshop-ui')
    // Checked when all modules are set up: another module may bring Nuxt UI or Pinia Colada in after this one
    nuxt.hook('modules:done', () => {
      if (!hasNuxtModule('@nuxt/ui', nuxt)) logger.warn('@nuxt/ui is not installed: the workshop components need Nuxt UI.')
      if (!hasNuxtModule('@pinia/colada-nuxt', nuxt)) logger.warn('@pinia/colada-nuxt is not installed: the workshop storage needs Pinia Colada.')
    })
    nuxt.options.runtimeConfig.public.workshopUi = { neutral: options.neutral }
    nuxt.options.build.transpile.push(resolve('./runtime'))
    addPlugin(resolve('./runtime/plugins/workshop'))
    addComponentsDir({ path: resolve('./runtime/components'), pathPrefix: false })
    addImports([
      { name: 'useWorkshop', from: resolve('./runtime/composables/useWorkshop') },
      { name: 'useIdeas', from: resolve('./runtime/composables/useIdeas') },
      { name: 'useIdeaMutations', from: resolve('./runtime/composables/useIdeas') },
      { name: 'useWorkshopDraft', from: resolve('./runtime/composables/useWorkshopDraft') },
      { name: 'useSnapshots', from: resolve('./runtime/composables/useSnapshots') }
    ])
  }
})

export default workshopModule
