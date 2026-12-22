// Findings of reading and checking a draft: errors block the import, hints only inform. Each carries the JSON path
// of the place it is about (e.g. `entries[3].links[0].target`), so a correction prompt can point to it. The text
// comes from a message code and its parameters, in the locale the caller asks for (see ./locales).
import type { Locale, MessageCode, MessageParams } from './locales'
import { message } from './locales'

/** How serious a finding is: `error`, `warning` or `hint`. */
export type FindingLevel = 'error' | 'hint'

/** One finding of a check: level, path into the data, message code and its parameters. */
export interface Finding {
  level: FindingLevel
  path: string
  code: MessageCode
  params?: MessageParams
}

/** Collects findings while a check runs. */
export class Findings {
  readonly list: Finding[] = []

  error(path: string, code: MessageCode, params?: MessageParams): void {
    this.list.push({ level: 'error', path, code, ...(params ? { params } : {}) })
  }

  hint(path: string, code: MessageCode, params?: MessageParams): void {
    this.list.push({ level: 'hint', path, code, ...(params ? { params } : {}) })
  }

  get hasErrors(): boolean {
    return this.list.some(f => f.level === 'error')
  }
}

/** The text of a finding in a locale, from its code and parameters. */
export function findingText(f: Finding, locale: Locale = 'en'): string {
  return message(f.code, f.params ?? {}, locale)
}

/** One line per finding, for lists and correction prompts: `entries[3].links[0].target: …` */
export function findingLine(f: Finding, locale: Locale = 'en'): string {
  const text = findingText(f, locale)
  return f.path ? `${f.path}: ${text}` : text
}
