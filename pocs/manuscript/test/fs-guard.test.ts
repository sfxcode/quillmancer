import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { checkTarget, writeFiles, writeTarget } from '../scripts/fs-guard'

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

describe('output root cases', () => {
  it('refuses a root that is a file', () => {
    expect(checkTarget(join(root, 'old.md'), 'x.md')).toMatchObject({ ok: false, reason: expect.stringContaining('not a directory') })
  })

  it('refuses a dangling symlink as the root', (ctx) => {
    const link = join(base, 'dangling-root')
    try {
      symlinkSync(join(base, 'gone'), link, 'dir')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EPERM') return ctx.skip()
      throw error
    }
    expect(checkTarget(link, 'x.md')).toMatchObject({ ok: false, reason: expect.stringContaining('dangling') })
  })
})

describe('writeFiles', () => {
  it('writes in order and reports a failing write with what was written and skipped', () => {
    const dir = join(base, 'report')
    // a file where the second note wants a folder
    mkdirSync(dir)
    writeFileSync(join(dir, 'Places'), 'blocker')
    const result = writeFiles(dir, [
      { path: 'a.md', content: 'a' },
      { path: 'Places/b.md', content: 'b' },
      { path: 'c.md', content: 'c' }
    ], false)
    expect(result.written).toEqual(['a.md'])
    expect(result.failed?.path).toBe('Places/b.md')
    expect(result.failed?.error).toBeTruthy()
    expect(result.skipped).toEqual(['c.md'])
    expect(readFileSync(join(dir, 'a.md'), 'utf8')).toBe('a')
  })

  it('reports success without a failure', () => {
    const result = writeFiles(join(base, 'ok'), [{ path: 'x/y.md', content: 'y' }], false)
    expect(result).toEqual({ written: ['x/y.md'], skipped: [] })
  })
})

describe('writeTarget races', () => {
  const swapForLink = (dir: string, target: string) => () => {
    rmSync(dir, { recursive: true, force: true })
    symlinkSync(target, dir, 'dir')
  }

  it('detects a folder swapped for a symlink just before open', (ctx) => {
    if (!canLink) ctx.skip()
    const dir = join(base, 'race1')
    const out = join(base, 'race1-outside')
    mkdirSync(out)
    expect(() => writeTarget(dir, 'sub/f.md', 'x', false, { beforeOpen: swapForLink(join(dir, 'sub'), out) }))
      .toThrow(/sub\/f\.md escaped the output directory/)
  })

  it('reports an escape through writeFiles and stops', (ctx) => {
    if (!canLink) ctx.skip()
    const dir = join(base, 'race2')
    const out = join(base, 'race2-outside')
    mkdirSync(out)
    const result = writeFiles(dir, [{ path: 'sub/f.md', content: 'x' }, { path: 'g.md', content: 'g' }], false, { beforeOpen: swapForLink(join(dir, 'sub'), out) })
    expect(result.written).toEqual([])
    expect(result.failed?.error).toContain('escaped the output directory')
    expect(result.failed?.error).toContain('sub/f.md')
    expect(result.skipped).toEqual(['g.md'])
  })

  it('refuses when the parent is swapped between check and re-check', (ctx) => {
    if (!canLink) ctx.skip()
    const dir = join(base, 'race3')
    const out = join(base, 'race3-outside')
    mkdirSync(out)
    expect(() => writeTarget(dir, 'sub/f.md', 'x', false, { afterCheck: swapForLink(join(dir, 'sub'), out) })).toThrow(/refusing to write through/)
    expect(readdirSync(out)).toEqual([])
  })

  it('writes normally with hooks that change nothing', () => {
    const dir = join(base, 'race4')
    writeTarget(dir, 'a/b/c.md', 'ok', false, { afterCheck: () => {}, beforeOpen: () => {} })
    expect(readFileSync(join(dir, 'a', 'b', 'c.md'), 'utf8')).toBe('ok')
    writeTarget(dir, 'a/b/c.md', 'new', true)
    expect(readFileSync(join(dir, 'a', 'b', 'c.md'), 'utf8')).toBe('new')
  })
})
