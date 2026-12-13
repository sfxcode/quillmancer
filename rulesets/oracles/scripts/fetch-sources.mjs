// Downloads the pinned Datasworn package (Ironsworn data) into sources/ (git-ignored), checks it against sources.json
// and unpacks it there. The package is only read as data, never installed or run.
// Usage: node rulesets/oracles/scripts/fetch-sources.mjs  (a file already there is only checked)
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { package: pinned } = JSON.parse(readFileSync(join(root, 'sources.json'), 'utf8'))
const target = join(root, 'sources')
mkdirSync(target, { recursive: true })

const path = join(target, pinned.file)
if (!existsSync(path)) {
  const response = await fetch(pinned.url)
  if (!response.ok) throw new Error(`${pinned.url}: HTTP ${response.status}`)
  writeFileSync(path, Buffer.from(await response.arrayBuffer()))
}
const bytes = readFileSync(path)
const sha256 = createHash('sha256').update(bytes).digest('hex')
const integrity = `sha512-${createHash('sha512').update(bytes).digest('base64')}`
const ok = sha256 === pinned.sha256 && integrity === pinned.integrity && bytes.length === pinned.bytes
console.log(`${ok ? 'ok      ' : 'MISMATCH'} ${pinned.name}@${pinned.version} ${sha256}`)
if (!ok) {
  console.error('The package differs from the pinned version: a new release needs a review before sources.json changes.')
  process.exit(1)
}
execFileSync('tar', ['-xzf', path, '-C', target, pinned.data])
console.log(`unpacked ${join('sources', pinned.data)}`)
