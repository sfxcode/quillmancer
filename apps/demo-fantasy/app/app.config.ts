export default defineAppConfig({
  shell: {
    title: 'rpg-ai demo: fantasy book',
    attribution: '',
    navigation: [],
    rulesetIds: ['neutral'],
    demoIdea: {
      id: 'fantasy',
      patch: {
        title: 'The Cartographer of Ashfall',
        premise: 'A disgraced mapmaker discovers that the borders she drew decades ago are moving on their own, and that every kingdom she ever charted is quietly being rewritten by the map she kept.',
        tone: ['melancholic', 'wondrous'],
        setting: 'The Ashfall Reach, a continent of ash-grey plains, floating cliffs and rival city-states',
        sessions: 12,
        fixedNames: ['Ashfall Reach', 'Maren Vell', 'The Living Atlas']
      },
      blocks: [
        { key: 'plot', title: 'Plot', text: '1. Maren Vell finds her old survey map changed overnight.\n2. She follows the changes to a border town that did not exist yesterday.\n3. A rival guild tries to seize the Atlas.\n4. She learns the Atlas redraws the world to match what its owner fears.\n5. She must choose what to leave unmapped.' },
        { key: 'goal', title: 'Goal', text: 'Maren stops the Atlas from rewriting the continent without destroying the places that already depend on it.' },
        { key: 'people', title: 'Key people', text: 'Maren Vell, an exiled cartographer who trusts only what she has measured herself.\nOrin, her apprentice, who hides that he reads the Atlas.\nCommissioner Duskhal, who wants the Atlas as a weapon of borders.' }
      ]
    }
  }
})
