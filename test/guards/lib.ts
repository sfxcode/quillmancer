import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

export const ROOT = join(import.meta.dirname, '..', '..')

// The kinds of workspace package, by folder. Apps are private and never published.
export const KINDS = ['packages', 'rulesets', 'ui', 'pocs', 'apps'] as const
export type Kind = typeof KINDS[number]

export interface WorkspacePackage {
  kind: Kind
  folder: string
  dir: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a package.json is read as loose data
  manifest: Record<string, any>
}

export function workspacePackages(): WorkspacePackage[] {
  return KINDS.flatMap((kind) => {
    const base = join(ROOT, kind)
    if (!existsSync(base)) return []
    return readdirSync(base)
      .filter(name => existsSync(join(base, name, 'package.json')))
      .map(name => ({
        kind,
        folder: name,
        dir: join(base, name),
        manifest: JSON.parse(readFileSync(join(base, name, 'package.json'), 'utf8'))
      }))
  })
}

// Folders that hold generated or downloaded material, never workspace content.
const SKIPPED = new Set(['node_modules', 'sources', '.docs-run', '.nuxt', '.output', 'dist', '.git', '.cache', '.data', 'cache'])

export function walk(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    if (SKIPPED.has(name)) return []
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

// Files git knows about (tracked, or untracked and not ignored); falls back to a plain walk without a repository.
export function repoFiles(): string[] {
  try {
    const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    return out.split('\0').filter(Boolean).map(file => join(ROOT, file)).filter(file => existsSync(file))
  } catch {
    return walk(ROOT)
  }
}

export const rel = (path: string): string => relative(ROOT, path)

export function importsOf(source: string): string[] {
  return [...source.matchAll(/(?:^|\n)\s*(?:import|export)\b[^'"]*?from\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g)]
    .map(m => m[1] ?? m[2] ?? m[3]!)
}

export const isText = (path: string): boolean => /\.(?:ts|vue|js|mjs|cjs|json|md|yml|yaml|txt|css|html|toml|mts|cts|svg)$|(?:^|[\\/])(?:\.[a-z]+|LICENSE|README)$/i.test(path)
