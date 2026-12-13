// C1: the import and the written oracle data
import { describe, expect, it } from 'vitest'
import { convertOracles, keyOf, plainText } from '../scripts/import.ts'
import { ORACLE_DATA, ORACLE_TABLES } from '../src/index.ts'

const BY = { license: 'https://creativecommons.org/licenses/by/4.0', page: 1 }

describe('import', () => {
  it('names tables by their path', () => {
    expect(keyOf('classic/oracles/settlement/name/landscape_feature')).toBe('settlement-name-landscape-feature')
    expect(keyOf('classic/oracles/moves/ask_the_oracle/likely')).toBe('ask-the-oracle-likely')
  })

  it('reduces markdown to text', () => {
    expect(plainText('[Barrier Islands](id:classic/atlas/ironlands/barrier_islands)')).toBe('Barrier Islands')
    expect(plainText('__A manmade edifice.__ Why is it important?,')).toBe('A manmade edifice. Why is it important?')
    expect(plainText('A *strange* sight')).toBe('A strange sight')
  })

  it('keeps the taken groups, marks follow-ups and rolls twice, and inherits the licence of a shared table', () => {
    const data = {
      oracles: {
        settlement: {
          _id: 'classic/collections/oracles/settlement', _source: BY,
          contents: {
            trouble: { _id: 'classic/oracles/settlement/trouble', name: 'Trouble', dice: '1d100', _source: BY, rows: [{ min: 1, max: 90, text: 'Feud' }, { min: 91, max: 100, text: 'Roll twice', oracle_rolls: [{ oracle: null, auto: true, number_of_rolls: 2 }] }] },
            name: { _id: 'classic/oracles/settlement/name', name: 'Name', dice: '1d100', _source: BY, rows: [{ min: 1, max: 100, text: '__A creature.__', oracle_rolls: [{ oracle: 'classic/oracles/settlement/name/creature', auto: false, number_of_rolls: 1 }] }] }
          },
          collections: { columns: { _id: 'classic/collections/oracles/settlement/quick_name', contents: { prefix: { _id: 'classic/oracles/settlement/quick_name/prefix', name: 'Prefix', dice: '1d100', rows: [{ min: 1, max: 100, text: 'Bleak' }] } } } }
        },
        moves: { _id: 'classic/collections/oracles/moves', _source: BY, contents: { endure: { _id: 'classic/oracles/moves/endure_harm', name: 'Endure', _source: BY, rows: [{ min: 1, max: 100, text: 'Ouch' }] } } }
      }
    }
    expect(convertOracles(data)).toEqual({
      'settlement-trouble': { title: 'Trouble', group: 'settlement', dice: '1d100', page: 1, rows: [{ from: 1, to: 90, text: 'Feud' }, { from: 91, to: 100, text: 'Roll twice', twice: true }] },
      'settlement-name': { title: 'Name', group: 'settlement', dice: '1d100', page: 1, rows: [{ from: 1, to: 100, text: 'A creature.', table: 'settlement-name-creature' }] },
      'settlement-quick-name-prefix': { title: 'Prefix', group: 'settlement', dice: '1d100', page: 1, rows: [{ from: 1, to: 100, text: 'Bleak' }] }
    })
  })

  it('refuses a table without the CC BY licence', () => {
    const nc = { license: 'https://creativecommons.org/licenses/by-nc-sa/4.0' }
    expect(() => convertOracles({ oracles: { place: { _id: 'classic/oracles/place/region', name: 'Region', _source: nc, rows: [{ min: 1, max: 100, text: 'Somewhere' }] } } })).toThrow('licence')
  })
})

describe('data/oracles.json', () => {
  const tables = Object.entries(ORACLE_TABLES)

  it('comes from the pinned package and holds the expected tables', () => {
    expect(ORACLE_DATA.source).toEqual({ name: '@datasworn/ironsworn-classic', version: '0.0.10' })
    expect(tables).toHaveLength(35)
    expect(tables.reduce((sum, [, t]) => sum + t.rows.length, 0)).toBe(1067)
    expect([...new Set(tables.map(([, t]) => t.group))].sort()).toEqual(['action-and-theme', 'ask-the-oracle', 'character', 'name', 'place', 'settlement', 'turning-point'])
  })

  it.each(tables)('%s covers its dice without gaps', (_, table) => {
    expect(table.dice).toBe('1d100')
    const rows = [...table.rows].sort((a, b) => a.from - b.from)
    expect(rows[0]!.from).toBe(1)
    expect(rows.at(-1)!.to).toBe(100)
    rows.slice(1).forEach((row, i) => expect(row.from, row.text).toBe(rows[i]!.to + 1))
    for (const row of rows) expect(row.text).not.toMatch(/[[\]_*]|\(id:/)
  })

  it('leads every follow-up to a table, and rolls twice only from the top band', () => {
    for (const [key, table] of tables) {
      for (const row of table.rows) {
        if (row.table) expect(ORACLE_TABLES[row.table], `${key} → ${row.table}`).toBeDefined()
        if (row.twice) expect(row.to, key).toBe(100)
      }
    }
    expect(tables.filter(([, t]) => t.rows.some(r => r.twice)).map(([key]) => key)).toEqual(['character-goal', 'settlement-trouble', 'turning-point-mystic-backlash', 'turning-point-major-plot-twist'])
  })

  it('keeps known texts', () => {
    expect(ORACLE_TABLES['action-and-theme-action']!.rows[0]).toEqual({ from: 1, to: 1, text: 'Scheme' })
    expect(ORACLE_TABLES['place-region']!.rows[0]!.text).toBe('Barrier Islands')
    expect(ORACLE_TABLES['ask-the-oracle-likely']!.rows).toEqual([{ from: 1, to: 25, text: 'No' }, { from: 26, to: 100, text: 'Yes' }])
  })
})
