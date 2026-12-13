import { defineBuildConfig } from 'unbuild'

// Custom entries replace the module builder's defaults, so the module entry and the runtime folder are listed here.
// The plain TypeScript files of src (editor, persist, storage, ...) are compiled by scripts/build-lib.ts afterwards: an
// unbuild entry for the whole src folder would alias the module entry to dist.
export default defineBuildConfig({
  // the runtime imports files that scripts/build-lib.ts writes after this build, which unbuild reports as a warning
  failOnWarn: false,
  entries: [
    { input: 'src/module' },
    { input: 'src/runtime/', outDir: 'dist/runtime', builder: 'mkdist', declaration: true, ext: 'js' }
  ]
})
