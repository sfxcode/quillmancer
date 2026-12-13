// The fixture drafts in test/fixtures/drafts: every file has a case in the manifest, and reading and checking it gives
// exactly the findings the case lists. The files and the manifest are plain data (see the README next to them).
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkDraft, readDraft } from '../src'

const root = new URL('./fixtures/drafts/', import.meta.url)
interface Case { file: string, description: string, expect: { level: string, code: string, path: string }[] }
const manifest = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8')) as { cases: Case[] }

const key = (f: { level: string, code: string, path: string }): string => `${f.level} ${f.code} ${f.path}`

function findingsOf(file: string): string[] {
  const read = readDraft(readFileSync(new URL(file, root), 'utf8'))
  const checked = read.data ? checkDraft(read.data).findings : []
  return [...read.findings, ...checked].map(key).sort()
}

describe('fixture drafts', () => {
  it('have a case for every file and a file for every case', () => {
    const files = ['valid', 'invalid', 'messy', 'real'].flatMap((dir) => {
      try {
        return readdirSync(new URL(`${dir}/`, root)).map(f => `${dir}/${f}`)
      } catch {
        return []
      }
    })
    expect(manifest.cases.map(c => c.file).sort()).toEqual(files.sort())
  })

  it.each(manifest.cases.map(c => [c.file, c] as const))('%s gives the listed findings', (_file, c) => {
    expect(c.description.length).toBeGreaterThan(10)
    expect(findingsOf(c.file)).toEqual(c.expect.map(key).sort())
  })

  it('keep the valid drafts free of errors and every invalid one with at least one finding', () => {
    for (const c of manifest.cases) {
      if (c.file.startsWith('valid/')) expect(c.expect.filter(f => f.level === 'error'), c.file).toEqual([])
      else if (c.file.startsWith('invalid/') || c.file.startsWith('messy/')) expect(c.expect.length, c.file).toBeGreaterThan(0)
    }
  })

  it('have paths that exist in the draft for every check finding', () => {
    for (const c of manifest.cases.filter(x => x.file.startsWith('invalid/'))) {
      const data = JSON.parse(readFileSync(new URL(c.file, root), 'utf8')) as unknown
      for (const f of c.expect) {
        if (!f.path) continue
        // The path as steps: a.b[2].c → a, b, 2, c. A finding may be about a place that is missing (a name, a text).
        const steps = f.path.replace(/\[(\d+)\]/g, '.$1').split('.')
        let at: unknown = data
        const found = steps.slice(0, -1).every((s) => {
          at = (at as Record<string, unknown> | undefined)?.[s]
          return at !== undefined
        })
        expect(found, `${c.file}: ${f.path}`).toBe(true)
      }
    }
  })

  it('cover the finding codes of reading and the main codes of the check', () => {
    const codes = new Set(manifest.cases.flatMap(c => c.expect.map(f => f.code)))
    for (const code of ['noJsonObject', 'textBeforeJson', 'textAfterJson', 'truncated', 'trailingCommasRemoved', 'commentsRemoved', 'invalidJson', 'unknownType', 'invalidRef', 'unknownRef', 'unknownMention', 'duplicateRef', 'fewClues', 'newerVersion']) {
      expect(codes.has(code), code).toBe(true)
    }
  })
})
