import { ORACLES_ATTRIBUTION } from '@sfxcode/quillmancer-ruleset-oracles'
import { ashmoorIdea, hollowmereIdea, ORACLES_ID } from './demoIdeas'

export default defineAppConfig({
  shell: {
    title: 'Quillmancer demo: Ironsworn oracles',
    attribution: ORACLES_ATTRIBUTION,
    navigation: [
      { label: 'Tables', to: '/tables', icon: 'i-lucide-table' },
      { label: 'Generators', to: '/generators', icon: 'i-lucide-dices' },
      { label: 'Story only', to: '/story-only', icon: 'i-lucide-scroll-text' }
    ],
    rulesetIds: ['neutral', ORACLES_ID],
    demoIdea: { ...hollowmereIdea, story: () => import('./stories/hollowmere.json').then(m => m.default) },
    demoIdeas: [{ ...ashmoorIdea, story: () => import('./stories/ashmoor.json').then(m => m.default) }]
  }
})
