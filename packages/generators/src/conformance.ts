// Conformance checks any ruleset can run: its data for the capabilities this package knows (lists not empty,
// templates with their placeholders, chances and ranges in bounds, features that exist), and its generators run with
// sample inputs – the same seed must give the same result, no draw may come from an unseeded source (Math.random),
// and nothing may throw. Findings are codes with details, worded by the caller.
/* eslint-disable @typescript-eslint/no-explicit-any -- generators of any input and output are checked */
import type { Generator, Ruleset } from './generator.ts'
import { missingCapabilities, runGenerator } from './generator.ts'
import type { EncounterInput, EncounterRules } from './encounters.ts'
import { rollEncounter } from './encounters.ts'
import type { NameRules } from './names.ts'
import type { NpcInput, NpcRules } from './npcs.ts'
import { npcConflict, rollNpc } from './npcs.ts'
import type { PlaceCapabilities } from './places.ts'
import { createRng } from './random.ts'

export interface ConformanceFinding {
  code: 'emptyList' | 'badTemplate' | 'outOfRange' | 'unknownFeature' | 'missingCapability' | 'threw' | 'notDeterministic' | 'unseededRandom' | 'badEncounter' | 'badNpc' | 'badValue'
  // The capability or generator it concerns
  where: string
  detail?: string
}

export interface ConformanceOptions {
  // The seeds every check runs under (default: 1, 2 and 'conformance')
  seeds?: readonly (number | string)[]
  // The share by which an encounter may go over its budget (default 0.15, the engine's tolerance)
  tolerance?: number
  // How many seeds look for name styles; a ruleset with several styles needs enough to meet each (default 32)
  nameSeeds?: number
}

const DEFAULT_SEEDS: readonly (number | string)[] = [1, 2, 'conformance']

// The path of the first value that can't be a result: NaN, an infinite number, or `undefined` inside a list
function invalidValue(value: unknown, path = '', seen = new Set<unknown>()): string | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? undefined : path || '(result)'
  if (!value || typeof value !== 'object' || seen.has(value)) return undefined
  seen.add(value)
  if (Array.isArray(value)) {
    for (const [i, item] of value.entries()) {
      if (item === undefined) return `${path}[${i}]`
      const bad = invalidValue(item, `${path}[${i}]`, seen)
      if (bad) return bad
    }
    return undefined
  }
  for (const [key, item] of Object.entries(value)) {
    const bad = invalidValue(item, path ? `${path}.${key}` : key, seen)
    if (bad) return bad
  }
  return undefined
}

// The data of the capabilities this package knows; other capabilities are the ruleset's own business
export function checkRulesetData(ruleset: Ruleset, options: ConformanceOptions = {}): ConformanceFinding[] {
  const f: ConformanceFinding[] = []
  const p = ruleset.provides as Partial<PlaceCapabilities> & Record<string, unknown>
  const names = p.names as NameRules | undefined
  if (names) {
    for (let seed = 1; seed <= (options.nameSeeds ?? 32); seed++) {
      const style = names.styleFor({}, createRng(seed))
      const where = `names:${style.id}`
      if (!style.given.m.length || !style.given.f.length) f.push({ code: 'emptyList', where, detail: 'given' })
      if (!style.place.start.length || !style.place.end.length) f.push({ code: 'emptyList', where, detail: 'place' })
      if (!style.noble.includes('{given}')) f.push({ code: 'badTemplate', where, detail: 'noble' })
      if (style.patronym && (!style.patronym.m.includes('{father}') || !style.patronym.f.includes('{father}'))) f.push({ code: 'badTemplate', where, detail: 'patronym' })
    }
  }
  for (const item of p['catalog.items'] ?? []) {
    if (item.price < 0 || (item.priceTo !== undefined && item.priceTo < item.price)) f.push({ code: 'outOfRange', where: 'catalog.items', detail: `${item.name}: price` })
    if (item.chance < 0 || item.chance > 100) f.push({ code: 'outOfRange', where: 'catalog.items', detail: `${item.name}: chance` })
  }
  for (const kind of p['shop.kinds'] ?? []) {
    if (kind.stock[0] < 0 || kind.stock[0] > kind.stock[1]) f.push({ code: 'outOfRange', where: 'shop.kinds', detail: `${kind.key}: stock` })
    if (p['catalog.items'] && !p['catalog.items'].some(i => i.soldBy.includes(kind.key))) f.push({ code: 'emptyList', where: 'shop.kinds', detail: `${kind.key}: nothing to sell` })
  }
  const features = new Set((p['settlement.features'] ?? []).map(x => x.key))
  for (const type of p['settlement.types'] ?? []) {
    if (type.population[0] < 0 || type.population[0] > type.population[1]) f.push({ code: 'outOfRange', where: 'settlement.types', detail: `${type.key}: population` })
    for (const [key, chance] of Object.entries(type.features)) {
      if (!features.has(key)) f.push({ code: 'unknownFeature', where: 'settlement.types', detail: `${type.key}: ${key}` })
      if (chance < 0 || chance > 1) f.push({ code: 'outOfRange', where: 'settlement.types', detail: `${type.key}: ${key}` })
    }
  }
  for (const feature of p['settlement.features'] ?? []) if (!feature.descriptions.length) f.push({ code: 'emptyList', where: 'settlement.features', detail: feature.key })
  const signs = p['inn.signs']
  if (signs) {
    if (!signs.pattern.includes('{adjective}') || !signs.pattern.includes('{noun}')) f.push({ code: 'badTemplate', where: 'inn.signs', detail: 'pattern' })
    if (!signs.adjectives.length || !signs.nouns.length) f.push({ code: 'emptyList', where: 'inn.signs' })
  }
  return f
}

