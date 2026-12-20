// The oracle ruleset: the Ironsworn oracle tables as chain tables and the name styles from the name oracles. The
// engine's person names run on it; the package's own generators roll the oracles.
import type { Generator, NameRules, NpcRules, Ruleset } from '@sfxcode/quillmancer-generators'
import { npcGenerator, personNameGenerator } from '@sfxcode/quillmancer-generators'
import { ORACLE_GENERATORS } from './generators.ts'
import { ORACLE_NAMES } from './names.ts'
import { ORACLE_NPCS } from './npcs.ts'
import type { OracleChainTables } from './tables.ts'
import { ORACLE_CHAIN_TABLES } from './tables.ts'

// Raise when the data or the rules change results for the same seed
export const ORACLES_RULESET_VERSION = '1'

export interface OracleCapabilities {
  'oracles.tables': OracleChainTables
  'names': NameRules
  'npc.rules': NpcRules
}

export function createOraclesRuleset(): Ruleset {
  const provides: OracleCapabilities = { 'oracles.tables': ORACLE_CHAIN_TABLES, 'names': ORACLE_NAMES, 'npc.rules': ORACLE_NPCS }
  return { id: 'ironsworn-oracles', version: ORACLES_RULESET_VERSION, provides: provides as unknown as Record<string, unknown> }
}

// Every generator that runs on the oracle ruleset
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- generators of any input and output */
export const ALL_ORACLE_GENERATORS: ReadonlyArray<Generator<any, any>> = [personNameGenerator, npcGenerator, ...ORACLE_GENERATORS]
