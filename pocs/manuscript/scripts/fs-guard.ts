// Node only (lives in scripts/, not src/, so the package stays free of node imports): checks that a target stays inside the output
// directory on the real file system. `isSafeRelativePath` is the string check, this is the symlink check.
import { closeSync, constants, lstatSync, mkdirSync, openSync, realpathSync, statSync, writeSync } from 'node:fs'
import { join, sep } from 'node:path'

export type TargetCheck = { ok: true, exists: boolean } | { ok: false, reason: string }

const lstatOrNull = (path: string) => {
  try {
    return lstatSync(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

/**
 * Inspects `relative` below `root` without changing anything. Refuses when a folder on the way is a symlink (also a
 * dangling one) or not a directory, when the real path of the deepest existing folder leaves the real `root`, or when the
 * target itself is a symlink or not a regular file. `lstat` is used throughout: `existsSync` is false for a dangling link.
 * `root` itself may be a symlink (it is the folder the user named); only what is below it is not trusted.
 */
export function checkTarget(root: string, relative: string): TargetCheck {
  const parts = relative.split('/')
  const rootStat = lstatOrNull(root)
  if (!rootStat) return { ok: true, exists: false }
  let realRoot: string
  try {
    if (!statSync(root).isDirectory()) return { ok: false, reason: 'the output folder is not a directory' }
    realRoot = realpathSync(root)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT') return { ok: false, reason: 'the output folder is a dangling symbolic link' }
    if (code === 'ENOTDIR') return { ok: false, reason: 'the output folder is not a directory' }
    return { ok: false, reason: `the output folder cannot be read (${code ?? 'error'})` }
  }
  let current = root
  for (const [i, part] of parts.entries()) {
    current = join(current, part)
    const stat = lstatOrNull(current)
    if (!stat) return { ok: true, exists: false }
    if (stat.isSymbolicLink()) return { ok: false, reason: `${parts.slice(0, i + 1).join('/')} is a symbolic link` }
    const last = i === parts.length - 1
    if (last ? !stat.isFile() : !stat.isDirectory()) return { ok: false, reason: `${parts.slice(0, i + 1).join('/')} is not a ${last ? 'regular file' : 'directory'}` }
    const real = realpathSync(current)
    if (real !== realRoot && !real.startsWith(realRoot + sep)) return { ok: false, reason: `${parts.slice(0, i + 1).join('/')} leaves the output folder` }
    if (last) return { ok: true, exists: true }
  }
  return { ok: true, exists: false }
}

/** Writes one file: folders one level at a time with a re-check each, then the file without following a link (`O_NOFOLLOW`), `O_EXCL` unless `overwrite`. Throws when a check fails. */
export function writeTarget(root: string, relative: string, content: string, overwrite: boolean): void {
  const parts = relative.split('/')
  mkdirSync(root, { recursive: true })
  let current = root
  for (const part of parts.slice(0, -1)) {
    current = join(current, part)
    if (!lstatOrNull(current)) mkdirSync(current)
    const stat = lstatSync(current)
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error(`refusing to write through ${current}`)
  }
  const check = checkTarget(root, relative)
  if (!check.ok) throw new Error(`refusing to write ${relative}: ${check.reason}`)
  if (check.exists && !overwrite) throw new Error(`${relative} already exists`)
  const flags = constants.O_WRONLY | constants.O_CREAT | (overwrite ? constants.O_TRUNC : constants.O_EXCL) | (constants.O_NOFOLLOW ?? 0)
  const fd = openSync(join(root, ...parts), flags, 0o644)
  try {
    writeSync(fd, content)
  } finally {
    closeSync(fd)
  }
}

export interface WriteReport {
  written: string[]
  /** The first file that could not be written; later files were not tried */
  failed?: { path: string, error: string }
  /** The files not tried after the failure */
  skipped: string[]
}

/** Writes the files in order and stops at the first failure; reports what was written, what failed and what was left. Deletes nothing. */
export function writeFiles(root: string, files: ReadonlyArray<{ path: string, content: string }>, overwrite: boolean): WriteReport {
  const report: WriteReport = { written: [], skipped: [] }
  for (const [i, file] of files.entries()) {
    try {
      writeTarget(root, file.path, file.content, overwrite)
      report.written.push(file.path)
    } catch (error) {
      report.failed = { path: file.path, error: error instanceof Error ? error.message : String(error) }
      report.skipped = files.slice(i + 1).map(f => f.path)
      break
    }
  }
  return report
}
