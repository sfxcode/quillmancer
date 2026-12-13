import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isText, rel, repoFiles, ROOT } from './lib'

// Guard: the workspace must never carry a forbidden name, in a file name, a file's text, a lockfile entry, a commit
// message, an author, a branch, a tag or the content of any commit. The word is built from fragments so this file
// passes its own check.
const FORBIDDEN = [['mid', 'gard'].join('')]
const pattern = new RegExp(FORBIDDEN.join('|'), 'i')

const files = repoFiles()

describe('forbidden names', () => {
  it('scans a sensible number of files', () => {
    expect(files.length).toBeGreaterThan(50)
  })

  it.each(files.map(file => [rel(file), file]))('%s: path and text are free of the name', (_, file) => {
    expect(pattern.test(rel(file)), 'file name').toBe(false)
    if (isText(file) && statSync(file).size < 8 * 1024 * 1024) {
      const text = readFileSync(file, 'utf8')
      const hit = pattern.exec(text)
      expect(hit ? text.slice(Math.max(0, hit.index - 40), hit.index + 40) : null, 'text').toBeNull()
    }
  })

  it.skipIf(!existsSync(`${ROOT}/.git`))('git history, authors, refs and remotes are free of the name', () => {
    const git = (...args: string[]): string => {
      try {
        return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      } catch {
        return '' // no commit yet
      }
    }
    const log = git('log', '--all', '--format=%an%n%ae%n%cn%n%ce%n%s%n%b')
    const refs = git('for-each-ref', '--format=%(refname)')
    const remotes = git('remote', '-v')
    const history = git('log', '--all', '--name-only', '--format=')
    expect(pattern.test([log, refs, remotes, history].join('\n'))).toBe(false)
    // file contents of every commit: -G finds each commit whose diff adds or removes a matching line
    expect(git('log', '--all', '-i', '--format=%H', `-G${pattern.source}`).trim().split('\n').filter(Boolean)).toEqual([])
  })

  it('the guard itself catches the name in any case', () => {
    const word = FORBIDDEN[0]!
    expect(pattern.test(`the ${word.toUpperCase()} rules`)).toBe(true)
    expect(pattern.test(`${word[0]!.toUpperCase()}${word.slice(1)}`)).toBe(true)
    expect(pattern.test('a neutral ruleset')).toBe(false)
  })
})
