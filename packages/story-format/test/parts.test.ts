import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { joinContinuation, readDraft } from '../src'

const small = readFileSync(new URL('./fixtures/small-draft.json', import.meta.url), 'utf8')
const pretty = JSON.stringify(JSON.parse(small), null, 2)
const codes = (answer: string) => readDraft(answer).findings.map(f => f.code)

describe('cut-off answers with their continuation', () => {
  const cut = pretty.indexOf('"name"', pretty.length / 2) + 12

  it('joins two fenced pieces cut in the middle of a line', () => {
    const answer = `\`\`\`json\n${pretty.slice(0, cut)}\n\`\`\`\n\ncontinue\n\nHere is the rest:\n\`\`\`json\n${pretty.slice(cut)}\n\`\`\``
    const result = readDraft(answer)
    expect(result.data).toEqual(JSON.parse(small))
    expect(result.truncated).toBe(false)
    expect(codes(answer)).toContain('partsJoined')
  })

  it('drops a repeated line or repeated characters at the seam', () => {
    const lineStart = pretty.lastIndexOf('\n', cut) + 1
    expect(joinContinuation(pretty.slice(0, cut), pretty.slice(lineStart))).toBe(pretty)
    expect(joinContinuation(pretty.slice(0, cut), pretty.slice(cut - 10))).toBe(pretty)
    expect(joinContinuation('{"a": [1,', ' 2]}')).toBe('{"a": [1, 2]}')
    expect(joinContinuation('{"name": "Ferry of', ' Osk"}')).toBe('{"name": "Ferry of Osk"}')
  })

  it('joins a last piece without a closing fence', () => {
    const answer = `\`\`\`json\n${pretty.slice(0, cut)}\n\`\`\`\n\`\`\`json\n${pretty.slice(cut)}`
    expect(readDraft(answer).data).toEqual(JSON.parse(small))
  })

  it('stays cut off when the pieces still do not make a whole', () => {
    const answer = `\`\`\`json\n${pretty.slice(0, cut)}\n\`\`\`\n\`\`\`json\n${pretty.slice(cut, cut + 40)}\n\`\`\``
    const result = readDraft(answer)
    expect(result.data).toBeUndefined()
    expect(result.truncated).toBe(true)
  })
})

describe('answers split into parts', () => {
  const draft = JSON.parse(small)
  const part1 = { part: 1, parts: 2, format: draft.format, version: draft.version, campaign: draft.campaign, entries: draft.entries.slice(0, 2) }
  const part2 = { part: 2, parts: 2, entries: draft.entries.slice(2), encounters: draft.encounters, sessions: draft.sessions }

  it('merges parts in any order into one draft', () => {
    const answer = `Part 2:\n\`\`\`json\n${JSON.stringify(part2)}\n\`\`\`\nPart 1:\n\`\`\`json\n${JSON.stringify(part1)}\n\`\`\``
    const result = readDraft(answer)
    expect(result.data).toMatchObject({ campaign: draft.campaign, entries: draft.entries, encounters: draft.encounters, sessions: draft.sessions })
    expect(result.data).not.toHaveProperty('part')
    expect(codes(answer)).toEqual(['partsMerged'])
  })

  it('names the missing parts', () => {
    const answer = JSON.stringify({ ...part1, parts: 3 }) + '\n' + JSON.stringify({ ...part2, parts: 3 })
    expect(readDraft(answer).findings).toEqual([{ level: 'error', path: '', code: 'missingParts', params: { missing: '3', total: 3 } }])
  })

  it('reads a single object with other JSON after it as before', () => {
    expect(codes('{"campaign": {"name": "A"}}\n{"note": 1}')).toEqual(['textAfterJson'])
  })
})

describe('absurd part counts', () => {
  it('caps `parts` instead of allocating a list that size', () => {
    const result = readDraft('{"part":1,"parts":4000000000,"campaign":{"name":"x"}} {"part":2}')
    expect(result.data).toBeUndefined()
    const missing = result.findings.find(f => f.code === 'missingParts')
    expect(missing?.params?.total).toBe(100)
  })

  it('ignores a non-finite `parts`', () => {
    const result = readDraft('{"part":1,"parts":1e999,"campaign":{"name":"x"}} {"part":2}')
    expect(result.data).toBeDefined()
  })
})
