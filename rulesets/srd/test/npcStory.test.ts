// N5: a rolled NPC goes into a draft as a story-format entry and passes the SRD extension's check
import { readFileSync } from 'node:fs'
import { npcGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import type { Npc } from '@sfxcode/quillmancer-generators'
import { describe, expect, it } from 'vitest'
import { GERMAN_NPC } from './locales/de.ts'
import { checkSrdDraft, createSrdRuleset, NPC_ROLES, npcDescription, npcFacts, npcToStory, srdName } from '../src/index.ts'
import type { SrdLanguage } from '../src/index.ts'

const campaign = JSON.parse(readFileSync(new URL('./fixtures/example-campaign.json', import.meta.url), 'utf8')) as { entries: unknown[] }

const rolled = (language: SrdLanguage, seed: number | string, input: Parameters<typeof npcGenerator.generate>[0] = {}): Npc =>
  runGenerator(npcGenerator, input, { ruleset: createSrdRuleset(language), seed })

describe('a rolled NPC as a story entry', () => {
  for (const language of ['en', 'de'] as const) {
    it(`passes the SRD check for every role at several levels (${language})`, () => {
      for (const role of NPC_ROLES) {
        for (const level of [1, 5, 12]) {
          const npc = rolled(language, `${role.id}/${level}`, { role: role.id, level, traitCount: 3 })
          const entry = npcToStory(npc, { language })
          const draft = { ...campaign, entries: [...campaign.entries, entry] }
          const result = checkSrdDraft(draft, language)
          expect(result.findings.filter(f => f.level === 'error'), `${role.id}/${level}`).toEqual([])
          const id = npc.statBlock!.slice('creature:'.length)
          expect(entry.fields?.statBlock).toBe(`ref:creature:${srdName('creatures', id, language)}`)
        }
      }
    })
  }

  it('has the ref, type, name, a place link and the description', () => {
    const npc = rolled('en', 3, { place: 'town', level: 4 })
    const entry = npcToStory(npc, { place: 'place:ashford' })
    expect(entry).toMatchObject({ ref: `npc:${npc.id}`, type: 'npc', name: npc.name, links: [{ target: 'place:ashford', role: 'lives' }] })
    expect(entry.ref).toMatch(/^npc:[a-z0-9][a-z0-9-]*$/)
    expect(entry.description).toBe(npcDescription(npc))
    expect(npcToStory(npc, { ref: 'npc:smith' }).ref).toBe('npc:smith')
    expect(npcToStory(npc).links).toBeUndefined()
  })

  it('words the description in the language, with a secret only when there is one', () => {
    let withSecret: Npc | undefined
    let without: Npc | undefined
    for (let seed = 1; seed <= 60 && !(withSecret && without); seed++) {
      const npc = rolled('en', seed, { level: 3 })
      if (npc.secret) withSecret ??= npc
      else without ??= npc
    }
    expect(npcDescription(withSecret!)).toContain(`Secret: ${withSecret!.secret!.text}.`)
    expect(npcDescription(without!)).not.toContain('Secret')
    expect(npcDescription(without!)).toMatch(/^[A-Z]\w+ \(.+\)\. Wants to /)
    expect(npcDescription(rolled('de', 3, { level: 3 }), 'de')).toMatch(GERMAN_NPC)
  })

  it('gives no stat block field for an NPC without one', () => {
    const npc = { ...rolled('en', 1), statBlock: undefined }
    expect(npcToStory(npc).fields).toBeUndefined()
  })

  it('lists one fact line per NPC with the name first', () => {
    const npcs = [rolled('en', 1), rolled('en', 2)]
    const lines = npcFacts(npcs)
    expect(lines).toHaveLength(2)
    npcs.forEach((n, i) => expect(lines[i]).toBe(`${n.name}: ${npcDescription(n)}`))
  })
})
