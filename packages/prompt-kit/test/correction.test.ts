import { describe, expect, it } from 'vitest'
import { CORRECTION_TEXTS, correctionPrompt } from '../src'

describe('correctionPrompt', () => {
  it('is empty when there is nothing to correct', () => {
    expect(correctionPrompt({ errors: [] })).toBe('')
  })

  it('asks to continue a cut-off answer', () => {
    expect(correctionPrompt({ truncated: true, errors: [{ path: '', text: 'x' }] })).toBe(CORRECTION_TEXTS.en.truncated)
  })

  it('lists errors with paths and names with up to three candidates', () => {
    const prompt = correctionPrompt({
      errors: [{ path: 'entries[2].links[0].target', text: 'Unknown ref npc:osk.' }, { path: '', text: 'Campaign name missing.' }],
      names: [{ path: 'encounters[0].participants[1].target', input: 'Marsh Lights', label: 'creature', candidates: ['Marsh Light', 'Will-o-wisp', 'Bog Light', 'Lantern'] }]
    })
    expect(prompt).toBe([
      CORRECTION_TEXTS.en.intro,
      '- `entries[2].links[0].target`: Unknown ref npc:osk.\n- Campaign name missing.',
      `${CORRECTION_TEXTS.en.names}\n- \`encounters[0].participants[1].target\`: "Marsh Lights" (creature) – possible: Marsh Light, Will-o-wisp, Bog Light`
    ].join('\n\n'))
  })

  it('takes a locale or own texts', () => {
    const names = [{ path: '', input: 'Osk', label: 'x', candidates: [] }]
    expect(correctionPrompt({ errors: [], names }, 'de')).toContain(CORRECTION_TEXTS.de.quote('Osk'))
    expect(correctionPrompt({ errors: [], names }, { ...CORRECTION_TEXTS.en, names: 'Fix these:' })).toContain('Fix these:\n- "Osk" (x)')
  })
})
