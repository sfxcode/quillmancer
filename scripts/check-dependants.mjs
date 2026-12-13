// Fails when a pending changeset breaks a package that others peer-depend on, but not those dependants.
// While a package is below 1.0 a minor release may break; its peer range (`>=0.5.0 <1.0.0`) still admits it, and
// `onlyUpdatePeerDependentsWhenOutOfRange` keeps Changesets from releasing the dependants by itself.
//
//   pnpm exec changeset status --output=<file> --since=origin/main && node scripts/check-dependants.mjs <file>
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

export function workspaceManifests() {
  return ['packages', 'rulesets', 'ui'].flatMap(kind =>
    readdirSync(join(root, kind))
      .filter(name => existsSync(join(root, kind, name, 'package.json')))
      .map(name => JSON.parse(readFileSync(join(root, kind, name, 'package.json'), 'utf8')))
  ).filter(manifest => !manifest.private)
}

// A release breaks its dependants when it is a major, or a minor below 1.0.
export function isBreaking(release) {
  if (release.type === 'major') return true
  return release.type === 'minor' && release.oldVersion.startsWith('0.')
}

// Returns one message per dependant that has no release next to a breaking release of a package it peer-depends on.
export function missingDependants(releases, manifests) {
  const released = new Set(releases.filter(release => release.type !== 'none').map(release => release.name))
  const problems = []
  for (const release of releases.filter(isBreaking)) {
    for (const manifest of manifests) {
      if (manifest.peerDependencies?.[release.name] && !released.has(manifest.name)) {
        problems.push(`${release.name} goes to ${release.newVersion} (a ${release.type} below 1.0 may break), but its dependant ${manifest.name} has no changeset`)
      }
    }
  }
  return problems
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2]
  if (!file) throw new Error('usage: node scripts/check-dependants.mjs <changeset status json>')
  const { releases } = JSON.parse(readFileSync(file, 'utf8'))
  const problems = missingDependants(releases, workspaceManifests())
  for (const problem of problems) console.error(`FAIL ${problem}`)
  if (problems.length) {
    console.error('Add a changeset for each dependant (`pnpm changeset`), even a patch that widens or checks its peer range.')
    process.exit(1)
  }
  console.log('ok   every dependant of a breaking release has a changeset')
}
