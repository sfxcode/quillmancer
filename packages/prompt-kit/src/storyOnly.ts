// Prompt block for the story-only profile (no ruleset): the rules an AI must follow when only the story format and a few
// free-source facts are given. Put it after the facts and before the format description.
import type { CorrectionLocale } from './locales'
import { CORRECTION_TEXTS } from './locales'
import { bullets, section } from './sections'

export interface StoryOnlyOptions {
  // Clues a secret needs in other entries; match the checker's `minClues` (default 3)
  minClues?: number
  // Language of the clue rule (default 'en'); the rest of the block stays English
  locale?: CorrectionLocale
}

/** The story-only rules block. `options.minClues` sets the clue count (default 3), `options.locale` the clue rule's language. */
export function storyOnlySection(options: StoryOnlyOptions = {}): string {
  const { minClues = 3, locale = 'en' } = options
  return section('Story only', [
    'There is no rules system for this campaign. Write the story only.',
    bullets([
      'Use only the core entry types; do not use any other ref prefix and do not add `extensions`, `fields` or `rules`.',
      'Write encounters as narrative text (who, where, what is at stake); give no stat blocks, numbers of hit points or challenge values.',
      'Keep every name from the facts exactly as written.',
      (CORRECTION_TEXTS[locale].clues ?? CORRECTION_TEXTS.en.clues!)(minClues)
    ])
  ])
}
