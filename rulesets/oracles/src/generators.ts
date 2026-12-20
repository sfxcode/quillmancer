// Generators over the oracle tables. Every roll goes through one `chainRoller`, so a result lists its steps (table,
// roll, text) and can be rolled again from any step with the earlier results kept (`fixed`).
import type { ChainStep, FixedResult, GeneratorContext, NameRules, PersonName } from '@sfxcode/quillmancer-generators'
import { chainRoller, defineGenerator, personName } from '@sfxcode/quillmancer-generators'
import type { OracleChainTables } from './tables.ts'
import { resultsOf } from './tables.ts'
import type { People } from './names.ts'

type Context = GeneratorContext<Record<string, unknown>>
const tablesOf = (c: Context) => c.use('oracles.tables') as OracleChainTables

export interface Rerollable {
  // Results of the first steps, kept from an earlier roll (`keptBefore(steps, index)`)
  fixed?: readonly FixedResult[]
}

function roller(c: Context, input: Rerollable) {
  const tables = tablesOf(c)
  const chain = chainRoller(tables, c.rng, { fixed: input.fixed })
  const roll = (key: string): void => {
    const table = tables[key]
    if (!table) throw new Error(`Unknown oracle table "${key}"`)
    chain.rollNamed(table)
  }
  return { chain, roll }
}

// --- One table

export interface OracleRollInput extends Rerollable {
  table: string
}

export interface OracleRoll {
  // The table's results ("roll twice" gives two)
  results: string[]
  steps: ChainStep[]
}

export const oracleRollGenerator = defineGenerator<OracleRollInput, OracleRoll>({
  id: 'oracles.roll',
  needs: ['oracles.tables'],
  generate: (input, c) => {
    const { chain, roll } = roller(c, input)
    roll(input.table)
    // The table's own results and, where a row leads on (settlement name), what it led to
    return { results: resultsOf(chain.steps), steps: chain.steps }
  }
})

// --- Ask the oracle

export const ODDS = ['almost-certain', 'likely', 'fifty-fifty', 'unlikely', 'small-chance'] as const
export type Odds = typeof ODDS[number]

export interface AskInput extends Rerollable {
  odds?: Odds
}

export interface Answer {
  yes: boolean
  roll: number
  // Both digits the same (11, 22 … 100): an extreme result or a twist
  match: boolean
  steps: ChainStep[]
}

export const askGenerator = defineGenerator<AskInput, Answer>({
  id: 'oracles.ask',
  needs: ['oracles.tables'],
  generate: (input, c) => {
    const { chain, roll } = roller(c, input)
    roll(`ask-the-oracle-${input.odds ?? 'fifty-fifty'}`)
    const step = chain.steps[0]!
    return { yes: step.text === 'Yes', roll: step.result, match: step.result === 100 || step.result % 11 === 0, steps: chain.steps }
  }
})

// --- Action and theme

export interface Spark {
  action: string
  theme: string
  steps: ChainStep[]
}

export const sparkGenerator = defineGenerator<Rerollable, Spark>({
  id: 'oracles.spark',
  needs: ['oracles.tables'],
  generate: (input, c) => {
    const { chain, roll } = roller(c, input)
    roll('action-and-theme-action')
    roll('action-and-theme-theme')
    return { action: chain.steps[0]!.text, theme: chain.steps[1]!.text, steps: chain.steps }
  }
})

// --- Settlement

export interface SettlementOracleInput extends Rerollable {
  // `quick`: prefix and suffix; `oracle` (default): what the name comes from, then a name of that kind
  naming?: 'quick' | 'oracle'
}

export interface OracleSettlement {
  name: string
  // What the name comes from ("A feature of the landscape. …"), with `oracle` naming
  origin?: string
  troubles: string[]
  steps: ChainStep[]
}

// "A trade good (Ironhome)" names its example in brackets
const nameIn = (text: string) => /\(([^)]+)\)\s*$/.exec(text)?.[1] ?? text

export const settlementOracleGenerator = defineGenerator<SettlementOracleInput, OracleSettlement>({
  id: 'oracles.settlement',
  needs: ['oracles.tables'],
  generate: (input, c) => {
    const { chain, roll } = roller(c, input)
    let name: string
    let origin: string | undefined
    if (input.naming === 'quick') {
      roll('settlement-quick-name-prefix')
      roll('settlement-quick-name-suffix')
      name = chain.steps[0]!.text + chain.steps[1]!.text.replace('(s)', 's')
    } else {
      roll('settlement-name')
      origin = chain.steps[0]!.text
      name = nameIn(chain.steps[chain.steps.length - 1]!.text)
    }
    roll('settlement-trouble')
    return { name, ...(origin ? { origin } : {}), troubles: resultsOf(chain.steps, 'settlement-trouble'), steps: chain.steps }
  }
})

// --- Character

export interface CharacterOracleInput extends Rerollable {
  people?: People
}

export interface OracleCharacter {
  name: PersonName
  role: string
  goals: string[]
  descriptor: string
  steps: ChainStep[]
}

export const characterOracleGenerator = defineGenerator<CharacterOracleInput, OracleCharacter>({
  id: 'oracles.character',
  needs: ['oracles.tables', 'names'],
  generate: (input, c) => {
    const { chain, roll } = roller(c, input)
    roll('character-role')
    roll('character-goal')
    roll('character-descriptor')
    const name = personName({ people: input.people ?? 'ironlander' }, c.use('names') as NameRules, c.rng)
    return { name, role: resultsOf(chain.steps, 'character-role')[0]!, goals: resultsOf(chain.steps, 'character-goal'), descriptor: resultsOf(chain.steps, 'character-descriptor')[0]!, steps: chain.steps }
  }
})

// --- Place

export interface PlaceOracleInput extends Rerollable {
  // A location on the water instead of on land
  coastal?: boolean
}

export interface OraclePlace {
  region: string
  location: string
  descriptor: string
  steps: ChainStep[]
}

export const placeOracleGenerator = defineGenerator<PlaceOracleInput, OraclePlace>({
  id: 'oracles.place',
  needs: ['oracles.tables'],
  generate: (input, c) => {
    const { chain, roll } = roller(c, input)
    roll('place-region')
    roll('place-descriptor')
    roll(input.coastal ? 'place-coastal-waters-location' : 'place-location')
    return { region: chain.steps[0]!.text, descriptor: chain.steps[1]!.text, location: chain.steps[2]!.text, steps: chain.steps }
  }
})

export const ORACLE_GENERATORS = [oracleRollGenerator, askGenerator, sparkGenerator, settlementOracleGenerator, characterOracleGenerator, placeOracleGenerator] as const
