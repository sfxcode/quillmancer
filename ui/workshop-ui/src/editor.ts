// What the idea editor does to an idea, as pure functions on plain objects. No Nuxt, no Vue.
import type { IdeaBlock, Locale, Loose, StoryIdea, WorkshopBlock, WorkshopIdeaResult, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { checkWorkshopIdea, localized, normalizeWorkshopSettings, workshopBlockGroups, workshopBlockOffered, workshopBlocks, workshopTemplates } from '@sfxcode/quillmancer-story-format'

export const CUSTOM_BLOCK_PREFIX = 'custom-'

// A new idea with the defaults of the chosen systems: their settings and the templates of their blocks
export function blankIdea(rulesets: readonly WorkshopRuleset[], locale: Locale = 'en'): StoryIdea {
  const idea = checkWorkshopIdea({}, rulesets).idea!
  const templates = workshopTemplates(rulesets, locale)
  for (const block of workshopBlocks(rulesets)) {
    const text = templates[block.key]
    if (text?.trim()) idea.blocks.push({ key: block.key, title: localized(block.title, locale), text, ...(block.gmOnly ? { gmOnly: true } : {}) })
  }
  return idea
}

// One row of the editor: a block of the catalogue (text may be empty) or a block of the user's own
export interface BlockRow {
  key: string
  title: string
  hint: string
  gmOnly: boolean
  text: string
  custom: boolean
  placeholder: string
  // The default text of the block, empty when it has none
  template: string
  tag: string
  // How much the block counts for the completeness of the idea: required (`minimum`), recommended (`medium`) or optional
  tier?: 'minimum' | 'medium'
}

// A titled group of rows; blocks of no group stand in a group with an empty key and title at the end
export interface BlockGroupRows {
  key: string
  title: string
  hint: string
  rows: BlockRow[]
}

export function blockRows(idea: StoryIdea, rulesets: readonly WorkshopRuleset[], locale: Locale = 'en'): { catalogue: BlockRow[], groups: BlockGroupRows[], custom: BlockRow[] } {
  const all = workshopBlocks(rulesets)
  const known = new Set(all.map(b => b.key))
  const byKey = new Map(idea.blocks.map(b => [b.key, b]))
  const fromCatalogue = (b: WorkshopBlock): BlockRow => ({
    key: b.key,
    title: localized(b.title, locale),
    hint: localized(b.hint, locale),
    gmOnly: byKey.get(b.key)?.gmOnly ?? b.gmOnly ?? false,
    text: byKey.get(b.key)?.text ?? '',
    custom: false,
    placeholder: localized(b.placeholder, locale),
    template: localized(b.template, locale),
    tag: localized(b.tag, locale),
    ...(b.tier ? { tier: b.tier } : {})
  })
  // Blocks whose condition does not hold are left out, unless they have text
  const offered = all.filter(b => workshopBlockOffered(b, idea, rulesets))
  const groupDefs = workshopBlockGroups(rulesets)
  const groups: BlockGroupRows[] = groupDefs
    .map(g => ({ key: g.key, title: localized(g.title, locale), hint: localized(g.hint, locale), rows: offered.filter(b => b.group === g.key).map(fromCatalogue) }))
    .filter(g => g.rows.length > 0)
  const ungrouped = offered.filter(b => !b.group || !groupDefs.some(g => g.key === b.group)).map(fromCatalogue)
  if (ungrouped.length) groups.push({ key: '', title: '', hint: '', rows: ungrouped })
  return {
    catalogue: groups.flatMap(g => g.rows),
    groups,
    // Everything not in the catalogue is the user's own, also a block of a system that is no longer installed
    custom: idea.blocks.filter(b => !known.has(b.key)).map(b => ({ key: b.key, title: b.title, hint: '', gmOnly: b.gmOnly ?? false, text: b.text, custom: true, placeholder: '', template: '', tag: '' }))
  }
}

// Sets the text of a block (adds it when missing); the order of the idea's blocks is kept
export function setBlockText(idea: StoryIdea, key: string, text: string, title: string, gmOnly = false): void {
  const block = idea.blocks.find(b => b.key === key)
  if (block) {
    block.text = text
    return
  }
  const added: IdeaBlock = { key, title, text }
  if (gmOnly) added.gmOnly = true
  idea.blocks.push(added)
}

export function setBlockGmOnly(idea: StoryIdea, key: string, gmOnly: boolean): void {
  const block = idea.blocks.find(b => b.key === key)
  if (!block) return
  if (gmOnly) block.gmOnly = true
  else delete block.gmOnly
}

export function renameBlock(idea: StoryIdea, key: string, title: string): void {
  const block = idea.blocks.find(b => b.key === key)
  if (block) block.title = title
}

// A block of the user's own with a free key; it stays in the idea while it is empty, `finishIdea` drops it then
export function addCustomBlock(idea: StoryIdea, title = ''): string {
  let n = 1
  while (idea.blocks.some(b => b.key === `${CUSTOM_BLOCK_PREFIX}${n}`)) n++
  const key = `${CUSTOM_BLOCK_PREFIX}${n}`
  idea.blocks.push({ key, title, text: '' })
  return key
}

export function removeBlock(idea: StoryIdea, key: string): void {
  idea.blocks = idea.blocks.filter(b => b.key !== key)
}

export function settingsOf(idea: StoryIdea, ruleset: WorkshopRuleset): Loose {
  return normalizeWorkshopSettings(ruleset, idea.extensions[ruleset.id])
}

export function setSetting(idea: StoryIdea, ruleset: WorkshopRuleset, key: string, value: unknown): void {
  idea.extensions[ruleset.id] = { ...settingsOf(idea, ruleset), [key]: value }
}

export function addWantedCreature(idea: StoryIdea): void {
  idea.wantedCreatures.push({ name: '' })
}

export function removeWantedCreature(idea: StoryIdea, index: number): void {
  idea.wantedCreatures.splice(index, 1)
}

// The idea as it is saved: empty blocks and creatures dropped, settings of the systems filled in
export function finishIdea(idea: StoryIdea, rulesets: readonly WorkshopRuleset[]): WorkshopIdeaResult {
  return checkWorkshopIdea(idea, rulesets)
}

export const sameIdea = (a: StoryIdea, b: StoryIdea): boolean => JSON.stringify(a) === JSON.stringify(b)

// The outline for a shortcut menu: the groups with their blocks (and whether a block has text), then the user's own blocks
export interface BlockOutline {
  key: string
  title: string
  items: Array<{ key: string, title: string, filled: boolean, tier?: 'minimum' | 'medium' }>
}
export function blockOutline(rows: ReturnType<typeof blockRows>): BlockOutline[] {
  const item = (row: { key: string, title: string, text: string, tier?: 'minimum' | 'medium' }) => ({ key: row.key, title: row.title || row.key, filled: row.text.trim() !== '', ...(row.tier ? { tier: row.tier } : {}) })
  return rows.groups.map(group => ({ key: group.key, title: group.title, items: group.rows.map(item) }))
}

// The prompt of an idea and the file name it is saved under, next to the other pure helpers
export { buildPrompt, promptFileName } from './prompt'
export type { PromptRunner } from './prompt'
// Run the prompt through an AI with the correction loop
export { runPrompt } from './runPrompt'
export type { RunFinding, RunPromptOptions, RunPromptResult, RunRound } from './runPrompt'
// Revise a story by patch through an AI, and the preview of a patch
export { describePatch } from './describePatch'
export type { PatchChange } from './describePatch'
export { runRevision } from './runRevision'
export type { RevisionFinding, RevisionRound, RunRevisionOptions, RunRevisionResult } from './runRevision'
