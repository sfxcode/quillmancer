import type { StoryIdea } from '@sfxcode/quillmancer-story-format'
import type { IdeaRecord } from '@sfxcode/quillmancer-workshop-ui/storage'

export type IdeaTab = 'idea' | 'prompt' | 'draft' | 'story' | 'export' | 'snapshots'

// Which idea the workshop page has open and on which tab. Shared state, so the frame's Workshop link can close the
// idea and bring the list back even while the workshop page is already showing.
export function useWorkshopView() {
  const editing = useState<{ id?: string, idea: StoryIdea, record?: IdeaRecord } | undefined>('app-open-idea', () => undefined)
  const tab = useState<IdeaTab>('app-open-tab', () => 'idea')
  function close() {
    editing.value = undefined
    tab.value = 'idea'
  }
  return { editing, tab, close }
}
