import { describe, expect, it } from 'vitest'
import { checkCatalogueRefs, draftCatalogueRefs, entriesForLevels, workshopScope } from '../src'

describe('draftCatalogueRefs', () => {
  const draft = {
    entries: [
      { ref: 'adventure:main', fields: { creature: 'creature:Goblin' }, description: 'The @[god:Lumen] and @[creature:Orc] come.' },
      { ref: 'place:mill', description: 'nothing' }
    ],
    encounters: [{ creatures: [{ ref: 'ref:creature:Wolf' }] }]
  }

  it('finds refs and mentions of the given kinds with their path', () => {
    expect(draftCatalogueRefs(draft, ['creature', 'god'])).toEqual([
      { path: 'entries[0].fields.creature', kind: 'creature', name: 'Goblin' },
      { path: 'entries[0].description', kind: 'god', name: 'Lumen' },
      { path: 'entries[0].description', kind: 'creature', name: 'Orc' },
      { path: 'encounters[0].creatures[0].ref', kind: 'creature', name: 'Wolf' }
    ])
  })

  it('leaves other kinds alone and does nothing without kinds', () => {
    expect(draftCatalogueRefs(draft, ['god']).map(r => r.name)).toEqual(['Lumen'])
    expect(draftCatalogueRefs(draft, [])).toEqual([])
  })
})

describe('checkCatalogueRefs', () => {
  const lists = { creature: { names: ['Goblin', 'Wolf', 'GiantSpider'], label: 'creature' } }
  const options = { matched: (input: string, match: string) => `${input} → ${match}` }

  it('keeps known names quiet, hints at a close match and lists an unknown name with candidates', () => {
    const draft = { entries: [{ description: '@[creature:Goblin] @[creature:GiantSpiders] @[creature:Dragon]' }] }
    const result = checkCatalogueRefs(draft, lists, options)
    expect(result.lines).toEqual([{ level: 'hint', path: 'entries[0].description', text: 'GiantSpiders → GiantSpider' }])
    expect(result.names).toHaveLength(1)
    expect(result.names[0]).toMatchObject({ path: 'entries[0].description', input: 'Dragon', label: 'creature' })
  })

  it('ignores kinds without a list', () => {
    expect(checkCatalogueRefs({ a: '@[god:Lumen]' }, lists, options)).toEqual({ lines: [], names: [] })
  })
})

describe('workshopScope', () => {
  it('scales the scope with sessions and detail', () => {
    expect(workshopScope({ sessions: 2, detail: 'normal' })).toBe('short')
    expect(workshopScope({ sessions: 3, detail: 'normal' })).toBe('medium')
    expect(workshopScope({ sessions: 6, detail: 'brief' })).toBe('medium')
    expect(workshopScope({ sessions: 6, detail: 'detailed' })).toBe('long')
    expect(workshopScope({ sessions: 1, detail: 'brief' })).toBe('short')
  })
})

describe('entriesForLevels', () => {
  const many = Array.from({ length: 200 }, (_, i) => ({ name: `W${String(i).padStart(3, '0')}`, level: i % 10 }))

  it('takes the levels from the group up to three above, sorted', () => {
    const picked = entriesForLevels([{ name: 'B', level: 2 }, { name: 'A', level: 2 }, { name: 'C', level: 7 }, { name: 'D', level: 5 }, { name: 'E' }], 1, 2)
    expect(picked.map(e => e.name)).toEqual(['A', 'B', 'D'])
  })

  it('samples evenly across the levels above the limit and honours the filter and limit', () => {
    const picked = entriesForLevels(many, 0, 9)
    expect(picked).toHaveLength(80)
    expect(new Set(picked.map(e => e.level)).size).toBe(10)
    expect(entriesForLevels(many, 0, 9, { limit: 10 })).toHaveLength(10)
    expect(entriesForLevels(many, 0, 9, { filter: e => e.level === 4 }).every(e => e.level === 4)).toBe(true)
  })
})
