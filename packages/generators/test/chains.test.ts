import { describe, expect, it } from 'vitest'
import { chainRoller, checkChainTables, createRegistry, createRng, defineGenerator, keptBefore, UnknownGeneratorError } from '../src'
import type { NamedChainTable, Ruleset } from '../src'

// An own-design harbour table: a crew rolled before, a fight leading to a named table, a count per row
const tables: Record<string, NamedChainTable<string>> = {
  harbour: {
    key: 'harbour', title: 'Harbour', dice: '1d4',
    before: [{ title: 'Crew', dice: '1d2', rows: [{ from: 1, to: 1, text: 'smugglers' }, { from: 2, to: 2, text: 'fishers' }] }],
    rows: [
      { from: 1, to: 2, text: 'unloading', count: '1d6', actions: ['extras'] },
      { from: 3, to: 3, text: 'brawl', next: { table: 'watch' } },
      { from: 4, to: 4, text: 'a deal', next: { dice: '1d2', rows: [{ from: 1, to: 2, text: 'stolen goods' }] } }
    ]
  },
  watch: { key: 'watch', title: 'Watch', dice: '1d2', rows: [{ from: 1, to: 2, text: 'the watch arrives', actions: ['guards'] }] }
}

describe('table chains', () => {
  it('rolls before, follows named and inline follow-ups, collects actions', () => {
    const fixed = [{ result: 1 }, { result: 3 }]
    const r = chainRoller(tables, createRng(1), { fixed })
    r.rollNamed(tables.harbour!)
    expect(r.steps.map(s => [s.source, s.text])).toEqual([['harbour#0', 'smugglers'], ['harbour', 'brawl'], ['watch', 'the watch arrives']])
    expect(r.actions).toEqual(['guards'])
    const inline = chainRoller(tables, createRng(1), { fixed: [{ result: 2 }, { result: 4 }] })
    inline.rollNamed(tables.harbour!)
    expect(inline.steps.at(-1)!.source).toBe('harbour>4')
  })
  it('keeps counts and earlier results when rolled again from a step', () => {
    const a = chainRoller(tables, createRng(5), { fixed: [{ result: 2 }, { result: 1 }] })
    a.rollNamed(tables.harbour!)
    const again = chainRoller(tables, createRng(99), { fixed: keptBefore(a.steps, 2) })
    again.rollNamed(tables.harbour!)
    expect(again.steps).toEqual(a.steps)
    expect(a.steps[1]!.count).toBeGreaterThanOrEqual(1)
  })
  it('replays a chain with a gapped table from any step', () => {
    const gapped: Record<string, NamedChainTable<string>> = {
      g: {
        key: 'g', dice: '1d6',
        before: [{ title: 'A', dice: '1d6', rows: [{ from: 1, to: 3, text: 'a' }] }, { title: 'B', dice: '1d6', rows: [{ from: 1, to: 3, text: 'b' }] }],
        rows: [{ from: 1, to: 2, text: 'low' }]
      }
    }
    // A rolls 4 (a gap, no step), B rolls 1, the table rolls 2
    const dice = [4, 1, 2]
    let n = 0
    const rng = () => (dice[n++]! - 0.5) / 6
    const a = chainRoller(gapped, rng)
    a.rollNamed(gapped.g!)
    expect(a.steps.map(s => s.text)).toEqual(['b', 'low'])
    for (let from = 0; from <= a.steps.length; from++) {
      const again = chainRoller(gapped, createRng(7), { fixed: keptBefore(a.steps, from) })
      again.rollNamed(gapped.g!)
      expect(again.steps.slice(0, from)).toEqual(a.steps.slice(0, from))
    }
  })
  it('reads the ruleset dice letters and stops at the depth limit', () => {
    const loop: Record<string, NamedChainTable<never>> = { a: { key: 'a', dice: '1W1+0', rows: [] }, b: { key: 'b', dice: '1d2', rows: [{ from: 1, to: 2, text: 'again', next: { table: 'b' } }] } }
    const r = chainRoller(loop, createRng(2), { dice: { letters: ['w'] }, maxDepth: 3 })
    expect(r.roll('2W6')).toBeGreaterThanOrEqual(2)
    r.rollNamed(loop.b!)
    expect(r.steps).toHaveLength(4)
  })
})

describe('registry', () => {
  const ruleset: Ruleset = { id: 'demo', version: '1', provides: { greeting: 'Hail' } }
  const greet = defineGenerator<string, string>({ id: 'greet', needs: ['greeting'], generate: (name, { use }) => `${use('greeting')}, ${name}` })
  it('runs by name and refuses unknown or twice registered ones', () => {
    const registry = createRegistry([greet])
    expect(registry.run('greet', 'Osk', { ruleset })).toBe('Hail, Osk')
    expect(registry.runnable({ ...ruleset, provides: {} })).toEqual([])
    expect(() => registry.get('dragon')).toThrow(UnknownGeneratorError)
    expect(() => registry.register(greet)).toThrow('twice')
  })
})

describe('invalid dice notation', () => {
  it('throws instead of rolling a silent 1', () => {
    const broken: Record<string, NamedChainTable<never>> = { a: { key: 'a', dice: 'two dice', rows: [{ from: 1, to: 1, text: 'x' }] } }
    expect(() => chainRoller(broken, createRng(1)).rollNamed(broken.a!)).toThrow('"two dice" is not valid dice notation')
  })
})

describe('checkChainTables', () => {
  it('accepts valid tables', () => {
    expect(checkChainTables(tables).filter(f => f.code !== 'rows')).toEqual([])
  })

  it('reports unknown follow-ups, unreadable dice and counts, and gaps in nested tables', () => {
    const bad: Record<string, NamedChainTable<string>> = {
      a: {
        key: 'a', dice: '1d4',
        before: [{ dice: 'oops', rows: [{ from: 1, to: 1, text: 'x' }] }],
        rows: [
          { from: 1, to: 2, text: 'x', count: 'many', next: { table: 'missing' } },
          { from: 3, to: 4, text: 'y', next: { dice: '1d2', rows: [{ from: 1, to: 1, text: 'z' }] } }
        ]
      }
    }
    const findings = checkChainTables(bad)
    expect(findings).toContainEqual({ code: 'unknownTable', source: 'a', row: 1, table: 'missing' })
    expect(findings).toContainEqual({ code: 'invalidDice', source: 'a#0', dice: 'oops' })
    expect(findings).toContainEqual({ code: 'invalidCount', source: 'a', row: 1, count: 'many' })
    expect(findings).toContainEqual({ code: 'rows', source: 'a>3', finding: { code: 'gaps', gaps: [{ from: 2, to: 2 }] } })
  })

  it('does not change the roller: an unknown follow-up is still skipped', () => {
    const t: Record<string, NamedChainTable<string>> = { a: { key: 'a', dice: '1d2', rows: [{ from: 1, to: 2, text: 'x', next: { table: 'nope' } }] } }
    const roller = chainRoller(t, createRng(1))
    roller.rollNamed(t.a!)
    expect(roller.steps).toHaveLength(1)
  })
})
