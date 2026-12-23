import { describe, expect, it } from 'vitest'
import { createMatcher, editDistance, normalizeName, similarity } from '../src'

const creatures = [
  { name: 'Wolf', tags: ['forest'] },
  { name: 'Werewolf', tags: ['forest'] },
  { name: 'Brown Bear', tags: ['forest', 'mountains'] },
  { name: 'Cave Bear', tags: ['caves'] },
  { name: 'Skeleton' },
  { name: 'Will-o\'-the-wisp', aliases: ['Wisp'], tags: ['swamp'] },
  { name: 'Giant Rat' }
]

describe('normalizeName', () => {
  it('removes case, accents, ligatures and punctuation', () => {
    expect(normalizeName('  \u00C9lan\u2014Vital ')).toBe('elan vital')
    expect(normalizeName('Stra\u00DFe')).toBe('strasse')
    expect(normalizeName('\u00C6gir')).toBe('aegir')
    expect(normalizeName('Will-o\'-the-wisp')).toBe('will o the wisp')
  })
})

describe('similarity', () => {
  it('counts edits and swapped letters', () => {
    expect(editDistance('wolf', 'wofl')).toBe(1)
    expect(editDistance('kitten', 'sitting')).toBe(3)
    expect(similarity('skeleton', 'skeletn')).toBeCloseTo(0.875)
  })

  it('scores a contained name of at least four letters', () => {
    expect(similarity('bear', 'brown bear')).toBeGreaterThan(0.8)
    expect(similarity('rat', 'giant rat')).toBeGreaterThan(0.5)
    expect(similarity('rat', 'giant rat')).toBeLessThan(0.7)
    expect(similarity('rat', 'ratling')).toBeLessThan(0.5)
  })
})

describe('createMatcher', () => {
  const matcher = createMatcher(creatures)

  it('matches names and aliases exactly, ignoring case and accents', () => {
    expect(matcher.match('wolf')).toMatchObject({ match: 'Wolf', kind: 'exact' })
    expect(matcher.match('WISP')).toMatchObject({ match: 'Will-o\'-the-wisp', kind: 'exact' })
  })

  it('guesses a clear fuzzy match and lists candidates', () => {
    const result = matcher.match('Skeletn')
    expect(result).toMatchObject({ match: 'Skeleton', kind: 'fuzzy' })
    expect(result.candidates[0]).toEqual({ name: 'Skeleton', score: 0.88 })
  })

  it('leaves close calls and unknown names to the user', () => {
    expect(matcher.match('Bear')).toMatchObject({ kind: 'none' })
    expect(matcher.match('Bear').candidates.map(c => c.name).slice(0, 2)).toEqual(['Cave Bear', 'Brown Bear'])
    expect(matcher.match('Dragon')).toMatchObject({ kind: 'none' })
  })

  it('ranks by shared tags', () => {
    expect(matcher.match('Bear', { tags: ['Mountains'] })).toMatchObject({ match: 'Brown Bear', kind: 'fuzzy' })
  })

  it('uses remembered choices and variants', () => {
    expect(createMatcher(creatures, { remembered: { 'Big Rat': 'Giant Rat' } }).match('big rat'))
      .toMatchObject({ match: 'Giant Rat', kind: 'exact' })
    const plural = createMatcher(creatures, { variants: n => (n.endsWith('es') ? [n.slice(0, -2), n.slice(0, -1)] : n.endsWith('s') ? [n.slice(0, -1)] : []) })
    expect(plural.match('Wolfs')).toMatchObject({ match: 'Wolf', kind: 'exact' })
    expect(plural.match('Skeletons')).toMatchObject({ match: 'Skeleton', kind: 'exact' })
  })

  it('respects the minimum score', () => {
    expect(createMatcher(creatures, { minScore: 0.95 }).match('Skeletn')).toMatchObject({ kind: 'none' })
  })

  it('keeps the marks of a 3-letter name', () => {
    const names = (input: string) => createMatcher(['Brown B\u00E4r', 'Ice b\u00E4r', 'Incubar', 'Sandbar']).match(input).candidates.map(c => c.name)
    expect(names('B\u00E4r')).toEqual(['Ice b\u00E4r', 'Brown B\u00E4r'])
    expect(names('Bar')).toEqual(expect.arrayContaining(['Incubar', 'Sandbar', 'Ice b\u00E4r']))
  })
})

describe('createMatcher ties', () => {
  it('orders equal scores by code point, independent of the runtime locale', () => {
    const { candidates } = createMatcher([{ name: 'Rat a' }, { name: 'Rat B' }, { name: 'Rat C' }]).match('Rat')
    expect(candidates.map(c => c.name)).toEqual(['Rat B', 'Rat C', 'Rat a'])
  })
})
