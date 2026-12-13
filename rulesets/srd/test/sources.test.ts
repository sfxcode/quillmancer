// B0: the pinned sources and the attribution stay consistent
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SRD_ATTRIBUTION, SRD_LANGUAGES, SRD_VERSION } from '../src/index.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const pinned = JSON.parse(read('../sources.json')) as {
  srdVersion: string
  licence: string
  editions: { language: string, file: string, url: string, published: string, pages: number, bytes: number, sha256: string, licenceUrl: string, attribution: string }[]
}

describe('sources.json', () => {
  it('pins SRD 5.2.1 under CC-BY-4.0 in every language of the package', () => {
    expect(pinned.srdVersion).toBe(SRD_VERSION)
    expect(pinned.licence).toBe('CC-BY-4.0')
    expect(pinned.editions.map(e => e.language)).toEqual([...SRD_LANGUAGES])
  })

  it.each(pinned.editions.map(e => [e.language, e]))('%s edition is fully pinned', (_, e) => {
    expect(e.url).toMatch(/^https:\/\/media\.dndbeyond\.com\/.+\.pdf$/)
    expect(e.url.endsWith(e.file)).toBe(true)
    expect(e.file).toContain(SRD_VERSION)
    expect(e.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(e.bytes).toBeGreaterThan(0)
    expect(e.pages).toBeGreaterThan(0)
    expect(e.published).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(e.licenceUrl).toMatch(/^https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/legalcode/)
    expect(read(`../${e.attribution}`)).toContain('https://www.dndbeyond.com/srd')
    expect(read(`../${e.attribution}`)).toContain(e.licenceUrl)
  })
})

describe('attribution', () => {
  it('the exported statement is the one in ATTRIBUTION.md', () => {
    expect(read('../ATTRIBUTION.md')).toContain(SRD_ATTRIBUTION)
  })

  it('names the SRD version and the licence', () => {
    expect(SRD_ATTRIBUTION).toContain('System Reference Document 5.2.1')
    expect(SRD_ATTRIBUTION).toContain('Creative Commons Attribution 4.0 International License')
  })
})
