import { describe, expect, it } from 'vitest'
import { joinAnswer, resetRunner } from '../src/runner'

describe('joinAnswer', () => {
  const full = JSON.stringify({ a: 'x', b: [1, 2, 3] })
  it('joins plainly and through fences', () => {
    expect(joinAnswer(full.slice(0, 10), full.slice(10))).toBe(full)
    expect(joinAnswer('```json\n' + full.slice(0, 10), '```json\n' + full.slice(10) + '\n```')).toBe(full)
  })
  it('drops prose before the fence of a continuation', () => {
    expect(joinAnswer(full.slice(0, 10), 'Continuing:\n```json\n' + full.slice(10) + '\n```')).toBe(full)
  })
  it('uses a restarted answer instead of joining', () => {
    expect(joinAnswer(full.slice(0, 10), '```json\n' + full + '\n```')).toBe(full)
    expect(joinAnswer(full.slice(0, 10), full)).toBe(full)
  })
  it('does not treat a fence inside a string value as a fence', () => {
    const text = JSON.stringify({ a: 'before ``` after', b: 'x' })
    const cut = text.indexOf('before') + 3
    expect(joinAnswer(text.slice(0, cut), text.slice(cut))).toBe(text)
    const prose = JSON.stringify({ a: 'Note:\n```\ncode', b: 'x' })
    const at = 8
    expect(joinAnswer(prose.slice(0, at), prose.slice(at))).toBe(prose)
  })
  it('keeps a closing fence line of a continuation without dropping text', () => {
    expect(joinAnswer(full.slice(0, 10), full.slice(10) + '\n```')).toBe(full)
  })
})

describe('resetRunner', () => {
  it('returns the error of a throwing reset', () => {
    const runner = Object.assign(async () => '', { reset: () => {
      throw new Error('x')
    } })
    expect((resetRunner(runner)!.error as Error).message).toBe('x')
    expect(resetRunner(runner, true)).toBeUndefined()
  })
})
