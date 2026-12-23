// The answer of an external AI taken back into a field (level 2 of the AI prompts). Pure and system-neutral.
// Chat KIs answer in light Markdown; editor fields take HTML, plain-text fields take text.

export type AnswerMode = 'replace' | 'append'

/**
 * A replacement for the built-in light Markdown handling of `markdownToHtml`: gets the cleaned answer (see `cleanAnswer`)
 * and returns HTML. Must be synchronous and must sanitise: its HTML is used as is. Lets a consumer plug in a full
 * Markdown parser while this package stays dependency free.
 */
export type HtmlRenderer = (markdown: string) => string

/** The same for `markdownToText`: gets the cleaned answer and returns plain text (no HTML). */
export type TextRenderer = (markdown: string) => string

/** Options of `markdownToHtml`. */
export interface MarkdownHtmlOptions {
  /** Used instead of the built-in light implementation. It is not called for an empty answer. */
  render?: HtmlRenderer
}

/** Options of `markdownToText`. */
export interface MarkdownTextOptions {
  /** Used instead of the built-in light implementation. It is not called for an empty answer. */
  renderText?: TextRenderer
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Normalised answer text: line endings, a surrounding code fence, HTML turned into plain text (KIs rarely answer in
// HTML; taking it as text keeps foreign markup out of the editor), entities of that HTML decoded, outer blank lines.
export function cleanAnswer(answer: string): string {
  let text = answer.replace(/\r\n?/g, '\n').trim()
  const fence = /^```[\w-]*\n([\s\S]*?)\n?```$/.exec(text)
  if (fence) text = fence[1]!.trim()
  if (/<\/?(?:p|br|div|h[1-6]|ul|ol|li|strong|em|[bi]|blockquote|span)\b[^>]*>/i.test(text)) {
    text = text
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li\b[^>]*>/gi, '- ')
      .replace(/<\/(?:p|div|h[1-6]|ul|ol|blockquote)>/gi, '\n\n')
      .replace(/<\/li>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
  return text
}

// Inline Markdown of one escaped line: **bold**, __bold__, *italics*, _italics_, `code` (as plain text), [text](url)
// (as its text: no links from an AI into the application).
function inlineToHtml(line: string): string {
  return escapeHtml(line)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, a, b) => `<strong>${a ?? b}</strong>`)
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*\B/g, '$1<em>$2</em>')
    .replace(/(^|\W)_(?!\s)(.+?)_\b/g, '$1<em>$2</em>')
}

const LIST_ITEM = /^\s*(?:[-*+•]|\d+[.)])\s+/
const NUMBERED_ITEM = /^\s*\d+[.)]\s+/
const HEADING = /^\s*#{1,6}\s+/
const QUOTE = /^\s*>\s?/

// Light Markdown to editor HTML: paragraphs (blank lines), single line breaks as <br>, headings as <h3>, bullet and
// numbered lists, quotes, inline marks. Everything else is escaped text. `options.render` replaces this implementation;
// a renderer's HTML is taken as is, so it must produce safe HTML.
export function markdownToHtml(markdown: string, options: MarkdownHtmlOptions = {}): string {
  const text = cleanAnswer(markdown)
  if (!text) return ''
  if (options.render) return options.render(text)
  return text.split(/\n[ \t]*\n\s*/).map((block) => {
    const lines = block.split('\n').filter(l => l.trim())
    if (lines.length === 1 && HEADING.test(lines[0]!)) return `<h3>${inlineToHtml(lines[0]!.replace(HEADING, '').replace(/\s*#+\s*$/, ''))}</h3>`
    if (lines.every(l => LIST_ITEM.test(l))) {
      const tag = lines.every(l => NUMBERED_ITEM.test(l)) ? 'ol' : 'ul'
      return `<${tag}>${lines.map(l => `<li><p>${inlineToHtml(l.replace(LIST_ITEM, ''))}</p></li>`).join('')}</${tag}>`
    }
    if (lines.every(l => QUOTE.test(l))) return `<blockquote><p>${lines.map(l => inlineToHtml(l.replace(QUOTE, ''))).join('<br>')}</p></blockquote>`
    return `<p>${lines.map(l => inlineToHtml(l.replace(HEADING, '').trim())).join('<br>')}</p>`
  }).join('')
}

// Light Markdown to plain text for text fields: marks and heading signs removed, list markers kept as "- ",
// paragraphs kept. `options.renderText` replaces this implementation.
export function markdownToText(markdown: string, options: MarkdownTextOptions = {}): string {
  const cleaned = cleanAnswer(markdown)
  if (!cleaned) return ''
  if (options.renderText) return options.renderText(cleaned)
  return cleaned.split('\n').map(line => line
    .replace(HEADING, '')
    .replace(QUOTE, '')
    .replace(/^\s*[*+•]\s+/, '- ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, a, b) => a ?? b)
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*\B/g, '$1$2')
    .replace(/(^|\W)_(?!\s)(.+?)_\b/g, '$1$2')
    .trimEnd()
  ).join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

// Text, or a medium (an image) that would be lost if the field were replaced
function htmlHasText(html: string): boolean {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;|\u00A0/g, ' ').trim().length > 0 || /<(?:img|video|audio|iframe|svg)\b/i.test(html)
}

// The new HTML of an editor field: the answer replaces the old text or follows it.
export function htmlWithAnswer(existing: string | null | undefined, answerHtml: string, mode: AnswerMode): string {
  if (mode === 'replace' || !existing || !htmlHasText(existing)) return answerHtml
  return `${existing}${answerHtml}`
}

// The new text of a plain-text field: the answer replaces the old text or follows it after a blank line.
export function textWithAnswer(existing: string | null | undefined, answerText: string, mode: AnswerMode): string {
  if (mode === 'replace' || !existing?.trim()) return answerText
  return `${existing.trimEnd()}\n\n${answerText}`
}
