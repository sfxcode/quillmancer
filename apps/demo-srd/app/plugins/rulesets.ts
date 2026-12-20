import { srdWorkshop } from '@sfxcode/quillmancer-ruleset-srd'

// The only game system of this app; the module adds its own system-neutral building blocks
export default defineNuxtPlugin({
  name: 'demo-srd-rulesets',
  dependsOn: ['quillmancer-workshop'],
  setup() {
    useWorkshop().register(srdWorkshop())
  }
})
