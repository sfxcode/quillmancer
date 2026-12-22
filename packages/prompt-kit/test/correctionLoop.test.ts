import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { CORRECTION_TEXTS, correctionLoop, defaultCorrection, stripFences } from '../src'

const scripted = (answers: string[]) => {
  const prompts: string[] = []
  const run = async (prompt: string) => {
    prompts.push(prompt)
    return answers[Math.min(prompts.length - 1, answers.length - 1)] ?? ''
  }
  return { run, prompts }
}
const evaluate = (answer: string) => answer === 'good'
  ? { ok: true, result: 42, findings: [] as string[] }
  : { ok: false, findings: [`bad: ${answer}`] }

describe('correctionLoop', () => {
  it('is valid on the first try', async () => {
    const { run, prompts } = scripted(['good'])
    const r = await correctionLoop({ prompt: 'p', run, evaluate })
    expect(r).toMatchObject({ ok: true, result: 42, answer: 'good', reason: 'valid' })
    expect(prompts).toEqual(['p'])
    expect(r.rounds).toEqual([{ round: 1, prompt: 'p', answer: 'good', findings: [], truncated: false }])
  })

  it('fixes the answer in round 2 with the default correction', async () => {
    const { run, prompts } = scripted(['oops', 'good'])
    const seen: number[] = []
    const r = await correctionLoop({ prompt: 'p', run, evaluate, onRound: i => seen.push(i.round) })
    expect(r.ok).toBe(true)
    expect(r.rounds.map(x => x.round)).toEqual([1, 2])
    expect(prompts[1]).toBe(`${CORRECTION_TEXTS.en.intro}\n\n- bad: oops`)
    expect(seen).toEqual([1, 2])
  })

  it('stops with maxRounds when never valid and does not build a useless last correction', async () => {
    const { run, prompts } = scripted(['a', 'b'])
    let built = 0
    const r = await correctionLoop({ prompt: 'p', run, evaluate, maxRounds: 2, buildCorrection: () => {
      built++
      return 'fix'
    } })
    expect(r).toMatchObject({ ok: false, reason: 'maxRounds', answer: 'b' })
    expect(prompts).toEqual(['p', 'fix'])
    expect(built).toBe(1)
    expect(r.result).toBeUndefined()
  })

  it('asks to continue a truncated answer and appends the parts', async () => {
    const { run, prompts } = scripted(['{"a":', '1}'])
    const ev = (a: string) => a === '{"a":1}'
      ? { ok: true, result: 1, findings: [] }
      : { ok: false, truncated: true, findings: ['cut'] }
    const r = await correctionLoop({ prompt: 'p', run, evaluate: ev })
    expect(prompts[1]).toBe(CORRECTION_TEXTS.en.truncated)
    expect(r).toMatchObject({ ok: true, answer: '{"a":1}', reason: 'valid' })
    expect(r.rounds.map(x => [x.answer, x.truncated])).toEqual([['{"a":', true], ['1}', false]])
  })

  it('replaces the answer after a normal correction', async () => {
    const { run } = scripted(['x', 'y', 'good'])
    const r = await correctionLoop({ prompt: 'p', run, evaluate })
    expect(r.answer).toBe('good')
  })

  it('passes round and signal to run and the correction args to buildCorrection', async () => {
    const ctrl = new AbortController()
    const ctxs: unknown[] = []
    const args: unknown[] = []
    await correctionLoop({
      prompt: 'p', signal: ctrl.signal, evaluate,
      run: async (_p, ctx) => {
        ctxs.push(ctx)
        return ctx.round === 1 ? 'x' : 'good'
      },
      buildCorrection: (a) => {
        args.push(a)
        return 'fix'
      }
    })
    expect(ctxs).toEqual([{ round: 1, signal: ctrl.signal }, { round: 2, signal: ctrl.signal }])
    expect(args).toEqual([{ answer: 'x', findings: ['bad: x'], round: 1, truncated: false }])
  })

  it('returns reason error when run throws, keeping earlier rounds', async () => {
    const boom = new Error('net')
    let n = 0
    const r = await correctionLoop({ prompt: 'p', evaluate, run: async () => {
      if (++n === 2) throw boom
      return 'x'
    } })
    expect(r).toMatchObject({ ok: false, reason: 'error', error: boom, answer: 'x' })
    expect(r.rounds).toHaveLength(1)
  })

  it('returns reason error when evaluate or onRound throws', async () => {
    const boom = new Error('check')
    const a = await correctionLoop({ prompt: 'p', run: async () => 'x', evaluate: () => {
      throw boom
    } })
    expect(a).toMatchObject({ reason: 'error', error: boom, rounds: [] })
    const b = await correctionLoop({ prompt: 'p', run: async () => 'good', evaluate, onRound: () => {
      throw boom
    } })
    expect(b).toMatchObject({ reason: 'error', error: boom })
  })

  it('is aborted before the first round without calling run', async () => {
    const ctrl = new AbortController()
    ctrl.abort()
    let calls = 0
    const r = await correctionLoop({ prompt: 'p', signal: ctrl.signal, evaluate, run: async () => {
      calls++
      return 'good'
    } })
    expect(r).toMatchObject({ ok: false, reason: 'aborted', rounds: [], answer: '' })
    expect(calls).toBe(0)
  })

  it('is aborted during a round, whether run resolves or rejects', async () => {
    for (const reject of [false, true]) {
      const ctrl = new AbortController()
      const r = await correctionLoop({
        prompt: 'p', signal: ctrl.signal, evaluate,
        run: async () => {
          ctrl.abort()
          if (reject) throw new Error('aborted')
          return 'good'
        }
      })
      expect(r).toMatchObject({ ok: false, reason: 'aborted', rounds: [] })
    }
  })

  it('is aborted between rounds, keeping finished rounds', async () => {
    const ctrl = new AbortController()
    const r = await correctionLoop({ prompt: 'p', signal: ctrl.signal, evaluate, run: async () => 'x', onRound: () => ctrl.abort() })
    expect(r.reason).toBe('aborted')
    expect(r.rounds).toHaveLength(1)
  })

  it('rejects an invalid maxRounds with a RangeError', async () => {
    for (const maxRounds of [0, -1, 1.5, Number.NaN, Infinity]) {
      await expect(correctionLoop({ prompt: 'p', run: async () => 'x', evaluate, maxRounds })).rejects.toBeInstanceOf(RangeError)
    }
  })

  it('never runs more than maxRounds rounds', async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ min: 1, max: 8 }), fc.integer({ min: 0, max: 10 }), async (maxRounds, validAt) => {
      let calls = 0
      const r = await correctionLoop({
        prompt: 'p', maxRounds, evaluate,
        run: async () => (++calls === validAt ? 'good' : 'bad')
      })
      expect(r.rounds.length).toBeLessThanOrEqual(maxRounds)
      expect(calls).toBe(r.rounds.length)
      expect(r.ok).toBe(validAt >= 1 && validAt <= maxRounds)
    }), { seed: 20240607, numRuns: 50 })
  })
})

