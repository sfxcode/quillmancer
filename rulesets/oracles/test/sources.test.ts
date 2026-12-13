// C0: the pinned source and the attribution stay consistent
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ORACLES_ATTRIBUTION, ORACLES_SOURCE } from '../src/index.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const pinned = JSON.parse(read('../sources.json')) as {
  game: string
  licence: string
  licenceUrl: string
  attribution: string
  package: { name: string, version: string, file: string, url: string, published: string, bytes: number, sha256: string, integrity: string, data: string }
  use: { include: string[], exclude: Record<string, string> }
}

describe('sources.json', () => {
  it('pins the Datasworn Ironsworn data under CC-BY-4.0', () => {
    expect(pinned.game).toBe(ORACLES_SOURCE.game)
    expect(pinned.licence).toBe('CC-BY-4.0')
    expect(pinned.licenceUrl).toBe('https://creativecommons.org/licenses/by/4.0/')
    expect(pinned.package.name).toBe(ORACLES_SOURCE.data)
    expect(pinned.package.version).toBe(ORACLES_SOURCE.version)
  })

  it('pins the package file completely', () => {
    const p = pinned.package
    expect(p.url).toBe(`https://registry.npmjs.org/${p.name}/-/${p.file}`)
    expect(p.file).toContain(p.version)
    expect(p.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(p.integrity).toMatch(/^sha512-[A-Za-z0-9+/]{86}==$/)
    expect(p.bytes).toBeGreaterThan(0)
    expect(p.published).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(p.data).toMatch(/^package\/json\/.+\.json$/)
  })

  it('uses only the oracles and names why the rest stays out', () => {
    expect(pinned.use.include).toEqual(['oracles'])
    for (const part of ['atlas', 'npcs', 'truths']) expect(pinned.use.exclude[part]).toContain('NC-SA')
  })
})

describe('attribution', () => {
  it('the exported statement is the one in ATTRIBUTION.md', () => {
    expect(read(`../${pinned.attribution}`)).toContain(ORACLES_ATTRIBUTION)
  })

  it('credits the game, its author, the licence and the data source', () => {
    expect(ORACLES_ATTRIBUTION).toContain('based on Ironsworn, created by Shawn Tomkin')
    expect(ORACLES_ATTRIBUTION).toContain(pinned.licenceUrl)
    expect(read(`../${pinned.attribution}`)).toContain('https://github.com/rsek/datasworn')
  })
})
