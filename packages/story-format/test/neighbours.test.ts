// a module of the neighbour 5e-schema mapped onto the story format, to see what fits and what does not. The sample
// below has the shape of the sample module in that repository (title, chapters with encounters, participants by
// `creature_id` with a quantity and an optional name), written in our own words. Read-only: nothing is exported back.
import { describe, expect, it } from 'vitest'
import { checkDraft, readDraft } from '../src'

interface Module5e {
  title: string
  chapters: { title: string, desc?: string, encounters: { name: string, desc?: string, participants: { creature_id: string, quantity?: number, name?: string }[] }[] }[]
}

const sample: Module5e = {
  title: 'Sample module',
  chapters: [
    { title: 'Chapter 1', desc: 'The first part.', encounters: [
      { name: 'Some cultists', desc: 'They are waiting.', participants: [{ creature_id: 'cultist', quantity: 4 }, { creature_id: 'cultist', quantity: 1, name: 'Boss Cultist' }] },
      { name: 'Ambush', participants: [{ creature_id: 'dire_wolf', quantity: 3, name: 'The Pet' }] }
    ] },
    { title: 'The Last Chapter', encounters: [{ name: 'The undead', participants: [{ creature_id: 'buff_skeleton', quantity: 6 }] }] }
  ]
}

const key = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// A module becomes a draft: a chapter has no counterpart in the format, so each becomes a session (its encounters are
// linked from the section `encounters`); creature ids become external `creature:` refs
function toDraft(module: Module5e): Record<string, unknown> {
  const encounters = module.chapters.flatMap(c => c.encounters.map(e => ({
    ref: `enc:${key(e.name)}`,
    name: e.name,
    ...(e.desc ? { notes: e.desc } : {}),
    participants: e.participants.map(p => ({ target: `creature:${p.creature_id}`, ...((p.quantity ?? 1) > 1 ? { count: p.quantity } : {}), ...(p.name ? { name: p.name } : {}) }))
  })))
  return {
    format: 'quillmancer/story',
    version: 1,
    campaign: { name: module.title },
    entries: [{ ref: 'adventure:module', type: 'adventure', name: module.title }],
    encounters,
    sessions: module.chapters.map((c, i) => ({
      number: i + 1,
      title: c.title,
      sections: { ...(c.desc ? { opening: { text: c.desc } } : {}), encounters: { links: c.encounters.map(e => `enc:${key(e.name)}`) } }
    }))
  }
}

describe('a 5e-schema module as a story draft', () => {
  const draft = toDraft(sample)

  it('fits: encounters, participants with count and name, chapter text', () => {
    const result = checkDraft(draft, { externalPrefixes: ['creature'] })
    expect(result.findings).toEqual([])
    const enc = (draft.encounters as { participants: unknown[] }[])[0]!
    expect(enc.participants).toEqual([{ target: 'creature:cultist', count: 4 }, { target: 'creature:cultist', name: 'Boss Cultist' }])
  })

  it('reads the creatures as the application\'s business: without the prefix every participant is unknown', () => {
    const codes = checkDraft(draft).findings.map(f => f.code)
    expect(codes.every(c => c === 'unknownRef')).toBe(true)
    expect(codes).toHaveLength(4)
  })

  it('does not fit: an entry cannot link to an encounter, so a chapter cannot hold its encounters', () => {
    const answer = { ...draft, entries: [{ ref: 'adventure:module', type: 'adventure', name: 'M', links: ['enc:ambush'] }] }
    expect(checkDraft(answer, { externalPrefixes: ['creature'] }).findings.map(f => `${f.code} ${f.path}`)).toEqual(['unknownRef entries[0].links[0]'])
  })

  it('does not fit: the module\'s stat blocks, licence and copyright have no place in the draft', () => {
    const read = readDraft(JSON.stringify({ ...draft, creatures: [{ id: 'buff_skeleton' }], license: 'OGL', copyright: 'x' }))
    // Unknown keys are kept and not checked: nothing is lost, nothing is understood
    expect(read.data!.license).toBe('OGL')
    expect(checkDraft(read.data!, { externalPrefixes: ['creature'] }).findings).toEqual([])
  })
})
