// Text of an edition in reading order. pdftotext -layout keeps the columns side by side; each page is cut at its
// gutter (the position near the middle where most lines are blank) and read left column, then right column.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

export function layoutText(pdf: string): string {
  const out = pdf.replace(/\.pdf$/, '.layout.txt')
  if (!existsSync(out)) execFileSync('pdftotext', ['-layout', pdf, out])
  return readFileSync(out, 'utf8')
}

const blankAt = (line: string, p: number) => line.slice(p - 1, p + 2).trim() === ''

export function gutterOf(lines: readonly string[]): number | undefined {
  const width = Math.max(0, ...lines.map(l => l.length))
  if (width < 60) return undefined
  let best = -1
  let gutter: number | undefined
  for (let p = Math.floor(width * 0.35); p < Math.floor(width * 0.65); p++) {
    const n = lines.filter(l => l.trim() && blankAt(l, p)).length
    if (n > best) {
      best = n
      gutter = p
    }
  }
  return gutter
}

// One page as its lines in reading order
export function pageLines(page: string): string[] {
  const lines = page.split('\n')
  const gutter = gutterOf(lines)
  if (gutter === undefined) return lines.map(l => l.trim())
  return [...lines.map(l => l.slice(0, gutter).trim()), ...lines.map(l => l.slice(gutter).trim())]
}

export const readingOrder = (text: string): string[] => text.split('\f').flatMap(pageLines)
