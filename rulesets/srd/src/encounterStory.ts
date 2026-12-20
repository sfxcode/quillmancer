// A rolled encounter as an entry of the story format: the creatures become `creature:`
// participants the SRD extension's check accepts, so a generated encounter can go into a draft as it is, and a line of
// facts for the prompt so the AI starts from what was rolled.
import type { Encounter, EncounterDanger } from '@sfxcode/quillmancer-generators'
import type { SrdLanguage } from './data.ts'
import { SRD_LOCALES } from './ruleset.ts'
import { CREATURE_PREFIX } from './story.ts'

export interface StoryEncounter {
  ref: string
  name: string
  place?: string
  difficulty?: 'easy' | 'medium' | 'hard' | 'deadly'
  notes?: string
  participants: { target: string, count?: number }[]
}

export interface EncounterStoryOptions {
  // `enc:<key>`; default `enc:<id of the encounter>`
  ref?: string
  name: string
  // A ref of a place in the draft (`place:mill`)
  place?: string
  // Sets the difficulty: low is easy, moderate medium, high hard
  danger?: EncounterDanger
  // Default: the encounter's hook
  notes?: string
}

const DIFFICULTY: Record<EncounterDanger, NonNullable<StoryEncounter['difficulty']>> = { low: 'easy', moderate: 'medium', high: 'hard' }

// Creatures are named as the encounter names them (the ruleset's language); the check reads English and German names
export function encounterToStory(encounter: Encounter, options: EncounterStoryOptions): StoryEncounter {
  const notes = options.notes ?? encounter.hook
  return {
    ref: options.ref ?? `enc:${encounter.id}`,
    name: options.name,
    ...(options.place ? { place: options.place } : {}),
    ...(options.danger ? { difficulty: DIFFICULTY[options.danger] } : {}),
    ...(notes ? { notes } : {}),
    participants: encounter.creatures.map(c => ({ target: `${CREATURE_PREFIX}:${c.name}`, ...(c.count > 1 ? { count: c.count } : {}) }))
  }
}

// "Encounter (moderate, 3000 XP): 3 × Ghoul, 1 × Ghast. They guard a thing they will not name." – the danger and the
// budget in the language's words
export function encounterFact(encounter: Encounter, danger: EncounterDanger, language: SrdLanguage = 'en'): string {
  const creatures = encounter.creatures.map(c => `${c.count} × ${c.name}`).join(', ')
  const locale = SRD_LOCALES[language]
  return locale.encounterFact({ danger: locale.dangers[danger], budget: encounter.budget, creatures, hook: encounter.hook })
}
