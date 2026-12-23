// Translatable texts of the findings: one module per locale, all with the same message codes.
import { de } from './de'
import { en } from './en'

/** Parameters filled into a message. */
export type MessageParams = Record<string, string | number>
/** The code of a message (finding or hint). */
export type MessageCode = keyof typeof en
/** A supported locale: `en` or `de`. */
export type Locale = 'en' | 'de'

/** The supported locales. */
export const LOCALES: Record<Locale, Record<MessageCode, (p: MessageParams) => string>> = { en, de }

/** The text of a message code in a locale, with its parameters filled in. */
export function message(code: MessageCode, params: MessageParams = {}, locale: Locale = 'en'): string {
  return LOCALES[locale][code](params)
}
