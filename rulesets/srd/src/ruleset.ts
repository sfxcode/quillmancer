// The SRD 5.2.1 ruleset for the generator engine, in English or German: the SRD's creatures, goods, coins and magic
// items with their names in the language, plus our own name styles, shop kinds, settlement types and inn signs where
// the SRD has nothing. Generators of the engine (names, settlement, shop, inn) and of this package run on it.
import { encounterGenerator as engineEncounterGenerator, NEUTRAL_STYLES, npcGenerator, personNameGenerator, PLACE_GENERATORS, pickOne } from '@sfxcode/quillmancer-generators'
import type { EncounterRules, Feature, Generator, NameRules, NameStyle, NpcRules, PlaceCapabilities, Ruleset, SettlementType } from '@sfxcode/quillmancer-generators'
import { srdCatalog, srdShopKinds } from './catalog.ts'
import { SRD_DATA, srdName } from './data.ts'
import type { SrdLanguage } from './data.ts'
import { srdEncounterRules } from './encounterRules.ts'
import { encounterGenerator, encounterTableGenerator } from './encounters.ts'
import { srdNpcRules } from './npcRules.ts'
import type { NamedCreature } from './encounters.ts'
import type { FeatureKey, SettlementKey, SrdLocale } from './locale.ts'
import { DE } from './locales/de.ts'
import { EN } from './locales/en.ts'
import { lootGenerator } from './loot.ts'
import type { NamedCoin, NamedMagicItem } from './loot.ts'

export const SRD_LOCALES: Record<SrdLanguage, SrdLocale> = { en: EN, de: DE }

// Changes when data or rules change the results for the same seed (seed contract)
export const SRD_RULESET_VERSION = '1'

// Settlement types and the chance of each feature (our own design)
const SETTLEMENTS: Record<SettlementKey, { population: readonly [number, number], features: Partial<Record<FeatureKey, number>> }> = {
  hamlet: { population: [20, 80], features: { well: 0.9, shrine: 0.4, mill: 0.2 } },
  village: { population: [80, 400], features: { well: 1, shrine: 0.7, mill: 0.6, smithy: 0.6, inn: 0.5 } },
  town: { population: [400, 3000], features: { well: 1, temple: 0.6, mill: 0.8, smithy: 1, inn: 1, market: 0.9, walls: 0.5, harbour: 0.2 } },
  city: { population: [3000, 25000], features: { well: 1, temple: 1, mill: 0.9, smithy: 1, inn: 1, market: 1, walls: 0.9, harbour: 0.4 } }
}

// The neutral name styles of the engine, with the noble form in the language
export function srdNames(locale: SrdLocale): NameRules {
  const styles: Record<string, NameStyle> = Object.fromEntries(Object.entries(NEUTRAL_STYLES).map(([id, style]) => [id, { ...style, noble: locale.noble[id] ?? style.noble }]))
  return {
    styleFor: (origin, rng) => styles[origin.home ?? ''] ?? pickOne(Object.values(styles), rng),
    epithet: (archetype, gender, rng) => (archetype === 'warrior' ? pickOne(locale.epithets[gender], rng) : undefined),
    feminineNoble: locale.feminineNoble,
    epithetAfterFamily: epithet => locale.epithetAfterFamily.replace('{epithet}', epithet)
  }
}

/** Capabilities of the SRD ruleset: the place capabilities plus creatures, encounter and NPC rules, magic items and coins. */
export interface SrdCapabilities extends PlaceCapabilities {
  'creatures': readonly NamedCreature[]
  'encounter.rules': EncounterRules<NamedCreature>
  'npc.rules': NpcRules
  'magic.items': readonly NamedMagicItem[]
  'magic.values': typeof SRD_DATA.magicItemValues
  'coins': readonly NamedCoin[]
}

/** The SRD capabilities in the given language (names and texts follow `language`). */
export function srdCapabilities(language: SrdLanguage): SrdCapabilities {
  const locale = SRD_LOCALES[language]
  const types: SettlementType[] = (Object.keys(SETTLEMENTS) as SettlementKey[]).map(key => ({ key, label: locale.settlementTypes[key], ...SETTLEMENTS[key] }))
  const creatures: NamedCreature[] = SRD_DATA.creatures.map(c => ({ ...c, name: srdName('creatures', c.id, language) }))
  const features: Feature[] = (Object.keys(locale.features) as FeatureKey[]).map(key => ({ key, ...locale.features[key] }))
  return {
    'names': srdNames(locale),
    'catalog.items': srdCatalog(language),
    'shop.kinds': srdShopKinds(locale),
    'settlement.types': types,
    'settlement.features': features,
    'inn.signs': locale.innSigns,
    'creatures': creatures,
    'encounter.rules': srdEncounterRules(creatures, locale.encounterHooks),
    'npc.rules': srdNpcRules(creatures, locale.npc),
    'magic.items': SRD_DATA.magicItems.map(m => ({ ...m, name: srdName('magicItems', m.id, language) })),
    'magic.values': SRD_DATA.magicItemValues,
    'coins': SRD_DATA.coins.map(x => ({ ...x, name: srdName('coins', x.id, language) }))
  }
}

export function createSrdRuleset(language: SrdLanguage = 'en'): Ruleset {
  return { id: `srd-5.2.1-${language}`, version: SRD_RULESET_VERSION, provides: srdCapabilities(language) as unknown as Record<string, unknown> }
}

// The generators of this package
export const SRD_GENERATORS = [encounterTableGenerator, encounterGenerator, engineEncounterGenerator, npcGenerator, lootGenerator] as const

// Every generator that runs on the SRD ruleset
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- generators of any input and output */
export const ALL_SRD_GENERATORS: ReadonlyArray<Generator<any, any>> = [personNameGenerator, ...PLACE_GENERATORS, ...SRD_GENERATORS]
