// C1: the oracle ruleset on the engine
import { checkConformance, createRegistry, keptBefore, runGenerator } from '@sfxcode/quillmancer-generators'
import { describe, expect, it } from 'vitest'
import { ALL_ORACLE_GENERATORS, characterOracleGenerator, createOraclesRuleset, NAME_STYLES, ODDS, ORACLE_CHAIN_TABLES, ORACLE_TABLES, oracleRollGenerator, PEOPLES, placeOracleGenerator, settlementOracleGenerator, sparkGenerator, askGenerator, twiceKey } from '../src/index.ts'

const SAMPLES: Record<string, readonly unknown[]> = {
  'names.person': [{}, { people: 'elf', rank: 'noble', gender: 'f' }, { people: 'giant', rank: 'middle' }],
  'npc.roll': [{}, { people: 'elf', traitCount: 3 }, { people: 'troll', role: 'warrior' }],
  'oracles.roll': [{ table: 'settlement-name' }, { table: 'character-goal' }, { table: 'turning-point-major-plot-twist', fixed: [{ result: 99 }] }],
  'oracles.ask': [{}, ...ODDS.map(odds => ({ odds }))],
  'oracles.spark': [{}],
  'oracles.settlement': [{}, { naming: 'quick' }],
  'oracles.character': [{}, { people: 'troll' }],
  'oracles.place': [{}, { coastal: true }]
}
const ruleset = createOraclesRuleset()

describe('the oracle ruleset', () => {
  it('passes the conformance check with samples for every generator', () => {
    for (const g of ALL_ORACLE_GENERATORS) expect(SAMPLES[g.id]?.length, g.id).toBeGreaterThan(0)
    expect(checkConformance(ruleset, ALL_ORACLE_GENERATORS, SAMPLES)).toEqual([])
  })

  it('runs every generator through a registry', () => {
    expect(createRegistry(ALL_ORACLE_GENERATORS).runnable(ruleset)).toEqual(ALL_ORACLE_GENERATORS.map(g => g.id))
  })

  it('gives the same chain for the same seed', () => {
    const a = runGenerator(settlementOracleGenerator, {}, { ruleset, seed: 'ironhold' })
    expect(runGenerator(settlementOracleGenerator, {}, { ruleset, seed: 'ironhold' })).toEqual(a)
    expect(a.steps.map(s => s.source).slice(0, 2)).toEqual(['settlement-name', expect.stringMatching(/^settlement-name-/)])
    expect(a.origin).toBe(a.steps[0]!.text)
  })

  it('rerolls from a step and keeps the results before it', () => {
    const first = runGenerator(characterOracleGenerator, {}, { ruleset, seed: 7 })
    for (const seed of [1, 2, 3, 4, 5]) {
      const again = runGenerator(characterOracleGenerator, { fixed: keptBefore(first.steps, 2) }, { ruleset, seed })
      expect(again.steps.slice(0, 2)).toEqual(first.steps.slice(0, 2))
      expect(again.role).toBe(first.role)
    }
  })

  it('rolls twice below the marker band, and lists only the two results', () => {
    const goal = runGenerator(oracleRollGenerator, { table: 'character-goal', fixed: [{ result: 98 }] }, { ruleset, seed: 3 })
    expect(goal.steps[0]).toMatchObject({ result: 98, text: 'Roll twice', source: 'character-goal' })
    expect(goal.steps.slice(1).map(s => s.source)).toEqual([`${twiceKey('character-goal')}#0`, twiceKey('character-goal')])
    expect(goal.steps.slice(1).every(s => s.result <= 95)).toBe(true)
    expect(goal.results).toEqual(goal.steps.slice(1).map(s => s.text))
    expect(ORACLE_CHAIN_TABLES[twiceKey('character-goal')]!.dice).toBe('1d95')
  })

  it('follows a settlement name to its kind and takes the example of "something else"', () => {
    const name = runGenerator(oracleRollGenerator, { table: 'settlement-name', fixed: [{ result: 20 }, { result: 1 }] }, { ruleset, seed: 1 })
    expect(name.results).toEqual([ORACLE_TABLES['settlement-name']!.rows[1]!.text, ORACLE_TABLES['settlement-name-manmade-edifice']!.rows[0]!.text])
    const other = runGenerator(settlementOracleGenerator, { fixed: [{ result: 95 }, { result: 1 }] }, { ruleset, seed: 1 })
    expect(other.name).toBe('Ironhome')
    const quick = runGenerator(settlementOracleGenerator, { naming: 'quick', fixed: [{ result: 1 }, { result: 40 }] }, { ruleset, seed: 1 })
    expect(quick.name).toBe('Bleakfalls')
    expect(quick.origin).toBeUndefined()
  })

  it('answers yes or no by the odds, with a match on equal digits', () => {
    expect(runGenerator(askGenerator, { odds: 'likely', fixed: [{ result: 26 }] }, { ruleset, seed: 1 })).toMatchObject({ yes: true, roll: 26, match: false })
    expect(runGenerator(askGenerator, { odds: 'small-chance', fixed: [{ result: 88 }] }, { ruleset, seed: 1 })).toMatchObject({ yes: false, match: true })
  })

  it('rolls sparks, characters and places', () => {
    const spark = runGenerator(sparkGenerator, {}, { ruleset, seed: 'spark' })
    expect(ORACLE_TABLES['action-and-theme-action']!.rows.map(r => r.text)).toContain(spark.action)
    const troll = runGenerator(characterOracleGenerator, { people: 'troll' }, { ruleset, seed: 'troll' })
    expect(NAME_STYLES.troll.given.m).toContain(troll.name.name.split(' ')[0])
    const coast = runGenerator(placeOracleGenerator, { coastal: true }, { ruleset, seed: 'coast' })
    expect(coast.steps[2]!.source).toBe('place-coastal-waters-location')
  })

  it('has a name style for every people', () => {
    expect(PEOPLES.map(p => NAME_STYLES[p].given.m.length)).toEqual([200, 50, 25, 25, 25])
    expect(NAME_STYLES.ironlander.place.end).toContain('falls')
  })
})
