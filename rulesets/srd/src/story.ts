// The SRD extension of the story format (@sfxcode/quillmancer-story-format): `creature:` refs to the SRD creatures by
// English or German name, a few fields for npcs, places and items, and a check that resolves the refs and the field
// values after the core check. The same description feeds the prompt (describeFormat), the schema (storySchema) and
// the check, so they never drift apart.
import type { CatalogItem, CheckOptions, Finding, FieldSpec, Matcher, MatcherOptions, MatchResult, SpecOptions, StoryDraft } from '@sfxcode/quillmancer-story-format'
import { checkDraft, createMatcher, findingText } from '@sfxcode/quillmancer-story-format'
import type { Rarity, SrdLanguage } from './data.ts'
import { SRD_DATA, srdName } from './data.ts'
import type { SettlementKey, SrdStoryCode } from './locale.ts'
import { SRD_LOCALES } from './ruleset.ts'

export const SRD_EXTENSION = 'srd-5.2.1'
export const CREATURE_PREFIX = 'creature'

const SIZES: readonly SettlementKey[] = ['hamlet', 'village', 'town', 'city']
const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'very-rare', 'legendary', 'artifact']
// A field that must name an SRD creature (`ref:creature:Name`)
const CREATURE_FIELDS = new Set(['statBlock'])

export const SRD_STORY_FIELDS: Readonly<Record<string, readonly FieldSpec[]>> = {
  npc: [{ key: 'statBlock', description: 'the SRD creature whose stat block the npc uses, written like a link target: creature:Name' }],
  place: [{ key: 'size', description: `one of: ${SIZES.join(', ')} (for settlements)`, values: SIZES }],
  item: [{ key: 'rarity', description: `one of: ${RARITIES.join(', ')} (for magic items)`, values: RARITIES }]
}

// The format description of the SRD extension for the prompt and the schema
export function srdStorySpec(): SpecOptions {
  return {
    fields: SRD_STORY_FIELDS,
    externalPrefixes: { [CREATURE_PREFIX]: 'a creature of the SRD 5.2.1, by its English or German name (creature:Goblin Warrior)' },
    extensions: [SRD_EXTENSION]
  }
}

// The creature names of a language, sorted, for a list in the prompt
export function srdCreatureNames(lang: SrdLanguage = 'en'): string[] {
  return SRD_DATA.creatures.map(c => srdName('creatures', c.id, lang)).sort((a, b) => a.localeCompare(b, lang))
}

// The core check options of an SRD draft
export const SRD_STORY_CHECK: CheckOptions = { externalPrefixes: [CREATURE_PREFIX] }

// A matcher over the SRD creatures: matches give the creature id, spellings are the English and German names, tags the
// creature type (a clue like `undead` helps a close call).
export function srdCreatureMatcher(options: MatcherOptions = {}): Matcher {
  const items: CatalogItem[] = SRD_DATA.creatures.map(c => ({ name: c.id, aliases: [srdName('creatures', c.id, 'en'), srdName('creatures', c.id, 'de')], tags: [c.type] }))
  // Plurals: English -s/-es, German -e/-en/-n (umlauts are gone after normalising, so a plural with an umlaut finds its singular)
  return createMatcher(items, { variants: name => [name.replace(/e?s$/, ''), name.replace(/(?:e|en|n)$/, '')], ...options })
}

// A finding of the extension: like the core's, with its own message codes
export interface SrdFinding extends Omit<Finding, 'code'> {
  code: SrdStoryCode
}
export type StoryFinding = Finding | SrdFinding

export interface SrdCheckOptions extends Omit<MatcherOptions, 'variants'> {
  // The core check's other options (roles, minClues …); the external prefixes are the extension's
  check?: Omit<CheckOptions, 'externalPrefixes'>
}

export interface SrdCheckResult {
  draft?: StoryDraft
  findings: StoryFinding[]
  // Each creature name the draft uses → the SRD creature id, for the ones that resolved
  creatures: Record<string, string>
  // The names that did not resolve, where they stand and the closest creatures in the check's language, best first
  unresolved: UnresolvedCreature[]
}

export interface UnresolvedCreature {
  path: string
  name: string
  candidates: string[]
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const CREATURE_REF = new RegExp(`^(?:ref:)?${CREATURE_PREFIX}:(.+)$`)
const MENTION = new RegExp(`@\\[${CREATURE_PREFIX}:([^\\]]+)\\]`, 'g')

// Every creature name in the draft with the path it stands at: refs, field refs and mentions in texts
function creatureRefs(value: unknown, path: string, found: Array<{ path: string, name: string }>): void {
  if (typeof value === 'string') {
    const ref = CREATURE_REF.exec(value)
    if (ref) found.push({ path, name: ref[1]!.trim() })
    else for (const m of value.matchAll(MENTION)) found.push({ path, name: m[1]!.trim() })
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => creatureRefs(item, `${path}[${i}]`, found))
  } else if (isObject(value)) {
    for (const [key, item] of Object.entries(value)) creatureRefs(item, path ? `${path}.${key}` : key, found)
  }
}

