import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { checkTarget, writeTarget } from '../scripts/fs-guard'

let base: string
let root: string
let outside: string
let canLink = true

beforeAll(() => {
  base = mkdtempSync(join(tmpdir(), 'vault-guard-'))
  root = join(base, 'out')
  outside = join(base, 'outside')
  mkdirSync(root)
  mkdirSync(outside)
  try {
    symlinkSync(outside, join(root, 'linked'), 'dir')
    symlinkSync(join(base, 'missing.md'), join(root, 'dangling.md'))
    mkdirSync(join(root, 'Places'))
    symlinkSync(join(base, 'missing2.md'), join(root, 'Places', 'dangling.md'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EPERM') throw error
    canLink = false
  }
  writeFileSync(join(root, 'old.md'), 'old')
})
afterAll(() => rmSync(base, { recursive: true, force: true }))

describe('checkTarget', () => {
  it('allows new and existing regular files, also below folders that do not exist yet', () => {
    expect(checkTarget(root, 'new.md')).toEqual({ ok: true, exists: false })
    expect(checkTarget(root, 'a/b/c.md')).toEqual({ ok: true, exists: false })
    expect(checkTarget(root, 'old.md')).toEqual({ ok: true, exists: true })
    expect(checkTarget(join(base, 'nope'), 'x.md')).toEqual({ ok: true, exists: false })
  })

  it('refuses a folder that is not a directory', () => {
    expect(checkTarget(root, 'old.md/x.md').ok).toBe(false)
  })

  it('refuses a symlinked folder, a dangling link and a link in a subfolder', (ctx) => {
    if (!canLink) return ctx.skip()
    expect(checkTarget(root, 'linked/x.md')).toMatchObject({ ok: false, reason: expect.stringContaining('symbolic link') })
    expect(checkTarget(root, 'dangling.md')).toMatchObject({ ok: false })
    expect(checkTarget(root, 'Places/dangling.md')).toMatchObject({ ok: false })
  })

  it('writeTarget writes new files and refuses to write through links', (ctx) => {
    writeTarget(root, 'Notes/n.md', 'x', false)
    expect(readFileSync(join(root, 'Notes/n.md'), 'utf8')).toBe('x')
    expect(() => writeTarget(root, 'Notes/n.md', 'y', false)).toThrow(/already exists/)
    writeTarget(root, 'Notes/n.md', 'y', true)
    expect(readFileSync(join(root, 'Notes/n.md'), 'utf8')).toBe('y')
    if (!canLink) return ctx.skip()
    expect(() => writeTarget(root, 'linked/x.md', 'z', true)).toThrow(/refusing/)
    expect(() => writeTarget(root, 'dangling.md', 'z', true)).toThrow(/refusing/)
    expect(() => readFileSync(join(outside, 'x.md'))).toThrow()
    expect(() => readFileSync(join(base, 'missing.md'))).toThrow()
  })
})
