import { describe, expect, it } from 'vitest'
import { CORRECTION_TEXTS, correctionLoop, correctionPrompt, DEFAULT_PATCH_SPEC, patchCorrection, patchCorrectionFor, patchCorrectionForLocale, revisePrompt, storyOnlySection } from '../src'

describe('revisePrompt', () => {
  const p = revisePrompt({ request: 'Make the priest older.' })

  it('has task, format, rules', () => {
    expect(p).toContain('## Task')
    expect(p).toContain('Make the priest older.')
    expect(p).toContain('PATCH, not with the whole draft')
    expect(p).toContain('quillmancer/story-patch')
    expect(p).toContain('"op": "unset"')
    expect(p).toContain('ONE JSON object only')
    expect(p).toContain('Never use null as a value')
    expect(p).toContain('`@[type:key]`')
    expect(p).not.toContain('## Current draft')
    expect(p).not.toContain('## Valid refs')
    expect(p).not.toContain('## Focus')
  })

  it('is lenient by default and strict on request', () => {
    expect(p).not.toContain('Strict mode')
    const s = revisePrompt({ request: 'x', strict: true })
    expect(s).toContain('Strict mode')
    expect(s).toContain('must go through `replace`')
  })

  it('injects draft, refs and focus', () => {
    const r = revisePrompt({ request: 'x', draft: '{"entries":[]}', refs: ['npc:a', 'enc:b'], focus: ['npc:a'] })
    expect(r).toContain('## Current draft\n{"entries":[]}')
    expect(r).toContain('`npc:a`, `enc:b`')
    expect(r).toContain('## Focus')
    expect(r.indexOf('## Current draft')).toBeLessThan(r.indexOf('## Patch format'))
  })

  it('lets patchSpec replace the default spec', () => {
    const r = revisePrompt({ request: 'x', patchSpec: 'MY SPEC v2' })
    expect(r).toContain('MY SPEC v2')
    expect(r).not.toContain(DEFAULT_PATCH_SPEC)
    expect(r).not.toContain('quillmancer/story-patch')
  })

  it('handles locale and extra', () => {
    expect(revisePrompt({ request: 'x', locale: 'de' })).toContain('auf Deutsch')
    expect(p).not.toContain('Deutsch')
    expect(revisePrompt({ request: 'x', extra: 'EXTRA' }).endsWith('EXTRA')).toBe(true)
  })
})

describe('patchCorrection', () => {
  it('lists string, object and other findings', () => {
    const r = patchCorrection({ truncated: false, findings: ['bad op', { path: 'ops[1]', text: 'no ref' }, { message: 'm' }, 42] })
    expect(r).toContain('PATCH')
    expect(r).toContain('- bad op')
    expect(r).toContain('- `ops[1]`: no ref')
    expect(r).toContain('- m')
    expect(r).toContain('- 42')
  })

  it('continues when truncated and speaks German', () => {
    expect(patchCorrection({ truncated: true, findings: ['x'] })).toBe(CORRECTION_TEXTS.en.patch!.truncated)
    expect(patchCorrection({ truncated: false, findings: [], locale: 'de' })).toBe(CORRECTION_TEXTS.de.patch!.intro)
  })

  it('patchCorrectionFor has the buildCorrection signature', () => {
    expect(patchCorrectionFor({ answer: 'a', findings: ['f'], round: 1, truncated: false })).toContain('- f')
  })

  it('patchCorrectionForLocale words the correction in the given locale', () => {
    const args = { answer: 'a', findings: ['f'], round: 1, truncated: false }
    expect(patchCorrectionForLocale('de')(args)).toBe(patchCorrection({ findings: ['f'], truncated: false, locale: 'de' }))
    expect(patchCorrectionForLocale('de')(args)).toContain(CORRECTION_TEXTS.de.patch!.intro)
    expect(patchCorrectionForLocale('de')({ ...args, truncated: true })).toBe(CORRECTION_TEXTS.de.patch!.truncated)
    expect(patchCorrectionForLocale('en')(args)).toBe(patchCorrectionFor(args))
    expect(patchCorrectionForLocale({ ...CORRECTION_TEXTS.en, patch: { intro: 'X', truncated: 'Y', language: '' } })(args)).toBe('X\n\n- f')
  })
})

describe('existing output stays as it was', () => {
  it('pins storyOnlySection and correctionPrompt', () => {
    expect(storyOnlySection()).toBe([
      '## Story only',
      'There is no rules system for this campaign. Write the story only.',
      '- Use only the core entry types; do not use any other ref prefix and do not add `extensions`, `fields` or `rules`.',
      '- Write encounters as narrative text (who, where, what is at stake); give no stat blocks, numbers of hit points or challenge values.',
      '- Keep every name from the facts exactly as written.',
      '- A secret needs at least three clues that appear in other entries.'
    ].join('\n'))
    expect(correctionPrompt({ errors: [{ path: 'a.b', text: 'bad' }] })).toBe(`${CORRECTION_TEXTS.en.intro}\n\n- \`a.b\`: bad`)
  })
})

describe('correctionLoop with patchCorrectionFor', () => {
  it('sends the patch correction in round 2', async () => {
    const prompts: string[] = []
    const answers = ['{"ops": [{"op": "nope"}]}', '{"ops": []}']
    const out = await correctionLoop({
      prompt: revisePrompt({ request: 'x' }),
      run: async (prompt) => {
        prompts.push(prompt)
        return answers[prompts.length - 1]!
      },
      evaluate: a => a.includes('nope') ? { ok: false, findings: [{ path: 'ops[0].op', text: 'unknown op' }] } : { ok: true, result: a, findings: [] },
      buildCorrection: patchCorrectionFor
    })
    expect(out.ok).toBe(true)
    expect(prompts[1]).toBe(patchCorrection({ truncated: false, findings: [{ path: 'ops[0].op', text: 'unknown op' }] }))
    expect(prompts[1]).toContain('`ops[0].op`: unknown op')
  })
})
