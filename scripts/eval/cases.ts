// The ideas the evaluation sends: small but complete, so that the answers can be compared. Every idea runs per locale
// and per variant of the prompt.
import { describeFormat, NEUTRAL_WORKSHOP, workshopStoryOptions } from '@sfxcode/quillmancer-story-format'
import type { Locale, StoryIdea, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { oraclesWorkshop } from '@sfxcode/quillmancer-ruleset-oracles'
import { srdWorkshop } from '@sfxcode/quillmancer-ruleset-srd'
import { blankIdea, setBlockText } from '../../ui/workshop-ui/src/editor.ts'
import { buildPrompt } from '../../ui/workshop-ui/src/prompt.ts'
import type { EvalCase } from './core.ts'

export const RULESETS: Record<string, () => WorkshopRuleset[]> = {
  neutral: () => [NEUTRAL_WORKSHOP],
  srd: () => [NEUTRAL_WORKSHOP, srdWorkshop()],
  oracles: () => [NEUTRAL_WORKSHOP, oraclesWorkshop()]
}

function idea(rulesets: readonly WorkshopRuleset[], locale: Locale): StoryIdea {
  const base = blankIdea(rulesets, locale)
  const filled: StoryIdea = {
    ...base,
    title: 'The Reed Wraith',
    premise: 'Something old walks the reeds at night and the villagers have started to leave offerings.',
    setting: 'A marsh village on stilts',
    tone: ['eerie', 'grounded'],
    sessions: 2,
    levelFrom: 1,
    levelTo: 3
  }
  setBlockText(filled, 'plot', 'The group follows the lights to the old causeway and learns who the wraith used to be.', 'Plot')
  return filled
}

// How a variant changes the prompt. `english-format` keeps the explanations of the format section in English whatever the
// locale is (what a German prompt looked like before the section was translated).
export const VARIANTS: Record<string, (prompt: string, rulesets: readonly WorkshopRuleset[], locale: Locale) => string> = {
  'default': prompt => prompt,
  'english-format': (prompt, rulesets, locale) => {
    const spec = workshopStoryOptions(rulesets).spec
    const translated = describeFormat(spec, locale)
    const english = describeFormat(spec, 'en')
    if (!prompt.includes(translated)) throw new Error('the format section of the prompt was not found')
    return prompt.replace(translated, english)
  }
}

function pick<T>(table: Record<string, T>, key: string, what: string): T {
  const found = table[key]
  if (!found) throw new Error(`unknown ${what}: ${key}`)
  return found
}

export function buildCases(options: { rulesets: string[], locales: Locale[], variants: string[] }): EvalCase[] {
  return options.rulesets.flatMap(name => options.locales.flatMap((locale) => {
    const rulesets = pick(RULESETS, name, 'ruleset set')()
    const base = buildPrompt(idea(rulesets, locale), rulesets, { locale })
    const cases = options.variants.map((variant) => {
      const change = pick(VARIANTS, variant, 'variant')
      return { id: `${name}-${locale}`, variant, prompt: change(base, rulesets, locale), rulesets, locale }
    })
    // A variant that leaves the prompt as it is (`english-format` in English) would only repeat the default
    return cases.filter(c => c.variant === 'default' || c.prompt !== base)
  }))
}
