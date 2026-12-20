// Publishes every public workspace package whose version is not on npm yet, then tags the releases.
//
// Each package is packed with pnpm (it applies `publishConfig` and turns `workspace:` ranges into versions) and the
// tarball is published with npm: npm does the login with the OIDC token of the workflow (trusted publishing) and
// adds the provenance. pnpm's own `publish` does neither. A version that is already on npm is skipped, so a run that
// stopped halfway can be started again.
//
//   node scripts/publish.mjs [--dry-run]
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const dryRun = process.argv.includes('--dry-run')
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })

const packages = ['packages', 'rulesets', 'ui'].flatMap(kind =>
  readdirSync(join(root, kind))
    .filter(name => existsSync(join(root, kind, name, 'package.json')))
    .map(name => ({ dir: join(root, kind, name), manifest: JSON.parse(readFileSync(join(root, kind, name, 'package.json'), 'utf8')) }))
).filter(pkg => !pkg.manifest.private)

function onNpm(name, version) {
  try {
    return execFileSync('npm', ['view', `${name}@${version}`, 'version'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() === version
  } catch {
    // npm answers an unknown version with an error (E404)
    return false
  }
}

const packs = mkdtempSync(join(tmpdir(), 'quillmancer-publish-'))
const published = []
for (const { dir, manifest } of packages) {
  const { name, version } = manifest
  if (onNpm(name, version)) {
    console.log(`skip ${name}@${version}: already on npm`)
    continue
  }
  run('pnpm', ['pack', '--pack-destination', packs], dir)
  const file = join(packs, `${name.replace('@', '').replace('/', '-')}-${version}.tgz`)
  const args = ['publish', file, '--access', 'public', ...(process.env.CI ? ['--provenance'] : []), ...(dryRun ? ['--dry-run'] : [])]
  console.log(`${dryRun ? 'dry run of' : 'publishing'} ${name}@${version}`)
  execFileSync('npm', args, { cwd: root, stdio: 'inherit' })
  published.push(`${name}@${version}`)
}

if (!published.length) console.log('nothing to publish')
else if (!dryRun) execFileSync('pnpm', ['exec', 'changeset', 'tag'], { cwd: root, stdio: 'inherit' })
