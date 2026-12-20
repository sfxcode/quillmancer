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
    expect(links.length).toBeGreaterThan(3)
    for (const link of links) {
      expect(existsSync(new URL(link, root)), link).toBe(true)
    }
  })

  it('full reference holds the README and every doc', () => {
    const full = read('llms-full.txt')
    for (const heading of ['# @sfxcode/quillmancer-generators', '# Architecture', '# Writing a ruleset', '# Building blocks', '# Encounters', '# Testing']) {
      expect(full).toContain(`\n${heading}\n`)
    }
  })
})
