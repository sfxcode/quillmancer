// B1: the imported data is complete and consistent across srd.json and the two name files
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { normalDice, parseCreatures } from '../scripts/creatures.ts'
import { parseTable, parseTools } from '../scripts/gear.ts'
import { creatureKind, idOf, pairByFingerprint, pairBySimilarity, similarity } from '../scripts/import.ts'
import { de } from '../scripts/locales/de.ts'
import { en } from '../scripts/locales/en.ts'
import { parseMagicItems } from '../scripts/magicItems.ts'
import { gutterOf, pageLines } from '../scripts/text.ts'
import { ABOLETH_DE, ADAMANTINE_DE, BERSERKER_DE, DRUIDIC_DE, FOCI_DE, KNOWN_DE, KNOWN_GEAR_DE, KNOWN_MAGIC_DE, TACK_DE } from './locales/de.ts'

const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T
const srd = read<{
  creatures: { id: string, size: string[], type: string, cr: string, xp: number, ac: number, hp: number }[]
  weapons: { id: string, category: string, dice: string, damageType: string, mastery: string, weightKg: number | null, priceCp: number }[]
  armor: { id: string, category: string, ac: number, weightKg: number, priceCp: number }[]
  magicItems: { id: string, kind: string, rarities: string[], attunement: boolean }[]
  coins: { id: string, abbreviation: string, valueCp: number }[]
  gear: { id: string, kind: string, weightKg: number | null, priceCp: number | null, [key: string]: unknown }[]
  magicItemValues: Record<string, number | null>
}>('../data/srd.json')
const names = { en: read<Record<string, Record<string, string>>>('../data/en.json'), de: read<Record<string, Record<string, string>>>('../data/de.json') }

const TYPES = ['aberration', 'beast', 'celestial', 'construct', 'dragon', 'elemental', 'fey', 'fiend', 'giant', 'humanoid', 'monstrosity', 'ooze', 'plant', 'undead']
const SIZES = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan']

describe('creatures', () => {
  it('all stat blocks of both editions are in, each id once', () => {
    expect(srd.creatures.length).toBe(331)
    expect(new Set(srd.creatures.map(c => c.id)).size).toBe(srd.creatures.length)
  })

  it('every creature has an English and a German name, and nothing else is named', () => {
    const ids = srd.creatures.map(c => c.id).sort()
    expect(Object.keys(names.en.creatures!).sort()).toEqual(ids)
    expect(Object.keys(names.de.creatures!).sort()).toEqual(ids)
    for (const id of ids) expect(idOf(names.en.creatures![id]!)).toBe(id)
  })

  it('values are in range', () => {
    for (const c of srd.creatures) {
      expect(TYPES, c.id).toContain(c.type)
      expect(c.size.length, c.id).toBeGreaterThan(0)
      for (const s of c.size) expect(SIZES).toContain(s)
      expect(c.cr, c.id).toMatch(/^(?:0|1\/8|1\/4|1\/2|[1-9]\d?)$/)
      expect(c.ac).toBeGreaterThan(0)
      expect(c.hp).toBeGreaterThan(0)
    }
  })

  it('pairs known creatures', () => {
    for (const [id, name] of Object.entries(KNOWN_DE)) expect(names.de.creatures![id]).toBe(name)
  })
})

describe('every kind of entry', () => {
  it.each(['creatures', 'weapons', 'armor', 'magicItems', 'coins', 'gear'] as const)('%s: ids once, an English and a German name each', (kind) => {
    const ids = srd[kind].map(x => x.id).sort()
    expect(new Set(ids).size).toBe(ids.length)
    expect(Object.keys(names.en[kind]!).sort()).toEqual(ids)
    expect(Object.keys(names.de[kind]!).sort()).toEqual(ids)
  })
})

describe('weapons and armour', () => {
  it('all 38 weapons in their four groups, all 13 armours', () => {
    expect(srd.weapons).toHaveLength(38)
    expect(new Set(srd.weapons.map(w => w.category))).toEqual(new Set(['simple-melee', 'simple-ranged', 'martial-melee', 'martial-ranged']))
    expect(srd.armor).toHaveLength(13)
  })

  it('reads the rows of both editions alike', () => {
    expect(srd.weapons.find(w => w.id === 'longsword')).toMatchObject({ dice: '1d8', damageType: 'slashing', mastery: 'sap', weightKg: 1.5, priceCp: 1500 })
    expect(srd.weapons.find(w => w.id === 'dart')).toMatchObject({ weightKg: 0.125, priceCp: 5 })
    expect(srd.armor.find(a => a.id === 'plate-armor')).toMatchObject({ category: 'heavy', ac: 18, weightKg: 32.5, priceCp: 150000 })
    expect(Object.keys(names.de.armor!)).toContain('half-plate-armor')
  })
})

