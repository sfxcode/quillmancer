import { readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { importsOf, walk, workspacePackages } from './lib'
import type { Kind } from './lib'

// Guard: which package may use which. Core packages stand alone; a ruleset may use the engine and the story format as
// peers; the UI module may use the core; a proof of concept may use the story format and the prompt kit; an app may use
// any package of this workspace plus Nuxt, Nuxt UI and Pinia. No package may use an app.
const CORE = ['@sfxcode/quillmancer-story-format', '@sfxcode/quillmancer-prompt-kit', '@sfxcode/quillmancer-generators']
const RULESET_PEERS = ['@sfxcode/quillmancer-generators', '@sfxcode/quillmancer-story-format']
const POC_PEERS = ['@sfxcode/quillmancer-story-format', '@sfxcode/quillmancer-prompt-kit']
const UI_IMPORTS = ['@nuxt/kit', '@nuxt/schema', 'vue', '@pinia/colada', '@pinia/colada-plugin-cache-persister', 'idb', '#app', '#imports', 'comark', 'comark/core', 'comark/auto-close']
// comark parses the Markdown of the story viewer (no HTML, no components; see WorkshopMarkdown.vue)
const UI_DEPENDENCIES = ['@nuxt/kit', 'idb', 'comark']
const APP_IMPORTS = ['nuxt', '@nuxt/ui', 'pinia', '@pinia/nuxt', '@pinia/colada', '@pinia/colada-nuxt', '@pinia/colada-plugin-cache-persister', 'vue', '#app', '#imports', '#components']
const WORKSPACE_SCOPE = '@sfxcode/quillmancer-'
const UI_PEERS = ['@nuxt/ui', '@pinia/colada', '@pinia/colada-nuxt', '@pinia/colada-plugin-cache-persister', '@sfxcode/quillmancer-prompt-kit', '@sfxcode/quillmancer-story-format', 'nuxt', 'pinia', 'vue']

// What the source of a package of this kind may import besides its own files.
const ALLOWED_IMPORTS: Record<Kind, string[]> = {
  packages: [],
  rulesets: RULESET_PEERS,
  ui: [...UI_IMPORTS, ...CORE],
  pocs: POC_PEERS,
  apps: APP_IMPORTS
}
// What may be listed as a peer dependency. Core packages and rulesets list nothing else, so a ruleset never drags in the UI.
const ALLOWED_PEERS: Record<Kind, string[]> = { packages: [], rulesets: RULESET_PEERS, ui: UI_PEERS, pocs: POC_PEERS, apps: [] }
// Test-only helpers a package of this kind may list as devDependency among the workspace packages.
const ALLOWED_DEV_WORKSPACE: Record<Kind, string[]> = {
  packages: [],
  rulesets: [...CORE],
  ui: ['@sfxcode/quillmancer-ruleset-srd', '@sfxcode/quillmancer-ruleset-oracles', ...CORE],
  pocs: POC_PEERS,
  apps: []
}
// An app may import a workspace package, also through a subpath of its exports map
const importAllowed = (kind: Kind, target: string): boolean =>
  ALLOWED_IMPORTS[kind].includes(target) || (kind === 'apps' && target.startsWith(WORKSPACE_SCOPE))

const packages = workspacePackages()
const sources = packages.flatMap(pkg => walk(join(pkg.dir, pkg.kind === 'apps' ? 'app' : 'src')).filter(file => /\.(?:ts|vue|js|mjs)$/.test(file)).map(file => ({ pkg, file })))

describe('package boundaries', () => {
  it('finds all five kinds of package', () => {
    expect(new Set(packages.map(p => p.kind))).toEqual(new Set(['packages', 'rulesets', 'ui', 'pocs', 'apps']))
    expect(packages.map(p => p.manifest.name).sort()).toEqual([
      '@sfxcode/quillmancer-demo-fantasy', '@sfxcode/quillmancer-demo-oracles', '@sfxcode/quillmancer-demo-srd', '@sfxcode/quillmancer-foundry', '@sfxcode/quillmancer-generators', '@sfxcode/quillmancer-manuscript', '@sfxcode/quillmancer-prompt-kit', '@sfxcode/quillmancer-providers',
      '@sfxcode/quillmancer-ruleset-oracles', '@sfxcode/quillmancer-ruleset-srd', '@sfxcode/quillmancer-shell', '@sfxcode/quillmancer-story-format', '@sfxcode/quillmancer-workshop-ui'
    ])
    expect(sources.length).toBeGreaterThan(0)
  })

  it.each(sources.map(s => [relative(process.cwd(), s.file), s]))('%s imports only what its kind may import', (_, { pkg, file }) => {
    for (const target of importsOf(readFileSync(file, 'utf8'))) {
      if (importAllowed(pkg.kind, target)) continue
      expect(target.startsWith('.'), `${target} is not a relative import`).toBe(true)
      expect(join(file, '..', target).startsWith(pkg.dir), `${target} leaves the package`).toBe(true)
    }
  })

  it.each(packages.map(p => [p.manifest.name, p]))('%s lists only allowed dependencies', (_, pkg) => {
    const { manifest, kind } = pkg
    const dependencies = Object.keys(manifest.dependencies ?? {})
    if (kind === 'ui') expect(dependencies.every(n => UI_DEPENDENCIES.includes(n)), dependencies.join(', ')).toBe(true)
    else if (kind === 'apps') expect(dependencies.every(n => APP_IMPORTS.includes(n) || n.startsWith(WORKSPACE_SCOPE)), dependencies.join(', ')).toBe(true)
    else expect(dependencies).toEqual([])

    const peers = Object.keys(manifest.peerDependencies ?? {})
    expect(peers.every(n => ALLOWED_PEERS[kind].includes(n)), peers.join(', ')).toBe(true)

    const workspaceDev = Object.keys(manifest.devDependencies ?? {}).filter(n => n.startsWith('@sfxcode/quillmancer-'))
    expect(workspaceDev.every(n => kind === 'apps' || ALLOWED_DEV_WORKSPACE[kind].includes(n)), workspaceDev.join(', ')).toBe(true)
    for (const name of [...peers.filter(n => n.startsWith(WORKSPACE_SCOPE)), ...workspaceDev, ...dependencies.filter(n => n.startsWith(WORKSPACE_SCOPE))]) {
      const range = manifest.peerDependencies?.[name] ?? manifest.devDependencies?.[name] ?? manifest.dependencies?.[name]
      expect(range, `${name} must use the workspace protocol`).toMatch(/^workspace:/)
    }
  })

  it('a core package never lists any other workspace package of a higher kind', () => {
    for (const pkg of packages.filter(p => p.kind === 'packages')) {
      const all = Object.keys({ ...pkg.manifest.dependencies, ...pkg.manifest.peerDependencies, ...pkg.manifest.devDependencies })
      expect(all.filter(n => /ruleset-|workshop-ui|foundry|manuscript/.test(n)), pkg.manifest.name).toEqual([])
    }
  })

  it('no package lists an app, and every app is private', () => {
    const apps = packages.filter(p => p.kind === 'apps')
    for (const app of apps) expect(app.manifest.private, `${app.manifest.name} must be private`).toBe(true)
    const names = apps.map(a => a.manifest.name)
    for (const pkg of packages.filter(p => p.kind !== 'apps')) {
      const all = Object.keys({ ...pkg.manifest.dependencies, ...pkg.manifest.peerDependencies, ...pkg.manifest.devDependencies })
      expect(all.filter(n => names.includes(n)), pkg.manifest.name).toEqual([])
    }
  })

  it('every package folder name matches its package name', () => {
    for (const pkg of packages) {
      const suffix = (pkg.manifest.name as string).replace('@sfxcode/quillmancer-', '')
      expect(suffix.endsWith(pkg.folder) || suffix === pkg.folder, `${pkg.manifest.name} in ${pkg.kind}/${pkg.folder}`).toBe(true)
    }
  })

  it('the core packages share one version', () => {
    const versions = packages.filter(p => p.kind === 'packages').map(p => p.manifest.version)
    expect(new Set(versions).size).toBe(1)
  })
})
