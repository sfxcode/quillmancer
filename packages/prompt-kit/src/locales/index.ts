// Texts of the correction prompt, one module per locale with the same keys
import { de } from './de'
import { en } from './en'

export interface CorrectionTexts {
  truncated: string
  intro: string
  names: string
  possible: string
  quote: (text: string) => string
}

export type CorrectionLocale = 'en' | 'de'

export const CORRECTION_TEXTS: Record<CorrectionLocale, CorrectionTexts> = { en, de }
