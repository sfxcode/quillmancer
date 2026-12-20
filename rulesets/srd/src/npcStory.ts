// A rolled NPC as an entry of the story format: the role, traits, want and secret
// become the description, the stat block a `ref:creature:` field the SRD extension's check accepts, and a line of facts for
// the prompt, so the AI keeps the names and what was rolled when it writes the story around them.
import type { Npc } from '@sfxcode/quillmancer-generators'
import type { SrdLanguage } from './data.ts'
import { srdName } from './data.ts'
import { NPC_STAT_PREFIX } from './npcRules.ts'
import { SRD_LOCALES } from './ruleset.ts'
import { CREATURE_PREFIX } from './story.ts'

export interface StoryNpc {
  ref: string
  type: 'npc'
  name: string
  description: string
  fields?: { statBlock: string }
  links?: { target: string, role: string }[]
}

export interface NpcStoryOptions {
  // `npc:<key>`; default `npc:<id of the NPC>`
  ref?: string
  // A ref of a place in the draft where the NPC lives (`place:mill`)
  place?: string
  // The language of the description and of the creature's name (default 'en')
  language?: SrdLanguage
}

// "Smith (bold, honest). Wants to pay off an old debt. Secret: is not who they say they are. They know more than they say."
export function npcDescription(npc: Npc, language: SrdLanguage = 'en'): string {
  return SRD_LOCALES[language].npcDescription({
    role: npc.role.text,
    traits: npc.traits.map(t => t.text).join(', '),
    want: npc.want.text,
    secret: npc.secret?.text,
    hook: npc.hook
  })
}

// The stat block as the check reads it: `ref:creature:<name in the language>`, or nothing when the NPC has none
function statBlockRef(npc: Npc, language: SrdLanguage): string | undefined {
  if (!npc.statBlock?.startsWith(NPC_STAT_PREFIX)) return undefined
  return `ref:${CREATURE_PREFIX}:${srdName('creatures', npc.statBlock.slice(NPC_STAT_PREFIX.length), language)}`
}

export function npcToStory(npc: Npc, options: NpcStoryOptions = {}): StoryNpc {
  const language = options.language ?? 'en'
  const statBlock = statBlockRef(npc, language)
  return {
    ref: options.ref ?? `npc:${npc.id}`,
    type: 'npc',
    name: npc.name,
    description: npcDescription(npc, language),
    ...(statBlock ? { fields: { statBlock } } : {}),
    ...(options.place ? { links: [{ target: options.place, role: 'lives' }] } : {})
  }
}

// One line per NPC for a prompt: "Oswin Stoneford: Smith (bold, honest). Wants …" – the names so far, so the AI writes
// the persons it was given under these names
export const npcFacts = (npcs: readonly Npc[], language: SrdLanguage = 'en'): string[] => npcs.map(npc => `${npc.name}: ${npcDescription(npc, language)}`)
