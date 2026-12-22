// The workshop contract: what a game system tells a workshop (a UI that collects an idea and builds a prompt from it).
// A ruleset declares its own settings and building blocks, the prompt sections it adds and the story extension it
// brings; the workshop never knows a system by name. Data and pure functions only, no UI. System-neutral.
import type { CheckOptions } from './check'
import type { Loose, StoryDraft } from './format'
import type { IdeaOptions, StoryIdea } from './idea'
import { checkIdea } from './idea'
import type { Finding } from './findings'
import type { Locale } from './locales'
import { NEUTRAL_WORKSHOP_DE } from './locales/de'
import type { SpecOptions } from './spec'

/** A text in one or more languages; a plain string counts for every language */
export type Localized = string | Readonly<Partial<Record<Locale, string>>>

/** Picks the text for a locale from a plain string or a per-locale map. */
export function localized(text: Localized | undefined, locale: Locale = 'en'): string {
  if (text === undefined) return ''
  if (typeof text === 'string') return text
  return text[locale] || text.en || Object.values(text).find(Boolean) || ''
}

/** A choice offered in the workshop. */
export interface WorkshopOption {
  value: string
  label: Localized
  // The sentence the prompt gets while this option is chosen (see `workshopOptionPrompt`)
  prompt?: Localized
}

/** One setting of the system, stored under `idea.extensions[ruleset.id][key]` */
export interface WorkshopSetting {
  key: string
  label: Localized
  hint?: Localized
  // `choice`: one of `options`; `multi`: several of `options`; `text`: free text; `number`; `flag`: yes or no;
  // `list`: rows of the sub-settings in `fields` (e.g. the members of a group)
  kind: 'text' | 'number' | 'choice' | 'multi' | 'flag' | 'list'
  options?: readonly WorkshopOption[]
  // For `list`: what a row has (text, number and choice only) and how many rows at most (default 20)
  fields?: readonly WorkshopSetting[]
  maxRows?: number
  // For `number`
  min?: number
  max?: number
  default?: string | number | boolean | readonly string[]
}

/** A building block the system offers in the editor, e.g. "main opponents" or "healing sources" */
export interface WorkshopBlock {
  key: string
  title: Localized
  hint?: Localized
  gmOnly?: boolean
  // Key of one of the system's `blockGroups`; blocks without a group stand together at the end
  group?: string
  // Shown in the empty field
  placeholder?: Localized
  // Default text, offered as "insert template" and filled into a new idea
  template?: Localized
  // Heading in the prompt when it differs from the title
  promptTitle?: Localized
  // A short label next to the title (e.g. the step of a design method)
  tag?: Localized
  // Offered only while a setting of the system has this value; a block with content is always offered
  when?: WorkshopCondition
  // How much the block counts for the completeness of an idea (see `workshopCompleteness`): `minimum` blocks are the
  // essentials, `medium` blocks make the idea solid; blocks without a tier are the extras of a full idea
  tier?: 'minimum' | 'medium'
}

/** A condition on one setting of the system: the value is one of `is`, or (without `is`) true or non-empty */
export interface WorkshopCondition {
  setting: string
  is?: readonly (string | number | boolean)[]
}

/** A named group of blocks in the editor */
export interface WorkshopBlockGroup {
  key: string
  title: Localized
  hint?: Localized
}

/** A titled part of the prompt; the application turns it into text with its own prompt blocks */
export interface WorkshopPromptSection {
  title: string
  body: string
}

/** What the workshop prompt sections are built from. */
export interface WorkshopPromptContext {
  idea: StoryIdea
  locale: Locale
  // The idea's settings of this system, already normalized
  settings: Loose
}

/** One finding of a system's own check, already worded in the locale */
export interface WorkshopLine {
  level: 'error' | 'hint'
  path: string
  text: string
}

/** A name in the draft that the system's catalogue does not know, with the closest names to choose from */
export interface WorkshopName {
  path: string
  input: string
  // What kind of name, in the locale (e.g. "creature")
  label: string
  candidates: readonly string[]
}

