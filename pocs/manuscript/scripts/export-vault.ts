// Exports a story draft, or a chat AI's answer with prose around the JSON, as an Obsidian vault. Not shipped. No network.
//
//   pnpm exec jiti pocs/manuscript/scripts/export-vault.ts <answer.txt|draft.json> <out-dir> [--force] [--no-index] [--no-frontmatter]
//
// Writes one note per entry, encounter and session below <out-dir>. Refuses to write outside it, through a symbolic link
// (a folder or a file, also a dangling one) and to overwrite an existing file unless --force; nothing is written when
// any file would be refused. A write that fails halfway stops, lists the files already written and exits non-zero;
// nothing is deleted.
import { readFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { readDraft } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { checkTarget, writeFiles } from './fs-guard'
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
const checks = targets.map(t => ({ ...t, check: checkTarget(root, t.file.path) }))
const unsafe = checks.filter(t => !t.check.ok)
if (unsafe.length) {
  console.error('refusing to write, nothing written:')
  unsafe.slice(0, 10).forEach(t => console.error(`  ${t.file.path}: ${(t.check as { reason: string }).reason}`))
  process.exit(1)
}
const existing = checks.filter(t => t.check.ok && t.check.exists)
if (existing.length && !args.includes('--force')) {
  console.error(`${existing.length} file(s) already exist (use --force to overwrite), nothing written:`)
  existing.slice(0, 10).forEach(t => console.error(`  ${t.file.path}`))
  process.exit(1)
}
const report = writeFiles(root, targets.map(t => t.file), args.includes('--force'))
if (report.failed) {
  console.error(`writing ${report.failed.path} failed: ${report.failed.error}`)
  console.error(`${report.written.length} file(s) were already written (nothing was deleted):`)
  report.written.forEach(p => console.error(`  ${p}`))
  console.error(`${report.skipped.length} file(s) were not written`)
  process.exit(1)
}
console.log(`${targets.length} notes -> ${outDir}`)
for (const f of vault.findings) {
  console.warn(`${f.level}: ${f.code} ${f.path}: ${f.text}`)
}
