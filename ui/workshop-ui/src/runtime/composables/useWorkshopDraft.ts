import { useState } from '#imports'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'

// The last story that passed the check of `WorkshopPromptPanel`, kept for `WorkshopDraftPanel` (which may sit on
// another page of the application). `ideaId` is the saved idea it came from.
export interface WorkshopCheckedDraft {
  draft: StoryDraft
  hints: number
  ideaId?: string
}

export function useWorkshopDraft() {
  return useState<WorkshopCheckedDraft | undefined>('quillmancer-workshop-draft', () => undefined)
}
