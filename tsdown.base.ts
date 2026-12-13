import { defineConfig } from 'tsdown'

// Shared build of the library packages (core and rulesets): one ES module per entry plus declaration files in dist/.
// Data files imported by the source (JSON) are bundled, so a ruleset ships no loose data files.
export function library(entry: Record<string, string> = { index: 'src/index.ts' }) {
  return defineConfig({
    entry,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    dts: true,
    clean: true,
    sourcemap: false,
    outDir: 'dist'
  })
}
