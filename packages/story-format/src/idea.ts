// The idea: what a game master wants before any story exists (premise, tone, size, level range, building blocks).
// It is the second document of the format: a prompt is built from it, and a draft written from it names it in its
// `idea` field. System-neutral: a system's own settings (regions, gods, classes …) live under `extensions[name]`,
// read and checked by that extension, never here.
import type { Loose, StoryDraft } from './format'
import { FORMAT_ID, FORMAT_VERSION } from './format'
import { Findings } from './findings'
import type { Finding } from './findings'

/** The id of the idea format, written into the `format` key of an idea. */
export const IDEA_FORMAT_ID = 'quillmancer/idea'
/** The current version of the idea format. */
export const IDEA_VERSION = 1

/** The allowed levels of detail of an idea. */
export const DETAIL_LEVELS = ['brief', 'normal', 'detailed'] as const
/** The allowed lethality levels of an idea. */
export const LETHALITIES = ['lenient', 'normal', 'hard'] as const
/** The allowed reward levels of an idea. */
export const REWARD_LEVELS = ['sparse', 'normal', 'generous'] as const

/** One of `DETAIL_LEVELS`. */
export type DetailLevel = typeof DETAIL_LEVELS[number]
/** One of `LETHALITIES`. */
export type Lethality = typeof LETHALITIES[number]
/** One of `REWARD_LEVELS`. */
export type RewardLevel = typeof REWARD_LEVELS[number]

/** One building block of the idea (opponents, places, twists …) as Markdown; `gmOnly` marks spoilers */
export interface IdeaBlock {
  key: string
  title: string
  text: string
  gmOnly?: boolean
}

/**
 * A creature the game master wants in the story: `name` is an entry of the application's creature catalogue, `role`
 * a free word or a code of the extension (main opponent, guardian …), `count` how many appear together
 */
export interface WantedCreature {
  name: string
  role?: string
  count?: number
}

/** Length and count limits applied when an idea is normalized. */
export const IDEA_LIMITS = { wantedCreatures: 40, fixedNames: 100, name: 120 }

/** The short brief a story is written from: premise, setting, tone and wishes. */
export interface StoryIdea {
  format: typeof IDEA_FORMAT_ID
  version: number
  id?: string
  title: string
  // A few sentences: what the story is about
  premise: string
  tone: string[]
  // Where it plays, as free text; exact region names belong to an extension
  setting: string
  // Abstract level range of the group (a system shows it in its own terms)
  levelFrom: number
  levelTo: number
  groupSize: number
  sessions: number
  hoursFrom: number
  hoursTo: number
  detail: DetailLevel
  lethality: Lethality
  reward: RewardLevel
  blocks: IdeaBlock[]
  // Creatures to use as written, and names (people, places, things) the AI must keep exactly
  wantedCreatures: WantedCreature[]
  fixedNames: string[]
  extensions: Record<string, Loose>
}

/** Options of `checkIdea` and `normalizeIdea`: the allowed values of an idea. */
export interface IdeaOptions {
  // Lowest and highest level the system knows (default 0 to 50)
  levels?: readonly [number, number]
  // Extensions the application understands; others are kept but give a hint
  extensions?: readonly string[]
  // Names of the creature catalogue; a wanted creature outside it gives a hint
  creatures?: readonly string[]
}

/** The result of `checkIdea`: the normalized idea and the findings. */
export interface IdeaCheckResult {
  idea?: StoryIdea
  findings: Finding[]
}

const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const texts = (v: unknown) => (Array.isArray(v) ? v.map(text).filter(Boolean) : [])

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? v as T : fallback
}

function whole(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : Number.NaN
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback
}

function creature(v: unknown): WantedCreature | undefined {
  const d = isObject(v) ? v : typeof v === 'string' ? { name: v } : undefined
  const name = d ? text(d.name).slice(0, IDEA_LIMITS.name) : ''
  if (!d || !name) return undefined
  const c: WantedCreature = { name }
  if (text(d.role)) c.role = text(d.role).slice(0, IDEA_LIMITS.name)
  const count = whole(d.count, Number.NaN, 1, 99)
  if (Number.isFinite(count)) c.count = count
  return c
}

// Unique by name (the first one wins), in the given order
function unique<T>(list: T[], key: (t: T) => string, max: number): T[] {
  const seen = new Set<string>()
  return list.filter((t) => {
    const k = key(t).toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  }).slice(0, max)
}

function block(v: unknown): IdeaBlock | undefined {
  if (!isObject(v)) return undefined
  const b: IdeaBlock = { key: text(v.key), title: text(v.title), text: typeof v.text === 'string' ? v.text.trim() : '' }
  if (v.gmOnly === true) b.gmOnly = true
  return b.text ? b : undefined
}

