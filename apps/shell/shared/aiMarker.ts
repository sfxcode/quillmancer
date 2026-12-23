// The end of a broken AI answer stream. Shared by the server routes (write) and the app (read).

/** The classes of an AI route error, as `kind` in a JSON error body and inside the stream marker. */
export const AI_ERROR_KINDS = ['auth', 'credit', 'rate', 'server', 'other', 'bad-request', 'too-large', 'unconfigured', 'unreachable'] as const

export type AiErrorKind = typeof AI_ERROR_KINDS[number]

/** Matches the marker at the very end of a text: a newline, then `⟦ai-error:<kind>⟧` */
export const AI_ERROR_MARKER_RE = /\n⟦ai-error:([a-z-]+)⟧\s*$/

/** The final line the server appends when the upstream fails after the first bytes were sent. */
export function formatAiErrorMarker(kind: AiErrorKind): string {
  return `\n⟦ai-error:${kind}⟧`
}

/** The answer text without the marker and the error kind when the text ends with a marker of a known kind; undefined otherwise. */
export function parseAiErrorMarker(text: string): { text: string, kind: AiErrorKind } | undefined {
  const match = AI_ERROR_MARKER_RE.exec(text)
  if (!match) return undefined
  const kind = match[1] as AiErrorKind
  if (!AI_ERROR_KINDS.includes(kind)) return undefined
  return { text: text.slice(0, match.index), kind }
}
