// Exports a story draft, or a chat AI's answer with prose around the JSON, as an Obsidian vault. Not shipped. No network.
//
//   pnpm exec jiti pocs/manuscript/scripts/export-vault.ts <answer.txt|draft.json> <out-dir> [--force] [--no-index] [--no-frontmatter]
//
// Writes one note per entry, encounter and session below <out-dir>. Refuses to write outside it, and to overwrite an
// existing file unless --force; nothing is written when any file would be refused.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { readDraft } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { draftToVault, isSafeRelativePath } from '../src/index'

const args = process.argv.slice(2)
const [input, outDir] = args.filter(a => !a.startsWith('--'))
if (!input || !outDir) {
  console.error('usage: export-vault.ts <answer.txt|draft.json> <out-dir> [--force] [--no-index] [--no-frontmatter]')
  process.exit(1)
}

const read = readDraft(readFileSync(input, 'utf8'))
if (!read.data || !Array.isArray(read.data.entries)) {
  console.error(`${input}: no readable draft${read.truncated ? ' (the answer is cut off)' : ''}`)
  process.exit(1)
}

const vault = draftToVault({ encounters: [], sessions: [], ...read.data } as unknown as StoryDraft, {
  includeIndex: !args.includes('--no-index'),
  frontmatter: !args.includes('--no-frontmatter')
})

const root = resolve(outDir)
const targets = vault.files.map((file) => {
  const full = isSafeRelativePath(file.path) ? join(root, file.path) : null
  return { file, full: full?.startsWith(root + sep) ? full : null }
})
const outside = targets.filter(t => !t.full)
if (outside.length) {
  console.error(`refusing to write outside ${outDir}: ${outside.map(t => t.file.path).join(', ')}`)
  process.exit(1)
}
const existing = targets.filter(t => existsSync(t.full!))
if (existing.length && !args.includes('--force')) {
  console.error(`${existing.length} file(s) already exist (use --force to overwrite), nothing written:`)
  existing.slice(0, 10).forEach(t => console.error(`  ${t.file.path}`))
  process.exit(1)
}
for (const { file, full } of targets) {
  mkdirSync(dirname(full!), { recursive: true })
  writeFileSync(full!, file.content)
}
console.log(`${targets.length} notes -> ${outDir}`)
for (const f of vault.findings) {
  console.warn(`${f.level}: ${f.code} ${f.path}: ${f.text}`)
}
