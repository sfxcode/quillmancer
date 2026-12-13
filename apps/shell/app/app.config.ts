// What an app sets to fill the frame: its title, the credit text for the footer, links to its own pages and the
// systems the workshop starts with (the ids of the registered rulesets), and an optional demo idea saved on the first visit
export default defineAppConfig({
  shell: {
    title: 'rpg-ai demo',
    attribution: '',
    navigation: [] as { label: string, to: string, icon: string }[],
    rulesetIds: ['neutral'] as string[],
    demoIdea: undefined as undefined | { id: string, patch: Record<string, unknown>, blocks: { key: string, title: string, text: string, gmOnly?: boolean }[] }
  }
})
