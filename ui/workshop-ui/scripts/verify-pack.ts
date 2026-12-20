// Builds the playground against the packed tarball instead of the sources, so a file missing from the published package
// shows up here. Run after `pnpm build` (see the `verify:pack` script).
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = fileURLToPath(new URL('..', import.meta.url))
const scope = join(rootDir, 'playground/node_modules/@sfxcode')
const target = join(scope, 'quillmancer-workshop-ui')
const work = mkdtempSync(join(tmpdir(), 'workshop-ui-pack-'))
const run = (cmd: string, args: string[], env: NodeJS.ProcessEnv = {}) =>
  execFileSync(cmd, args, { cwd: rootDir, stdio: 'inherit', env: { ...process.env, ...env } })

try {
  run('pnpm', ['pack', '--pack-destination', work])
  const tarball = execFileSync('ls', [work], { encoding: 'utf8' }).split('\n').find(f => f.endsWith('.tgz'))!
  run('tar', ['xzf', join(work, tarball), '-C', work])
  rmSync(target, { recursive: true, force: true })
  mkdirSync(scope, { recursive: true })
  cpSync(join(work, 'package'), target, { recursive: true })
  run('pnpm', ['exec', 'nuxt', 'build', 'playground'], { PLAYGROUND_PACKED: '1' })
  console.log('playground builds against the packed tarball')
} finally {
  rmSync(target, { recursive: true, force: true })
  rmSync(work, { recursive: true, force: true })
}
