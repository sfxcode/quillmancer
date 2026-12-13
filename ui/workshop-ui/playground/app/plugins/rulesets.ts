import { oraclesWorkshop } from '@sfxcode/rpg-ai-ruleset-oracles'
import { srdWorkshop } from '@sfxcode/rpg-ai-ruleset-srd'

// The free rulesets the playground shows; an application registers its own the same way
export default defineNuxtPlugin({
  name: 'playground-rulesets',
  dependsOn: ['rpg-ai-workshop'],
  setup() {
    const { register } = useWorkshop()
    register(srdWorkshop())
    register(oraclesWorkshop())
  }
})
