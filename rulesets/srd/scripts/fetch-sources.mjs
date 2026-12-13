// Downloads the pinned SRD 5.2.1 editions into sources/ (git-ignored) and checks them against sources.json.
// Usage: node rulesets/srd/scripts/fetch-sources.mjs  (files already there are only checked)
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pinned = JSON.parse(readFileSync(join(root, 'sources.json'), 'utf8'))
const target = join(root, 'sources')
mkdirSync(target, { recursive: true })

let failed = false
for (const edition of pinned.editions) {
  const path = join(target, edition.file)
  if (!existsSync(path)) {
    const response = await fetch(edition.url)
    if (!response.ok) throw new Error(`${edition.url}: HTTP ${response.status}`)
    writeFileSync(path, Buffer.from(await response.arrayBuffer()))
  }
  const bytes = readFileSync(path)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const ok = sha256 === edition.sha256 && bytes.length === edition.bytes
  failed ||= !ok
  console.log(`${ok ? 'ok      ' : 'MISMATCH'} ${edition.language} ${edition.file} ${sha256}`)
}
if (failed) {
  console.error('A source differs from the pinned version: a new SRD release needs a review before sources.json changes.')
  process.exit(1)
}
