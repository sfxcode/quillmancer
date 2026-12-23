import type { StoryIdea } from '@sfxcode/quillmancer-story-format'

/** Leaving the Idea tab keeps the unsaved edits of its editor as the working copy of the open idea (nothing is stored). */
export function commitIdeaOnLeave(
  editing: { idea: StoryIdea } | undefined,
  editor: { current: () => StoryIdea } | null | undefined,
  from: string,
  to: string
): void {
  if (from !== 'idea' || to === 'idea' || !editing || !editor) return
  editing.idea = editor.current()
}
