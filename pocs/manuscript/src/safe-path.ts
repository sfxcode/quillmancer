/**
 * True when `relative` stays inside whatever directory it is joined to: not empty, not absolute (also a drive letter or a
 * leading slash of either kind), no backslash, no NUL byte, and no `.`, `..` or empty segment. Pure string check; the
 * script runs it on every file before it writes anything.
 */
export function isSafeRelativePath(relative: string): boolean {
  if (!relative || relative.includes('\0') || relative.includes('\\') || /^[a-z]:/i.test(relative)) {
    return false
  }
  return relative.split('/').every(part => part !== '' && part !== '.' && part !== '..')
}
