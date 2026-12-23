import { describe, expect, it } from 'vitest'
import { commitIdeaOnLeave } from '../../apps/shell/app/utils/ideaTabs'
import type { StoryIdea } from '@sfxcode/quillmancer-story-format'

const idea = (title: string, sessions = 3) => ({ title, sessions, blocks: [] }) as unknown as StoryIdea

describe('commitIdeaOnLeave', () => {
  it('keeps the unsaved edits of a new idea when the tab changes', () => {
    const editing = { idea: idea('') }
    const editor = { current: () => idea('Edited', 5) }
    commitIdeaOnLeave(editing, editor, 'idea', 'prompt')
    expect(editing.idea).toMatchObject({ title: 'Edited', sessions: 5 })
  })

  it('does nothing when the tab is not left from Idea or there is no editor', () => {
    const editing = { idea: idea('Saved') }
    const editor = { current: () => idea('Edited') }
    commitIdeaOnLeave(editing, editor, 'prompt', 'export')
    commitIdeaOnLeave(editing, editor, 'idea', 'idea')
    commitIdeaOnLeave(editing, null, 'idea', 'prompt')
    commitIdeaOnLeave(undefined, editor, 'idea', 'prompt')
    expect(editing.idea.title).toBe('Saved')
  })
})
