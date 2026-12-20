import { oraclesWorkshop } from '@sfxcode/quillmancer-ruleset-oracles'
import { srdWorkshop } from '@sfxcode/quillmancer-ruleset-srd'

// The free rulesets the playground shows; an application registers its own the same way
export default defineNuxtPlugin({
  name: 'playground-rulesets',
  dependsOn: ['quillmancer-workshop'],
  setup() {
    const { register } = useWorkshop()
    register(srdWorkshop())
    register(oraclesWorkshop())
  }
})
