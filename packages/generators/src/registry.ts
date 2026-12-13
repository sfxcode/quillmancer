// A registry of generators by id, so a composite generator ("what is here?", a random campaign, an import that fills
// generator fields) can call others by name through one ruleset instead of importing them.
/* eslint-disable @typescript-eslint/no-explicit-any -- a registry holds generators of any input and output */
import { missingCapabilities, runGenerator } from './generator.ts'
import type { Generator, RunOptions, Ruleset } from './generator.ts'

export class UnknownGeneratorError extends Error {
  readonly id: string
  constructor(id: string, known: readonly string[]) {
    super(`No generator "${id}"; known: ${known.join(', ') || 'none'}.`)
    this.name = 'UnknownGeneratorError'
    this.id = id
  }
}

export interface GeneratorRegistry {
  register: (generator: Generator<any, any>) => GeneratorRegistry
  has: (id: string) => boolean
  get: (id: string) => Generator<any, any>
  // Ids in registration order
  list: () => string[]
  // Ids a ruleset can run (it provides every capability they need)
  runnable: (ruleset: Ruleset) => string[]
  run: <O = unknown>(id: string, input: unknown, options: RunOptions) => O
}

export function createRegistry(generators: ReadonlyArray<Generator<any, any>> = []): GeneratorRegistry {
  const byId = new Map<string, Generator<any, any>>()
  const registry: GeneratorRegistry = {
    register: (generator) => {
      if (byId.has(generator.id)) throw new Error(`Generator "${generator.id}" is registered twice.`)
      byId.set(generator.id, generator)
      return registry
    },
    has: id => byId.has(id),
    get: (id) => {
      const generator = byId.get(id)
      if (!generator) throw new UnknownGeneratorError(id, [...byId.keys()])
      return generator
    },
    list: () => [...byId.keys()],
    runnable: ruleset => [...byId.values()].filter(g => !missingCapabilities(g, ruleset).length).map(g => g.id),
    run: (id, input, options) => runGenerator(registry.get(id), input, options)
  }
  for (const generator of generators) registry.register(generator)
  return registry
}
