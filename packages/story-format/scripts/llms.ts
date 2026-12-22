// Builds the files for language models from the docs, the schema and one example draft, so that they cannot drift:
//
//   pnpm exec jiti packages/story-format/scripts/llms.ts
//
// - story.schema.json: the JSON Schema of the core format (`storySchema()`)
// - story.strict.schema.json: the strict structured-output profile of it (`storySchema({ strict: true })`)
// - llms-full.txt: specification, story-only profile and an example draft in one file, for pasting into a chat
// `llms.txt` (the index) is written by hand. A test checks that the generated files are up to date.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { storySchema } from '../src/index'

const root = new URL('../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8').trimEnd()

export function buildSchema(): string {
  return `${JSON.stringify(storySchema(), null, 2)}\n`
}

export function buildStrictSchema(): string {
  return `${JSON.stringify(storySchema({ strict: true }), null, 2)}\n`
}

export function buildFull(): string {
  const example = JSON.stringify(JSON.parse(read('test/fixtures/drafts/valid/full-campaign.json')), null, 2)
  return [
    '# Quillmancer story format: full reference',
    '',
    'Everything needed to write or check a campaign draft in the `quillmancer/story` format, in one file: the specification, the',
    'story-only profile and one valid example. The JSON Schema is `story.schema.json`.',
    '',
    '---',
    '',
    read('docs/format.md'),
    '',
    '---',
    '',
    read('docs/story-only.md'),
    '',
    '---',
    '',
    '# Example: a valid draft',
    '',
    '```json',
    example,
    '```',
    ''
  ].join('\n')
}

export const GENERATED = { 'story.schema.json': buildSchema, 'story.strict.schema.json': buildStrictSchema, 'llms-full.txt': buildFull } as const

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(new URL(process.argv[1], 'file:///'))) {
  for (const [file, build] of Object.entries(GENERATED)) {
    writeFileSync(new URL(file, root), build())
    console.log(`wrote ${file}`)
  }
}
