// Translatable texts of the findings: one module per locale, all with the same message codes.
import { de } from './de'
import { en } from './en'

export type MessageParams = Record<string, string | number>
export type MessageCode = keyof typeof en
export type Locale = 'en' | 'de'

export const LOCALES: Record<Locale, Record<MessageCode, (p: MessageParams) => string>> = { en, de }

export function message(code: MessageCode, params: MessageParams = {}, locale: Locale = 'en'): string {
  return LOCALES[locale][code](params)
}
