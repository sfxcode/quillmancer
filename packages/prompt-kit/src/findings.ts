// Internal: turns any finding into a `CorrectionError`. Shared by `defaultCorrection` and `patchCorrection`; not exported from the index.
import type { CorrectionError } from './correction'

export const asError = (finding: unknown): CorrectionError => {
  if (typeof finding === 'string') return { path: '', text: finding }
  if (finding && typeof finding === 'object') {
    const f = finding as { path?: unknown, text?: unknown, message?: unknown }
    const text = typeof f.text === 'string' ? f.text : typeof f.message === 'string' ? f.message : undefined
    if (text !== undefined) return { path: typeof f.path === 'string' ? f.path : '', text }
  }
  return { path: '', text: String(finding) }
}
