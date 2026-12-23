// Older versions of the format keep loading: one migration per version lifts a draft to the next one, applied in a
// row up to FORMAT_VERSION before the check. A version newer than this package is an error (checkDraft); an older one
// without a migration path is one too. Version 1 is the first, so the list is empty for now.
import { FORMAT_VERSION } from './format'

/** Upgrades a draft of an older format version by one step. */
export type Migration = (draft: Record<string, unknown>) => Record<string, unknown>

/** Key: the version a migration starts from (it returns the draft at key + 1) */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {}

/** The result of `upgradeDraft`: the upgraded data and the versions involved. */
export interface Upgrade {
  data: Record<string, unknown>
  // The version the draft had, when it was lifted
  from?: number
  // The version has no migration path to the current one
  unsupported?: number
}

/** AIs write the version as 1, "1" or "1.0"; a draft without one is read as the current version */
export function draftVersion(data: Record<string, unknown>): number | undefined {
  const v = data.version
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : Number.NaN
  return Number.isFinite(n) ? n : undefined
}

/** Upgrades a draft to the current format version with the migrations; unknown versions are reported, not guessed. */
export function upgradeDraft(data: Record<string, unknown>, migrations: Readonly<Record<number, Migration>> = MIGRATIONS, current = FORMAT_VERSION): Upgrade {
  const from = draftVersion(data)
  if (from === undefined || from >= current) return { data }
  // A JSON round trip, not structuredClone: that throws on a reactive Proxy
  let draft = JSON.parse(JSON.stringify(data)) as Record<string, unknown>
  for (let v = Math.floor(from); v < current; v++) {
    const step = migrations[v]
    if (!step) return { data, unsupported: from }
    draft = step(draft)
  }
  return { data: { ...draft, version: current }, from }
}
