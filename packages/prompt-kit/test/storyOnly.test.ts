import { describe, expect, it } from 'vitest'
import { CORRECTION_TEXTS, storyOnlySection } from '../src'

describe('storyOnlySection', () => {
  it('keeps the default text', () => {
    expect(storyOnlySection()).toContain('- A secret needs at least three clues that appear in other entries.')
    expect(storyOnlySection({})).toBe(storyOnlySection())
    expect(storyOnlySection({ minClues: 3, locale: 'en' })).toBe(storyOnlySection())
  })
  it('takes a custom clue count', () => {
    expect(storyOnlySection({ minClues: 2 })).toContain('at least two clues that appear')
    expect(storyOnlySection({ minClues: 1 })).toContain('at least one clue that appears')
    expect(storyOnlySection({ minClues: 12 })).toContain('at least 12 clues')
  })
  it('takes the clue rule from the locale table', () => {
    const de = storyOnlySection({ locale: 'de', minClues: 2 })
    expect(de).toContain(`- ${CORRECTION_TEXTS.de.clues!(2)}`)
    expect(de).not.toContain('A secret needs')
    expect(storyOnlySection({ locale: 'de' })).not.toBe(storyOnlySection())
  })
})
