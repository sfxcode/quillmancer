// The correction prompt: what a checked AI answer got wrong, with the JSON paths, and the request to send the whole
// answer again. A cut-off answer gets the request to continue instead. Texts per locale (./locales); the caller's
// checker supplies the findings.
import type { CorrectionLocale, CorrectionTexts } from './locales'
import { CORRECTION_TEXTS } from './locales'

export interface CorrectionError {
  // JSON path of the place, e.g. `entries[3].links[0].target`; empty for the whole answer
  path: string
  text: string
}

export interface CorrectionName {
  path: string
  // The name as the AI wrote it
  input: string
  // What kind of name (e.g. "creature"), in the caller's language
  label: string
  // Catalogue names to choose from, best first
  candidates: readonly string[]
}

export interface CorrectionInput {
  truncated?: boolean
  errors: readonly CorrectionError[]
  names?: readonly CorrectionName[]
}

const place = (path: string) => (path ? `\`${path}\`: ` : '')

// Empty when there is nothing to correct
export function correctionPrompt(input: CorrectionInput, locale: CorrectionLocale | CorrectionTexts = 'en'): string {
  const t = typeof locale === 'string' ? CORRECTION_TEXTS[locale] : locale
  if (input.truncated) return t.truncated
  const names = input.names ?? []
  if (!input.errors.length && !names.length) return ''
  const parts = [t.intro]
  if (input.errors.length) parts.push(input.errors.map(e => `- ${place(e.path)}${e.text}`).join('\n'))
  if (names.length) {
    parts.push(`${t.names}\n${names.map((n) => {
      const choice = n.candidates.slice(0, 3)
      return `- ${place(n.path)}${t.quote(n.input)} (${n.label})${choice.length ? ` – ${t.possible}: ${choice.join(', ')}` : ''}`
    }).join('\n')}`)
  }
  return parts.join('\n\n')
}
