import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { GENERATED } from '../scripts/llms'

const root = new URL('../', import.meta.url)
const read = (file: string) => readFileSync(new URL(file, root), 'utf8')

describe('files for language models', () => {
  it.each(Object.entries(GENERATED))('%s is up to date (run scripts/llms.ts)', (file, build) => {
    expect(read(file)).toBe(build())
  })

  it('links in llms.txt exist', () => {
    const links = [...read('llms.txt').matchAll(/\]\(([^)#]+)\)/g)].map(m => m[1]!)
    expect(links.length).toBeGreaterThan(5)
    for (const link of links) {
      expect(existsSync(new URL(link, root)), link).toBe(true)
    }
  })

  it('full reference holds the spec and a parsable example', () => {
    const full = read('llms-full.txt')
    expect(full).toContain('# The story format: specification')
    expect(full).toContain('# Story-only profile')
    const example = /# Example: a valid draft\n\n```json\n([\s\S]+?)\n```\s*$/.exec(full)![1]!
    expect(JSON.parse(example).format).toBe('quillmancer/story')
  })
})
