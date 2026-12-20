// What an app sets to fill the frame: its title, the credit text for the footer, links to its own pages and the
// systems the workshop starts with (the ids of the registered rulesets), and optional demo ideas saved on the first visit (`demoIdea`, then more in `demoIdeas`)
// `story` loads a checked story for the idea (the story format as JSON); it is saved with the idea, so the Draft and Story tabs are there from the start
interface DemoIdea { id: string, patch: Record<string, unknown>, blocks: { key: string, title: string, text: string, gmOnly?: boolean }[], story?: () => Promise<Record<string, unknown>> }

export default defineAppConfig({
  shell: {
    title: 'Quillmancer demo',
    attribution: '',
    navigation: [] as { label: string, to: string, icon: string }[],
    rulesetIds: ['neutral'] as string[],
    demoIdea: undefined as undefined | DemoIdea,
    demoIdeas: [] as DemoIdea[]
  }
})
