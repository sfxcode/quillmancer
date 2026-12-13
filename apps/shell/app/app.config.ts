// What an app sets to fill the frame: its title, the credit text for the footer, links to its own pages and the
// systems the workshop starts with (the ids of the registered rulesets)
export default defineAppConfig({
  shell: {
    title: 'rpg-ai demo',
    attribution: '',
    navigation: [] as { label: string, to: string, icon: string }[],
    rulesetIds: ['neutral'] as string[]
  }
})
