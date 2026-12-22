// The correction loop: send a prompt, check the answer, and send what is wrong back until the answer is valid. Pure and
// provider-agnostic: the model call and the checker are injected, there are no timers and no globals.
import type { CorrectionError } from './correction'
import { correctionPrompt } from './correction'
import { CORRECTION_TEXTS } from './locales'

/** One finished round: the prompt sent, the answer received (for a continuation only the new part) and the verdict. */
export interface CorrectionRound<TFinding> {
  /** 1-based */
  round: number
  prompt: string
  answer: string
  /** Findings for the whole answer after this round */
  findings: TFinding[]
  truncated: boolean
}

export interface CorrectionLoopEvaluation<TResult, TFinding> {
  ok: boolean
  result?: TResult
  findings: TFinding[]
  /** The answer was cut off; the next round asks the model to continue */
  truncated?: boolean
}

export interface CorrectionLoopOptions<TResult, TFinding> {
  /** The first prompt */
  prompt: string
  /** The injected model call. The loop is meant for a conversation: later prompts refer to the previous answer. */
  run: (prompt: string, ctx: { round: number, signal?: AbortSignal }) => Promise<string>
  /** The injected checker. Gets the whole answer (all parts joined after a continuation). */
  evaluate: (answer: string) => CorrectionLoopEvaluation<TResult, TFinding>
  /** Words the next prompt. Default: `defaultCorrection` (the English `correctionPrompt` / continue wording). */
  buildCorrection?: (args: { answer: string, findings: TFinding[], round: number, truncated: boolean }) => string
  /** Integer >= 1, default 3: the most model calls the loop makes */
  maxRounds?: number
  signal?: AbortSignal
  /** Called after each round has been checked, e.g. to show progress */
  onRound?: (info: CorrectionRound<TFinding> & { ok: boolean }) => void
}

export interface CorrectionLoopResult<TResult, TFinding> {
  ok: boolean
  result?: TResult
  /** The answer last evaluated: the latest answer, or all parts joined after a continuation. '' when no round finished. */
  answer: string
  rounds: CorrectionRound<TFinding>[]
  reason: 'valid' | 'maxRounds' | 'aborted' | 'error'
  /** The thrown value when `reason` is `'error'` */
  error?: unknown
}

const asError = (finding: unknown): CorrectionError => {
  if (typeof finding === 'string') return { path: '', text: finding }
  if (finding && typeof finding === 'object') {
    const f = finding as { path?: unknown, text?: unknown, message?: unknown }
    const text = typeof f.text === 'string' ? f.text : typeof f.message === 'string' ? f.message : undefined
    if (text !== undefined) return { path: typeof f.path === 'string' ? f.path : '', text }
  }
  return { path: '', text: String(finding) }
}

/**
 * Default wording: the continue request for a cut-off answer, otherwise `correctionPrompt` over the findings. Findings
 * may be strings or objects with `text` (or `message`) and an optional `path`; anything else is stringified. Inject
 * `buildCorrection` for another language or richer findings.
 */
export function defaultCorrection(args: { findings: readonly unknown[], truncated: boolean }): string {
  const prompt = correctionPrompt({ truncated: args.truncated, errors: args.findings.map(asError) })
  return prompt || CORRECTION_TEXTS.en.intro
}

/**
 * Drives an AI answer to a valid result. Round 1 sends `prompt`; each later round sends the correction. Stops as soon as
 * `evaluate` is ok. When the checker reports `truncated`, the next prompt asks the model to continue, and the new part
 * is appended to the answer before the next check; otherwise the new answer replaces the old one.
 * Never throws for `run`, `evaluate`, `buildCorrection` or `onRound` errors (reason `'error'`, rounds so far kept);
 * an aborted signal gives reason `'aborted'`. Never makes more than `maxRounds` model calls.
 */
export async function correctionLoop<TResult, TFinding = unknown>(
  options: CorrectionLoopOptions<TResult, TFinding>
): Promise<CorrectionLoopResult<TResult, TFinding>> {
  const { run, evaluate, signal, onRound } = options
  const maxRounds = options.maxRounds ?? 3
  if (!Number.isInteger(maxRounds) || maxRounds < 1) throw new RangeError(`maxRounds must be an integer >= 1, got ${String(maxRounds)}`)
  const buildCorrection = options.buildCorrection ?? defaultCorrection
  const rounds: CorrectionRound<TFinding>[] = []
  let answer = ''
  let prompt = options.prompt
  let wasTruncated = false
  const done = (reason: CorrectionLoopResult<TResult, TFinding>['reason'], extra: Partial<CorrectionLoopResult<TResult, TFinding>> = {}) =>
    ({ ok: reason === 'valid', answer, rounds, reason, ...extra }) as CorrectionLoopResult<TResult, TFinding>

  for (let round = 1; round <= maxRounds; round++) {
    if (signal?.aborted) return done('aborted')
    try {
      const part = await run(prompt, { round, signal })
      if (signal?.aborted) return done('aborted')
      answer = wasTruncated ? answer + part : part
      const verdict = evaluate(answer)
      const truncated = !verdict.ok && verdict.truncated === true
      const entry: CorrectionRound<TFinding> = { round, prompt, answer: part, findings: verdict.findings, truncated }
      wasTruncated = truncated
      rounds.push(entry)
      onRound?.({ ...entry, ok: verdict.ok })
      if (verdict.ok) return done('valid', { result: verdict.result })
      if (round < maxRounds) prompt = buildCorrection({ answer, findings: verdict.findings, round, truncated })
    } catch (error) {
      return signal?.aborted ? done('aborted') : done('error', { error })
    }
  }
  return done('maxRounds')
}
