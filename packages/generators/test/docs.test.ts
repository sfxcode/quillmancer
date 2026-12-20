// The examples in docs/encounters.md run against the code: its `ts` blocks form one script
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'

const root = new URL('../', import.meta.url)
const runDir = new URL('test/.docs-run/', root)
const docs = ['docs/encounters.md']

export function scriptOf(markdown: string): string {
  const blocks = [...markdown.matchAll(/```ts\n([\s\S]*?)```/g)].map(m => m[1]!)
  return blocks.join('\n').replace(/from '@sfxcode\/quillmancer-generators'/g, `from '../../src/index.ts'`)
}

describe('documentation examples', () => {
  afterAll(() => rmSync(runDir, { recursive: true, force: true }))

  it.each(docs)('%s runs', async (doc) => {
    mkdirSync(runDir, { recursive: true })
    const file = new URL(`${doc.replace(/[/.]/g, '-')}.ts`, runDir)
    writeFileSync(file, scriptOf(readFileSync(new URL(doc, root), 'utf8')))
    await expect(import(file.href)).resolves.toBeDefined()
  })
})
