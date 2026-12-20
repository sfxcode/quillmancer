// The core of the prompt evaluation: send a prompt to a model, read the answer the way the workshop does, send the
// correction request when the answer is not usable, and count what it took. A provider is any function that continues a
// conversation, so the core runs on a fake in tests and on a real model in `run.ts`. Pure apart from the provider.
import { readWorkshopAnswer } from '../../ui/workshop-ui/src/answer.ts'
import type { Locale, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'

export interface Message { role: 'user' | 'assistant', content: string }
export interface Reply { text: string, inputTokens?: number, outputTokens?: number }
export interface Provider { name: string, send: (messages: Message[]) => Promise<Reply> }

export interface EvalCase {
  id: string
  // What is compared: e.g. `default` and `english-format`
  variant: string
  prompt: string
  rulesets: readonly WorkshopRuleset[]
  locale: Locale
}

export interface CaseResult {
  id: string
  variant: string
  locale: Locale
  // How often the model was asked (1 = the first answer was usable)
  rounds: number
  passed: boolean
  passedFirstTry: boolean
  // The first answer: errors and hints the checks found, and whether it was cut off
  firstErrors: number
  firstHints: number
  firstTruncated: boolean
  // The paths of the first answer's errors, to see what goes wrong most
  firstErrorPaths: string[]
  promptChars: number
  inputTokens: number
  outputTokens: number
  ms: number
  failure?: string
}

export async function runCase(provider: Provider, item: EvalCase, options: { maxRounds?: number, now?: () => number } = {}): Promise<CaseResult> {
  const maxRounds = options.maxRounds ?? 3
  const now = options.now ?? Date.now
  const started = now()
  const messages: Message[] = [{ role: 'user', content: item.prompt }]
  const result: CaseResult = {
    id: item.id, variant: item.variant, locale: item.locale, rounds: 0, passed: false, passedFirstTry: false,
    firstErrors: 0, firstHints: 0, firstTruncated: false, firstErrorPaths: [], promptChars: item.prompt.length,
    inputTokens: 0, outputTokens: 0, ms: 0
  }
  // A cut-off answer is continued: the next reply is appended to it before the whole is read
  let text = ''
  try {
    for (let round = 1; round <= maxRounds; round++) {
      const reply = await provider.send(messages)
      result.rounds = round
      result.inputTokens += reply.inputTokens ?? 0
      result.outputTokens += reply.outputTokens ?? 0
      const previous = messages.at(-1)
      const continuing = round > 1 && result.firstTruncated && previous?.role === 'user' && text !== ''
      text = continuing ? text + reply.text : reply.text
      const answer = readWorkshopAnswer(text, item.rulesets, item.locale)
      if (round === 1) {
        result.firstErrors = answer.errors
        result.firstHints = answer.hints
        result.firstTruncated = answer.truncated
        result.firstErrorPaths = answer.lines.filter(l => l.level === 'error').map(l => l.path)
      }
      if (answer.draft) {
        result.passed = true
        result.passedFirstTry = round === 1
        break
      }
      if (!answer.correction) break
      messages.push({ role: 'assistant', content: reply.text }, { role: 'user', content: answer.correction })
    }
  } catch (error) {
    result.failure = error instanceof Error ? error.message : String(error)
  }
  result.ms = now() - started
  return result
}

export interface Summary {
  variant: string
  locale: string
  runs: number
  firstTry: number
  passed: number
  meanRounds: number
  meanFirstErrors: number
  meanOutputTokens: number
  failures: number
  topErrorPaths: Array<[string, number]>
}

const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0
// `entries[3].fields.x` and `entries[7].fields.x` are the same kind of error
const shape = (path: string) => path.replace(/\[\d+\]/g, '[]')

export function summarize(results: readonly CaseResult[]): Summary[] {
  const groups = new Map<string, CaseResult[]>()
  for (const r of results) groups.set(`${r.variant}\u0000${r.locale}`, [...groups.get(`${r.variant}\u0000${r.locale}`) ?? [], r])
  return [...groups.values()].map((list) => {
    const paths = new Map<string, number>()
    for (const r of list) for (const p of r.firstErrorPaths) paths.set(shape(p), (paths.get(shape(p)) ?? 0) + 1)
    return {
      variant: list[0]!.variant,
      locale: list[0]!.locale,
      runs: list.length,
      firstTry: list.filter(r => r.passedFirstTry).length,
      passed: list.filter(r => r.passed).length,
      meanRounds: mean(list.map(r => r.rounds)),
      meanFirstErrors: mean(list.map(r => r.firstErrors)),
      meanOutputTokens: mean(list.map(r => r.outputTokens)),
      failures: list.filter(r => r.failure).length,
      topErrorPaths: [...paths.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    }
  }).sort((a, b) => a.locale.localeCompare(b.locale) || a.variant.localeCompare(b.variant))
}

export function summaryTable(summaries: readonly Summary[]): string {
  const pct = (n: number, of: number) => of ? `${Math.round(100 * n / of)}% (${n}/${of})` : '-'
  const rows = summaries.map(s => `| ${s.locale} | ${s.variant} | ${s.runs} | ${pct(s.firstTry, s.runs)} | ${pct(s.passed, s.runs)} | ${s.meanRounds.toFixed(2)} | ${s.meanFirstErrors.toFixed(1)} | ${Math.round(s.meanOutputTokens)} | ${s.failures} |`)
  return ['| locale | variant | runs | first try | usable | rounds | errors (1st) | output tokens | failed calls |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |', ...rows].join('\n')
}
