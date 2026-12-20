import { describe, expect, it } from 'vitest'
// @ts-expect-error plain script without declarations
import { isBreaking, missingDependants, workspaceManifests } from '../../scripts/check-dependants.mjs'

const release = (name: string, type: string, oldVersion = '0.6.0') => ({ name, type, oldVersion, newVersion: 'next' })
const ruleset = { name: 'ruleset', peerDependencies: { core: '>=0.5.0 <1.0.0' } }
const fixtures = [{ name: 'core' }, ruleset]

describe('check-dependants', () => {
  it('treats a minor below 1.0 and a major as breaking', () => {
    expect(isBreaking(release('core', 'minor'))).toBe(true)
    expect(isBreaking(release('core', 'major', '1.2.0'))).toBe(true)
    expect(isBreaking(release('core', 'minor', '1.2.0'))).toBe(false)
    expect(isBreaking(release('core', 'patch'))).toBe(false)
  })

  it('reports a dependant without a release', () => {
    const problems = missingDependants([release('core', 'minor'), release('ruleset', 'none')], fixtures)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('ruleset')
  })

  it('accepts a dependant that is released too, and a non-breaking core release', () => {
    expect(missingDependants([release('core', 'minor'), release('ruleset', 'patch')], fixtures)).toEqual([])
    expect(missingDependants([release('core', 'patch'), release('ruleset', 'none')], fixtures)).toEqual([])
  })

  it('finds the real dependants of the workspace', () => {
    const manifests: { name: string, peerDependencies?: Record<string, string> }[] = workspaceManifests()
    const names = manifests.filter(m => m.peerDependencies?.['@sfxcode/quillmancer-generators']).map(m => m.name)
    expect(names).toContain('@sfxcode/quillmancer-ruleset-srd')
  })
})
