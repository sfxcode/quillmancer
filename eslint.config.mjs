// @ts-check
import { createConfigForNuxt } from '@nuxt/eslint-config/flat'

export default createConfigForNuxt({
  features: { stylistic: { commaDangle: 'never', braceStyle: '1tbs' }, tooling: true },
  dirs: { src: ['./ui/workshop-ui/playground', './apps/demo-srd', './apps/demo-oracles', './apps/shell'] }
}).append(
  { ignores: ['**/dist/**', '**/.nuxt/**', '**/.output/**', 'fixtures/**', '**/sources/**', '**/llms-full.txt', 'docs/.generated/**', '.changeset/**'] },
  // route files are named after their URL
  { files: ['apps/*/app/pages/**/*.vue'], rules: { 'vue/multi-word-component-names': 'off' } },
  {
    rules: {
      'regexp/no-super-linear-backtracking': 'off',
      'regexp/no-obscure-range': 'off',
      'regexp/no-misleading-unicode-character': 'off',
      'regexp/no-contradiction-with-assertion': 'off',
      'vue/no-multiple-template-root': 'off',
      'vue/max-attributes-per-line': ['error', { singleline: 3 }]
    }
  }
)
