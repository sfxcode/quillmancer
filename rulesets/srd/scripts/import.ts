// Import of the SRD 5.2.1 data. Not shipped: run it after fetch-sources.mjs, it needs
// pdftotext (poppler) on the PATH.
//
//   node rulesets/srd/scripts/import.ts
//
// Reads both pinned editions, pairs their entries by language-neutral fingerprints and writes data/srd.json (ids and
// rules values, from the English edition), data/en.json and data/de.json (the names of each edition by id). Entries
// that cannot be paired are listed and fail the run.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseCreatures } from './creatures.ts'
import { parseArmor, parseWeapons } from './equipment.ts'
import { parseCoins, parseGear } from './gear.ts'
import { parseMagicItems, parseMagicValues } from './magicItems.ts'
import type { ParsedCreature } from './creatures.ts'
import { de } from './locales/de.ts'
import { en } from './locales/en.ts'
import { layoutText, readingOrder } from './text.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pinned = JSON.parse(readFileSync(join(root, 'sources.json'), 'utf8')) as { editions: { language: 'en' | 'de', file: string }[] }

function pdfOf(language: 'en' | 'de'): string {
  const pdf = join(root, 'sources', pinned.editions.find(e => e.language === language)!.file)
  if (!existsSync(pdf)) throw new Error(`${pdf} is missing: run scripts/fetch-sources.mjs first`)
  return pdf
}

// The text in reading order (columns one after the other) and as printed (table rows on one line)
const edition = (language: 'en' | 'de') => {
  const layout = layoutText(pdfOf(language))
  const footer = (language === 'en' ? en : de).footer
  return { columns: readingOrder(layout).filter(l => !footer.test(l)), rows: layout.replace(/\f/g, '').split('\n') }
}

// A language-neutral id from the English name
export const idOf = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

interface Paired<T> { pairs: { en: T, de: T }[], unpaired: string[], notes: string[] }

const groupBy = <T>(list: readonly T[], key: (x: T) => string) => list.reduce((m, x) => m.set(key(x), [...(m.get(key(x)) ?? []), x]), new Map<string, T[]>())

// Pairs entries whose fingerprint occurs once on each side; a second pass pairs what is left by the loose fingerprint
// (noted: the editions differ there). Everything else is reported.
export function pairByFingerprint<T extends { name: string, fingerprint: string, looseFingerprint?: string }>(left: readonly T[], right: readonly T[]): Paired<T> {
  const pairs: { en: T, de: T }[] = []
  const notes: string[] = []
  const pass = (xs: readonly T[], ys: readonly T[], key: (x: T) => string | undefined, loose: boolean) => {
    const a = groupBy(xs.filter(x => key(x) !== undefined), x => key(x)!)
    const b = groupBy(ys.filter(y => key(y) !== undefined), y => key(y)!)
    for (const [k, as] of a) {
      const bs = b.get(k) ?? []
      if (as.length !== 1 || bs.length !== 1) continue
      pairs.push({ en: as[0]!, de: bs[0]! })
      if (loose) notes.push(`${as[0]!.name} <-> ${bs[0]!.name}: ${as[0]!.fingerprint} / ${bs[0]!.fingerprint}`)
    }
  }
  pass(left, right, x => x.fingerprint, false)
  const done = new Set(pairs.flatMap(p => [p.en, p.de]))
  pass(left.filter(x => !done.has(x)), right.filter(y => !done.has(y)), x => x.looseFingerprint, true)
  const paired = new Set(pairs.flatMap(p => [p.en, p.de]))
  const unpaired = [
    ...left.filter(x => !paired.has(x)).map(x => `${x.name} <-> ? [${x.fingerprint}]`),
    ...right.filter(y => !paired.has(y)).map(y => `? <-> ${y.name} [${y.fingerprint}]`)
  ]
  return { pairs, unpaired, notes }
}

// Dice coefficient of two multisets of features (1 when both are empty)
export function similarity(a: readonly string[], b: readonly string[]): number {
  if (!a.length && !b.length) return 1
  const rest = [...b]
  let common = 0
  for (const x of a) {
    const i = rest.indexOf(x)
    if (i >= 0) {
      common++
      rest.splice(i, 1)
    }
  }
  return (2 * common) / (a.length + b.length)
}

