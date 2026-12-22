// Ids of generated parts (a room, an extra, an item). Random by default; seeded for tests and for previews that must
// equal what is written later.
import type { Rng } from './random.ts'

export type IdSource = () => string

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz'

function idFrom(next: () => number, length: number): string {
  let id = ''
  for (let i = 0; i < length; i++) id += ALPHABET[Math.min(ALPHABET.length - 1, Math.floor(next() * ALPHABET.length))]
  return id
}

export function randomIds(length = 8): IdSource {
  return () => idFrom(Math.random, length)
}

export function seededIds(rng: Rng, length = 8): IdSource {
  return () => idFrom(rng, length)
}

// The id source of the generator run in progress. Code deep inside a generator (an id helper of the host) takes
// `nextId()` instead of threading an id source through every call; outside a run it is random. Runs are synchronous,
// so one scope at a time is enough; `withIds` restores the outer one afterwards.
let current: IdSource | undefined

export function nextId(): string {
  // Outside a run: one draw per id, as hosts did before (keeps any recorded Math.random sequence unchanged); padded, as a short fraction gives fewer digits
  return current ? current() : Math.random().toString(36).slice(2, 10).padEnd(8, '0')
}

export function currentIds(): IdSource | undefined {
  return current
}

export function withIds<T>(ids: IdSource, run: () => T): T {
  const outer = current
  current = ids
  try {
    const result = run()
    // The scope ends when `run` returns: an async run would draw its ids from the outer scope after that
    if (typeof (result as { then?: unknown } | null)?.then === 'function') throw new TypeError('withIds: run must be synchronous')
    return result
  } finally {
    current = outer
  }
}