// Checks an SRD draft: the core check, then the creature refs against the SRD and the extension's field values.
// Unknown creatures are errors with the closest names as candidates; close spellings resolve with a hint.
export function checkSrdDraft(answer: Record<string, unknown>, lang: SrdLanguage = 'en', options: SrdCheckOptions = {}): SrdCheckResult {
  const { check, ...matcherOptions } = options
  const { draft, findings: core } = checkDraft(answer, { ...check, ...SRD_STORY_CHECK })
  const findings: StoryFinding[] = [...core]
  const creatures: Record<string, string> = {}
  const unresolved: UnresolvedCreature[] = []
  if (!draft) return { findings, creatures, unresolved }

  const matcher = srdCreatureMatcher(matcherOptions)
  const name = (id: string): string => srdName('creatures', id, lang)
  const results = new Map<string, MatchResult>()
  const refs: Array<{ path: string, name: string }> = []
  creatureRefs(draft, '', refs)
  for (const ref of refs) {
    let result = results.get(ref.name)
    if (!result) results.set(ref.name, result = matcher.match(ref.name))
    if (result.match) creatures[ref.name] = result.match
    if (result.kind === 'fuzzy') findings.push({ level: 'hint', path: ref.path, code: 'creatureMatched', params: { name: ref.name, match: name(result.match!) } })
    if (result.kind === 'none') {
      const candidates = result.candidates.map(c => name(c.name))
      unresolved.push({ path: ref.path, name: ref.name, candidates })
      findings.push({ level: 'error', path: ref.path, code: 'unknownCreature', params: { name: ref.name, candidates: candidates.join(', ') || '–' } })
    }
  }

  draft.entries.forEach((entry, i) => {
    if (!isObject(entry) || !isObject(entry.fields) || typeof entry.type !== 'string') return
    for (const spec of SRD_STORY_FIELDS[entry.type] ?? []) {
      const value = entry.fields[spec.key]
      if (value === undefined) continue
      const path = `entries[${i}].fields.${spec.key}`
      if (CREATURE_FIELDS.has(spec.key)) {
        const form = typeof value === 'string' ? CREATURE_REF.exec(value.trim()) : null
        if (!form || !form[1]!.trim()) findings.push({ level: 'error', path, code: 'notACreature', params: { value: String(value) } })
        else if (!String(value).startsWith(`ref:${CREATURE_PREFIX}:`)) {
          // The link-target form `creature:Name` is read as the canonical `ref:creature:Name`, with a hint
          const fixed = `ref:${CREATURE_PREFIX}:${form[1]!.trim()}`
          draft.entries[i] = { ...entry, fields: { ...entry.fields, [spec.key]: fixed } }
          findings.push({ level: 'hint', path, code: 'creatureRefFixed', params: { value: String(value), fixed } })
        }
      } else if (spec.values && !spec.values.includes(String(value))) {
        findings.push({ level: 'error', path, code: 'unknownValue', params: { value: String(value), allowed: spec.values.join(', ') } })
      }
    }
  })
  return { draft, findings, creatures, unresolved }
}

const isSrdFinding = (f: StoryFinding): f is SrdFinding => f.code in SRD_LOCALES.en.story

// The text of a finding, core or extension, in the given language
export function storyFindingText(f: StoryFinding, lang: SrdLanguage = 'en'): string {
  return isSrdFinding(f) ? SRD_LOCALES[lang].story[f.code](f.params ?? {}) : findingText(f, lang)
}

// One line per finding, core or extension, in the given language: `entries[3].links[0].target: …`
export function storyFindingLine(f: StoryFinding, lang: SrdLanguage = 'en'): string {
  const text = storyFindingText(f, lang)
  return f.path ? `${f.path}: ${text}` : text
}

// What to send back to the AI after a check, in the shape of prompt-kit's `correctionPrompt` input: the errors as
// texts with their paths, and the unknown creatures as names to choose from (instead of as errors). Empty lists
// mean there is nothing to correct.
export function srdCorrectionInput(result: Pick<SrdCheckResult, 'findings' | 'unresolved'>, lang: SrdLanguage = 'en') {
  return {
    errors: result.findings.filter(f => f.level === 'error' && f.code !== 'unknownCreature').map(f => ({ path: f.path, text: storyFindingText(f, lang) })),
    names: result.unresolved.map(u => ({ path: u.path, input: u.name, label: SRD_LOCALES[lang].creatureLabel, candidates: u.candidates }))
  }
}
