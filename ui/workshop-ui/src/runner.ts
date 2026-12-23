// Small helpers shared by `runPrompt` and `runRevision`.
import { stripFences } from '@sfxcode/quillmancer-prompt-kit'
import { joinContinuation } from '@sfxcode/quillmancer-story-format'
import type { PromptRunner } from './prompt'

// The loop itself is one conversation; each run starts fresh. A runner that keeps a conversation and has a `reset` function
// is reset before the first round, unless `keepConversation` is true. A throwing `reset` is returned, not thrown.
export function resetRunner(runner: PromptRunner, keepConversation?: boolean): { error: unknown } | undefined {
  if (keepConversation) return undefined
  const reset = (runner as { reset?: unknown }).reset
  if (typeof reset !== 'function') return undefined
  try {
    const out = (reset as () => unknown).call(runner)
    // An async reset that rejects must not become an unhandled rejection
    if (out && typeof (out as Promise<unknown>).catch === 'function') (out as Promise<unknown>).catch(() => {})
  } catch (error) {
    return { error }
  }
  return undefined
}

const FENCE = /^[ \t]*```[\w-]*[ \t]*$/

// Drops prose lines before an opening fence line (a whole-line fence; a fence inside a JSON string is never a whole line)
function dropProse(part: string): string {
  const lines = part.split('\n')
  const first = lines.findIndex(l => FENCE.test(l.replace(/\r$/, '')))
  if (first <= 0) return part
  // A fence that is the last line is a closing fence of a continuation: nothing to drop
  if (!lines.slice(first + 1).some(l => l.trim())) return part
  return lines.slice(first).join('\n')
}

// Joins a cut-off answer and its continuation: a continuation that re-opens a code fence, starts with prose or repeats the
// overlap still joins into one piece of JSON. A continuation that restarts the whole answer (it parses on its own) replaces it.
export function joinAnswer(answer: string, part: string): string {
  const stripped = stripFences(dropProse(part)).trim()
  if (stripped.startsWith('{')) {
    try {
      const whole = JSON.parse(stripped) as unknown
      if (whole && typeof whole === 'object' && !Array.isArray(whole)) return stripped
    } catch { /* a continuation, not a whole answer */ }
  }
  const head = /^\s*```/.test(answer) ? stripFences(answer) : answer
  return joinContinuation(head, stripFences(dropProse(part)))
}
