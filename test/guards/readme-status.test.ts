import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { workspacePackages } from './lib'

// Guard: a README may not carry a stale version. A semver in the status line of a package README of packages/,
// rulesets/ or ui/ must equal the version in its package.json (better: name no version at all).
const SEMVER = /\b\d+\.\d+\.\d+(?:-[0-9A-Z.-]+)?\b/gi

describe('README status lines', () => {
  const published = workspacePackages().filter(p => ['packages', 'rulesets', 'ui'].includes(p.kind))

  it('finds the packages to check', () => {
    expect(published.length).toBeGreaterThan(0)
  })

  for (const pkg of published) {
    it(`${pkg.kind}/${pkg.folder} names no other version than its own`, () => {
      const file = join(pkg.dir, 'README.md')
      if (!existsSync(file)) return
      const status = readFileSync(file, 'utf8').split('\n').filter(line => /^\W*Status:/i.test(line))
      const stale = status.flatMap(line => line.match(SEMVER) ?? []).filter(v => v !== pkg.manifest.version)
      expect(stale).toEqual([])
    })
  }
})
