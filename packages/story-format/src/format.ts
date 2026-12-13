// The story format: a campaign as an AI writes it. Only the story lives here (places, people, factions, quests,
// secrets with clues, events, clocks, sessions, encounters and their links); rules values and rolled content come
// from the application. Shapes are loose on purpose: AI output is checked by checkDraft, not by the type system.

export const FORMAT_ID = 'rpg-ai/story'
export const FORMAT_VERSION = 1

// Entry types of the core. An extension may allow more (option `types` of checkDraft).
export const CORE_TYPES = ['adventure', 'place', 'npc', 'faction', 'quest', 'secret', 'item', 'clock', 'event', 'note', 'table'] as const

// Prefix of encounter refs (`enc:ambush`); encounters are not entries but can be linked from sessions
export const ENCOUNTER_PREFIX = 'enc'

// Link roles the core understands; any other role is kept as free text
export const CORE_ROLES = ['lives', 'works', 'member', 'leader', 'host', 'owner', 'hook', 'clue', 'seat', 'enemy', 'ally', 'at', 'target', 'patron'] as const

// Fields (inside `fields`) that the core itself defines for some types; an extension may add more or narrow them
export const CORE_FIELDS: Readonly<Record<string, Readonly<Record<string, { type: 'integer' | 'string', minimum?: number }>>>> = {
  clock: { segments: { type: 'integer', minimum: 1 }, filled: { type: 'integer', minimum: 0 } },
  event: { when: { type: 'string' } },
  table: { die: { type: 'string' } }
}
export const RUMOR_TRUTHS = ['true', 'half', 'false'] as const

// Sections of a session's preparation (one evening), each `{ text, links }`
export const CORE_SECTIONS = ['characters', 'opening', 'scenes', 'secrets', 'places', 'npcs', 'encounters', 'rewards'] as const

// A ref is `type:key`: lower-case letters, digits and dashes
export const REF_PATTERN = /^([a-z][a-zA-Z0-9]*):([a-z0-9][a-z0-9-]*)$/

// Shapes loose enough for AI output; every value may be missing or of the wrong kind until checkDraft has run
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = Record<string, any>

export interface StoryLink {
  target: string
  role?: string
}

export interface StoryDraft {
  format?: string
  version?: number
  extensions?: string[]
  idea?: string
  campaign: Loose
  entries: Loose[]
  encounters: Loose[]
  sessions: Loose[]
}
