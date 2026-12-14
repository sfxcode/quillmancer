import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The runtime files are shipped as source and compiled by the application, where Nuxt only auto-imports into files
// it transforms (not into a package under node_modules, unless the application opts in). A bare `useState(...)`
// crashed a component in setup in 0.2.0. Every Nuxt or Vue API a runtime file calls must be imported there.
const RUNTIME = join(import.meta.dirname, '..', 'src', 'runtime')

const AUTO_IMPORTED = /(?<![.\w$])(use[A-Z]\w*|define(?:Nuxt|Page|Route|Component|Async)\w*|navigateTo|createError|showError|clearError|refreshNuxtData|callOnce|abortNavigation|addRouteMiddleware|computed|ref|shallowRef|reactive|watch|watchEffect|toRef|toRefs|toValue|unref|isRef|onMounted|onBeforeUnmount|onUnmounted|nextTick|provide|inject)(?:<[^(]*>)?\s*\(/g

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(dir, entry.name)) : /\.(?:ts|vue)$/.test(entry.name) ? [join(dir, entry.name)] : [])
}

function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
}

// What a file gets from an import or declares itself (a function or variable of its own is not an auto-import)
function known(source: string): Set<string> {
  const names = new Set<string>()
  for (const m of source.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from/g)) {
    for (const part of m[1]!.split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()
      if (name) names.add(name)
    }
  }
  for (const m of source.matchAll(/\b(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]!)
  return names
}

describe('runtime files', () => {
  it('finds the runtime files', () => {
    expect(files(RUNTIME).length).toBeGreaterThan(10)
  })

  for (const file of files(RUNTIME)) {
    it(`${file.slice(RUNTIME.length + 1)} imports every Nuxt and Vue API it calls`, () => {
      const source = withoutComments(readFileSync(file, 'utf8'))
      const imported = known(source)
      const bare = [...new Set([...source.matchAll(AUTO_IMPORTED)].map(m => m[1]!))].filter(name => !imported.has(name))
      expect(bare, `import these from '#imports' or 'vue': ${bare.join(', ')}`).toEqual([])
    })
  }

  it('the check flags a bare auto-import', () => {
    const bare = [...`export const x = () => useState('a')`.matchAll(AUTO_IMPORTED)].map(m => m[1])
    expect(bare).toEqual(['useState'])
  })
})
