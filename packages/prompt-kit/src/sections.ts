// Assembling a prompt from sections: empty parts drop out, so a builder can push optional parts without checks.

export type Part = string | false | null | undefined

// The parts that have text, separated by one blank line
export function joinBlocks(parts: readonly Part[]): string {
  return parts.filter((p): p is string => typeof p === 'string' && p.trim() !== '').join('\n\n')
}

// A Markdown list, one item per line; empty items drop out
export function bullets(items: readonly Part[]): string {
  return items.filter((i): i is string => typeof i === 'string' && i.trim() !== '').map(i => `- ${i}`).join('\n')
}

// A heading with its body (lines joined by line breaks); empty when the body is empty
export function section(heading: string, body: string | readonly Part[], level = 2): string {
  const text = typeof body === 'string' ? body : body.filter((l): l is string => typeof l === 'string' && l.trim() !== '').join('\n')
  return text.trim() ? `${'#'.repeat(level)} ${heading}\n${text}` : ''
}
