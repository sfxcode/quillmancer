// The SRD's goods as a catalogue for shops and inns. The prices are the SRD's; which shop sells what, how likely an
// item is there today and the stock sizes are our own design (the SRD has no shop rules).
import type { CatalogItem, ShopKind } from '@sfxcode/quillmancer-generators'
import { SRD_DATA, srdName } from './data.ts'
import type { SrdGear, SrdLanguage } from './data.ts'
import type { ShopKey, SrdLocale } from './locale.ts'

export interface SrdCatalogItem extends CatalogItem {
  // the SRD id and where it comes from
  id: string
  source: 'weapons' | 'armor' | 'gear'
}

// Stock sizes: at least, at most
export const SHOP_STOCK: Record<ShopKey, readonly [number, number]> = {
  general: [5, 9],
  weaponsmith: [3, 6],
  armorer: [2, 4],
  alchemist: [2, 5],
  stable: [2, 4],
  artisan: [3, 6]
}

// What an alchemist sells besides the foci (ids of adventuring gear)
const ALCHEMIST = new Set(['acid', 'alchemists-fire', 'antitoxin', 'component-pouch', 'holy-water', 'ink', 'oil', 'paper', 'parchment', 'perfume', 'poison-basic', 'potion-of-healing', 'spell-scroll-cantrip', 'spell-scroll-level-1', 'vial'])

// Cheap things are nearly always there, dear ones seldom; from 500 GP an item is rare (at most one in a shop)
export function chanceOf(priceCp: number): number {
  if (priceCp <= 100) return 90
  if (priceCp <= 1000) return 75
  if (priceCp <= 5000) return 55
  if (priceCp <= 20000) return 35
  if (priceCp <= 100000) return 15
  return 5
}

export const RARE_FROM_CP = 50000

function sellersOf(gear: SrdGear): string[] {
  switch (gear.kind) {
    case 'gear': return ALCHEMIST.has(gear.id) ? ['alchemist'] : ['general']
    case 'ammunition': return ['weaponsmith', 'general']
    case 'arcane-focus':
    case 'druidic-focus':
    case 'holy-symbol': return ['alchemist']
    case 'mount':
    case 'tack': return ['stable']
    case 'tool':
    case 'tool-variant': return ['artisan']
    // food and drink, not lodging
    case 'food': return gear.group === 'inn-stay-per-day' ? [] : ['inn']
    default: return []
  }
}

function entry(id: string, source: SrdCatalogItem['source'], priceCp: number, soldBy: string[], language: SrdLanguage): SrdCatalogItem {
  return { id, source, name: srdName(source, id, language), price: priceCp, chance: chanceOf(priceCp), soldBy, ...(priceCp >= RARE_FROM_CP ? { rare: true } : {}) }
}

export function srdCatalog(language: SrdLanguage): SrdCatalogItem[] {
  return [
    ...SRD_DATA.weapons.map(w => entry(w.id, 'weapons', w.priceCp, w.category.startsWith('simple') && w.priceCp <= 500 ? ['weaponsmith', 'general'] : ['weaponsmith'], language)),
    ...SRD_DATA.armor.map(a => entry(a.id, 'armor', a.priceCp, ['armorer'], language)),
    ...SRD_DATA.gear.filter(g => g.priceCp !== null && sellersOf(g).length).map(g => entry(g.id, 'gear', g.priceCp!, sellersOf(g), language))
  ]
}

export function srdShopKinds(locale: SrdLocale): ShopKind[] {
  return (Object.keys(SHOP_STOCK) as ShopKey[]).map(key => ({ key, label: locale.shopKinds[key], stock: SHOP_STOCK[key] }))
}