/** A check the workshop runs on a written story. */
export interface WorkshopStoryCheck {
  lines: WorkshopLine[]
  names: WorkshopName[]
}

/** The workshop configuration of a ruleset: blocks, settings, templates and examples. */
export interface WorkshopRuleset {
  // Key of the system's settings in `idea.extensions` and the extension name in the story envelope
  id: string
  label: Localized
  // The settings belong to the host application, not to a game system (e.g. a status or sharing options); the editor
  // sets a game system's settings apart from these
  application?: boolean
  // Lowest and highest level the system knows (default: IdeaOptions default)
  levels?: readonly [number, number]
  settings?: readonly WorkshopSetting[]
  blocks?: readonly WorkshopBlock[]
  blockGroups?: readonly WorkshopBlockGroup[]
  // Names of the creature catalogue, for hints on wanted creatures
  creatures?: readonly string[]
  // Sections added to the prompt: facts and rules of the system
  promptSections?: (context: WorkshopPromptContext) => WorkshopPromptSection[]
  // With a title, the sentences of the chosen options (`WorkshopOption.prompt`) are added as one more section
  optionsSectionTitle?: Localized
  // The story extension: fields, roles and prefixes (spec) and the checker's options
  story?: { spec?: SpecOptions, check?: CheckOptions }
  // The system's own check of a draft that passed the core check: field values, names against its catalogue.
  // Findings only of the extension (the core ones are reported already); an unknown name goes into `names`, not into
  // `lines`, so the correction request can offer candidates.
  checkStory?: (draft: StoryDraft, locale: Locale) => WorkshopStoryCheck
  // Core values that follow from the system's settings (e.g. the levels and the size of a group from its members);
  // `workshopDerivedIdea` applies them before a prompt is built
  deriveIdea?: (idea: StoryIdea, settings: Loose) => Partial<Pick<StoryIdea, 'levelFrom' | 'levelTo' | 'groupSize'>>
  // Ideas to start from: a finished example of what the system's workshop can do
  examples?: readonly WorkshopExample[]
}

/** A ready-made idea the user can copy and change */
export interface WorkshopExample {
  id: string
  title: Localized
  // The idea without id and system settings; the settings of the system are in `extensions`
  idea: Partial<StoryIdea>
}

const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v)

function settingValue(setting: WorkshopSetting, raw: unknown): unknown {
  const allowed = setting.options?.map(o => o.value)
  switch (setting.kind) {
    case 'text':
      return typeof raw === 'string' ? raw.trim() : (setting.default ?? '')
    case 'number': {
      const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : Number.NaN
      if (!Number.isFinite(n)) return setting.default
      return Math.min(setting.max ?? n, Math.max(setting.min ?? n, n))
    }
    case 'choice':
      return typeof raw === 'string' && (!allowed || allowed.includes(raw)) ? raw : setting.default
    case 'multi': {
      // A missing value takes the default list; a list that is given counts as it is, also an empty one
      const source = Array.isArray(raw) ? raw : (Array.isArray(setting.default) ? setting.default : [])
      const list = source.filter((v): v is string => typeof v === 'string' && (!allowed || allowed.includes(v)))
      return [...new Set(list)]
    }
    case 'flag':
      return typeof raw === 'boolean' ? raw : (setting.default ?? false)
    case 'list': {
      const rows = Array.isArray(raw) ? raw : []
      return rows.filter(isObject)
        .map(row => Object.fromEntries((setting.fields ?? []).flatMap((field) => {
          const value = settingValue(field, row[field.key])
          const empty = value === undefined || value === ''
          return empty ? [] : [[field.key, value]]
        })))
        .filter(row => Object.keys(row).length > 0)
        .slice(0, setting.maxRows ?? 20)
    }
  }
}

/** The settings of one system as a complete object: unknown keys dropped, values coerced, defaults filled in */
export function normalizeWorkshopSettings(ruleset: WorkshopRuleset, input: unknown): Loose {
  const raw = isObject(input) ? input : {}
  const out: Loose = {}
  for (const setting of ruleset.settings ?? []) {
    const value = settingValue(setting, raw[setting.key])
    if (value !== undefined) out[setting.key] = value
  }
  return out
}