// After the fingerprints: within a bucket, pairs entries that are each other's best match by their features with a
// clear lead over the runner-up; a bucket with one entry left on each side pairs them. Fixed pairs (English name ->
// German name, checked by hand against both editions) come first.
export function pairBySimilarity<T extends { name: string, fingerprint: string, bucket: string, features: string[], length?: number }>(
  left: readonly T[], right: readonly T[], fixed: Record<string, string> = {}
): Paired<T> & { guessed: string[] } {
  const pairs: { en: T, de: T }[] = []
  const notes: string[] = []
  const guessed: string[] = []
  const used = new Set<T>()
  for (const [a, b] of Object.entries(fixed)) {
    const x = left.find(e => e.name === a)
    const y = right.find(e => e.name === b)
    if (x && y) {
      pairs.push({ en: x, de: y })
      used.add(x).add(y)
    } else notes.push(`fixed pair not found: ${a} -> ${b}`)
  }
  const exact = pairByFingerprint(left.filter(x => !used.has(x)), right.filter(y => !used.has(y)))
  pairs.push(...exact.pairs)
  for (const p of exact.pairs) used.add(p.en).add(p.de)
  // the length ratio of the translation, from the pairs so far
  const ratios = pairs.filter(p => p.en.length && p.de.length).map(p => p.de.length! / p.en.length!).sort((a, b) => a - b)
  const ratio = ratios[Math.floor(ratios.length / 2)] ?? 1
  const score = (x: T, y: T) => similarity(x.features, y.features) + (x.length && y.length ? Math.max(0, 1 - Math.abs(Math.log(y.length / (x.length * ratio))) / 0.25) : 0)
  let progress = true
  while (progress) {
    progress = false
    const xs = left.filter(x => !used.has(x))
    const ys = right.filter(y => !used.has(y))
    for (const x of xs) {
      const candidates = ys.filter(y => y.bucket === x.bucket && !used.has(y))
      const rivals = xs.filter(z => z.bucket === x.bucket && !used.has(z))
      if (!candidates.length) continue
      const ranked = candidates.map(y => ({ y, s: score(x, y) })).sort((p, q) => q.s - p.s)
      const best = ranked[0]!
      const back = rivals.map(z => ({ z, s: score(z, best.y) })).sort((p, q) => q.s - p.s)
      const alone = candidates.length === 1 && rivals.length === 1
      const clear = best.s >= 1 && (ranked[1]?.s ?? -1) <= best.s - 0.3 && back[0]!.z === x && (back[1]?.s ?? -1) <= best.s - 0.3
      if (alone || clear) {
        pairs.push({ en: x, de: best.y })
        used.add(x).add(best.y)
        guessed.push(`${x.name} <-> ${best.y.name} (${alone ? 'last in bucket' : best.s.toFixed(2)})`)
        progress = true
      }
    }
  }
  const unpaired = [
    ...left.filter(x => !used.has(x)).map(x => `${x.name} <-> ? [${x.bucket}]`),
    ...right.filter(y => !used.has(y)).map(y => `? <-> ${y.name} [${y.bucket}]`)
  ]
  return { pairs, unpaired, notes, guessed }
}

const SIZES = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'] as const

// Size(s), type, tags, swarm and alignment from the English size line: "Large Dragon (Chromatic), Chaotic Evil",
// "Medium Swarm of Tiny Beasts, Unaligned", "Small or Medium Humanoid (Wizard), Neutral"
export function creatureKind(sizeLine: string) {
  const comma = sizeLine.lastIndexOf(',')
  const kind = sizeLine.slice(0, comma).trim()
  const alignment = sizeLine.slice(comma + 1).trim().toLowerCase()
  const m = /^((?:\w+ or )?\w+) (?:Swarm of (\w+) )?(\w+?)s?(?: \(([^)]+)\))?$/.exec(kind)
  if (!m) throw new Error(`unknown size line "${sizeLine}"`)
  const size = m[1]!.toLowerCase().split(' or ').filter(x => (SIZES as readonly string[]).includes(x))
  return {
    size,
    type: m[3]!.toLowerCase(),
    ...(m[4] ? { tags: m[4].split(/,\s*/).map(t => t.toLowerCase()) } : {}),
    ...(m[2] ? { swarmOf: m[2].toLowerCase() } : {}),
    alignment
  }
}

function creatureData(c: ParsedCreature) {
  return { ...creatureKind(c.sizeLine), ac: c.ac, hp: c.hp, hpDice: c.hpDice, cr: c.cr, xp: c.xp, scores: c.scores }
}

type Names = Record<string, Record<string, string>>

