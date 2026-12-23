// Running the prompt through an injected AI: the correction loop of the prompt kit with the workshop's own check as the
// verdict, so a wrong answer is sent back with its findings until it is a valid story. Pure; no timers, no globals.
import type { CorrectionLoopResult, CorrectionRound } from '@sfxcode/quillmancer-prompt-kit'
import { correctionLoop, defaultCorrection } from '@sfxcode/quillmancer-prompt-kit'
import type { Locale, StoryDraft, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { readWorkshopAnswer } from './answer'
import type { PromptRunner } from './prompt'
import { joinAnswer, resetRunner } from './runner'

// One thing to correct: an error of the format or of a ruleset, or a name the catalogue does not know
export interface RunFinding {
  path: string
  text: string
}

export type RunRound = CorrectionRound<RunFinding> & { ok: boolean }

export interface RunPromptOptions {
  prompt: string
  runner: PromptRunner
  rulesets: readonly WorkshopRuleset[]
  locale?: Locale
  // The most AI calls, default 3
  maxRounds?: number
  signal?: AbortSignal
  // Keep the runner's earlier conversation. By default a runner with a `reset` function is reset before the first round:
  // the loop itself is one conversation, each run starts fresh
  keepConversation?: boolean
  // After each round has been checked, e.g. to show progress
  onRound?: (round: RunRound) => void
  // The answer text of the running round so far, for a runner that streams (it receives `ctx.onPartial` only when this is set;
  // a runner that does not stream never calls it). Each call holds the whole text of that round's reply, not only the new part.
  onPartial?: (textSoFar: string, info: { round: number }) => void
}

export interface RunPromptResult {
  ok: boolean
  // The checked story when `ok`
  draft?: StoryDraft
  // The answer last checked: hand it to the same check as a pasted answer
  answer: string
  rounds: CorrectionRound<RunFinding>[]
  reason: CorrectionLoopResult<StoryDraft, RunFinding>['reason']
  error?: unknown
}

export async function runPrompt(options: RunPromptOptions): Promise<RunPromptResult> {
  const { rulesets, locale = 'en' } = options
  const failed = resetRunner(options.runner, options.keepConversation)
  if (failed) return { ok: false, answer: '', rounds: [], reason: 'error', error: failed.error }
  const loop = await correctionLoop<StoryDraft, RunFinding>({
    prompt: options.prompt,
    run: (prompt, ctx) => {
      const { onPartial } = options
      return options.runner(prompt, onPartial ? { ...ctx, onPartial: text => onPartial(text, { round: ctx.round }) } : ctx)
    },
    evaluate: (answer) => {
      const read = readWorkshopAnswer(answer, rulesets, locale)
      const findings: RunFinding[] = [
        ...read.lines.filter(l => l.level === 'error').map(l => ({ path: l.path, text: l.text })),
        ...read.names.map(n => ({ path: n.path, text: `${n.input} (${n.label})` }))
      ]
      return read.draft ? { ok: true, result: read.draft, findings } : { ok: false, findings, truncated: read.truncated }
    },
    // The same wording as the manual correction request (with the catalogue's candidates), in the locale
    buildCorrection: ({ answer, findings, truncated }) =>
      readWorkshopAnswer(answer, rulesets, locale).correction || defaultCorrection({ findings, truncated }),
    join: joinAnswer,
    maxRounds: options.maxRounds,
    signal: options.signal,
    onRound: options.onRound
  })
  return { ok: loop.ok, ...(loop.result ? { draft: loop.result } : {}), answer: loop.answer, rounds: loop.rounds, reason: loop.reason, ...(loop.reason === 'error' ? { error: loop.error } : {}) }
}
