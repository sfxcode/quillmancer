import { oraclesWorkshop } from '@sfxcode/rpg-ai-ruleset-oracles'

// The only game system of this app; the module adds its own system-neutral building blocks
export default defineNuxtPlugin({
  name: 'demo-oracles-rulesets',
  dependsOn: ['rpg-ai-workshop'],
  setup() {
    useWorkshop().register(oraclesWorkshop())
  }
})
