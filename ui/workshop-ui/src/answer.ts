// Taking the AI's answer back: find the JSON in whatever surrounds it, check it against the format and the rulesets'
// own checks, and write the correction request for the AI. Pure.
import type { CorrectionLocale } from '@sfxcode/quillmancer-prompt-kit'
import { correctionPrompt } from '@sfxcode/quillmancer-prompt-kit'
import type { Locale, StoryDraft, WorkshopLine, WorkshopName, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { checkDraft, findingText, readDraft, workshopStoryOptions } from '@sfxcode/quillmancer-story-format'

export interface WorkshopAnswer {
  // The checked draft; undefined when the answer can't be read, the shape is unusable or something must be corrected
  draft?: StoryDraft
  // Every finding of the format and of the rulesets, worded in the locale
  lines: WorkshopLine[]
  // Names the catalogue of a ruleset does not know, with candidates
  names: WorkshopName[]
  // Errors, counting each unknown name as one
  errors: number
  hints: number
  // The answer ends in the middle of the JSON: ask the AI to continue
  truncated: boolean
  // The text to send back to the AI; empty when there is nothing to correct
  correction: string
}

export function readWorkshopAnswer(answer: string, rulesets: readonly WorkshopRuleset[], locale: Locale = 'en'): WorkshopAnswer {
  const read = readDraft(answer)
  const checked = read.data ? checkDraft(read.data, workshopStoryOptions(rulesets).check) : undefined
  const lines: WorkshopLine[] = [...read.findings, ...(checked?.findings ?? [])].map(f => ({ level: f.level, path: f.path, text: findingText(f, locale) }))
  const names: WorkshopName[] = []
  if (checked?.draft) {
    for (const ruleset of rulesets) {
      const own = ruleset.checkStory?.(checked.draft, locale)
      if (!own) continue
      lines.push(...own.lines)
      names.push(...own.names)
    }
  }
  const errors = lines.filter(l => l.level === 'error')
  return {
    ...(checked?.draft && !errors.length && !names.length ? { draft: checked.draft } : {}),
    lines,
    names,
    errors: errors.length + names.length,
    hints: lines.length - errors.length,
    truncated: read.truncated,
    correction: correctionPrompt({
      truncated: read.truncated,
      errors: errors.map(l => ({ path: l.path, text: l.text })),
      names: names.map(n => ({ path: n.path, input: n.input, label: n.label, candidates: n.candidates }))
    }, locale as CorrectionLocale)
  }
}
