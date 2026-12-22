import type { WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { ideaSkeleton, NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { blankIdea } from '../src/editor'
import { runPrompt } from '../src/runPrompt'
import type { RunRound } from '../src/runPrompt'

const rulesets: readonly WorkshopRuleset[] = [NEUTRAL_WORKSHOP]
const idea = { ...blankIdea(rulesets), id: 'idea-1', title: 'Reeds', sessions: 2 }
const valid = () => ({
  ...ideaSkeleton(idea),
  sessions: [{ number: 1, title: 'Arrival', adventure: 'adventure:main', sections: {} }, { number: 2, title: 'The Mill', adventure: 'adventure:main', sections: {} }],
  campaign: { name: 'Reeds', description: 'GM text', playerDescription: 'Player text' },
  entries: [
    { ref: 'adventure:main', type: 'adventure', name: 'Reeds', fields: {}, description: 'A marsh.' },
    { ref: 'place:mill', type: 'place', name: 'The Mill', fields: {}, description: 'Old.' }
  ]
})
const good = JSON.stringify(valid())
const broken = () => {
  const draft = valid()
  draft.entries.push({ ref: 'place:mill', type: 'place', name: 'Copy', fields: {}, description: '' })
  return JSON.stringify(draft)
}
const base = { prompt: 'write', rulesets }

describe('runPrompt', () => {
  it('is valid on the first try', async () => {
    const prompts: string[] = []
    const rounds: RunRound[] = []
    const result = await runPrompt({ ...base, runner: async (p) => {
      prompts.push(p)
      return good
    }, onRound: r => rounds.push(r) })
    expect(result).toMatchObject({ ok: true, reason: 'valid', answer: good })
    expect(result.draft?.entries).toHaveLength(2)
    expect(prompts).toEqual(['write'])
    expect(rounds).toMatchObject([{ round: 1, ok: true, truncated: false }])
  })

  it('sends a real finding back and is valid in round 2', async () => {
    const prompts: string[] = []
    const answers = [broken(), good]
    const result = await runPrompt({ ...base, runner: async (p, ctx) => {
      prompts.push(p)
      expect(ctx?.round).toBe(prompts.length)
      return answers.shift()!
    } })
    expect(result.ok).toBe(true)
    expect(result.rounds).toHaveLength(2)
    expect(result.rounds[0]!.findings.length).toBeGreaterThan(0)
    expect(prompts[1]).toContain('place:mill')
  })

  it('asks to continue after a cut-off answer', async () => {
    const answers = [good.slice(0, 80), good.slice(80)]
    const prompts: string[] = []
    const result = await runPrompt({ ...base, runner: async (p) => {
      prompts.push(p)
      return answers.shift()!
    } })
    expect(result.rounds[0]!.truncated).toBe(true)
    expect(result.ok).toBe(true)
    expect(result.answer).toBe(good)
    expect(prompts[1]).not.toBe('write')
  })

  it('stops with maxRounds', async () => {
    const result = await runPrompt({ ...base, maxRounds: 2, runner: async () => broken() })
    expect(result).toMatchObject({ ok: false, reason: 'maxRounds' })
    expect(result.draft).toBeUndefined()
    expect(result.rounds).toHaveLength(2)
  })

  it('is aborted by the signal', async () => {
    const controller = new AbortController()
    const result = await runPrompt({ ...base, signal: controller.signal, runner: async (_p, ctx) => {
      controller.abort()
      expect(ctx?.signal).toBe(controller.signal)
      return good
    } })
    expect(result).toMatchObject({ ok: false, reason: 'aborted' })
  })

  it('reports a runner that throws', async () => {
    const boom = new Error('offline')
    const result = await runPrompt({ ...base, runner: async () => {
      throw boom
    } })
    expect(result).toMatchObject({ ok: false, reason: 'error', error: boom })
  })

  it('resets the runner per run unless keepConversation, and joins a fenced continuation', async () => {
    let resets = 0
    const answers = ['```json\n' + good.slice(0, 60), '```json\n' + good.slice(60) + '\n```']
    let n = 0
    const runner = Object.assign(async () => answers[n++]!, { reset: () => void resets++ })
    const result = await runPrompt({ ...base, runner })
    expect(result.ok).toBe(true)
    await runPrompt({ ...base, runner: Object.assign(async () => good, { reset: () => void resets++ }), keepConversation: true })
    expect(resets).toBe(1)
  })

  it('returns a throwing reset as an error result', async () => {
    const runner = Object.assign(async () => good, { reset: () => {
      throw new Error('no reset')
    } })
    const result = await runPrompt({ ...base, runner })
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('error')
    expect((result.error as Error).message).toBe('no reset')
    expect(result.rounds).toEqual([])
  })
})
