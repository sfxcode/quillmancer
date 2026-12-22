// The story format: a campaign as an AI writes it. Only the story lives here (places, people, factions, quests,
// secrets with clues, events, clocks, sessions, encounters and their links); rules values and rolled content come
// from the application. Shapes are loose on purpose: AI output is checked by checkDraft, not by the type system.

/** The id of the story format, written into the `format` key of a draft. */
export const FORMAT_ID = 'quillmancer/story'
/** The current version of the story format. */
export const FORMAT_VERSION = 1

/** Entry types of the core. An extension may allow more (option `types` of checkDraft). */
export const CORE_TYPES = ['adventure', 'place', 'npc', 'faction', 'quest', 'secret', 'item', 'clock', 'event', 'note', 'table'] as const

/** Prefix of encounter refs (`enc:ambush`); encounters are not entries but can be linked from sessions */
export const ENCOUNTER_PREFIX = 'enc'

/** Link roles the core understands; any other role is kept as free text */
export const CORE_ROLES = ['lives', 'works', 'member', 'leader', 'host', 'owner', 'hook', 'clue', 'seat', 'enemy', 'ally', 'at', 'target', 'patron'] as const

/** Fields (inside `fields`) that the core itself defines for some types; an extension may add more or narrow them */
export const CORE_FIELDS: Readonly<Record<string, Readonly<Record<string, { type: 'integer' | 'string', minimum?: number }>>>> = {
  clock: { segments: { type: 'integer', minimum: 1 }, filled: { type: 'integer', minimum: 0 } },
  event: { when: { type: 'string' } },
  table: { die: { type: 'string' } }
}
/** The allowed values of a rumor's `truth`. */
export const RUMOR_TRUTHS = ['true', 'half', 'false'] as const
/** The allowed encounter difficulties. */
export const DIFFICULTIES = ['easy', 'medium', 'hard', 'deadly'] as const

/** Sections of a session's preparation (one evening), each `{ text, links }` */
export const CORE_SECTIONS = ['characters', 'opening', 'scenes', 'secrets', 'places', 'npcs', 'encounters', 'rewards'] as const

/** A ref is `type:key`: lower-case letters, digits and dashes */
export const REF_PATTERN = /^([a-z][a-zA-Z0-9]*):([a-z0-9][a-z0-9-]*)$/

/**
 * The keys that hold one ref, by the object they sit in. The checker and the JSON schema read this table, and
 * test/parity.test.ts keeps both, the spec text and the table in step: a ref key that is added here is checked, typed
 * in the schema and described, or a test fails. (Refs in `parent`, `links`, `participants` and the links of a session
 * section have their own rules and are checked by name.)
 */
export const REF_KEYS = {
  rumor: ['source', 'carrier'],
  conversation: ['place', 'quest'],
  encounter: ['place'],
  session: ['adventure']
} as const satisfies Record<string, readonly string[]>

/** The keys of text that may mention `@[type:key]`, by the object they sit in */
export const MENTION_KEYS = {
  entry: ['description', 'playerInfo'],
  row: ['text'],
  rumor: ['text'],
  room: ['readAloud', 'notes'],
  conversation: ['occasion', 'goal', 'opening', 'ending', 'playerText'],
  topic: ['topic', 'answer', 'withholds'],
  encounter: ['notes'],
  section: ['text']
} as const satisfies Record<string, readonly string[]>

/** The kinds of object that carry ref keys (see `REF_KEYS`). */
export type RefOwner = keyof typeof REF_KEYS
/** The kinds of object that carry text with mentions (see `MENTION_KEYS`). */
export type MentionOwner = keyof typeof MENTION_KEYS

/**
 * Shapes loose enough for AI output; every value may be missing or of the wrong kind until checkDraft has run
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = Record<string, any>

/** A link from an entry to another entry, with an optional role. */
export interface StoryLink {
  target: string
  role?: string
}

/** A story draft: campaign, entries, encounters and sessions. */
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