/** Any object as a complete idea: missing or unusable values fall back to defaults, ranges are ordered */
export function normalizeIdea(input: unknown, options: IdeaOptions = {}): StoryIdea {
  const d = isObject(input) ? input : {}
  const [min, max] = options.levels ?? [0, 50]
  const levels = [whole(d.levelFrom, min === 0 ? 1 : min, min, max), whole(d.levelTo, Number.NaN, min, max)]
  if (!Number.isFinite(levels[1])) levels[1] = Math.min(max, levels[0]! + 2)
  const hours = [whole(d.hoursFrom, 4, 1, 24), whole(d.hoursTo, Number.NaN, 1, 24)]
  if (!Number.isFinite(hours[1])) hours[1] = hours[0]!
  const [levelFrom, levelTo] = levels[0]! <= levels[1]! ? levels : [levels[1], levels[0]]
  const [hoursFrom, hoursTo] = hours[0]! <= hours[1]! ? hours : [hours[1], hours[0]]
  const idea: StoryIdea = {
    format: IDEA_FORMAT_ID,
    version: IDEA_VERSION,
    title: text(d.title),
    premise: typeof d.premise === 'string' ? d.premise.trim() : '',
    tone: texts(d.tone),
    setting: text(d.setting),
    levelFrom: levelFrom!,
    levelTo: levelTo!,
    groupSize: whole(d.groupSize, 4, 1, 20),
    sessions: whole(d.sessions, 3, 1, 50),
    hoursFrom: hoursFrom!,
    hoursTo: hoursTo!,
    detail: oneOf(d.detail, DETAIL_LEVELS, 'normal'),
    lethality: oneOf(d.lethality, LETHALITIES, 'normal'),
    reward: oneOf(d.reward, REWARD_LEVELS, 'normal'),
    blocks: Array.isArray(d.blocks) ? d.blocks.map(block).filter((b): b is IdeaBlock => !!b) : [],
    wantedCreatures: unique(Array.isArray(d.wantedCreatures) ? d.wantedCreatures.map(creature).filter((c): c is WantedCreature => !!c) : [], c => c.name, IDEA_LIMITS.wantedCreatures),
    fixedNames: unique(texts(d.fixedNames).map(n => n.slice(0, IDEA_LIMITS.name)), n => n, IDEA_LIMITS.fixedNames),
    extensions: isObject(d.extensions)
      ? Object.fromEntries(Object.entries(d.extensions).filter(([, v]) => isObject(v)) as [string, Loose][])
      : {}
  }
  if (text(d.id)) idea.id = text(d.id)
  return idea
}

/**
 * Normalizes and reports what was repaired or is missing. Only a non-object is an error: an idea is a wish list,
 * and a sparse one still makes a prompt.
 */
export function checkIdea(input: unknown, options: IdeaOptions = {}): IdeaCheckResult {
  const findings = new Findings()
  if (!isObject(input)) {
    findings.error('', 'ideaNotAnObject')
    return { findings: findings.list }
  }
  if (input.format !== undefined && input.format !== IDEA_FORMAT_ID) findings.hint('format', 'ideaWrongFormat', { value: String(input.format) })
  const idea = normalizeIdea(input, options)
  const [min, max] = options.levels ?? [0, 50]
  for (const key of ['levelFrom', 'levelTo'] as const) {
    const raw = input[key]
    if (raw !== undefined && (typeof raw !== 'number' || raw < min || raw > max)) findings.hint(key, 'ideaLevelAdjusted', { value: String(raw), level: idea[key] })
  }
  if (!idea.title) findings.hint('title', 'ideaNoTitle')
  if (!idea.premise && !idea.blocks.length) findings.hint('premise', 'ideaNoContent')
  if (options.creatures) {
    const known = new Set(options.creatures)
    idea.wantedCreatures.forEach((c, i) => {
      if (!known.has(c.name)) findings.hint(`wantedCreatures[${i}].name`, 'ideaUnknownCreature', { name: c.name })
    })
  }
  if (options.extensions) {
    for (const name of Object.keys(idea.extensions)) {
      if (!options.extensions.includes(name)) findings.hint(`extensions.${name}`, 'ideaUnknownExtension', { name })
    }
  }
  return { idea, findings: findings.list }
}

/**
 * The empty frame of the draft the AI fills: envelope with the idea's id and extensions, the campaign name, one
 * adventure entry and the sessions numbered. An extension adds its own fields before the frame goes into a prompt.
 */
export function ideaSkeleton(idea: StoryIdea): StoryDraft {
  return {
    format: FORMAT_ID,
    version: FORMAT_VERSION,
    extensions: Object.keys(idea.extensions),
    ...(idea.id ? { idea: idea.id } : {}),
    campaign: { name: idea.title, description: '', playerDescription: '' },
    entries: [{ ref: 'adventure:main', type: 'adventure', name: idea.title, fields: {}, description: '' }],
    encounters: [],
    sessions: Array.from({ length: idea.sessions }, (_, i) => ({ number: i + 1, title: '', adventure: 'adventure:main', sections: {} }))
  }
}