/** What `normalizeIdea` and `checkIdea` need to know about the installed systems */
export function workshopIdeaOptions(rulesets: readonly WorkshopRuleset[]): IdeaOptions {
  const levels = rulesets.flatMap(r => r.levels ? [r.levels] : [])
  const creatures = rulesets.flatMap(r => r.creatures ?? [])
  return {
    ...(levels.length ? { levels: [Math.min(...levels.map(l => l[0])), Math.max(...levels.map(l => l[1]))] as const } : {}),
    extensions: rulesets.filter(r => r.settings?.length).map(r => r.id),
    ...(creatures.length ? { creatures } : {})
  }
}

/** The result of `checkWorkshopIdea`: the idea and the findings. */
export interface WorkshopIdeaResult {
  idea?: StoryIdea
  findings: Finding[]
}

/**
 * Checks an idea and normalizes the settings of every installed system; a system without settings leaves no
 * extension entry behind
 */
export function checkWorkshopIdea(input: unknown, rulesets: readonly WorkshopRuleset[]): WorkshopIdeaResult {
  const result = checkIdea(input, workshopIdeaOptions(rulesets))
  if (!result.idea) return result
  const idea = result.idea
  for (const ruleset of rulesets) {
    if (!ruleset.settings?.length) continue
    idea.extensions[ruleset.id] = normalizeWorkshopSettings(ruleset, idea.extensions[ruleset.id])
  }
  return { idea, findings: result.findings }
}

/** Does the condition hold for the settings (already normalized)? */
export function workshopConditionHolds(condition: WorkshopCondition | undefined, settings: Loose): boolean {
  if (!condition) return true
  const value = settings[condition.setting]
  if (condition.is) {
    // A multi-choice setting holds a list: the condition holds when any of its values is wanted
    return Array.isArray(value) ? value.some(v => condition.is!.includes(v)) : condition.is.includes(value as string | number | boolean)
  }
  return Array.isArray(value) ? value.length > 0 : !!value
}

/** Is the block offered for this idea: it has no condition, the condition holds in its system's settings, or it has text */
export function workshopBlockOffered(block: WorkshopBlock, idea: StoryIdea, rulesets: readonly WorkshopRuleset[]): boolean {
  if (!block.when) return true
  if (idea.blocks.some(b => b.key === block.key && b.text.trim())) return true
  const owner = rulesets.find(r => r.blocks?.some(b => b.key === block.key))
  return !owner || workshopConditionHolds(block.when, normalizeWorkshopSettings(owner, idea.extensions[owner.id]))
}

/** The prompt sentence of the chosen option of a setting, or '' when the setting, the option or its sentence is missing */
export function workshopOptionPrompt(settings: readonly WorkshopSetting[], key: string, value: unknown, locale: Locale = 'en'): string {
  const option = settings.find(s => s.key === key)?.options?.find(o => o.value === value)
  return localized(option?.prompt, locale)
}
/** The block groups of all installed systems, the first definition of a key wins */
export function workshopBlockGroups(rulesets: readonly WorkshopRuleset[]): WorkshopBlockGroup[] {
  const seen = new Set<string>()
  return rulesets.flatMap(r => r.blockGroups ?? []).filter((g) => {
    if (seen.has(g.key)) return false
    seen.add(g.key)
    return true
  })
}

/** The default texts of all installed systems' blocks, by block key, for a new idea */
export function workshopTemplates(rulesets: readonly WorkshopRuleset[], locale: Locale = 'en'): Record<string, string> {
  return Object.fromEntries(workshopBlocks(rulesets).flatMap(b => b.template === undefined ? [] : [[b.key, localized(b.template, locale)]]))
}