describe('magic items', () => {
  it('all 258 items of the A–Z section, with kind and rarity', () => {
    expect(srd.magicItems).toHaveLength(258)
    for (const m of srd.magicItems) expect(m.rarities.length, m.id).toBeGreaterThan(0)
    expect(srd.magicItems.find(m => m.id === 'armor-1-2-or-3')).toMatchObject({ kind: 'armor', rarities: ['rare', 'very-rare', 'legendary'], attunement: false })
    expect(srd.magicItems.find(m => m.id === 'berserker-axe')).toMatchObject({ kind: 'weapon', rarities: ['rare'], attunement: true })
  })

  it('pairs known items', () => {
    for (const [id, name] of Object.entries(KNOWN_MAGIC_DE)) expect(names.de.magicItems![id], id).toBe(name)
  })

  it('every hand-checked pair is used', () => {
    for (const [a, b] of Object.entries(de.magic.fixedPairs ?? {})) expect(names.de.magicItems![idOf(a)], a).toBe(b)
  })
})

describe('coins and gear', () => {
  it('five coins, in copper', () => {
    expect(Object.fromEntries(srd.coins.map(c => [c.abbreviation, c.valueCp]))).toEqual({ cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 })
  })

  it('every table and tool of the equipment chapter', () => {
    const kinds: Record<string, number> = {}
    for (const g of srd.gear) kinds[g.kind] = (kinds[g.kind] ?? 0) + 1
    expect(kinds).toEqual({ 'gear': 78, 'ammunition': 5, 'arcane-focus': 5, 'holy-symbol': 3, 'druidic-focus': 3, 'mount': 8, 'tack': 10, 'ship': 7, 'tool': 25, 'tool-variant': 14, 'food': 17 })
  })

  it('reads the values of both editions alike', () => {
    const g = (id: string) => srd.gear.find(x => x.id === id)
    expect(g('rope')).toMatchObject({ kind: 'gear', weightKg: 2.5, priceCp: 100 })
    expect(g('entertainers-pack')).toMatchObject({ weightKg: 29.25, priceCp: 4000 })
    expect(g('waterskin')).toMatchObject({ weightKg: 2.5, priceCp: 20 })
    expect(g('elephant')).toMatchObject({ kind: 'mount', capacityKg: 660, priceCp: 20000 })
    expect(g('needles')).toMatchObject({ kind: 'ammunition', amount: 50, priceCp: 100 })
    expect(g('galley')).toMatchObject({ kind: 'ship', crew: 80, ac: 15, hp: 500, damageThreshold: 20, priceCp: 3000000 })
    expect(g('alchemists-supplies')).toMatchObject({ kind: 'tool', ability: 'int', weightKg: 4, priceCp: 5000 })
    expect(g('meal-modest')).toMatchObject({ kind: 'food', group: 'meal', priceCp: 10 })
    expect(srd.magicItemValues).toEqual({ 'common': 10000, 'uncommon': 40000, 'rare': 400000, 'very-rare': 4000000, 'legendary': 20000000, 'artifact': null })
    expect(g('bagpipes')).toMatchObject({ kind: 'tool-variant', variantOf: 'musical-instrument', weightKg: 3, priceCp: 3000 })
  })

  it('pairs known gear and uses every hand-checked pair', () => {
    for (const [id, name] of Object.entries(KNOWN_GEAR_DE)) expect(names.de.gear![id], id).toBe(name)
    for (const [a, b] of Object.entries(de.gear.fixedPairs ?? {})) expect(names.de.gear![idOf(a)], a).toBe(b)
  })
})

