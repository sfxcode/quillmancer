// The story-only profile: a campaign story without any ruleset. Core types only, no external ref
// prefixes, no extension, no stat blocks or rules values. Encounters are narrative text. The credits of every free source
// used travel inside the draft as one `note` entry, so a finished story carries its attributions.
import type { CheckResult } from './check'
import type { Loose, StoryDraft } from './format'
import { checkDraft } from './check'
import { CORE_FIELDS, CORE_TYPES, REF_PATTERN } from './format'
import { describeFormat } from './spec'

/** The spec options of the story-only profile (no game system). */
export const STORY_ONLY_PROFILE = 'story-only'

/** Ref of the credits entry added by attachCredits */
export const CREDITS_REF = 'note:credits'

/** A source to credit in the story-only profile. */
export interface CreditSource {
  // What the source is, e.g. "Ironsworn oracle tables"
  name: string
  // The credit text the licence asks for, word for word
  text: string
}

/** The format description for the profile: the core spec, nothing else */
export function describeStoryOnly(): string {
  return describeFormat({ types: CORE_TYPES.map(type => ({ type, description: '' })) })
}

/** The result of `checkStoryOnlyDraft`: the draft and the findings. */
export interface StoryOnlyResult extends CheckResult {
  // Things the profile does not allow, found outside the normal findings (path and what)
  outside: Array<{ path: string, what: 'extensions' | 'fields' | 'rules' | 'externalRef' }>
}

/**
 * The normal check with no options, plus a list of what lies outside the profile: an extension id, `fields` on an entry,
 * `rules` on an encounter, or a ref with a prefix that is neither a core type nor the encounter prefix
 */
export function checkStoryOnlyDraft(answer: Record<string, unknown>): StoryOnlyResult {
  const result = checkDraft(answer)
  const outside: StoryOnlyResult['outside'] = []
  const data = answer as Loose
  if (Array.isArray(data.extensions) && data.extensions.length) outside.push({ path: 'extensions', what: 'extensions' })
  const core = new Set<string>(CORE_TYPES)
  const entries: Loose[] = Array.isArray(data.entries) ? data.entries : []
  entries.forEach((e, i) => {
    // Fields of the core (clock segments, event when …) belong to the story-only profile; any other key is a system's
    if (e && typeof e === 'object' && e.fields !== undefined) {
      const allowed = CORE_FIELDS[e.type] ?? {}
      const own = e.fields && typeof e.fields === 'object' ? Object.keys(e.fields).filter(k => !(k in allowed)) : ['']
      if (own.length) outside.push({ path: `entries[${i}].fields`, what: 'fields' })
    }
    const m = typeof e?.ref === 'string' ? REF_PATTERN.exec(e.ref) : null
    if (m && !core.has(m[1]!)) outside.push({ path: `entries[${i}].ref`, what: 'externalRef' })
  })
  const encounters: Loose[] = Array.isArray(data.encounters) ? data.encounters : []
  encounters.forEach((e, i) => {
    if (e && typeof e === 'object' && e.rules !== undefined) outside.push({ path: `encounters[${i}].rules`, what: 'rules' })
  })
  return { ...result, outside }
}

/**
 * Adds (or replaces) the credits entry with one line per source, in the order given. Does nothing without sources.
 * Returns a new draft; the input is not changed.
 */
export function attachCredits(draft: StoryDraft, sources: readonly CreditSource[]): StoryDraft {
  const entries = draft.entries.filter(e => e?.ref !== CREDITS_REF)
  if (!sources.length) return { ...draft, entries }
  const description = sources.map(s => `${s.name}: ${s.text}`).join('\n\n')
  return { ...draft, entries: [...entries, { ref: CREDITS_REF, type: 'note', name: 'Credits', description }] }
}
