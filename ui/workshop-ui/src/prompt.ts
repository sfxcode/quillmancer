// The workshop prompt: an idea and the installed rulesets as one Markdown text that makes any chat AI write the
// campaign in the story format. Pure; the wording comes from the locale files, the facts from the rulesets.
import { bullets, joinBlocks, section, slugify } from '@sfxcode/quillmancer-prompt-kit'
import type { Locale, StoryIdea, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { describeFormat, ideaSkeleton, localized, workshopBlocks, workshopDerivedIdea, workshopPromptSections, workshopStoryOptions } from '@sfxcode/quillmancer-story-format'
import { workshopText } from './locales'
import type { WorkshopTextKey } from './locales'

// An AI behind the prompt, for a later integration: the prompt goes in, the answer comes out. The application passes
// one to the prompt panel; without one the user copies the prompt and pastes the answer. A runner that can stream calls
// `ctx.onPartial` with the answer text so far (it is only passed on when somebody listens) and still returns the whole answer.
export type PromptRunner = (prompt: string, ctx?: { round: number, signal?: AbortSignal, onPartial?: (textSoFar: string) => void }) => Promise<string>

// What the idea leaves open; the AI proposes values for these
export function openPoints(idea: StoryIdea): WorkshopTextKey[] {
  const open: WorkshopTextKey[] = []
  if (!idea.title) open.push('prompt.open.title')
  if (!idea.premise) open.push('prompt.open.premise')
  if (!idea.setting) open.push('prompt.open.setting')
  if (!idea.tone.length) open.push('prompt.open.tone')
  if (!idea.blocks.length) open.push('prompt.open.blocks')
  return open
}

export function buildPrompt(source: StoryIdea, rulesets: readonly WorkshopRuleset[], options: { locale?: Locale } = {}): string {
  // Levels and group size may follow from a system's settings (the members of a group)
  const idea = workshopDerivedIdea(source, rulesets)
  const locale = options.locale ?? 'en'
  const t = (key: WorkshopTextKey, params?: Record<string, string | number>) => workshopText(key, locale, params)
  const hours = idea.hoursFrom === idea.hoursTo ? String(idea.hoursFrom) : `${idea.hoursFrom}–${idea.hoursTo}`
  const story = workshopStoryOptions(rulesets)
  const blocks = idea.blocks.filter(b => b.text.trim())
  const promptTitles = new Map(workshopBlocks(rulesets).map(b => [b.key, localized(b.promptTitle, locale)]))
  const block = (b: StoryIdea['blocks'][number]) => section(promptTitles.get(b.key) || b.title || b.key, b.text.trim(), 3)
  const open = openPoints(idea)
  return joinBlocks([
    t('prompt.task'),
    t('prompt.language'),
    section(t('prompt.idea'), bullets([
      idea.title && t('prompt.title', { title: idea.title }),
      idea.premise && t('prompt.premise', { premise: idea.premise }),
      idea.setting && t('prompt.setting', { setting: idea.setting }),
      idea.tone.length > 0 && t('prompt.tone', { tone: idea.tone.join(', ') }),
      t('prompt.levels', { from: idea.levelFrom, to: idea.levelTo }),
      t('prompt.group', { size: idea.groupSize }),
      t('prompt.sessions', { sessions: idea.sessions, hours }),
      t('prompt.detail', { value: t(`prompt.detail.${idea.detail}` as WorkshopTextKey) }),
      t('prompt.lethality', { value: t(`prompt.lethality.${idea.lethality}` as WorkshopTextKey) }),
      t('prompt.reward', { value: t(`prompt.reward.${idea.reward}` as WorkshopTextKey) })
    ])),
    section(t('prompt.creatures'), bullets(idea.wantedCreatures.map(c => [c.name, c.role, c.count ? `${c.count}×` : ''].filter(Boolean).join(', ')))),
    section(t('prompt.fixedNames'), bullets(idea.fixedNames)),
    section(t('prompt.blocks'), blocks.filter(b => !b.gmOnly).map(block).join('\n\n')),
    section(t('prompt.gmBlocks'), blocks.filter(b => b.gmOnly).map(block).join('\n\n')),
    ...workshopPromptSections(idea, rulesets, locale).map(s => section(s.title, s.body)),
    describeFormat(story.spec, locale),
    section(t('prompt.skeleton'), `${t('prompt.skeletonHint')}\n\`\`\`json\n${JSON.stringify(ideaSkeleton(idea), null, 1)}\n\`\`\``),
    open.length > 0 && section(t('prompt.open'), `${t('prompt.openHint')}\n${bullets(open.map(key => t(key)))}`),
    t('prompt.end')
  ])
}

// German umlauts spelled out, so a title like "Aeussere Maechte" keeps its words (built from code points: no German letters in code)
const GERMAN_LETTERS: Record<string, string> = Object.fromEntries([[0xE4, 'ae'], [0xF6, 'oe'], [0xFC, 'ue'], [0xDF, 'ss']].map(([code, text]) => [String.fromCodePoint(code as number), text as string]))

// A file name for the downloaded prompt, e.g. "the-reed-wraith.md"
export function promptFileName(idea: StoryIdea, extension = 'md'): string {
  return `${slugify(idea.title, { fallback: 'campaign-idea', replacements: GERMAN_LETTERS })}.${extension}`
}