// Runs every generator with its sample inputs under a few seeds (generators without samples are skipped). Every
// problem is reported once, a generator that throws does not stop the others or its other inputs.
export function checkGenerators(ruleset: Ruleset, generators: ReadonlyArray<Generator<any, any>>, samples: Readonly<Record<string, readonly unknown[]>>, options: ConformanceOptions = {}): ConformanceFinding[] {
  const seeds = options.seeds ?? DEFAULT_SEEDS
  const f: ConformanceFinding[] = []
  const report = (finding: ConformanceFinding): void => {
    if (!f.some(x => x.code === finding.code && x.where === finding.where && x.detail === finding.detail)) f.push(finding)
  }
  for (const generator of generators) {
    const inputs = samples[generator.id]
    if (!inputs?.length) continue
    const missing = missingCapabilities(generator, ruleset)
    if (missing.length) {
      report({ code: 'missingCapability', where: generator.id, detail: missing.join(', ') })
      continue
    }
    const original = Math.random
    let unseeded = false
    Math.random = () => {
      unseeded = true
      return original()
    }
    try {
      for (const input of inputs) {
        for (const seed of seeds) {
          try {
            const result = runGenerator(generator, input, { ruleset, seed })
            if (JSON.stringify(result) !== JSON.stringify(runGenerator(generator, input, { ruleset, seed }))) {
              if (!f.some(x => x.where === generator.id && x.code === 'notDeterministic')) report({ code: 'notDeterministic', where: generator.id, detail: `seed ${seed}` })
            }
            const bad = invalidValue(result)
            if (bad) report({ code: 'badValue', where: generator.id, detail: `${bad} (seed ${seed})` })
          } catch (error) {
            report({ code: 'threw', where: generator.id, detail: error instanceof Error ? error.message : String(error) })
          }
        }
      }
    } finally {
      Math.random = original
    }
    if (unseeded) report({ code: 'unseededRandom', where: generator.id })
  }
  return f
}

// The encounter rules on sample inputs: counts are whole and at least one, creatures come from the candidates, a budget is
// kept (within the tolerance), the same seed gives the same encounter
export function checkEncounterRules(ruleset: Ruleset, inputs: readonly EncounterInput[], options: ConformanceOptions = {}): ConformanceFinding[] {
  const seeds = options.seeds ?? DEFAULT_SEEDS
  const tolerance = options.tolerance ?? 0.15
  const rules = ruleset.provides['encounter.rules'] as EncounterRules<unknown> | undefined
  const f: ConformanceFinding[] = []
  if (!rules) return f
  const bad = (detail: string) => f.push({ code: 'badEncounter', where: 'encounter.rules', detail })
  for (const input of inputs) {
    const ids = new Set(rules.candidates(input).map(c => rules.describe(c).id))
    for (const seed of seeds) {
      const a = rollEncounter(input, rules, createRng(seed), { id: 'x', tolerance })
      if (JSON.stringify(a) !== JSON.stringify(rollEncounter(input, rules, createRng(seed), { id: 'x', tolerance }))) bad(`seed ${seed}: not deterministic`)
      for (const k of a.creatures) {
        if (!Number.isInteger(k.count) || k.count < 1) bad(`${k.id}: count ${k.count}`)
        if (!ids.has(k.id)) bad(`${k.id}: not a candidate`)
      }
      if (a.budget !== undefined && (a.spent ?? 0) > a.budget * (1 + tolerance) + 1e-9) bad(`seed ${seed}: spent ${a.spent} of ${a.budget}`)
    }
  }
  return f
}

