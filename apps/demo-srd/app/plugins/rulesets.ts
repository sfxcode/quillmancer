import { srdWorkshop } from '@sfxcode/rpg-ai-ruleset-srd'

// The only game system of this app; the module adds its own system-neutral building blocks
export default defineNuxtPlugin({
  name: 'demo-srd-rulesets',
  dependsOn: ['rpg-ai-workshop'],
  setup() {
    useWorkshop().register(srdWorkshop())
  }
})
