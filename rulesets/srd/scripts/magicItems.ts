// Magic items of an SRD 5.2.1 edition, from the A–Z section in reading order: a name line, then the type line (kind,
// rarity, attunement; it may wrap), then the description up to the next item. Pairing across languages uses the kind,
// the rarities, attunement and features of the description that read the same in both editions: dice, bonuses, save
// DCs and charges (distances and weights are converted, so they are left out).
import type { MagicKind, Rarity, Vocabulary } from './vocabulary.ts'

export interface ParsedMagicItem {
  name: string
  kind: MagicKind
  // the type text after the kind, as printed ("Any Medium or Heavy, Except Hide Armor")
  rarities: Rarity[]
  attunement: boolean
  features: string[]
  // letters of the description: a translation keeps a steady ratio
  length: number
  // kind, rarities and attunement
  bucket: string
  fingerprint: string
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function descriptionFeatures(text: string, v: Vocabulary): string[] {
  const m = v.magic
  const t = text.replace(/[−–]/g, '-')
  return [
    ...[...t.matchAll(/\b(\d+)[dW](\d+)(?:\s*([+-])\s*(\d+))?/g)].map(x => `dice:${x[1]}d${x[2]}${x[3] ? `${x[3]}${x[4]}` : ''}`),
    ...[...t.matchAll(/\B\+(\d+)(?!\s*\d|[dW]\d)/g)].map(x => `bonus:+${x[1]}`),
    ...[...t.matchAll(new RegExp(`\\b${escape(m.dc)} (\\d+)`, 'g'))].map(x => `dc:${x[1]}`),
    ...[...t.matchAll(new RegExp(`\\b(\\d+) ${m.charges}`, 'gu'))].map(x => `charges:${x[1]}`),
    // other numbers (durations, uses, percentages), but not distances and weights: the editions convert those
    ...[...t.replace(/\b\d+[dW]\d+(?:\s*[+-]\s*\d+)?/g, ' ').matchAll(new RegExp(`(?<![\\d.,+])\\b(\\d+)(?![\\d.,]\\d)(?!\\s*(?:${m.units})\\b)`, 'gu'))].map(x => `n:${x[1]}`)
  ].sort()
}

// Value in copper by rarity, from the table of rarities and values (null: priceless)
export function parseMagicValues(rows: readonly string[], v: Vocabulary): Partial<Record<Rarity, number | null>> {
  const m = v.magic
  const at = rows.findIndex(l => l.split(/\s{2,}/).some(c => m.values.title.test(c.trim())))
  const words = (Object.entries(m.rarities) as [Rarity, string][]).sort((a, b) => b[1].length - a[1].length)
  const cell = new RegExp(`(${words.map(([, w]) => escape(w)).join('|')})\\s+(${v.gear.cost}|${escape(m.values.priceless)})`, 'giu')
  const values: Partial<Record<Rarity, number | null>> = {}
  for (const line of rows.slice(at + 1, at + 9)) {
    for (const c of line.matchAll(cell)) {
      const rarity = words.find(([, w]) => w.toLowerCase() === c[1]!.toLowerCase())![0]
      values[rarity] ??= c[2] === m.values.priceless ? null : v.equipment.priceCp(c[2]!)
    }
  }
  return values
}

export function parseMagicItems(lines: readonly string[], v: Vocabulary): { items: ParsedMagicItem[], problems: string[] } {
  const m = v.magic
  const start = lines.findIndex(l => m.sectionStart.test(l))
  const end = lines.findIndex((l, i) => i > start && m.sectionEnd.test(l))
  const kinds = Object.entries(m.kinds) as [MagicKind, string][]
  // longest words first: "Wand" must not take "Wondrous" … and "Stab" not "Zauberstab"
  kinds.sort((a, b) => b[1].length - a[1].length)
  const rarityWords = (Object.entries(m.rarities) as [Rarity, string][]).sort((a, b) => b[1].length - a[1].length)
  const raritySource = `(?<![\\p{L}])(${rarityWords.map(([, w]) => escape(w)).join('|')})(?![\\p{L}])`
  const hasRarity = new RegExp(raritySource, 'iu')
  const allRarities = new RegExp(raritySource, 'giu')
  // a list goes on after a comma or "or", a rarity of two words after its first word ("Very" / "Rare")
  const firstWords = [...new Set(Object.values(m.rarities).filter(w => w.includes(' ')).map(w => escape(w.split(' ')[0]!)))]
  const continues = new RegExp(`(?:,|\\b(?:${[m.or, ...firstWords].join('|')}))$`, 'iu')
  const heads: { at: number, name: string, kind: MagicKind, type: string, typeEnd: number }[] = []
  const problems: string[] = []
  for (let i = start + 1; i < end; i++) {
    const line = lines[i]!
    const kind = kinds.find(([, w]) => line.startsWith(`${w},`) || line.startsWith(`${w} (`))
    if (!kind) continue
    let j = i - 1
    const previous = () => {
      while (j > start && !lines[j]!.trim()) j--
      return lines[j]!.trim()
    }
    let name = previous()
    // a long name wraps: its second line starts in lower case ("Amulet of Proof against Detection" / "and Location")
    if (/^\p{Ll}/u.test(name)) {
      j--
      name = `${previous()} ${name}`
    } else if (j - 1 > start && new RegExp(`\\s(?:${m.joiners})$`, 'u').test(lines[j - 1]!.trim()) && lines[j - 1]!.trim().length < 45) {
      // a name wraps after a joining word, and the next line starts in upper case
      j--
      name = `${lines[j]!.trim()} ${name}`
    } else if (j - 1 > start && lines[j - 1]!.trim().endsWith('-') && !/[.:,;]$/.test(lines[j - 1]!.trim())) {
      // a hyphenated word wraps: the halves join without a space
      j--
      name = `${lines[j]!.trim()}${name}`
    }
    if (!name || name.length > 70 || /[.:,;]$/.test(name) || /^\p{Ll}/u.test(name)) continue
    // the type text: up to three lines, until a rarity is named and the brackets are closed
    let type = line
    let k = i
    const nextLine = (n: number) => lines.slice(n + 1, n + 3).find(l => l.trim())?.trim() ?? ''
    // complete once a rarity is named, the brackets are closed, no list goes on and no bracket follows
    const done = (t: string, n: number) => hasRarity.test(t) && (t.match(/\(/g) ?? []).length === (t.match(/\)/g) ?? []).length
      && !continues.test(t.trim()) && !nextLine(n).startsWith('(')
    while (!done(type, k) && k < i + 5) {
      k++
      if (lines[k]?.trim()) type = `${type} ${lines[k]!.trim()}`
    }
    if (!done(type, k)) continue
    heads.push({ at: j, name, kind: kind[0], type, typeEnd: k })
  }
  const items = heads.map((h, n) => {
    const next = heads[n + 1]?.at ?? end
    const description = lines.slice(h.typeEnd + 1, next).join(' ')
    const rarities = [...new Set([...h.type.matchAll(allRarities)].map(x => rarityWords.find(([, w]) => w.toLowerCase() === x[1]!.toLowerCase())![0]))]
    const attunement = h.type.includes(m.attunement)
    const features = descriptionFeatures(description, v)
    const bucket = [h.kind, rarities.join('+'), attunement].join('|')
    const length = description.replace(/\P{L}/gu, '').length
    return { name: h.name, kind: h.kind, rarities, attunement, features, length, bucket, fingerprint: `${bucket}|${features.join(',')}` }
  })
  if (start < 0 || end < 0) problems.push('magic item section not found')
  return { items, problems }
}
