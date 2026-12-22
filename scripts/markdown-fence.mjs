// CommonMark fenced code block detection, shared by the docs scripts. Dependency free.

/**
 * Tracks fenced code blocks line by line. `next(line)` returns true when the line is a fence delimiter or inside a block.
 * An opener has up to 3 spaces of indentation and 3+ backticks or tildes; a backtick info string must not contain a
 * backtick. A closer uses the same character, is at least as long, has up to 3 spaces of indentation and no info string.
 * @returns {{ next: (line: string) => boolean }} the tracker
 */
export function fenceTracker() {
  /** @type {{ char: string, length: number } | null} */
  let open = null
  return {
    next(line) {
      if (open) {
        const closer = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)
        if (closer && closer[1][0] === open.char && closer[1].length >= open.length) open = null
        return true
      }
      const opener = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
      if (!opener || (opener[1][0] === '`' && opener[2].includes('`'))) return false
      open = { char: opener[1][0], length: opener[1].length }
      return true
    }
  }
}

/**
 * Applies `fn` to every line outside fenced code blocks; fence lines and fenced content stay unchanged.
 * @param {string} text
 * @param {(line: string) => string} fn
 * @returns {string} the text with fn applied outside fences
 */
export function mapOutsideFences(text, fn) {
  const tracker = fenceTracker()
  return text.split('\n').map(line => (tracker.next(line) ? line : fn(line))).join('\n')
}
