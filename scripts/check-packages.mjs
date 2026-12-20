// Gate for publishing: packs every publishable workspace package, lints the tarballs with publint and
// are-the-types-wrong, installs them together into a temporary consumer project and imports every public entry point.
//
//   pnpm build && pnpm check:packages
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const bin = name => join(root, 'node_modules', '.bin', name)
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

const packages = ['packages', 'rulesets', 'ui'].flatMap(kind =>
  readdirSync(join(root, kind))
    .filter(name => existsSync(join(root, kind, name, 'package.json')))
    .map(name => ({ dir: join(root, kind, name), manifest: JSON.parse(readFileSync(join(root, kind, name, 'package.json'), 'utf8')) }))
).filter(pkg => !pkg.manifest.private)

const work = mkdtempSync(join(tmpdir(), 'quillmancer-check-'))
const packs = join(work, 'packs')
mkdirSync(packs)
let failed = false
const fail = (message) => {
  failed = true
  console.error(`FAIL ${message}`)
}

const tarballs = []
for (const pkg of packages) {
  const name = pkg.manifest.name
  if (!existsSync(join(pkg.dir, 'dist'))) {
    fail(`${name}: no dist folder, run pnpm build first`)
    continue
  }
  run('pnpm', ['pack', '--pack-destination', packs], pkg.dir)
  const file = join(packs, `${name.replace('@', '').replace('/', '-')}-${pkg.manifest.version}.tgz`)
  tarballs.push({ name, file, manifest: pkg.manifest })

  try {
    run(bin('publint'), [file, '--level', 'warning'])
    console.log(`ok   ${name}: publint`)
  } catch (error) {
    fail(`${name}: publint\n${error.stdout}`)
  }
  try {
    // ESM only: the node10 and CommonJS resolutions are ignored on purpose
    run(bin('attw'), [file, '--profile', 'esm-only', '--format', 'ascii'])
    console.log(`ok   ${name}: types`)
  } catch (error) {
    // a Nuxt module's declaration files import its peer dependencies, which the sandbox of attw does not have
    if (pkg.manifest.keywords?.includes('nuxt-module') && /InternalResolutionError|failed to resolve/.test(error.stdout)) console.log(`ok   ${name}: types (peer imports ignored)`)
    else fail(`${name}: types\n${error.stdout}`)
  }
  // the tarball must be free of the forbidden name, in every file name and every text (built from fragments)
  const unpacked = join(work, 'unpacked', name.replace('/', '-'))
  mkdirSync(unpacked, { recursive: true })
  run('tar', ['-xzf', file, '-C', unpacked])
  const forbidden = new RegExp(['mid', 'gard'].join(''), 'i')
  let leaks = []
  try {
    leaks = run('grep', ['-rIil', forbidden.source, unpacked]).split('\n').filter(Boolean)
  } catch {
    // grep exits with 1 when nothing matches
  }
  leaks.push(...run('tar', ['-tzf', file]).split('\n').filter(path => forbidden.test(path)))
  if (leaks.length) fail(`${name}: the tarball names the forbidden word in ${leaks.slice(0, 3).join(', ')}`)
  // the tarball must hold no source folder, test, script or downloaded source text
  const listing = run('tar', ['-tzf', file]).split('\n').filter(Boolean)
  const stray = listing.filter(path => /^package\/(?:src|test|scripts|sources|playground)\//.test(path))
  if (stray.length) fail(`${name}: tarball holds ${stray.slice(0, 3).join(', ')}`)
  if (listing.some(path => /\.(?:pdf|raw\.txt|layout\.txt)$/.test(path))) fail(`${name}: tarball holds a downloaded source text`)
}

// Consumer: install the tarballs together and import every entry point of the exports map
if (!failed) {
  const consumer = join(work, 'consumer')
  mkdirSync(consumer)
  const overrides = Object.fromEntries(tarballs.map(t => [t.name, `file:${t.file}`]))
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({
    name: 'consumer', private: true, type: 'module',
    dependencies: Object.fromEntries(tarballs.map(t => [t.name, `file:${t.file}`]))
  }))
  writeFileSync(join(consumer, 'pnpm-workspace.yaml'), `overrides:\n${Object.entries(overrides).map(([k, v]) => `  '${k}': '${v}'`).join('\n')}\nallowBuilds:\n  esbuild: false\n  vue-demi: false\n`)
  try {
    run('pnpm', ['install', '--no-frozen-lockfile'], consumer)
    for (const { name, manifest } of tarballs) {
      for (const sub of Object.keys(manifest.publishConfig.exports).filter(key => !key.endsWith('.json'))) {
        const specifier = sub === '.' ? name : `${name}/${sub.slice(2)}`
        const out = run('node', ['--input-type=module', '-e', `const m = await import(${JSON.stringify(specifier)}); console.log(Object.keys(m).length)`], consumer).trim()
        if (!(Number(out) > 0)) fail(`${specifier}: no exports`)
        else console.log(`ok   ${specifier}: ${out} exports`)
      }
    }
  } catch (error) {
    fail(`consumer install\n${error.stdout}\n${error.stderr}`)
  }
}

rmSync(work, { recursive: true, force: true })
if (failed) process.exit(1)
console.log(`checked ${tarballs.length} packages`)
