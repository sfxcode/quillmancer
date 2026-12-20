import { describe, expect, it } from 'vitest'
import { checkDraft, checkIdea, findingText, IDEA_FORMAT_ID, ideaSkeleton, normalizeIdea } from '../src'

// A tiny invented system, so the idea layer is proven neutral: its own regions, monsters and levels 1-10
const testWorld = {
  regions: ['Glasmarsh', 'Ember Coast'],
  monsters: ['Reed Wraith', 'Salt Crab']
}

describe('normalizeIdea', () => {
  it('fills defaults for an empty input', () => {
    const idea = normalizeIdea(undefined)
    expect(idea).toMatchObject({ format: IDEA_FORMAT_ID, version: 1, title: '', levelFrom: 1, levelTo: 3, groupSize: 4, sessions: 3, detail: 'normal', blocks: [], wantedCreatures: [], fixedNames: [], extensions: {} })
  })

  it('orders ranges, clamps numbers and drops empty blocks and non-object extensions', () => {
    const idea = normalizeIdea({
      title: ' The Reed Wraith ', levelFrom: 9, levelTo: '4', hoursFrom: 6, hoursTo: 3, groupSize: 99, detail: 'huge',
      tone: ['eerie', '', 3], blocks: [{ key: 'foes', title: 'Foes', text: ' A wraith ', gmOnly: true }, { key: 'empty', text: '  ' }, 'x'],
      extensions: { testworld: { region: 'Glasmarsh' }, broken: 'text' }
    }, { levels: [1, 10] })
    expect(idea).toMatchObject({ title: 'The Reed Wraith', levelFrom: 4, levelTo: 9, hoursFrom: 3, hoursTo: 6, groupSize: 20, detail: 'normal', tone: ['eerie'] })
    expect(idea.blocks).toEqual([{ key: 'foes', title: 'Foes', text: 'A wraith', gmOnly: true }])
    expect(idea.extensions).toEqual({ testworld: { region: 'Glasmarsh' } })
  })
})

describe('wanted creatures and fixed names', () => {
  it('keeps them unique, trimmed and in order; a plain string is a creature name', () => {
    const idea = normalizeIdea({
      wantedCreatures: ['Reed Wraith', { name: ' Salt Crab ', role: 'guardian', count: '3' }, { name: 'reed wraith', count: 2 }, { role: 'x' }, { name: 'Bog Hag', count: 0 }],
      fixedNames: ['Glasmarsh', ' Ferry of Osk ', 'glasmarsh', '', 7]
    })
    expect(idea.wantedCreatures).toEqual([{ name: 'Reed Wraith' }, { name: 'Salt Crab', role: 'guardian', count: 3 }, { name: 'Bog Hag', count: 1 }])
    expect(idea.fixedNames).toEqual(['Glasmarsh', 'Ferry of Osk'])
  })

  it('hints at a wanted creature outside the catalogue', () => {
    const { findings } = checkIdea({ title: 'T', premise: 'P', wantedCreatures: ['Reed Wraith', 'Kraken'] }, { creatures: testWorld.monsters })
    expect(findings.map(f => `${f.path} ${f.code}`)).toEqual(['wantedCreatures[1].name ideaUnknownCreature'])
  })
})

describe('checkIdea', () => {
  it('only rejects a non-object', () => {
    expect(checkIdea([]).findings.map(f => f.code)).toEqual(['ideaNotAnObject'])
    expect(checkIdea({}).idea).toBeDefined()
  })

  it('hints at adjusted levels, missing title and content and unknown extensions', () => {
    const { findings } = checkIdea({ format: 'other', levelFrom: 0, levelTo: 12, extensions: { testworld: {}, other: {} } }, { levels: [1, 10], extensions: ['testworld'] })
    expect(findings.map(f => `${f.level} ${f.path} ${f.code}`)).toEqual([
      'hint format ideaWrongFormat',
      'hint levelFrom ideaLevelAdjusted',
      'hint levelTo ideaLevelAdjusted',
      'hint title ideaNoTitle',
      'hint premise ideaNoContent',
      'hint extensions.other ideaUnknownExtension'
    ])
    expect(findingText(findings[1]!)).toBe('Level "0" is not usable; 1 is used instead.')
  })
})

describe('ideaSkeleton', () => {
  it('frames a draft that the core check accepts once the test extension fills it', () => {
    const idea = normalizeIdea({ id: 'idea-7', title: 'The Reed Wraith', sessions: 2, levelFrom: 2, levelTo: 4, extensions: { testworld: { region: testWorld.regions[0] } } }, { levels: [1, 10] })
    const draft = ideaSkeleton(idea)
    expect(draft).toMatchObject({ format: 'quillmancer/story', version: 1, extensions: ['testworld'], idea: 'idea-7', campaign: { name: 'The Reed Wraith' } })
    expect(draft.sessions.map(s => s.number)).toEqual([1, 2])

    for (const s of draft.sessions) s.title = `Night ${s.number}`
    draft.entries.push(
      { ref: 'place:marsh', type: 'place', name: testWorld.regions[0], description: 'Reeds as far as the eye can see.' },
      { ref: 'secret:wraith', type: 'secret', name: 'The wraith was the ferryman', description: '' },
      { ref: 'npc:ada', type: 'npc', name: 'Ada', links: [{ target: 'place:marsh', role: 'lives' }, { target: 'secret:wraith', role: 'clue' }] }
    )
    draft.encounters.push({ ref: 'enc:reeds', name: 'In the reeds', place: 'place:marsh', participants: [{ target: `monster:${testWorld.monsters[0]}`, count: 1 }] })
    const result = checkDraft(draft as unknown as Record<string, unknown>, { externalPrefixes: ['monster'], minClues: 1 })
    expect(result.findings.filter(f => f.level === 'error')).toEqual([])
  })
})
