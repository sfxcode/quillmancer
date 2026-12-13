// What the importer needs to know of an edition's words
export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'
export type DamageType = 'bludgeoning' | 'piercing' | 'slashing'
export type Mastery = 'cleave' | 'graze' | 'nick' | 'push' | 'sap' | 'slow' | 'topple' | 'vex'
export type MagicKind = 'armor' | 'potion' | 'ring' | 'rod' | 'scroll' | 'staff' | 'wand' | 'weapon' | 'wondrous'
export type Rarity = 'common' | 'uncommon' | 'rare' | 'very-rare' | 'legendary' | 'artifact' | 'varies'
export type GearTable = 'gear' | 'ammunition' | 'arcane-focus' | 'holy-symbol' | 'druidic-focus' | 'mount' | 'tack' | 'ship'
export type Coin = 'cp' | 'sp' | 'ep' | 'gp' | 'pp'

export const COPPER: Record<Coin, number> = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 }

export interface Vocabulary {
  // the page footer line, dropped from the text
  footer: RegExp
  creature: {
    // labels of the stat block lines
    ac: string
    hp: string
    cr: string
    xp: string
    abilities: Record<Ability, string>
    // the line with size, type and alignment starts like this
    sizeLine: RegExp
  }
  equipment: {
    // a row of the weapons table: groups name, dice, type, props, mastery, weight, cost
    weaponRow: RegExp
    // the group headers of the weapons table (English edition): simple|martial, melee|ranged
    weaponCategory?: RegExp
    damageTypes: Record<DamageType, string>
    masteries: Record<Mastery, string>
    // a row of the armour table: groups name, ac, str, stealth, weight, cost
    armorRow: RegExp
    disadvantage: string
    coins: Record<Coin, string>
    // weight as printed -> kilograms (null: none)
    weightKg: (text: string) => number | null
    // price as printed -> copper
    priceCp: (text: string) => number
  }
  gear: {
    // a weight and a price as printed (regular expression sources); the speed unit of ships
    weight: string
    cost: string
    speed: string
    // each table: its title (a cell of a line), its column header line, the lines to read at most, a fixed width
    tables: Record<GearTable, { title: RegExp, header: RegExp, maxLines: number, width?: number }>
    // group rows whose items are indented under them ("Saddle")
    groups?: string[]
    tool: {
      ability: string
      weight: string
      abilities: Record<Ability, string>
      // the price and weight of tools that come in variants
      varies: string
      weightVaries: string
      variants: string
    }
    // the food, drink and lodging table: its title, its header (two columns of name and cost), the heading after it
    food: { title: RegExp, header: RegExp, stop: RegExp }
    // English name -> this edition's name, for entries with the same weight and price (checked by hand)
    fixedPairs?: Record<string, string>
  }
  magic: {
    // headings that open and close the A–Z section
    sectionStart: RegExp
    sectionEnd: RegExp
    kinds: Record<MagicKind, string>
    rarities: Record<Rarity, string>
    attunement: string
    // the save DC label and the word for charges (a regular expression source)
    dc: string
    charges: string
    // distance and weight units after a number (a regular expression source)
    units: string
    // the word that joins the last two rarities of a list
    or: string
    // words after which a long item name wraps onto its next line
    joiners: string
    // the table of magic item values by rarity, and the word for an item without a price
    values: { title: RegExp, priceless: string }
    // English name -> this edition's name, for items the features cannot tell apart (checked by hand)
    fixedPairs?: Record<string, string>
  }
}

// Shared by the editions: "1/4 lb.", "1½ lb.", "1,500" or "1.500"
export const numberOf = (text: string, thousands: ',' | '.', decimal: '.' | ','): number => {
  const t = text.replace(/½/, '.5').trim()
  if (t.includes('/')) {
    const [a, b] = t.split('/')
    return Number(a) / Number(b)
  }
  return Number(t.split(thousands).join('').replace(decimal, '.'))
}

export const priceReader = (coins: Record<Coin, string>, thousands: ',' | '.') => (text: string): number => {
  const m = /^([\d.,]+) (\S+)$/.exec(text.trim())
  const coin = m && (Object.keys(coins) as Coin[]).find(c => coins[c] === m[2])
  if (!m || !coin) throw new Error(`unknown price "${text}"`)
  return Math.round(numberOf(m[1]!, thousands, thousands === ',' ? '.' : ',') * COPPER[coin])
}
