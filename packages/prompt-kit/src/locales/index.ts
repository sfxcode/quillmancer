// Texts of the correction prompt, one module per locale with the same keys
import { de } from './de'
import { en } from './en'

export interface CorrectionTexts {
  truncated: string
  intro: string
  names: string
  possible: string
  quote: (text: string) => string
  // The story-only rule on clues for a secret, for the given minimum (optional so own tables stay valid; English is used when missing)
  clues?: (count: number) => string
  // Texts of the patch prompts
  patch?: PatchTexts
}

// Texts of the patch prompts (`revisePrompt`, `patchCorrection`); optional in a table, English is used when missing
export interface PatchTexts {
  // Asks to fix the patch (not to resend a draft); the findings follow
  intro: string
  // Cut-off patch: continue the same JSON object
  truncated: string
  // Language rule for new text; empty or missing for English
  language?: string
}

export type CorrectionLocale = 'en' | 'de'

export const CORRECTION_TEXTS: Record<CorrectionLocale, CorrectionTexts> = { en, de }
