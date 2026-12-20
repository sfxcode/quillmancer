// Texts of the workshop components: one module per locale, all with the same keys.
import type { Locale } from '@sfxcode/quillmancer-story-format'
import { de } from './de'
import { en } from './en'

export type WorkshopTextKey = keyof typeof en
export const WORKSHOP_TEXTS: Record<Locale, Record<WorkshopTextKey, string>> = { en, de }

// The text for a key with `{name}` placeholders filled in
export function workshopText(key: WorkshopTextKey, locale: Locale = 'en', params: Record<string, string | number> = {}): string {
  return WORKSHOP_TEXTS[locale][key].replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''))
}
