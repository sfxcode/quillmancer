// Story texts are plain text or light Markdown (paragraphs, lists, bold, italics) with `@[type:key]` mentions.
// Foundry journal pages hold HTML, and a link is `@UUID[JournalEntry.<id>]{label}`.

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Resolves a ref to a Foundry link, or to a plain label when the ref points to nothing that is exported
export type MentionResolver = (ref: string) => string | undefined

const MENTION = /@\[([^\]]+)\]/g

function inline(escaped: string, resolve: MentionResolver): string {
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
    .replace(MENTION, (_whole, ref: string) => resolve(ref.trim()) ?? escapeHtml(ref.trim()))
}

export function toHtml(text: unknown, resolve: MentionResolver): string {
  if (typeof text !== 'string' || !text.trim()) {
    return ''
  }
  const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/)
  const out: string[] = []
  for (const block of blocks) {
    const lines = block.split('\n').map(line => line.trimEnd()).filter(line => line.trim())
    if (!lines.length) {
      continue
    }
    if (lines.every(line => /^\s*[-*] /.test(line))) {
      const items = lines.map(line => `<li>${inline(escapeHtml(line.replace(/^\s*[-*] /, '')), resolve)}</li>`)
      out.push(`<ul>${items.join('')}</ul>`)
      continue
    }
    const heading = lines.length === 1 ? /^(#{1,3}) (.+)$/.exec(lines[0]!) : null
    if (heading) {
      const level = heading[1]!.length + 1
      out.push(`<h${level}>${inline(escapeHtml(heading[2]!), resolve)}</h${level}>`)
      continue
    }
    out.push(`<p>${lines.map(line => inline(escapeHtml(line), resolve)).join('<br>')}</p>`)
  }
  return out.join('')
}

// The name part of a ref nobody exports (`creature:Ghoul` -> `Ghoul`)
export function refLabel(ref: string): string {
  const i = ref.indexOf(':')
  return i >= 0 ? ref.slice(i + 1) : ref
}
