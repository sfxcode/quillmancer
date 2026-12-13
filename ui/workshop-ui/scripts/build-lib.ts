// Compiles the plain TypeScript files of src (everything except the module entry and the runtime folder) into dist/
// with the same layout, so the runtime's relative imports and the `./editor`, `./persist` and `./storage` exports resolve.
// Run after `nuxt-module-build build` (see the `build` script).
import { mkdist } from 'mkdist'
import { fileURLToPath } from 'node:url'

const rootDir = fileURLToPath(new URL('..', import.meta.url))
const { writtenFiles } = await mkdist({
  rootDir,
  srcDir: 'src',
  distDir: 'dist',
  pattern: ['*.ts', 'locales/**/*.ts', '!module.ts'],
  ext: 'js',
  declaration: true,
  cleanDist: false
})
console.log(`built ${writtenFiles.length} files into dist/`)
