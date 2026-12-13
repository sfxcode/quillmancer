import { createOraclesRuleset, ORACLES_ATTRIBUTION } from '@sfxcode/rpg-ai-ruleset-oracles'

export default defineAppConfig({
  shell: {
    title: 'rpg-ai demo: Ironsworn oracles',
    attribution: ORACLES_ATTRIBUTION,
    navigation: [
      { label: 'Tables', to: '/tables', icon: 'i-lucide-table' },
      { label: 'Generators', to: '/generators', icon: 'i-lucide-dices' },
      { label: 'Story only', to: '/story-only', icon: 'i-lucide-scroll-text' }
    ],
    rulesetIds: ['neutral', createOraclesRuleset().id]
  }
})
