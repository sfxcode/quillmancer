import { SRD_ATTRIBUTION, SRD_EXTENSION } from '@sfxcode/rpg-ai-ruleset-srd'

export default defineAppConfig({
  shell: {
    title: 'rpg-ai demo: SRD 5.2.1',
    attribution: SRD_ATTRIBUTION,
    navigation: [{ label: 'SRD reference', to: '/reference', icon: 'i-lucide-book-open' }],
    rulesetIds: ['neutral', SRD_EXTENSION]
  }
})
