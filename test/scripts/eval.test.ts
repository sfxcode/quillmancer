import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import { srdWorkshop } from '@sfxcode/quillmancer-ruleset-srd'
import { describe, expect, it } from 'vitest'
import { buildCases } from '../../scripts/eval/cases'
import { runCase, summarize, summaryTable } from '../../scripts/eval/core'
import type { EvalCase, Message, Provider } from '../../scripts/eval/core'

const answers = join(import.meta.dirname, '..', '..', 'fixtures', 'model-answers', 'claude-sonnet-5-5')
const good = readFileSync(join(answers, 'with-facts-9.txt'), 'utf8')
const bad = readFileSync(join(answers, 'with-facts-5.txt'), 'utf8')
const item: EvalCase = { id: 'srd-en', variant: 'default', prompt: 'write a campaign', rulesets: [NEUTRAL_WORKSHOP, srdWorkshop()], locale: 'en' }

// A model that replies from a list, and remembers what it was sent
function fake(replies: string[]): Provider & { sent: Message[][] } {
  const sent: Message[][] = []
  return {
    name: 'fake',
    sent,
    send: async (messages) => {
      sent.push(structuredClone(messages))
      return { text: replies[sent.length - 1] ?? '', inputTokens: 10, outputTokens: 5 }
    }
  }
}

describe('runCase', () => {
  it('counts a usable first answer', async () => {
    const result = await runCase(fake([good]), item)
    expect(result).toMatchObject({ rounds: 1, passed: true, passedFirstTry: true, firstErrors: 0, inputTokens: 10, outputTokens: 5 })
  })

  it('sends the correction request and counts the rounds', async () => {
    const model = fake([bad, good])
    const result = await runCase(model, item)
    expect(result).toMatchObject({ rounds: 2, passed: true, passedFirstTry: false })
    expect(result.firstErrors).toBeGreaterThan(0)
    expect(result.firstErrorPaths.length).toBeGreaterThan(0)
    expect(model.sent[1]!.map(m => m.role)).toEqual(['user', 'assistant', 'user'])
    expect(model.sent[1]![2]!.content.length).toBeGreaterThan(20)
  })

  it('continues a cut-off answer and reads the whole', async () => {
    const half = Math.floor(good.length / 2)
    const result = await runCase(fake([good.slice(0, half), good.slice(half)]), item)
    expect(result).toMatchObject({ rounds: 2, passed: true, passedFirstTry: false, firstTruncated: true })
  })

  it('gives up after the rounds and reports a failing provider', async () => {
    expect(await runCase(fake([bad, bad, bad, bad]), item, { maxRounds: 2 })).toMatchObject({ rounds: 2, passed: false })
    const broken: Provider = { name: 'broken', send: () => Promise.reject(new Error('API 529')) }
    expect(await runCase(broken, item)).toMatchObject({ passed: false, failure: 'API 529' })
  })
})

describe('summarize', () => {
  it('groups by locale and variant and counts', async () => {
    const results = [
      await runCase(fake([good]), item),
      await runCase(fake([bad, good]), item),
      await runCase(fake([bad, bad, bad]), { ...item, variant: 'english-format', locale: 'de' })
    ]
    const summaries = summarize(results)
    expect(summaries.map(s => [s.locale, s.variant, s.runs, s.firstTry, s.passed])).toEqual([['de', 'english-format', 1, 0, 0], ['en', 'default', 2, 1, 2]])
    expect(summaryTable(summaries)).toContain('| en | default | 2 | 50% (1/2) | 100% (2/2) |')
  })
})

describe('buildCases', () => {
  it('builds a prompt per ruleset set, locale and variant and skips a variant that changes nothing', () => {
    const cases = buildCases({ rulesets: ['neutral'], locales: ['en', 'de'], variants: ['default', 'english-format'] })
    expect(cases.map(c => `${c.id}/${c.variant}`)).toEqual(['neutral-en/default', 'neutral-de/default', 'neutral-de/english-format'])
    const [, german, english] = cases
    expect(english!.prompt).toContain('One JSON object')
    expect(german!.prompt).not.toContain('One JSON object')
    expect(english!.prompt).not.toBe(german!.prompt)
  })
})
