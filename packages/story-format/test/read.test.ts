import { describe, expect, it } from 'vitest'
import { findingLine, readDraft } from '../src'

const codes = (answer: string) => readDraft(answer).findings.map(f => f.code)

describe('readDraft', () => {
  it('reads plain JSON without findings', () => {
    const result = readDraft('{"campaign":{"name":"A"}}')
    expect(result.data).toEqual({ campaign: { name: 'A' } })
    expect(result.findings).toEqual([])
    expect(result.truncated).toBe(false)
  })

  it('finds the JSON inside a code fence and surrounding sentences', () => {
    const result = readDraft('Here is your campaign:\n```json\n{"a": 1}\n```\nHave fun!')
    expect(result.data).toEqual({ a: 1 })
    expect(result.findings.map(f => [f.level, f.code])).toEqual([['hint', 'textBeforeJson'], ['hint', 'textAfterJson']])
  })

  it('ignores braces and slashes inside strings', () => {
    expect(readDraft('{"text": "a } b // c /* d */ ]"}').data).toEqual({ text: 'a } b // c /* d */ ]' })
  })

  it('recognises a cut-off answer', () => {
    const result = readDraft('```json\n{"entries": [{"ref": "npc:a", "name": "A"},')
    expect(result.truncated).toBe(true)
    expect(result.data).toBeUndefined()
    expect(result.findings[0]).toMatchObject({ level: 'error', code: 'truncated' })
  })

  it('repairs trailing commas and comments with hints', () => {
    const result = readDraft('{\n  // the campaign\n  "list": [1, 2,],\n  "b": {"c": 1,},\n}')
    expect(result.data).toEqual({ list: [1, 2], b: { c: 1 } })
    expect(codes('{"a": [1,], /* x */ "b": 2}')).toEqual(['trailingCommasRemoved', 'commentsRemoved'])
  })

  it('reports invalid JSON with line and column', () => {
    const result = readDraft('{\n  "a": 1\n  "b": 2\n}')
    expect(result.data).toBeUndefined()
    expect(result.findings[0]).toMatchObject({ level: 'error', code: 'invalidJson' })
    expect(findingLine(result.findings[0]!)).toMatch(/^Not valid JSON \(line 3, column 3/)
  })

  it('counts line and column in the answer as written, after comments and commas were dropped', () => {
    const result = readDraft('{\n  // a long comment before the slip\n  "list": [1, 2,],\n  "a": 1\n  "b": 2\n}')
    expect(findingLine(result.findings.find(f => f.code === 'invalidJson')!)).toMatch(/^Not valid JSON \(line 5, column 3/)
  })

  it('rejects answers without an object', () => {
    expect(codes('Sorry, I cannot help with that.')).toEqual(['noJsonObject'])
  })

  it('removes a byte order mark and Windows line ends', () => {
    expect(readDraft('﻿{\r\n"a": 1\r\n}').data).toEqual({ a: 1 })
  })
})

describe('an answer with several story objects', () => {
  it('reads the first and says so', () => {
    const one = '{"campaign":{"name":"First"},"entries":[]}'
    const two = '{"campaign":{"name":"Second"},"entries":[]}'
    const result = readDraft(`${one}\n\nOr perhaps this:\n\n${two}`)
    expect(result.data).toMatchObject({ campaign: { name: 'First' } })
    expect(result.findings.find(f => f.code === 'severalObjects')?.params).toEqual({ count: 1 })
  })

  it('says nothing for a single object', () => {
    expect(readDraft('{"campaign":{"name":"One"},"entries":[]}').findings.map(f => f.code)).not.toContain('severalObjects')
  })
})

describe('a cut-off answer after prose with braces', () => {
  it('is reported as truncated, not as invalid JSON', () => {
    const result = readDraft('Here is {your} story: {"campaign":{"name":"A"},"entries":[{"ref":"x"')
    expect(result.truncated).toBe(true)
    expect(result.findings.map(f => f.code)).toContain('truncated')
    expect(result.findings.map(f => f.code)).not.toContain('invalidJson')
  })

  it('still reads prose with braces before a complete object', () => {
    const result = readDraft('Here is {your} story: {"campaign":{"name":"A"},"entries":[]}')
    expect(result.data).toMatchObject({ campaign: { name: 'A' } })
  })
})

describe('parts numbered as strings', () => {
  it('merges the entries of every part', () => {
    const result = readDraft('{"part":"1","parts":"2","campaign":{"name":"A"},"entries":[{"ref":"a"}]}\n{"part":"2","parts":"2","entries":[{"ref":"b"}]}')
    expect(result.data?.entries).toEqual([{ ref: 'a' }, { ref: 'b' }])
    expect(result.findings.map(f => f.code)).toContain('partsMerged')
    expect(result.findings.map(f => f.code)).not.toContain('severalObjects')
  })

  it('does not treat a non-numeric part as a part', () => {
    const result = readDraft('{"part":"one","campaign":{"name":"A"}}\n{"part":2}')
    expect(result.findings.map(f => f.code)).not.toContain('partsMerged')
  })
})