// The NPC rules on sample inputs: a name, a role from the role list, distinct traits that do not contradict each other,
// a want and a secret from the role's lists, the same seed gives the same NPC
export function checkNpcRules(ruleset: Ruleset, inputs: readonly NpcInput[], options: ConformanceOptions = {}): ConformanceFinding[] {
  const seeds = options.seeds ?? DEFAULT_SEEDS
  const rules = ruleset.provides['npc.rules'] as NpcRules | undefined
  const names = ruleset.provides.names as NameRules | undefined
  const f: ConformanceFinding[] = []
  if (!rules) return f
  const bad = (detail: string) => f.push({ code: 'badNpc', where: 'npc.rules', detail })
  if (!names) {
    bad('needs names')
    return f
  }
  for (const input of inputs) {
    for (const seed of seeds) {
      let npc
      try {
        npc = rollNpc(input, rules, names, createRng(seed), { id: 'x' })
        if (JSON.stringify(npc) !== JSON.stringify(rollNpc(input, rules, names, createRng(seed), { id: 'x' }))) bad(`seed ${seed}: not deterministic`)
      } catch (error) {
        bad(`seed ${seed}: ${error instanceof Error ? error.message : String(error)}`)
        continue
      }
      const role = rules.roles(input).find(r => r.id === npc.role.id)
      if (!role) {
        bad(`${npc.role.id}: not a role`)
        continue
      }
      if (!npc.name.trim()) bad(`seed ${seed}: empty name`)
      const traits = rules.traits(role, input)
      const taken = npc.traits.map(t => traits.find(e => e.id === t.id))
      if (new Set(npc.traits.map(t => t.id)).size !== npc.traits.length) bad(`seed ${seed}: traits repeat`)
      for (const [i, a] of taken.entries()) {
        if (!a) bad(`${npc.traits[i]?.id}: not a trait of ${role.id}`)
        else for (const b of taken.slice(i + 1)) if (b && npcConflict(a, b)) bad(`${a.id} and ${b.id} contradict`)
      }
      if (!rules.wants(role, input).some(w => w.id === npc.want.id)) bad(`${npc.want.id}: not a want of ${role.id}`)
      if (npc.secret && !(rules.secrets?.(role, input) ?? []).some(s => s.id === npc.secret?.id)) bad(`${npc.secret.id}: not a secret of ${role.id}`)
    }
  }
  return f
}

export function checkConformance(ruleset: Ruleset, generators: ReadonlyArray<Generator<any, any>>, samples: Readonly<Record<string, readonly unknown[]>>, options: ConformanceOptions = {}): ConformanceFinding[] {
  return [...checkRulesetData(ruleset, options), ...checkGenerators(ruleset, generators, samples, options), ...checkEncounterRules(ruleset, (samples['encounter.roll'] ?? []) as EncounterInput[], options), ...checkNpcRules(ruleset, (samples['npc.roll'] ?? []) as NpcInput[], options)]
}

export interface RulesetReport {
  // True when there is no finding
  ok: boolean
  findings: ConformanceFinding[]
}

// Every check in one call, with a verdict: what a ruleset's test (or a host that loads a ruleset) asks for
export function validateRuleset(ruleset: Ruleset, generators: ReadonlyArray<Generator<any, any>>, samples: Readonly<Record<string, readonly unknown[]>>, options: ConformanceOptions = {}): RulesetReport {
  const findings = checkConformance(ruleset, generators, samples, options)
  return { ok: findings.length === 0, findings }
}
