// Matching names an AI wrote against a catalogue the application passes in (creatures, countries, gods …). Neutral:
// normalisation (Unicode, accents, case, punctuation), aliases, edit distance and containment, a ranking bonus for
// shared tags, a minimum score and a margin so that close calls go to the user instead of being guessed.
// Language-specific forms (plurals, inflections) come in through the `variants` option.

/** An item of a catalogue to match names against: name, aliases and tags. */
export interface CatalogItem {
  // The name the application stores
  name: string
  // Other spellings that count as exact (short codes, translations, earlier names)
  aliases?: readonly string[]
  // Extra clues for ranking (e.g. terrains where a creature lives)
  tags?: readonly string[]
}

/** Options of `createMatcher`: remembered choices, limits and weights. */
export interface MatcherOptions {
  // Best score needed for a fuzzy match (0–1, default 0.8)
  minScore?: number
  // Lead the best fuzzy candidate needs over the second (default 0.05)
  margin?: number
  // Remembered choices: input as written → catalogue name; count as exact
  remembered?: Readonly<Record<string, string>>
  // More normalised forms of an input (e.g. without a plural ending); each is matched, the best score counts
  variants?: (normalized: string) => string[]
  // How many candidates a result lists (default 5)
  candidates?: number
}

/** A catalogue item that may be meant, with its score. */
export interface MatchCandidate {
  name: string
  score: number
}

/** The result of matching one name: the match, or the candidates. */
export interface MatchResult {
  input: string
  // The catalogue name, when the match is exact or clear enough
  match?: string
  // exact: name, alias or remembered choice; fuzzy: clear best guess (show as a hint); none: let the user choose
  kind: 'exact' | 'fuzzy' | 'none'
  candidates: MatchCandidate[]
}

/** Matches names an AI wrote against a catalogue. */
export interface Matcher {
  match: (input: string, clues?: { tags?: readonly string[] }) => MatchResult
}

// The longest input a match looks at: the edit distance costs the product of two lengths
const MAX_NAME = 120

/**
 * Lower case, accents and umlaut dots removed from Latin, Greek and Cyrillic letters (e acute → e, o umlaut → o; the
 * marks of other scripts carry meaning, as the voicing marks of kana, and stay), sharp s → ss, ligatures split,
 * punctuation as spaces, spaces collapsed
 */
export function normalizeName(text: string): string {
  return text.normalize('NFKD')
    .replace(/([\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}])\p{M}+/gu, '$1')
    .toLowerCase()
    .replace(/\u00DF/g, 'ss').replace(/\u00E6/g, 'ae').replace(/\u0153/g, 'oe').replace(/\u00F8/g, 'o').replace(/\u0142/g, 'l')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .normalize('NFC')
    .trim()
}

/** Optimal string alignment distance (Levenshtein with swapped neighbours) */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1
  const cols = b.length + 1
  const d: number[][] = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1)
      d[i]![j] = v
    }
  }
  return d[a.length]![b.length]!
}

/**
 * Similarity of two normalised names, 0–1: edit distance relative to the longer one, or containment of the shorter
 * in the longer: from 4 letters anywhere (e.g. inside a compound); with 3 letters only as a whole word or the end of
 * a compound, and scored lower so it is offered as a candidate but never matched on its own
 */
export function similarity(a: string, b: string): number {
  if (a === b) return 1
  if (!a || !b) return 0
  const long = a.length >= b.length ? a : b
  const short = long === a ? b : a
  const byEdits = 1 - editDistance(a, b) / long.length
  const compact = (s: string) => s.replace(/ /g, '')
  const ratio = short.length / long.length
  let byContainment = 0
  if (short.length >= 4 && (compact(long).includes(compact(short)) || long.split(' ').includes(short))) byContainment = 0.7 + 0.3 * ratio
  else if (short.length === 3 && long.split(' ').some(word => word.endsWith(short))) byContainment = 0.5 + 0.2 * ratio
  return Math.max(byEdits, byContainment)
}

/** Creates a matcher for a catalogue (exact, alias, remembered and close names). */
export function createMatcher(items: ReadonlyArray<string | CatalogItem>, options: MatcherOptions = {}): Matcher {
  const minScore = options.minScore ?? 0.8
  const margin = options.margin ?? 0.05
  const limit = options.candidates ?? 5
  const catalog = items.map(item => (typeof item === 'string' ? { name: item } : item))
  // Every normalised spelling → catalogue name
  const exact = new Map<string, string>()
  for (const item of catalog) {
    for (const spelling of [item.name, ...(item.aliases ?? [])]) {
      const key = normalizeName(spelling)
      if (key && !exact.has(key)) exact.set(key, item.name)
    }
  }
  const remembered = new Map(Object.entries(options.remembered ?? {}).map(([input, name]) => [normalizeName(input), name]))
  const forms = catalog.map(item => ({ item, forms: [item.name, ...(item.aliases ?? [])].map(normalizeName).filter(Boolean) }))
  // Spellings with their marks kept (lower case, composed), for short names below
  const marked = (text: string) => text.normalize('NFC').toLowerCase().trim()
  const markedForms = new Map(catalog.map(item => [item.name, [item.name, ...(item.aliases ?? [])].map(marked)]))

  return {
    match(input, clues = {}) {
      const key = normalizeName(input).slice(0, MAX_NAME)
      const inputs = [key, ...(options.variants?.(key) ?? [])].filter(Boolean)
      for (const form of inputs) {
        const name = remembered.get(form) ?? exact.get(form)
        if (name) return { input, match: name, kind: 'exact', candidates: [{ name, score: 1 }] }
      }
      const tags = new Set((clues.tags ?? []).map(normalizeName))
      // A 3-letter name loses much of its meaning with its marks (a-umlaut-r becomes "bar", the end of many words): if
      // it had marks, a candidate must contain it with the same marks
      const keepMarks = key.length === 3 && marked(input) !== key ? marked(input) : undefined
      const scored = forms.filter(({ item }) => !keepMarks || markedForms.get(item.name)!.some(f => f.includes(keepMarks))).map(({ item, forms: own }) => {
        let score = 0
        for (const a of inputs) for (const b of own) score = Math.max(score, similarity(a, b))
        const shared = (item.tags ?? []).filter(t => tags.has(normalizeName(t))).length
        return { name: item.name, score: Math.min(1, score + Math.min(shared, 2) * 0.1) }
      }).filter(c => c.score > 0).sort((x, y) => y.score - x.score || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0))
      const candidates = scored.slice(0, limit).map(c => ({ name: c.name, score: Math.round(c.score * 100) / 100 }))
      const [best, second] = scored
      if (best && best.score >= minScore && (!second || best.score - second.score >= margin)) {
        return { input, match: best.name, kind: 'fuzzy', candidates }
      }
      return { input, kind: 'none', candidates }
    }
  }
}
