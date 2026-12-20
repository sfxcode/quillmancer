import { describe, expect, it } from 'vitest'
import { checkDraft, checkStoryOnlyDraft, describeFormat } from '../src'

const draft = (extra: Record<string, unknown> = {}) => ({
  format: 'quillmancer/story',
  version: 1,
  campaign: { name: 'Core fields' },
  entries: [
    { ref: 'clock:doom', type: 'clock', name: 'Doom', fields: { segments: 6, filled: 2, ...extra } },
    { ref: 'event:feast', type: 'event', name: 'Feast', fields: { when: 'midnight' } },
    { ref: 'table:omens', type: 'table', name: 'Omens', fields: { die: 'd6' }, rows: [{ roll: '1-3', text: 'Rain' }] }
  ]
})

describe('core fields in the story-only profile and in a described extension', () => {
  it('story-only: core fields are inside the profile, a system field is not', () => {
    expect(checkStoryOnlyDraft(draft()).outside).toEqual([])
    expect(checkStoryOnlyDraft(draft({ pace: 'day' })).outside).toEqual([{ path: 'entries[0].fields', what: 'fields' }])
  })
  it('a system may use the same keys and still passes the core check', () => {
    expect(checkDraft(draft()).findings).toEqual([])
  })
  it('the format text names the core fields only for types the extension does not describe', () => {
    expect(describeFormat()).toContain('`clock` fields `segments`')
    const text = describeFormat({ fields: { clock: [{ key: 'segments', description: 'one of 4, 6' }], table: [{ key: 'rows', description: 'rows' }] } })
    expect(text).not.toContain('`clock` fields `segments`')
    expect(text).not.toContain('`table` field `die`')
    expect(text).toContain('`event` field `when`')
  })
})
