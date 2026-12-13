// The imported SRD 5.2.1 data (B1): values in data/srd.json by language-neutral id, names in data/en.json and
// data/de.json. Weights in kilograms, prices in copper.
import de from '../data/de.json' with { type: 'json' }
import en from '../data/en.json' with { type: 'json' }
import srd from '../data/srd.json' with { type: 'json' }

export type SrdLanguage = 'en' | 'de'
export type Rarity = 'common' | 'uncommon' | 'rare' | 'very-rare' | 'legendary' | 'artifact' | 'varies'

export interface SrdCreature {
  id: string
  size: string[]
  type: string
  tags?: string[]
  swarmOf?: string
  alignment: string
  ac: number
  hp: number
  hpDice: string
  // "0", "1/8" … "30"
  cr: string
  xp: number
  scores: Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>
}

export interface SrdWeapon {
  id: string
  category: 'simple-melee' | 'simple-ranged' | 'martial-melee' | 'martial-ranged'
  dice: string
  damageType: 'bludgeoning' | 'piercing' | 'slashing'
  properties: string[]
  mastery: string
  weightKg: number | null
  priceCp: number
}

export interface SrdArmor {
  id: string
  category: 'light' | 'medium' | 'heavy' | 'shield'
  ac: number
  dexMax?: number | null
  strength?: number | null
  stealthDisadvantage: boolean
  weightKg: number
  priceCp: number
}

export interface SrdMagicItem {
  id: string
  kind: 'armor' | 'potion' | 'ring' | 'rod' | 'scroll' | 'staff' | 'wand' | 'weapon' | 'wondrous'
  rarities: Rarity[]
  attunement: boolean
}

export interface SrdCoin {
  id: string
  abbreviation: 'cp' | 'sp' | 'ep' | 'gp' | 'pp'
  valueCp: number
}

export type GearKind = 'gear' | 'ammunition' | 'arcane-focus' | 'holy-symbol' | 'druidic-focus' | 'mount' | 'tack' | 'ship' | 'tool' | 'tool-variant' | 'food'

export interface SrdGear {
  id: string
  kind: GearKind
  weightKg: number | null
  priceCp: number | null
  amount?: number
  capacityKg?: number
  ability?: string
  variantOf?: string
  group?: string
  crew?: number
  passengers?: number | null
  ac?: number
  hp?: number
  damageThreshold?: number | null
}

export interface SrdData {
  creatures: SrdCreature[]
  weapons: SrdWeapon[]
  armor: SrdArmor[]
  magicItems: SrdMagicItem[]
  coins: SrdCoin[]
  gear: SrdGear[]
  // value by rarity in copper; null: priceless
  magicItemValues: Partial<Record<Rarity, number | null>>
}

export type SrdKind = 'creatures' | 'weapons' | 'armor' | 'magicItems' | 'coins' | 'gear'

// Names of each kind of entry by id, in one language
export type SrdNames = Record<SrdKind, Record<string, string>>

export const SRD_DATA = srd as unknown as SrdData

export const SRD_NAMES: Record<SrdLanguage, SrdNames> = { en: en as SrdNames, de: de as SrdNames }

// The name of an entry in a language (the id when the edition has none, which the import does not allow)
export function srdName(kind: SrdKind, id: string, language: SrdLanguage = 'en'): string {
  return SRD_NAMES[language][kind][id] ?? id
}
