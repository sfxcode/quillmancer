// Generic place generators over a ruleset: a settlement (size, features, a leader), a shop (keeper and stock of the
// day) and an inn (sign, keeper, guests, what is served). They know roles and capabilities, never a game system; a
// ruleset that provides the capabilities below can run them. Small on purpose: a host application's own generators are
// richer and keep their own composition (see the plan).
import { rollFeatures } from './composition.ts'
import { defineGenerator } from './generator.ts'
import type { GeneratorContext } from './generator.ts'
import { priceOf } from './loot.ts'
import type { Priced } from './loot.ts'
import { personName, placeCore } from './names.ts'
import type { NameRules, PersonName } from './names.ts'
import { between, pickOne } from './random.ts'
import { rollStock } from './stock.ts'

// --- What a ruleset provides

export interface CatalogItem extends Priced {
  // Chance in percent to be in a shop of its kind today
  chance: number
  // Shop kinds that sell it
  soldBy: readonly string[]
  rare?: boolean
}

export interface ShopKind {
  key: string
  label: string
  // How many goods it shows, at least and at most
  stock: readonly [number, number]
}

export interface SettlementType {
  key: string
  label: string
  population: readonly [number, number]
  // Chance of each feature (0–1)
  features: Readonly<Record<string, number>>
}

export interface Feature {
  key: string
  label: string
  descriptions: readonly string[]
}

export interface InnSigns {
  // "{adjective} {noun}" in the ruleset's language, e.g. "The {adjective} {noun}"
  pattern: string
  adjectives: readonly string[]
  nouns: readonly string[]
}

export interface PlaceCapabilities {
  'names': NameRules
  'catalog.items': readonly CatalogItem[]
  'shop.kinds': readonly ShopKind[]
  'settlement.types': readonly SettlementType[]
  'settlement.features': readonly Feature[]
  'inn.signs': InnSigns
}

type Context = GeneratorContext<Record<string, unknown>>
const need = <K extends keyof PlaceCapabilities>(c: Context, name: K) => c.use(name) as PlaceCapabilities[K]

// --- Settlement

export interface SettlementInput {
  type: string
  name?: string
  // People or country for names
  home?: string
}

export interface Settlement {
  name: string
  type: string
  population: number
  features: Array<{ key: string, label: string, description: string }>
  leader: PersonName
}

export const settlementGenerator = defineGenerator<SettlementInput, Settlement>({
  id: 'place.settlement',
  needs: ['names', 'settlement.types', 'settlement.features'],
  generate: (input, c) => {
    const types = need(c, 'settlement.types')
    const type = types.find(t => t.key === input.type)
    if (!type) throw new Error(`Unknown settlement type "${input.type}"; known: ${types.map(t => t.key).join(', ')}.`)
    const names = need(c, 'names')
    const name = input.name ?? placeCore(names.styleFor({ home: input.home }, c.rng), c.rng)
    const population = between(type.population[0], type.population[1], c.rng)
    const catalogue = need(c, 'settlement.features')
    const keys = rollFeatures(catalogue.map(f => f.key), key => type.features[key] ?? 0, c.rng, { drawAlways: true })
    const features = keys.map((key) => {
      const f = catalogue.find(x => x.key === key)!
      return { key, label: f.label, description: pickOne(f.descriptions, c.rng) }
    })
    const leader = personName({ home: input.home, rank: 'middle' }, names, c.rng)
    return { name, type: type.key, population, features, leader }
  }
})

// --- Shop

export interface ShopInput {
  kind: string
  home?: string
}

export interface Shop {
  kind: string
  keeper: PersonName
  stock: Array<{ name: string, price: number }>
}

export const shopGenerator = defineGenerator<ShopInput, Shop>({
  id: 'place.shop',
  needs: ['names', 'catalog.items', 'shop.kinds'],
  generate: (input, c) => {
    const kinds = need(c, 'shop.kinds')
    const kind = kinds.find(k => k.key === input.kind)
    if (!kind) throw new Error(`Unknown shop kind "${input.kind}"; known: ${kinds.map(k => k.key).join(', ')}.`)
    const keeper = personName({ home: input.home, rank: 'middle' }, need(c, 'names'), c.rng)
    const goods = need(c, 'catalog.items').filter(i => i.soldBy.includes(kind.key))
    const target = between(kind.stock[0], kind.stock[1], c.rng)
    const chosen = rollStock(goods, { chanceOf: i => i.chance, target, minimum: kind.stock[0], capped: i => Boolean(i.rare), cap: 1 }, c.rng)
    return { kind: kind.key, keeper, stock: chosen.map(i => ({ name: i.name, price: priceOf(i, c.rng) })) }
  }
})

// --- Inn

export interface InnInput {
  home?: string
  // Guests at most (default 4)
  guests?: number
}

export interface Inn {
  name: string
  keeper: PersonName
  guests: PersonName[]
  served: Array<{ name: string, price: number }>
}

export const innGenerator = defineGenerator<InnInput, Inn>({
  id: 'place.inn',
  needs: ['names', 'inn.signs', 'catalog.items'],
  generate: (input, c) => {
    const signs = need(c, 'inn.signs')
    const adjective = pickOne(signs.adjectives, c.rng)
    const noun = pickOne(signs.nouns, c.rng)
    const name = signs.pattern.replace(/\{(adjective|noun)\}/g, (_, key: string) => (key === 'noun' ? noun : adjective))
    const names = need(c, 'names')
    const keeper = personName({ home: input.home, rank: 'common' }, names, c.rng)
    const guests = Array.from({ length: between(0, Math.max(0, Math.floor(input.guests ?? 4)), c.rng) }, () => personName({ home: input.home }, names, c.rng))
    const food = need(c, 'catalog.items').filter(i => i.soldBy.includes('inn'))
    const served = rollStock(food, { chanceOf: i => i.chance, target: 4, minimum: 1 }, c.rng).map(i => ({ name: i.name, price: priceOf(i, c.rng) }))
    return { name, keeper, guests, served }
  }
})

export const PLACE_GENERATORS = [settlementGenerator, shopGenerator, innGenerator] as const
