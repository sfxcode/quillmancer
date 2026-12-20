import { existsSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vitepress'
import type { DefaultTheme } from 'vitepress'
import { writeLlmsFiles } from './llms.ts'
import type { SidebarItem } from './llms.ts'

interface GeneratedPackage {
  slug: string
  name: string
  version: string
  private: boolean
  description: string
  kind: string
  kindTitle: string
  pages: { title: string, link: string }[]
}

// docs/.vitepress/generated.json is written by `pnpm docs:sync` (scripts/docs-sync.mjs) from the README and docs folder of every package
const generatedFile = new URL('./generated.json', import.meta.url)
if (!existsSync(generatedFile)) throw new Error('docs/.vitepress/generated.json is missing: run `pnpm docs:sync` first')
const generated = JSON.parse(readFileSync(generatedFile, 'utf8')) as { kinds: { key: string, title: string }[], packages: GeneratedPackage[] }

// docs/api is written by typedoc (pnpm docs:api): the API reference of the library packages
const apiSidebarFile = new URL('../api/typedoc-sidebar.json', import.meta.url)
if (!existsSync(apiSidebarFile)) throw new Error('docs/api is missing: run `pnpm docs:api` first')
const apiSidebar = JSON.parse(readFileSync(apiSidebarFile, 'utf8')) as DefaultTheme.SidebarItem[]

const siteUrl = 'https://sfxcode.github.io/quillmancer'
const siteTitle = 'Quillmancer: write tabletop RPG campaigns with any chat AI'
const siteDescription = 'Open-source TypeScript toolkit for writing tabletop RPG (TTRPG) campaigns with any chat AI: a JSON story format, generators, prompt building blocks, free rulesets (SRD 5.2.1, Ironsworn oracles) and a Nuxt workshop UI. Works with any game system.'

const guide: DefaultTheme.SidebarItem[] = [
  {
    text: 'Guide',
    items: [
      { text: 'What is Quillmancer?', link: '/guide/' },
      { text: 'Getting started', link: '/guide/getting-started' },
      { text: 'How the packages fit', link: '/guide/packages' },
      { text: 'The demo apps', link: '/guide/demos' },
      { text: 'Contributing', link: '/guide/contributing' },
      { text: 'Extending the format', link: '/guide/extending-the-format' },
      { text: 'Releasing', link: '/guide/releasing' }
    ]
  }
]

const pageItems = (pkg: GeneratedPackage): DefaultTheme.SidebarItem[] => pkg.pages.map(page => ({ text: page.title, link: page.link }))
const packageGroup = (pkg: GeneratedPackage): DefaultTheme.SidebarItem => ({ text: pkg.name, items: pageItems(pkg) })
const byKind = (kind: string) => generated.packages.filter(pkg => pkg.kind === kind)

const sidebar: DefaultTheme.Sidebar = {
  '/guide/': guide,
  '/api/': [{ text: 'API reference', link: '/api/' }, ...apiSidebar],
  '/packages/': [
    { text: 'Packages', items: [{ text: 'All packages', link: '/packages/' }] },
    ...generated.kinds.flatMap(kind => byKind(kind.key).map(pkg => ({
      text: `${kind.title}: ${pkg.slug}`,
      collapsed: true,
      items: pageItems(pkg)
    })))
  ],
  // inside one package only that package's pages are open
  ...Object.fromEntries(generated.packages.map(pkg => [`/packages/${pkg.slug}/`, [
    { text: 'Packages', items: [{ text: 'All packages', link: '/packages/' }] },
    packageGroup(pkg)
  ]]))
}

// llms.txt and a Markdown copy of every page: guide first, then every package
const llmsGroups: SidebarItem[] = [
  ...guide.map(group => ({ text: group.text, items: group.items })),
  ...generated.packages.map(pkg => ({ text: pkg.name, items: pageItems(pkg) }))
]

export default defineConfig({
  title: siteTitle,
  description: siteDescription,
  lang: 'en-US',
  base: '/quillmancer/',
  cleanUrls: true,
  lastUpdated: true,
  ignoreDeadLinks: false,
  sitemap: { hostname: siteUrl },
  srcExclude: ['**/README.md'],

  buildEnd: (config) => {
    writeLlmsFiles(config, siteUrl, siteTitle, siteDescription, llmsGroups)
  },

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/quillmancer/favicon.svg' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/quillmancer/favicon-32.png' }],
    ['meta', { name: 'theme-color', content: '#5b6cf0' }],
    ['meta', { name: 'og:type', content: 'website' }],
    ['meta', { name: 'og:site_name', content: siteTitle }],
    ['meta', { name: 'og:title', content: siteTitle }],
    ['meta', { name: 'keywords', content: 'ttrpg, tabletop rpg, campaign generator, game master, ai, llm, story format, nuxt module, dnd, srd, worldbuilding' }],
    ['meta', { name: 'og:description', content: siteDescription }],
    ['meta', { name: 'og:image', content: `${siteUrl}/logo.png` }],
    ['meta', { name: 'twitter:card', content: 'summary' }]
  ],

  markdown: {
    theme: { light: 'github-light', dark: 'github-dark' }
  },

  vite: {
    build: { chunkSizeWarningLimit: 1000 }
  },

  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/guide/', activeMatch: '/guide/' },
      {
        text: 'Packages',
        items: generated.kinds.map(kind => ({
          text: kind.title,
          items: byKind(kind.key).map(pkg => ({ text: pkg.slug, link: `/packages/${pkg.slug}/` }))
        }))
      },
      { text: 'API', link: '/api/', activeMatch: '/api/' },
      { text: 'npm', link: 'https://www.npmjs.com/org/sfxcode' }
    ],
    sidebar,
    socialLinks: [{ icon: 'github', link: 'https://github.com/sfxcode/quillmancer' }],
    search: { provider: 'local' },
    outline: { level: [2, 3] },
    footer: {
      message: 'Released under the MIT licence. Rulesets carry the licence of their source texts.',
      copyright: 'sfxcode'
    }
  }
})
