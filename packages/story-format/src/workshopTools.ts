import type { StoryIdea } from './idea'
import type { MatcherOptions } from './match'
import { createMatcher, normalizeName } from './match'
import type { WorkshopStoryCheck } from './workshop'

// Pieces every system's workshop needs, so a ruleset only passes its data in. All pure.

// ---- Names of a catalogue in a draft -------------------------------------------------------------------------------

/**
 * A name of a catalogue that the draft uses, with the path it stands at: in an entry's ref (`ref:kind:name`) or in a
 * mention inside a text (`@[kind:name]`)
 */
export interface CatalogueRef {
  path: string
  kind: string
  name: string
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The external refs of a draft with their kind and name, for resolving against catalogues. */
export function draftCatalogueRefs(draft: unknown, kinds: readonly string[]): CatalogueRef[] {
  const alternatives = kinds.map(escape).join('|')
  const ref = new RegExp(`^(?:ref:)?(${alternatives}):(.+)$`)
  const mention = new RegExp(`@\\[(${alternatives}):([^\\]]+)\\]`, 'g')
  const found: CatalogueRef[] = []
  const walk = (value: unknown, path: string): void => {
    if (typeof value === 'string') {
      const direct = ref.exec(value)
      if (direct) found.push({ path, kind: direct[1]!, name: direct[2]!.trim() })
      else for (const m of value.matchAll(mention)) found.push({ path, kind: m[1]!, name: m[2]!.trim() })
    } else if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, `${path}[${i}]`))
    } else if (isObject(value)) {
      for (const [key, item] of Object.entries(value)) walk(item, path ? `${path}.${key}` : key)
    }
  }
  if (kinds.length) walk(draft, '')
  return found
}

/** The names of one catalogue kind. */
export interface CatalogueList {
  names: readonly string[]
  // What kind of name, in the language of the check (e.g. "creature")
  label: string
}

/** Options of `checkCatalogueRefs`. */
export interface CatalogueCheckOptions extends Pick<MatcherOptions, 'variants'> {
  // The hint for a name that matched a catalogue name only closely
  matched: (input: string, match: string) => string
}

/**
 * Checks every catalogue name of the draft against its list: a close match gives a hint, an unknown name goes to
 * `names` with the closest candidates. Kinds without a list are left alone.
 */
export function checkCatalogueRefs(draft: unknown, lists: Readonly<Record<string, CatalogueList>>, options: CatalogueCheckOptions): WorkshopStoryCheck {
  const matchers = new Map<string, ReturnType<typeof createMatcher>>()
  const result: WorkshopStoryCheck = { lines: [], names: [] }
  for (const ref of draftCatalogueRefs(draft, Object.keys(lists))) {
    const list = lists[ref.kind]!
    let matcher = matchers.get(ref.kind)
    if (!matcher) matchers.set(ref.kind, matcher = createMatcher(list.names, { variants: options.variants }))
    const found = matcher.match(ref.name)
    if (found.kind === 'fuzzy' && found.match && normalizeName(found.match) !== normalizeName(ref.name)) {
      result.lines.push({ level: 'hint', path: ref.path, text: options.matched(ref.name, found.match) })
    } else if (found.kind === 'none') {
      result.names.push({ path: ref.path, input: ref.name, label: list.label, candidates: found.candidates.map(c => c.name) })
    }
  }
  return result
}

// ---- Scope ---------------------------------------------------------------------------------------------------------

/** The part of a story the workshop works on. */
export type WorkshopScope = 'short' | 'medium' | 'long'

/**
 * How much the story should hold: up to 2 sessions short, up to 4 medium, else long; a brief idea one step smaller,
 * a detailed one one step larger
 */
export function workshopScope(idea: Pick<StoryIdea, 'sessions' | 'detail'>): WorkshopScope {
  const steps = ['short', 'medium', 'long'] as const
  const base = idea.sessions <= 2 ? 0 : idea.sessions <= 4 ? 1 : 2
  const index = base + (idea.detail === 'brief' ? -1 : idea.detail === 'detailed' ? 1 : 0)
  return steps[Math.min(2, Math.max(0, index))]!
}

// ---- Entries of a catalogue that fit a group -----------------------------------------------------------------------

/** An entry with a level, for `entriesForLevels`. */
export interface LevelledEntry {
  name: string
  level?: number
}

/** Options of `entriesForLevels`. */
export interface FitOptions<T> {
  // At most this many go in (default 80)
  limit?: number
  // Entries up to this many levels above the group's highest still fit (default 3)
  above?: number
  // A further condition of the system, e.g. where a creature lives
  filter?: (entry: T) => boolean
}

/**
 * The entries whose level lies between the group's lowest level and `above` levels over its highest, sorted by level
 * and name. Over the limit an even sample across all levels comes back instead of the first in alphabetical order.
 */
export function entriesForLevels<T extends LevelledEntry>(all: readonly T[], from: number, to: number, options: FitOptions<T> = {}): T[] {
  const limit = options.limit ?? 80
  const above = options.above ?? 3
  const fits = all
    .filter(e => typeof e.level === 'number' && e.level >= from && e.level <= to + above && (!options.filter || options.filter(e)))
    .sort((a, b) => a.level! - b.level! || a.name.localeCompare(b.name))
  if (fits.length <= limit) return fits
  const step = fits.length / limit
  return Array.from({ length: limit }, (_, i) => fits[Math.floor(i * step)]!)
}
