import { oraclesWorkshop } from '@sfxcode/quillmancer-ruleset-oracles'

// The only game system of this app; the module adds its own system-neutral building blocks
export default defineNuxtPlugin({
  name: 'demo-oracles-rulesets',
  dependsOn: ['quillmancer-workshop'],
  setup() {
    useWorkshop().register(oraclesWorkshop())
  }
})
