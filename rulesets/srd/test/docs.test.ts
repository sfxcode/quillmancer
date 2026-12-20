// The examples in the README and in docs/ run against the code: the `ts` blocks of each file form one script (their
// imports merged, the package's own name pointed at src/index.ts), which is written next to this test and imported.
// The scripts get two pasted AI answers from the fixtures: `pasted` (with mistakes) and `pastedAgain` (correct), and
// `answer` as a plain name for the second.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'

const root = new URL('../', import.meta.url)
const runDir = new URL('./.docs-run/', import.meta.url)
const docs = ['README.md', ...readdirSync(new URL('docs/', root)).filter(f => f.endsWith('.md')).map(f => `docs/${f}`)]

const IMPORT = /^import (type )?\{([^}]+)\} from '([^']+)'\n/gm

export function scriptOf(markdown: string): string {
  const blocks = [...markdown.matchAll(/```ts\n([\s\S]*?)```/g)].map(m => m[1]!)
  const imports = new Map<string, Set<string>>()
  const body = blocks.map(block => block.replace(IMPORT, (_, type: string | undefined, names: string, from: string) => {
    const key = `${type ? 'type ' : ''}${from === '@sfxcode/quillmancer-ruleset-srd' ? '../../src/index.ts' : from}`
    const set = imports.get(key) ?? new Set<string>()
    for (const name of names.split(',').map(n => n.trim()).filter(Boolean)) set.add(name)
    imports.set(key, set)
    return ''
  })).join('\n')
  const head = [...imports].map(([key, names]) => {
    const [type, from] = key.startsWith('type ') ? ['type ', key.slice(5)] : ['', key]
    return `import ${type}{ ${[...names].join(', ')} } from '${from}'`
  })
  const fixture = (name: string) => JSON.stringify(readFileSync(new URL(`test/fixtures/${name}.json`, root), 'utf8'))
  const preamble = [`const pasted: string = ${fixture('wrong-campaign')}`, `const pastedAgain: string = ${fixture('example-campaign')}`, 'const answer = pastedAgain']
  return [...head, ...preamble, body].join('\n')
}

// Names a script hands back to the test, when it defines them
const RESULTS = ['correction', 'statBlocks', 'prompt', 'footer']

async function run(doc: string): Promise<Record<string, unknown>> {
  let script = scriptOf(readFileSync(new URL(doc, root), 'utf8'))
  const defined = RESULTS.filter(name => new RegExp(`^const ${name}\\b`, 'm').test(script))
  if (defined.length) script += `\nexport { ${defined.join(', ')} }\n`
  mkdirSync(runDir, { recursive: true })
  const file = new URL(`${doc.replace(/[/.]/g, '-')}.ts`, runDir)
  writeFileSync(file, script)
  return import(file.href) as Promise<Record<string, unknown>>
}

describe('documentation examples', () => {
  afterAll(() => rmSync(runDir, { recursive: true, force: true }))

  it.each(docs)('%s runs', async (doc) => {
    await expect(run(doc)).resolves.toBeDefined()
  })

  it('walks from the idea to a checked campaign', async () => {
    const result = await run('docs/walkthrough.md')
    expect(result.prompt).toContain('creature:Name')
    expect(result.correction).toContain('Unknown value "metropolis" (allowed: hamlet, village, town, city).')
    expect(result.correction).toContain('Bridge Gremlin')
    expect(result.correction).not.toContain('is not an SRD creature')
    expect(result.statBlocks).toHaveLength(7)
    expect((result.statBlocks as string[])[0]).toMatch(/^Commoner: AC \d+, HP \d+, CR /)
    expect(result.footer).toContain('SRD 5.2.1')
  })
})