function main() {
  const report: string[] = []
  const notes: string[] = []
  const textEn = edition('en')
  const textDe = edition('de')
  const srd: Record<string, ({ id: string } & Record<string, unknown>)[]> = {}
  const names: { en: Names, de: Names } = { en: {}, de: {} }

  // Pairs one kind of entry, gives ids from the English names and fills srd.json and the name files
  function add<T extends { name: string, fingerprint: string, looseFingerprint?: string }>(kind: string, enList: T[], deList: T[], data: (x: T) => Record<string, unknown>, pair: (a: T[], b: T[]) => Paired<T> = pairByFingerprint) {
    const paired = pair(enList, deList)
    report.push(...paired.unpaired.map(u => `${kind} unpaired: ${u}`))
    notes.push(...paired.notes.map(n => `${kind}, editions differ: ${n}`))
    const ids = new Set<string>()
    srd[kind] = []
    names.en[kind] = {}
    names.de[kind] = {}
    for (const p of [...paired.pairs].sort((x, y) => x.en.name.localeCompare(y.en.name))) {
      const id = idOf(p.en.name)
      if (ids.has(id)) {
        report.push(`${kind}: duplicate id ${id}`)
        continue
      }
      ids.add(id)
      srd[kind].push({ id, ...data(p.en) })
      names.en[kind][id] = p.en.name
      names.de[kind][id] = p.de.name
    }
    console.log(`${kind}: en ${enList.length}, de ${deList.length}, paired ${srd[kind].length}`)
  }

  const ce = parseCreatures(textEn.columns, en)
  const cd = parseCreatures(textDe.columns, de)
  report.push(...ce.problems.map(p => `en creatures: ${p}`), ...cd.problems.map(p => `de creatures: ${p}`))
  add('creatures', ce.creatures, cd.creatures, creatureData)
  console.log(`  spell creatures skipped: en ${ce.spellCreatures.length}, de ${cd.spellCreatures.length}`)

  add('weapons', parseWeapons(textEn.rows, en), parseWeapons(textDe.rows, de), ({ category, dice, damageType, properties, mastery, weightKg, priceCp }) =>
    ({ category, dice, damageType, properties, mastery, weightKg, priceCp }))
  add('armor', parseArmor(textEn.rows, en), parseArmor(textDe.rows, de), ({ name: _n, fingerprint: _f, ...rest }) => rest)

  const me = parseMagicItems(textEn.columns, en)
  const md = parseMagicItems(textDe.columns, de)
  report.push(...me.problems.map(p => `en magic items: ${p}`), ...md.problems.map(p => `de magic items: ${p}`))
  let guessed: string[] = []
  add('magicItems', me.items, md.items, ({ kind, rarities, attunement }) => ({ kind, rarities, attunement }), (a, b) => {
    const r = pairBySimilarity(a, b, de.magic.fixedPairs)
    guessed = r.guessed
    return r
  })
  if (process.argv.includes('--guessed')) console.log(guessed.join('\n'))
  // the value of a magic item by its rarity, in copper (the same in both editions)
  const values = parseMagicValues(textEn.rows, en)
  const valuesDe = parseMagicValues(textDe.rows, de)
  if (JSON.stringify(values) !== JSON.stringify(valuesDe) || Object.keys(values).length !== 6) report.push(`magic item values differ: ${JSON.stringify(values)} / ${JSON.stringify(valuesDe)}`)

  add('coins', parseCoins(textEn.rows, en), parseCoins(textDe.rows, de), ({ coin, valueCp }) => ({ abbreviation: coin, valueCp }))
  // gear has no other features: entries with the same values pair through the hand-checked list, the rest by value
  add('gear', parseGear(textEn.rows, textEn.columns, en), parseGear(textDe.rows, textDe.columns, de),
    ({ kind, weightKg, priceCp, amount, capacityKg, ability, variantOf, group, ship }) => Object.fromEntries(Object.entries({
      kind, weightKg, priceCp, amount, capacityKg, ability, variantOf: variantOf && idOf(variantOf), group: group && idOf(group), ...ship
    }).filter(([, x]) => x !== undefined)), (a, b) => pairBySimilarity(a, b, de.gear.fixedPairs))

  if (notes.length) console.log(notes.join('\n'))
  if (report.length) {
    console.error(report.join('\n'))
    process.exitCode = 1
  }
  const data = join(root, 'data')
  mkdirSync(data, { recursive: true })
  writeFileSync(join(data, 'srd.json'), `${JSON.stringify({ ...srd, magicItemValues: values }, null, 1)}\n`)
  writeFileSync(join(data, 'en.json'), `${JSON.stringify(names.en, null, 1)}\n`)
  writeFileSync(join(data, 'de.json'), `${JSON.stringify(names.de, null, 1)}\n`)
}

if (import.meta.url === `file://${process.argv[1]}`) main()