describe('defaultCorrection', () => {
  it('words strings and objects, and falls back to the intro', () => {
    expect(defaultCorrection({ truncated: false, findings: ['a', { path: 'x.y', text: 'b' }, { message: 'c' }, 7] }))
      .toBe(`${CORRECTION_TEXTS.en.intro}\n\n- a\n- \`x.y\`: b\n- c\n- 7`)
    expect(defaultCorrection({ truncated: false, findings: [] })).toBe(CORRECTION_TEXTS.en.intro)
    expect(defaultCorrection({ truncated: true, findings: ['a'] })).toBe(CORRECTION_TEXTS.en.truncated)
  })
})

describe('correctionLoop join', () => {
  const partial = (answer: string) => answer.endsWith('}')
    ? { ok: true, result: JSON.parse(answer), findings: [] as string[] }
    : { ok: false, truncated: true, findings: ['cut off'] }

  it('joins plainly by default', async () => {
    const { run } = scripted(['{"a":', '1}'])
    const r = await correctionLoop({ prompt: 'p', run, evaluate: partial })
    expect(r).toMatchObject({ ok: true, answer: '{"a":1}', result: { a: 1 } })
  })

  it('uses a custom join with stripFences for a fenced continuation', async () => {
    const { run } = scripted(['{"a":', '```json\n1}\n```'])
    const plain = await correctionLoop({ prompt: 'p', run: scripted(['{"a":', '```json\n1}\n```']).run, evaluate: partial, maxRounds: 2 })
    expect(plain.reason).toBe('maxRounds')
    const calls: string[][] = []
    const r = await correctionLoop({
      prompt: 'p', run, evaluate: partial,
      join: (a, p) => {
        calls.push([a, p])
        return a + stripFences(p)
      }
    })
    expect(r).toMatchObject({ ok: true, answer: '{"a":1}', reason: 'valid' })
    expect(calls).toEqual([['{"a":', '```json\n1}\n```']])
    expect(r.rounds[1]?.answer).toBe('```json\n1}\n```')
  })

  it('is not used for a replacement answer', async () => {
    let used = 0
    const { run } = scripted(['bad', 'good'])
    const r = await correctionLoop({ prompt: 'p', run, evaluate, join: (a, p) => {
      used++
      return a + p
    }
    })
    expect(r.ok).toBe(true)
    expect(used).toBe(0)
  })

  it('returns reason error when join throws', async () => {
    const boom = new Error('join failed')
    const { run } = scripted(['{"a":', '1}'])
    const r = await correctionLoop({ prompt: 'p', run, evaluate: partial, join: () => {
      throw boom
    }
    })
    expect(r).toMatchObject({ ok: false, reason: 'error', error: boom })
    expect(r.rounds).toHaveLength(1)
  })
})

describe('stripFences', () => {
  it('strips a leading fence line and a trailing fence line only', () => {
    expect(stripFences('```json\n{"a":1}\n```')).toBe('{"a":1}')
    expect(stripFences('```\n{"a":1}\n```')).toBe('{"a":1}')
    expect(stripFences('```json\n{"a":1')).toBe('{"a":1')
    expect(stripFences('1}\n```')).toBe('1}')
    expect(stripFences('  x  \n')).toBe('  x  \n')
    expect(stripFences('plain')).toBe('plain')
  })
})
