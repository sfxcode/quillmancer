import { oraclesWorkshop } from '@sfxcode/quillmancer-ruleset-oracles'
import { srdWorkshop } from '@sfxcode/quillmancer-ruleset-srd'
import type { WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import {
  addCustomBlock, addWantedCreature, blankIdea, blockOutline, blockRows, finishIdea, removeBlock, removeWantedCreature, renameBlock, sameIdea,
  setBlockGmOnly, setBlockText, setSetting, settingsOf
} from '../src/editor'

const glass: WorkshopRuleset = {
  id: 'glass',
  label: 'Glass Coast',
  levels: [1, 10],
  settings: [{ key: 'region', label: 'Region', kind: 'choice', options: [{ value: 'marsh', label: 'Marsh' }, { value: 'coast', label: 'Coast' }], default: 'marsh' }],
  blocks: [{ key: 'tides', title: { en: 'Tides', de: 'Gezeiten' }, hint: 'When the water moves', gmOnly: true }]
}

describe('blankIdea', () => {
  it('has the defaults of the systems', () => {
    expect(blankIdea([NEUTRAL_WORKSHOP]).extensions).toEqual({})
    expect(blankIdea([NEUTRAL_WORKSHOP, glass]).extensions.glass).toEqual({ region: 'marsh' })
  })
})

describe('a blank idea is not changed', () => {
  // The editor compares its draft (a JSON copy of the idea) with the idea as finished; for an untouched blank idea the
  // two must be the same, or the host asks about changes nobody made
  const sets: Array<[string, WorkshopRuleset[]]> = [
    ['neutral', [NEUTRAL_WORKSHOP]],
    ['glass', [NEUTRAL_WORKSHOP, glass]],
    ['srd', [NEUTRAL_WORKSHOP, srdWorkshop()]],
    ['oracles', [NEUTRAL_WORKSHOP, oraclesWorkshop()]]
  ]
  for (const [name, rulesets] of sets) {
    for (const locale of ['en', 'de'] as const) {
      it(`${name} (${locale})`, () => {
        const blank = blankIdea(rulesets, locale)
        const draft = JSON.parse(JSON.stringify(blank))
        const finished = finishIdea(draft, rulesets).idea!
        expect(sameIdea(finished, finishIdea(blank, rulesets).idea!)).toBe(true)
        // finishing again changes nothing
        expect(sameIdea(finishIdea(finished, rulesets).idea!, finished)).toBe(true)
      })
    }
  }
})

describe('blockRows', () => {
  it('lists the catalogue with the idea\'s text and the rest as the user\'s own', () => {
    const idea = blankIdea([NEUTRAL_WORKSHOP, glass])
    setBlockText(idea, 'plot', 'Go north.', 'Plot')
    idea.blocks.push({ key: 'old-system-block', title: 'From elsewhere', text: 'Kept.' })
    const rows = blockRows(idea, [NEUTRAL_WORKSHOP, glass], 'de')
    expect(rows.catalogue.find(r => r.key === 'plot')).toMatchObject({ title: 'Handlung', text: 'Go north.', custom: false })
    expect(rows.catalogue.find(r => r.key === 'tides')).toMatchObject({ title: 'Gezeiten', hint: 'When the water moves', gmOnly: true, text: '' })
    expect(rows.custom).toEqual([{ key: 'old-system-block', title: 'From elsewhere', hint: '', gmOnly: false, text: 'Kept.', custom: true, placeholder: '', template: '', tag: '' }])
  })
})

describe('block changes', () => {
  it('sets text, keeps the position, toggles gmOnly and renames', () => {
    const idea = blankIdea([NEUTRAL_WORKSHOP])
    setBlockText(idea, 'plot', 'One', 'Plot')
    setBlockText(idea, 'twists', 'Two', 'Twists', true)
    setBlockText(idea, 'plot', 'One, changed', 'Plot')
    expect(idea.blocks).toEqual([{ key: 'plot', title: 'Plot', text: 'One, changed' }, { key: 'twists', title: 'Twists', text: 'Two', gmOnly: true }])
    setBlockGmOnly(idea, 'plot', true)
    setBlockGmOnly(idea, 'twists', false)
    expect(idea.blocks.map(b => b.gmOnly)).toEqual([true, undefined])
    renameBlock(idea, 'plot', 'Main line')
    expect(idea.blocks[0]?.title).toBe('Main line')
    setBlockGmOnly(idea, 'missing', true)
    expect(idea.blocks).toHaveLength(2)
  })

  it('adds custom blocks with free keys and removes a block', () => {
    const idea = blankIdea([NEUTRAL_WORKSHOP])
    expect(addCustomBlock(idea, 'Rumours')).toBe('custom-1')
    expect(addCustomBlock(idea)).toBe('custom-2')
    removeBlock(idea, 'custom-1')
    expect(addCustomBlock(idea)).toBe('custom-1')
  })
})

describe('settings', () => {
  it('reads the settings with defaults and sets one without losing the others', () => {
    const idea = blankIdea([glass])
    setSetting(idea, glass, 'region', 'coast')
    expect(settingsOf(idea, glass)).toEqual({ region: 'coast' })
    expect(idea.extensions.glass).toEqual({ region: 'coast' })
  })
})

describe('wanted creatures', () => {
  it('adds and removes a row; an empty row is dropped when the idea is finished', () => {
    const idea = blankIdea([glass])
    addWantedCreature(idea)
    addWantedCreature(idea)
    idea.wantedCreatures[1]!.name = 'Reed Wraith'
    removeWantedCreature(idea, 0)
    expect(idea.wantedCreatures).toEqual([{ name: 'Reed Wraith' }])
    addWantedCreature(idea)
    expect(finishIdea(idea, [glass]).idea?.wantedCreatures).toEqual([{ name: 'Reed Wraith' }])
  })
})

describe('finishIdea', () => {
  it('drops empty blocks, orders ranges and normalizes the settings', () => {
    const idea = blankIdea([NEUTRAL_WORKSHOP, glass])
    idea.title = '  Reeds '
    idea.levelFrom = 9
    idea.levelTo = 3
    addCustomBlock(idea, 'Empty')
    setBlockText(idea, 'plot', 'Text', 'Plot')
    idea.extensions.glass = { region: 'moon' }
    const { idea: done } = finishIdea(idea, [NEUTRAL_WORKSHOP, glass])
    expect(done).toMatchObject({ title: 'Reeds', levelFrom: 3, levelTo: 9 })
    expect(done?.blocks.map(b => b.key)).toEqual(['plot'])
    expect(done?.extensions.glass).toEqual({ region: 'marsh' })
  })

  it('tells a changed idea from an unchanged one', () => {
    const idea = blankIdea([NEUTRAL_WORKSHOP])
    expect(sameIdea(idea, structuredClone(idea))).toBe(true)
    idea.title = 'x'
    expect(sameIdea(idea, blankIdea([NEUTRAL_WORKSHOP]))).toBe(false)
  })
})

describe('block groups, templates and conditions', () => {
  const sea: WorkshopRuleset = {
    id: 'sea',
    label: 'Sea',
    settings: [{ key: 'ships', label: 'Ships', kind: 'flag', default: false }],
    blockGroups: [{ key: 'world', title: { en: 'World', de: 'Welt' }, hint: 'Places' }, { key: 'empty', title: 'Never shown' }],
    blocks: [
      { key: 'harbour', title: 'Harbour', group: 'world', placeholder: 'A busy port', template: { en: 'Start with the quay.', de: 'Fang am Kai an.' }, tag: 'step 4' },
      { key: 'fleet', title: 'Fleet', group: 'world', when: { setting: 'ships' }, promptTitle: 'Fleets' },
      { key: 'loose', title: 'Loose' }
    ]
  }

  it('fills the templates of the blocks into a new idea, in the language', () => {
    expect(blankIdea([sea], 'de').blocks).toEqual([{ key: 'harbour', title: 'Harbour', text: 'Fang am Kai an.' }])
    expect(blankIdea([sea]).blocks[0]!.text).toBe('Start with the quay.')
  })

  it('groups the rows, drops empty groups, puts loose blocks last and offers conditional ones by setting', () => {
    const idea = blankIdea([sea])
    const keys = (g: { rows: Array<{ key: string }> }) => g.rows.map(r => r.key)
    expect(blockRows(idea, [sea]).groups.map(g => [g.title, keys(g)])).toEqual([['World', ['harbour']], ['', ['loose']]])
    setSetting(idea, sea, 'ships', true)
    const rows = blockRows(idea, [sea], 'de')
    expect(rows.groups.map(g => [g.title, keys(g)])).toEqual([['Welt', ['harbour', 'fleet']], ['', ['loose']]])
    expect(rows.catalogue.map(r => r.key)).toEqual(['harbour', 'fleet', 'loose'])
    expect(rows.catalogue[0]).toMatchObject({ placeholder: 'A busy port', template: 'Fang am Kai an.', tag: 'step 4' })
  })

  it('keeps a conditional block with text visible when its setting is off', () => {
    const idea = blankIdea([sea])
    setBlockText(idea, 'fleet', 'Three ships.', 'Fleet')
    expect(blockRows(idea, [sea]).catalogue.map(r => r.key)).toContain('fleet')
  })
})

describe('blockOutline', () => {
  it('lists the groups with their blocks and marks the ones that have text', () => {
    const idea = blankIdea([glass])
    setBlockText(idea, 'tides', 'Neap tides', 'Tides', true)
    const outline = blockOutline(blockRows(idea, [glass], 'en'))
    const items = outline.flatMap(group => group.items)
    expect(items.find(item => item.key === 'tides')).toEqual({ key: 'tides', title: 'Tides', filled: true })
    expect(items.every(item => item.title)).toBe(true)
    const empty = blockOutline(blockRows(blankIdea([glass]), [glass], 'en')).flatMap(group => group.items)
    expect(empty.find(item => item.key === 'tides')!.filled).toBe(false)
  })
})
