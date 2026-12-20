// Renders a story draft, or a chat AI's answer with prose around the JSON, to a Markdown book. Not shipped.
//
//   pnpm exec jiti pocs/manuscript/scripts/render.ts <answer.txt|draft.json> <out-dir> [--title "Name"] [--no-gaps]
//
// Writes <out-dir>/book.md (everything) and <out-dir>/chapters/NN-<id>.md (one file per chapter; each session is one),
// replacing what was there, and prints the warnings.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readDraft } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { renderBook } from '../src/index'

const args = process.argv.slice(2)
const [input, outDir] = args
if (!input || !outDir) {
  console.error('usage: render.ts <answer.txt|draft.json> <out-dir> [--title <name>] [--no-gaps]')
  process.exit(1)
}

const read = readDraft(readFileSync(input, 'utf8'))
if (!read.data || !Array.isArray(read.data.entries)) {
  console.error(`${input}: no readable draft${read.truncated ? ' (the answer is cut off)' : ''}`)
  for (const finding of read.findings) {
    console.error(`  ${finding.level}: ${finding.code} ${finding.path ?? ''}`)
  }
  process.exit(1)
}

const titleAt = args.indexOf('--title')
const book = renderBook({ encounters: [], sessions: [], ...read.data } as unknown as StoryDraft, {
  title: titleAt >= 0 ? args[titleAt + 1] : undefined,
  gaps: !args.includes('--no-gaps')
})

rmSync(join(outDir, 'chapters'), { recursive: true, force: true })
mkdirSync(join(outDir, 'chapters'), { recursive: true })
writeFileSync(join(outDir, 'book.md'), book.markdown)
book.chapters.forEach((chapter, i) => {
  writeFileSync(join(outDir, 'chapters', `${String(i + 1).padStart(2, '0')}-${chapter.id}.md`), chapter.markdown)
})
console.log(`${book.chapters.length} chapters -> ${outDir}`)
for (const warning of book.warnings) {
  console.warn(`warning: ${warning}`)
}