/** The idea with the values its systems derive from the settings (levels and group size from a group's members) */
export function workshopDerivedIdea(idea: StoryIdea, rulesets: readonly WorkshopRuleset[]): StoryIdea {
  let derived = idea
  for (const ruleset of rulesets) {
    if (!ruleset.deriveIdea) continue
    derived = { ...derived, ...ruleset.deriveIdea(derived, normalizeWorkshopSettings(ruleset, derived.extensions[ruleset.id])) }
  }
  return derived
}

/** The examples of all installed systems with their title in the locale */
export function workshopExamples(rulesets: readonly WorkshopRuleset[], locale: Locale = 'en'): Array<{ id: string, title: string, idea: Partial<StoryIdea> }> {
  return rulesets.flatMap(r => (r.examples ?? []).map(e => ({ id: e.id, title: localized(e.title, locale), idea: e.idea })))
}

/** A new idea from an example: checked and normalized for the installed systems, without the example's id */
export function ideaFromExample(example: { idea: Partial<StoryIdea> }, rulesets: readonly WorkshopRuleset[]): StoryIdea | undefined {
  const { id: _id, ...rest } = example.idea
  // A JSON round trip, not structuredClone: an example may come from Vue state, and structuredClone throws on reactive proxies
  return checkWorkshopIdea(JSON.parse(JSON.stringify(rest)), rulesets).idea
}

/** The blocks of all installed systems for the editor, the first definition of a key wins */
export function workshopBlocks(rulesets: readonly WorkshopRuleset[]): WorkshopBlock[] {
  const seen = new Set<string>()
  return rulesets.flatMap(r => r.blocks ?? []).filter((b) => {
    if (seen.has(b.key)) return false
    seen.add(b.key)
    return true
  })
}

/** The sections every selected system adds, in the order of the systems */
export function workshopPromptSections(idea: StoryIdea, rulesets: readonly WorkshopRuleset[], locale: Locale = 'en'): WorkshopPromptSection[] {
  return rulesets.flatMap((ruleset) => {
    const settings = normalizeWorkshopSettings(ruleset, idea.extensions[ruleset.id])
    const own = ruleset.promptSections?.({ idea, locale, settings }) ?? []
    if (!ruleset.optionsSectionTitle) return own
    const lines = (ruleset.settings ?? []).map(s => workshopOptionPrompt(ruleset.settings!, s.key, settings[s.key], locale)).filter(Boolean)
    return lines.length ? [...own, { title: localized(ruleset.optionsSectionTitle, locale), body: lines.map(l => `- ${l}`).join('\n') }] : own
  })
}

/**
 * The story options of all installed systems, merged: types, fields per type, roles and prefixes together, the
 * highest clue minimum wins. `extensions` lists the systems with settings.
 */
export function workshopStoryOptions(rulesets: readonly WorkshopRuleset[]): { spec: SpecOptions, check: CheckOptions } {
  const types = new Map<string, { type: string, description: string }>()
  const fields: Record<string, Array<NonNullable<SpecOptions['fields']>[string][number]>> = {}
  const prefixes: Record<string, string> = {}
  const roles = new Set<string>()
  const checkTypes = new Set<string>()
  const checkRoles = new Set<string>()
  const external = new Set<string>()
  let minClues: number | undefined
  for (const { story } of rulesets) {
    if (!story) continue
    for (const t of story.spec?.types ?? []) if (!types.has(t.type)) types.set(t.type, t)
    for (const [type, list] of Object.entries(story.spec?.fields ?? {})) {
      const target = fields[type] ??= []
      for (const f of list) if (!target.some(x => x.key === f.key)) target.push(f)
    }
    Object.assign(prefixes, story.spec?.externalPrefixes)
    for (const r of story.spec?.roles ?? []) roles.add(r)
    for (const t of story.check?.types ?? []) checkTypes.add(t)
    for (const r of story.check?.roles ?? []) checkRoles.add(r)
    for (const p of story.check?.externalPrefixes ?? []) external.add(p)
    for (const m of [story.spec?.minClues, story.check?.minClues]) if (m !== undefined) minClues = Math.max(minClues ?? 0, m)
  }
  const extensions = rulesets.filter(r => r.settings?.length || r.story).map(r => r.id)
  return {
    spec: {
      ...(types.size ? { types: [...types.values()] } : {}),
      ...(Object.keys(fields).length ? { fields } : {}),
      ...(Object.keys(prefixes).length ? { externalPrefixes: prefixes } : {}),
      ...(roles.size ? { roles: [...roles] } : {}),
      ...(minClues !== undefined ? { minClues } : {}),
      extensions
    },
    check: {
      ...(checkTypes.size ? { types: [...checkTypes] } : {}),
      ...(checkRoles.size ? { roles: [...checkRoles] } : {}),
      ...(external.size ? { externalPrefixes: [...external] } : {}),
      ...(minClues !== undefined ? { minClues } : {})
    }
  }
}

