import { cartographerIdea, ferryIdea } from './demoIdeas'

export default defineAppConfig({
  shell: {
    title: 'rpg-ai demo: fantasy book',
    attribution: '',
    navigation: [],
    rulesetIds: ['neutral'],
    demoIdea: { ...cartographerIdea, story: () => import('./stories/cartographer.json').then(m => m.default) },
    demoIdeas: [{ ...ferryIdea, story: () => import('./stories/ferry.json').then(m => m.default) }]
  }
})
