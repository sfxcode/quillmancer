// Generators and rulesets. A generator is a pipeline over generic roles and catalogues; everything system-specific
// comes from a ruleset: data (catalogues, tables) and rules as hooks (a price, a skill value, a garrison size). A
// generator names what it needs, and running it with a ruleset that lacks one of them is an error, never a guess.
import type { DiceOptions } from './dice.ts'
import type { IdSource } from './ids.ts'
import { currentIds, randomIds, seededIds, withIds } from './ids.ts'
import type { Rng } from './random.ts'
import { createRng } from './random.ts'

export interface Ruleset<P extends Record<string, unknown> = Record<string, unknown>> {
  // e.g. "neutral"; part of the seed contract together with the version
  id: string
  // Changes when data or rules change the results for the same seed
  version: string
  dice?: DiceOptions
  // Data and hooks by capability name, e.g. `catalog.items`, `price`
  provides: P
}

export interface GeneratorContext<P extends Record<string, unknown> = Record<string, unknown>> {
  rng: Rng
  ids: IdSource
  ruleset: Ruleset<P>
  // A capability the generator declared in `needs`
  use: <K extends keyof P & string>(name: K) => P[K]
}

export interface Generator<I, O> {
  id: string
  // Capabilities the ruleset must provide
  needs: readonly string[]
  generate: (input: I, context: GeneratorContext) => O
}

export function defineGenerator<I, O>(generator: Generator<I, O>): Generator<I, O> {
  return generator
}

// Plain fields, no parameter properties: the package must also load in Node's type stripping (plain Node scripts)
export class MissingCapabilityError extends Error {
  readonly generator: string
  readonly ruleset: string
  readonly missing: readonly string[]
  constructor(generator: string, ruleset: string, missing: readonly string[]) {
    super(`Generator "${generator}" needs ${missing.map(m => `"${m}"`).join(', ')}, which ruleset "${ruleset}" does not provide.`)
    this.name = 'MissingCapabilityError'
    this.generator = generator
    this.ruleset = ruleset
    this.missing = missing
  }
}

export interface RunOptions {
  ruleset: Ruleset
  // A text or number seed, or an rng of the caller (to chain generators on one stream)
  seed?: number | string
  rng?: Rng
  // Default: seeded from `seed` when there is one (its own stream, so ids never shift the draws), else the ids of the
  // run this one is nested in, else random. The run's ids are also what `nextId()` gives while it runs.
  ids?: IdSource
}

// What a ruleset lacks for a generator; empty when it can run
export function missingCapabilities(generator: Pick<Generator<unknown, unknown>, 'needs'>, ruleset: Ruleset): string[] {
  return generator.needs.filter(name => !(name in ruleset.provides) || ruleset.provides[name] === undefined)
}

export function runGenerator<I, O>(generator: Generator<I, O>, input: I, options: RunOptions): O {
  const missing = missingCapabilities(generator, options.ruleset)
  if (missing.length) throw new MissingCapabilityError(generator.id, options.ruleset.id, missing)
  const rng = options.rng ?? createRng(options.seed ?? Math.floor(Math.random() * 2 ** 32))
  // Ids follow the seed; with only an injected rng they follow that (one draw), so the run stays reproducible
  const ids = options.ids
    ?? (options.seed !== undefined
      ? seededIds(createRng(`${options.seed}#ids`))
      : options.rng ? seededIds(createRng(Math.floor(options.rng() * 2 ** 32))) : currentIds() ?? randomIds())
  const context: GeneratorContext = {
    rng,
    ids,
    ruleset: options.ruleset,
    use: (name) => {
      if (!generator.needs.includes(name)) throw new Error(`Generator "${generator.id}" uses "${name}" without declaring it in needs.`)
      return options.ruleset.provides[name]
    }
  }
  // Only a run with its own ids (given or derived from a seed or rng) scopes them; an unseeded run leaves `nextId()` as it is
  return options.ids || options.seed !== undefined || options.rng ? withIds(context.ids, () => generator.generate(input, context)) : generator.generate(input, context)
}
