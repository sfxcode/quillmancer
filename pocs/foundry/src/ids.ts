// Foundry document ids are 16 characters of [A-Za-z0-9]. Ours are derived from a key, so a conversion is repeatable and
// a re-import replaces the same documents instead of adding copies.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

// cyrb53: a small, well-spread 53-bit string hash (not cryptographic, which is not needed here)
function hash53(text: string, seed: number): number {
  let h1 = 0xDEADBEEF ^ seed
  let h2 = 0x41C6CE57 ^ seed
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

export function foundryId(key: string): string {
  let id = ''
  for (let part = 0; part < 4; part++) {
    let n = hash53(key, part + 1)
    for (let i = 0; i < 4; i++) {
      id += ALPHABET[n % ALPHABET.length]
      n = Math.floor(n / ALPHABET.length)
    }
  }
  return id
}

export const FOUNDRY_ID_PATTERN = /^[A-Z0-9]{16}$/i
