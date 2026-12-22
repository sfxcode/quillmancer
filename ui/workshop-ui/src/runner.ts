// Small helpers shared by `runPrompt` and `runRevision`.
import { stripFences } from '@sfxcode/quillmancer-prompt-kit'
import { joinContinuation } from '@sfxcode/quillmancer-story-format'
import type { PromptRunner } from './prompt'

// The loop itself is one conversation; each run starts fresh. A runner that keeps a conversation and has a `reset` function
// is reset before the first round, unless `keepConversation` is true.
export function resetRunner(runner: PromptRunner, keepConversation?: boolean): void {
  if (keepConversation) return
  const reset = (runner as { reset?: unknown }).reset
  if (typeof reset === 'function') (reset as () => unknown).call(runner)
}

// Joins a cut-off answer and its continuation: a continuation that re-opens a code fence or repeats the overlap still
// joins into one piece of JSON.
export function joinAnswer(answer: string, part: string): string {
  const head = /^\s*```/.test(answer) ? stripFences(answer) : answer
  return joinContinuation(head, stripFences(part))
}
