// Converts a story draft or a chat AI's answer (JSON with surrounding prose is fine) to Foundry VTT source files.
// Not shipped.
//
//   pnpm exec jiti pocs/foundry/scripts/convert.ts <answer.txt|draft.json> <out-dir> [--core 13.341] [--root "Name"]
//
// Writes <out-dir>/journals/_source/*.json and <out-dir>/tables/_source/*.json (one file per document, folders
// included) and prints the warnings. Pack them with the Foundry CLI (`fvtt package pack`).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readDraft } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { convertToFoundry } from '../src/index'
import type { FoundryPack } from '../src/index'

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'doc'
}

function writePack(dir: string, pack: FoundryPack<{ _id: string, name: string }>, kind: string) {
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const write = (prefix: string, doc: { _id: string, name: string }) =>
    writeFileSync(join(dir, `${prefix}-${slug(doc.name)}-${doc._id}.json`), `${JSON.stringify(doc, null, 2)}\n`)
  pack.folders.forEach(folder => write('folder', folder))
  pack.documents.forEach(doc => write(kind, doc))
}

const args = process.argv.slice(2)
const [input, outDir] = args
if (!input || !outDir) {
  console.error('usage: convert.ts <answer.txt|draft.json> <out-dir> [--core <version>] [--root <name>]')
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

const result = convertToFoundry({ encounters: [], sessions: [], ...read.data } as unknown as StoryDraft, {
  coreVersion: flag(args, '--core'),
  rootName: flag(args, '--root')
})
writePack(join(outDir, 'journals', '_source'), result.journals, 'journal')
writePack(join(outDir, 'tables', '_source'), result.tables, 'table')
console.log(`${result.journals.documents.length} journals, ${result.tables.documents.length} tables, ${result.journals.folders.length + result.tables.folders.length} folders -> ${outDir}`)
for (const warning of result.warnings) {
  console.warn(`warning: ${warning}`)
}