describe('import helpers', () => {
  it('reads the size line', () => {
    expect(creatureKind('Large Dragon (Chromatic), Chaotic Evil')).toEqual({ size: ['large'], type: 'dragon', tags: ['chromatic'], alignment: 'chaotic evil' })
    expect(creatureKind('Medium Swarm of Tiny Beasts, Unaligned')).toMatchObject({ size: ['medium'], type: 'beast', swarmOf: 'tiny' })
    expect(creatureKind('Small or Medium Humanoid (Wizard), Neutral')).toMatchObject({ size: ['small', 'medium'], type: 'humanoid' })
  })

  it('makes ids and normalises dice', () => {
    expect(idOf('Will-o’-Wisp')).toBe('will-o-wisp')
    expect(normalDice('20W10+40')).toBe(normalDice('20d10 + 40'))
  })

  it('reads a page in column order', () => {
    const left = 'Left column text here'.padEnd(40)
    const page = [`${left}Right column text`, `${'More left words'.padEnd(40)}More right words`].join('\n')
    expect(gutterOf(page.split('\n').map(l => l.padEnd(80)))).toBeDefined()
    expect(pageLines(page.split('\n').map(l => l.padEnd(80)).join('\n')).filter(Boolean)).toEqual(['Left column text here', 'More left words', 'Right column text', 'More right words'])
  })

  it('parses a stat block in both editions to the same fingerprint', () => {
    const block = (v: typeof en, lines: string[]) => parseCreatures(lines, v).creatures[0]!
    const a = block(en, ['Aboleth', 'Large Aberration, Lawful Evil', 'AC 17   Initiative +7 (17)', 'HP 150 (20d10 + 40)', 'Str 21 +5 +5   Dex 9 −1 +3   Con 15 +2 +6', 'Int 18 +4 +8   Wis 15 +2 +6   Cha 18 +4 +4', 'CR 10 (XP 5,900, or 7,200 in lair; PB +4)'])
    const b = block(de, ABOLETH_DE)
    expect(a.fingerprint).toBe(b.fingerprint)
    expect(a.xp).toBe(5900)
    expect(b.xp).toBe(5900)
  })

  it('reads the type line of a magic item, wrapped or not', () => {
    const [a] = parseMagicItems(['Magic Items A–Z', 'Adamantine Armor', 'Armor (Any Medium or Heavy, Except Hide Armor),', 'Uncommon', 'This suit of armor is reinforced with adamantine.', 'Monsters'], en).items
    const [b] = parseMagicItems(ADAMANTINE_DE, de).items
    expect(a).toMatchObject({ name: 'Adamantine Armor', kind: 'armor', rarities: ['uncommon'], attunement: false })
    expect(b!.bucket).toBe(a!.bucket)
    const [c] = parseMagicItems(['Magic Items A–Z', 'Berserker Axe', 'Weapon (Battleaxe, Greataxe, or Halberd), Rare', '', '(Requires Attunement)', 'You gain a +1 bonus.', 'Monsters'], en).items
    const [d] = parseMagicItems(BERSERKER_DE, de).items
    expect(c!.fingerprint).toBe(d!.fingerprint)
  })

  it('reads a table in its own column, with groups and rows the layout broke apart', () => {
    expect(parseTable(FOCI_DE, 'arcane-focus', de).map(g => [g.name, g.weightKg, g.priceCp])).toEqual([['Kristall', 0.5, 1000], ['Kugel', 1.5, 2000]])
    expect(parseTable(FOCI_DE, 'druidic-focus', de).map(g => [g.name, g.weightKg, g.priceCp])).toEqual(DRUIDIC_DE)
    expect(parseTable(TACK_DE, 'tack', de).map(g => [g.weightKg, g.priceCp])).toEqual([[5, 5], [20, 6000], [15, 2000], [12.5, 1000]])
    const tack = ['Tack, Harness, and Drawn Vehicles', 'Item                              Weight          Cost', 'Feed per day                          10 lb.      5 CP', 'Saddle', '  Exotic                               40 lb.     60 GP', 'Sled                               300 lb.        20 GP']
    expect(parseTable(tack, 'tack', en).map(g => g.name)).toEqual(['Feed per day', 'Saddle, Exotic', 'Sled'])
  })

  it('reads tools and their variants across a page break', () => {
    const tools = parseTools(['Musical Instrument (Varies)', 'Ability: Charisma        Weight: Varies', 'Variants: Bagpipes (30 GP, 6 lb.), drum (6 GP, 3 lb.), dul-', '', '', 'cimer (25 GP, 10 lb.), horn (3 GP, 2', 'lb.)', '', 'Thieves’ Tools (25 GP)'], en)
    expect(tools.map(t => [t.name, t.kind, t.weightKg, t.priceCp])).toEqual([['Musical Instrument', 'tool', null, null], ['Bagpipes', 'tool-variant', 3, 3000], ['Drum', 'tool-variant', 1.5, 600], ['Dulcimer', 'tool-variant', 5, 2500], ['Horn', 'tool-variant', 1, 300]])
  })

  it('pairs by features when the fingerprints differ', () => {
    expect(similarity(['a', 'b'], ['a', 'c'])).toBe(0.5)
    const x = (name: string, features: string[], length: number) => ({ name, fingerprint: name, bucket: 'b', features, length })
    const r = pairBySimilarity([x('A', ['dc:15', 'n:1'], 100), x('B', ['dice:2d6'], 200), x('C', [], 50)], [x('B2', ['dice:2d6', 'n:3'], 220), x('A2', ['dc:15'], 110), x('C2', [], 55)])
    expect(r.pairs.map(p => [p.en.name, p.de.name]).sort()).toEqual([['A', 'A2'], ['B', 'B2'], ['C', 'C2']])
    expect(r.unpaired).toEqual([])
  })

  it('pairs unique fingerprints and reports the rest', () => {
    const x = (name: string, fingerprint: string, looseFingerprint?: string) => ({ name, fingerprint, looseFingerprint })
    const r = pairByFingerprint([x('A', '1'), x('B', '2', 'b'), x('C', '3')], [x('A2', '1'), x('B2', '9', 'b'), x('D2', '4')])
    expect(r.pairs.map(p => [p.en.name, p.de.name])).toEqual([['A', 'A2'], ['B', 'B2']])
    expect(r.notes).toHaveLength(1)
    expect(r.unpaired).toHaveLength(2)
  })
})
