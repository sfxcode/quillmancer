// The examples in the README and in docs/ run against the code: the `ts` blocks of each file form one script (their
// imports merged, the package's own name pointed at src/index.ts), which is written next to this test and imported.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { ORACLE_TABLES } from '../src/index.ts'

const root = new URL('../', import.meta.url)
const runDir = new URL('./.docs-run/', import.meta.url)
const docs = ['README.md', ...readdirSync(new URL('docs/', root)).filter(f => f.endsWith('.md')).map(f => `docs/${f}`)]

const IMPORT = /^import (type )?\{([^}]+)\} from '([^']+)'\n/gm

export function scriptOf(markdown: string): string {
  const blocks = [...markdown.matchAll(/```ts\n([\s\S]*?)```/g)].map(m => m[1]!)
  const imports = new Map<string, Set<string>>()
  const body = blocks.map(block => block.replace(IMPORT, (_, type: string | undefined, names: string, from: string) => {
    const key = `${type ? 'type ' : ''}${from === '@sfxcode/quillmancer-ruleset-oracles' ? '../../src/index.ts' : from}`
    const set = imports.get(key) ?? new Set<string>()
    for (const name of names.split(',').map(n => n.trim()).filter(Boolean)) set.add(name)
    imports.set(key, set)
    return ''
  })).join('\n')
  const head = [...imports].map(([key, names]) => {
    const [type, from] = key.startsWith('type ') ? ['type ', key.slice(5)] : ['', key]
    return `import ${type}{ ${[...names].join(', ')} } from '${from}'`
  })
  return [...head, body].join('\n')
}

// Names a script hands back to the test, when it defines them
const RESULTS = ['chain', 'retold', 'village', 'goals', 'scene']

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

  it('lists every table in docs/tables.md', () => {
    const list = readFileSync(new URL('docs/tables.md', root), 'utf8')
    const keys = [...list.matchAll(/^\| `([a-z-]+)` \|/gm)].map(m => m[1])
    expect(keys).toEqual(Object.keys(ORACLE_TABLES))
  })

  it('shows chains, rerolls and roll twice', async () => {
    const result = await run('docs/compared.md') as { chain: string[], retold: { name: string, steps: unknown[] }, village: { name: string, steps: unknown[] }, goals: { results: string[] }, scene: string[] }
    expect(result.chain.length).toBeGreaterThanOrEqual(3)
    expect(result.chain[0]).toMatch(/^Settlement Name \(\d+\): /)
    expect(result.retold.name).toBe(result.village.name)
    expect(result.goals.results).toHaveLength(2)
    expect(result.scene.at(-1)).toContain('Shawn Tomkin')
  })
})
