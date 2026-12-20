// Builds llms-full.txt from the README and the docs, so that it cannot drift:
//
//   pnpm exec jiti packages/generators/scripts/llms.ts
//
// `llms.txt` (the index) is written by hand. A test checks that the generated file is up to date.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8').trimEnd()

// In the order a reader needs them
const FILES = ['README.md', 'docs/architecture.md', 'docs/rulesets.md', 'docs/building-blocks.md', 'docs/encounters.md', 'docs/testing.md']

export function buildFull(): string {
  const parts = [
    '# @sfxcode/quillmancer-generators: full reference',
    '',
    'The README and the docs of the package in one file, for pasting into a chat.',
    ''
  ]
  for (const file of FILES) {
    parts.push('---', '', read(file), '')
  }
  return parts.join('\n')
}

export const GENERATED = { 'llms-full.txt': buildFull } as const

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(new URL(process.argv[1], 'file:///'))) {
  for (const [file, build] of Object.entries(GENERATED)) {
    writeFileSync(new URL(file, root), build())
    console.log(`wrote ${file}`)
  }
}
