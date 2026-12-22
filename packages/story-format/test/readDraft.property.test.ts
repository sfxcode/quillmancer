import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { readDraft, stripNulls } from '../src'

// Deterministic: fixed seed, 200 runs
const params = { seed: 20240607, numRuns: 200 }

const draftObject = fc.record({
  campaign: fc.record({ title: fc.string(), tags: fc.array(fc.string(), { maxLength: 4 }) }),
  entries: fc.array(fc.record({ ref: fc.string(), n: fc.integer(), text: fc.string() }), { maxLength: 5 }),
  encounters: fc.array(fc.jsonValue(), { maxLength: 3 }),
  sessions: fc.array(fc.jsonValue(), { maxLength: 3 })
})
const draftText = draftObject.map(d => JSON.stringify(d))

describe('readDraft properties', () => {
  it('never throws for arbitrary text', () => {
    fc.assert(fc.property(fc.string({ maxLength: 300 }), (s) => {
      expect(() => readDraft(s)).not.toThrow()
    }), params)
  })

  it('never throws for prose with braces, fences and cut-off JSON', () => {
    const piece = fc.oneof(
      fc.string({ maxLength: 20 }),
      fc.constantFrom('{', '}', '[', ']', '"', '\\', '```', '```json\n', '// c\n', '/* x */', ',', ':', '{your}', '{"campaign":', '{"part":1,"parts":2', '\r\n'),
      draftText
    )
    fc.assert(fc.property(fc.array(piece, { maxLength: 8 }), (pieces) => {
      expect(() => readDraft(pieces.join(''))).not.toThrow()
    }), params)
  })

  it('agrees with JSON.parse (without null object values) for a valid draft object string', () => {
    fc.assert(fc.property(draftText, (text) => {
      const result = readDraft(text)
      expect(result.data).toEqual(stripNulls(JSON.parse(text)))
      expect(result.truncated).toBe(false)
    }), params)
  })

  it('never throws when a valid draft is cut off at any point', () => {
    fc.assert(fc.property(draftText, fc.nat(), (text, at) => {
      const cut = text.slice(0, at % (text.length + 1))
      expect(() => readDraft(cut)).not.toThrow()
      expect(() => readDraft(`Here is {your} story:\n${cut}`)).not.toThrow()
    }), params)
  })
})
