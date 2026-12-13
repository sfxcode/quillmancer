// Words of the English SRD 5.2.1 edition the importer reads
import { numberOf, priceReader } from '../vocabulary.ts'
import type { Vocabulary } from '../vocabulary.ts'

const coins = { cp: 'CP', sp: 'SP', ep: 'EP', gp: 'GP', pp: 'PP' }

export const en: Vocabulary = {
  footer: /^(?:\d+\s+)?System Reference Document 5\.2\.1(?:\s+\d+)?$/,
  creature: {
    ac: 'AC',
    hp: 'HP',
    cr: 'CR',
    xp: 'XP',
    abilities: { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' },
    sizeLine: /^(?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b/
  },
  equipment: {
    weaponRow: /^\s*(?<name>\S.*?)\s+(?<dice>\d+d\d+|1) (?<type>\w+)\s{2,}(?<props>.*?)\s{2,}(?<mastery>\w+)\s{2,}(?<weight>[\d.,/½]+ lb\.|—)\s+(?<cost>[\d,]+ (?:GP|SP|CP))\s*$/,
    weaponCategory: /^(Simple|Martial) (Melee|Ranged) Weapons$/,
    damageTypes: { bludgeoning: 'Bludgeoning', piercing: 'Piercing', slashing: 'Slashing' },
    masteries: { cleave: 'Cleave', graze: 'Graze', nick: 'Nick', push: 'Push', sap: 'Sap', slow: 'Slow', topple: 'Topple', vex: 'Vex' },
    armorRow: /^\s*(?<name>\S.*?)\s{2,}(?<ac>\d+(?: \+ Dex modifier(?: \(max \d\))?)?|\+\d)\s{2,}(?<str>Str \d+|—)\s{2,}(?<stealth>Disadvantage|—)\s{2,}(?<weight>[\d.,/½]+ lb\.)\s+(?<cost>[\d,]+ (?:GP|SP|CP))\s*$/,
    disadvantage: 'Disadvantage',
    coins,
    weightKg: (text) => {
      const t = text.trim()
      return t === '—' ? null : numberOf(t.replace(/ lb\.$/, ''), ',', '.') / 2
    },
    priceCp: priceReader(coins, ',')
  },
  gear: {
    weight: '(?:[\\d,]+(?:[½¼¾]|/\\d+)?|[½¼¾]) lb\\.(?: \\(full\\))?',
    cost: '[\\d,]+ (?:CP|SP|EP|GP|PP)',
    speed: 'mph',
    tables: {
      'gear': { title: /^Adventuring Gear$/, header: /Item\s+Weight\s+Cost/, maxLines: 50, width: 120 },
      'ammunition': { title: /^Ammunition$/, header: /Type\s+Amount.*Cost/, maxLines: 14 },
      'arcane-focus': { title: /^Arcane Focuses$/, header: /Weight\s+Cost/, maxLines: 9 },
      'holy-symbol': { title: /^Holy Symbols$/, header: /Weight\s+Cost/, maxLines: 7 },
      'druidic-focus': { title: /^Druidic Focuses$/, header: /Weight\s+Cost/, maxLines: 7 },
      'mount': { title: /^Mounts and Other Animals$/, header: /Carrying Capacity\s+Cost/, maxLines: 16 },
      'tack': { title: /^Tack, Harness, and Drawn Vehicles$/, header: /Weight\s+Cost/, maxLines: 20 },
      'ship': { title: /^Airborne and Waterborne Vehicles$/, header: /Speed\s+Crew.*Cost/, maxLines: 10, width: 130 }
    },
    groups: ['Saddle'],
    food: { title: /^Food, Drink, and Lodging$/, header: /Item\s+Cost\s+Item\s+Cost/, stop: /^Hirelings$/ },
    tool: {
      ability: 'Ability',
      weight: 'Weight',
      abilities: { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' },
      varies: 'Varies',
      weightVaries: 'Varies',
      variants: 'Variants'
    }
  },
  magic: {
    sectionStart: /^Magic Items A–Z$/,
    sectionEnd: /^Monsters$/,
    kinds: { armor: 'Armor', potion: 'Potion', ring: 'Ring', rod: 'Rod', scroll: 'Scroll', staff: 'Staff', wand: 'Wand', weapon: 'Weapon', wondrous: 'Wondrous Item' },
    rarities: { 'common': 'Common', 'uncommon': 'Uncommon', 'rare': 'Rare', 'very-rare': 'Very Rare', 'legendary': 'Legendary', 'artifact': 'Artifact', 'varies': 'Rarity Varies' },
    attunement: 'Requires Attunement',
    values: { title: /^Magic Item Rarities and Values$/, priceless: 'Priceless' },
    dc: 'DC',
    joiners: 'and|of|the|against',
    or: 'or',
    units: 'ft\\.?|feet|foot|miles?|lb\\.?|pounds?',
    charges: 'charges?'
  }
}
