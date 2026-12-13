// Small text helpers every prompt builder needs: a file-name slug, a context line cut at a word, the size of a prompt.

export interface SlugOptions {
  // Returned when nothing usable is left (default 'prompt')
  fallback?: string
  // Applied after lower-casing and before accents are dropped, e.g. a language's own transliteration
  replacements?: Readonly<Record<string, string>>
}

// Lower case, the replacements, accents dropped (NFKD), every run of other characters as one dash, no outer dashes
export function slugify(text: string, options: SlugOptions = {}): string {
  let slug = text.toLowerCase()
  for (const [from, to] of Object.entries(options.replacements ?? {})) slug = slug.split(from).join(to)
  slug = slug.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return slug || (options.fallback ?? 'prompt')
}

// One line of context: whitespace collapsed, cut at the last space before `max` (but not before minRatio × max),
// with " …" when cut
export function shortenAtWord(text: string, max: number, minRatio = 0.6): string {
  const line = text.replace(/\s*\n\s*/g, ' ').trim()
  if (line.length <= max) return line
  const cut = line.slice(0, max)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max * minRatio)).trimEnd()} …`
}

export interface PromptSize {
  characters: number
  words: number
}

export function promptSize(prompt: string): PromptSize {
  return { characters: prompt.length, words: prompt.split(/\s+/).filter(Boolean).length }
}
