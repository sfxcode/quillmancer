import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain script without declarations
import { fenceTracker, mapOutsideFences } from '../../scripts/markdown-fence.mjs'

const fence = '`'.repeat(3)
const marks = (lines: string[]): boolean[] => {
  const tracker = fenceTracker()
  return lines.map(line => tracker.next(line))
}

describe('markdown-fence', () => {
  it('marks backtick and tilde fences with their content', () => {
    expect(marks(['a', fence, 'x', fence, 'b'])).toEqual([false, true, true, true, false])
    expect(marks(['a', '~~~', 'x', '~~~', 'b'])).toEqual([false, true, true, true, false])
  })

  it('accepts an info string on the opener', () => {
    expect(marks([`${fence}ts`, 'x', fence, 'b'])).toEqual([true, true, true, false])
  })

  it('does not treat a prose line with more backticks as an opener', () => {
    const prose = `${'`'.repeat(4)} then ${fence}json and ${fence} fence line`
    expect(marks([prose, '[a](./b.md)'])).toEqual([false, false])
  })

  it('keeps a longer fence open until an equally long closer', () => {
    const long = '`'.repeat(4)
    expect(marks([long, fence, 'x', fence, long, 'b'])).toEqual([true, true, true, true, true, false])
  })

  it('closes with trailing spaces but not with an info string or fewer characters', () => {
    expect(marks([fence, 'x', `${fence}  `, 'b'])).toEqual([true, true, true, false])
    expect(marks([fence, `${fence}ts`, 'x'])).toEqual([true, true, true])
    expect(marks(['~~~~', '~~~', 'x', '~~~~', 'b'])).toEqual([true, true, true, true, false])
  })

  it('does not close a tilde fence with backticks', () => {
    expect(marks(['~~~', fence, 'x', '~~~', 'b'])).toEqual([true, true, true, true, false])
  })

  it('runs an unterminated fence to the end', () => {
    expect(marks([fence, 'x', 'y'])).toEqual([true, true, true])
  })

  it('does not open on four spaces of indentation', () => {
    expect(marks([`    ${fence}`, 'x'])).toEqual([false, false])
    expect(marks([`   ${fence}`, 'x'])).toEqual([true, true])
  })

  it('maps only lines outside fences', () => {
    const text = ['a', fence, 'b', fence, 'c'].join('\n')
    expect(mapOutsideFences(text, (line: string) => line.toUpperCase())).toBe(['A', fence, 'b', fence, 'C'].join('\n'))
  })

  it('keeps the documentation links of a real README outside fences', () => {
    const lines = readFileSync(join(import.meta.dirname, '..', '..', 'packages', 'prompt-kit', 'README.md'), 'utf8').split('\n')
    const tracker = fenceTracker()
    const inside = lines.map((line: string) => tracker.next(line))
    const linkLines = lines.map((line, index) => (/\]\(\.\.?\//.test(line) ? index : -1)).filter(index => index >= 0)
    expect(linkLines.length).toBeGreaterThan(0)
    for (const index of linkLines) expect(inside[index]).toBe(false)
  })
})