/**
 * The small system-neutral workshop: no settings of its own, a general catalogue of building blocks. It is the
 * default when no system is installed and the example for tests and docs.
 */
export const NEUTRAL_WORKSHOP: WorkshopRuleset = {
  id: 'neutral',
  label: { en: 'Neutral', de: NEUTRAL_WORKSHOP_DE.label },
  // The general building blocks every system needs; `tier` rates them for the completeness of an idea (see completeness.ts)
  blocks: [
    { key: 'plot', tier: 'minimum', title: { en: 'Plot', de: NEUTRAL_WORKSHOP_DE.plot.title }, hint: { en: 'The main line of the story, in a few steps.', de: NEUTRAL_WORKSHOP_DE.plot.hint } },
    { key: 'places', tier: 'minimum', title: { en: 'Key places', de: NEUTRAL_WORKSHOP_DE.places.title } },
    { key: 'background', tier: 'medium', title: { en: 'Background', de: NEUTRAL_WORKSHOP_DE.background.title }, hint: { en: 'What happened before the group arrives.', de: NEUTRAL_WORKSHOP_DE.background.hint }, gmOnly: true },
    { key: 'opponents', tier: 'medium', title: { en: 'Opponents', de: NEUTRAL_WORKSHOP_DE.opponents.title }, hint: { en: 'Who stands in the way and why.', de: NEUTRAL_WORKSHOP_DE.opponents.hint } },
    { key: 'goal', tier: 'medium', title: { en: 'Goal', de: NEUTRAL_WORKSHOP_DE.goal.title }, hint: { en: 'How the group knows it has succeeded.', de: NEUTRAL_WORKSHOP_DE.goal.hint } },
    { key: 'people', tier: 'medium', title: { en: 'Key people', de: NEUTRAL_WORKSHOP_DE.people.title }, hint: { en: 'Who the group meets and what each wants.', de: NEUTRAL_WORKSHOP_DE.people.hint } },
    { key: 'rewards', tier: 'medium', title: { en: 'Rewards', de: NEUTRAL_WORKSHOP_DE.rewards.title }, hint: { en: 'What the group can win, not only money.', de: NEUTRAL_WORKSHOP_DE.rewards.hint } },
    { key: 'secrets', title: { en: 'Secrets', de: NEUTRAL_WORKSHOP_DE.secrets.title }, hint: { en: 'What the group can find out, best by more than one way.', de: NEUTRAL_WORKSHOP_DE.secrets.hint }, gmOnly: true },
    { key: 'twists', title: { en: 'Twists', de: NEUTRAL_WORKSHOP_DE.twists.title }, gmOnly: true },
    { key: 'season', title: { en: 'Season', de: NEUTRAL_WORKSHOP_DE.season.title }, hint: { en: 'The time of year and what it means for the story: weather, harvest, festivals, travel.', de: NEUTRAL_WORKSHOP_DE.season.hint } },
    { key: 'timeline', title: { en: 'Timeline', de: NEUTRAL_WORKSHOP_DE.timeline.title } },
    { key: 'playerKnowledge', title: { en: 'What the group knows', de: NEUTRAL_WORKSHOP_DE.playerKnowledge.title }, hint: { en: 'The knowledge the group starts with.', de: NEUTRAL_WORKSHOP_DE.playerKnowledge.hint } }
  ]
}
