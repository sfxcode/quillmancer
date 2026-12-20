// Collects the documentation of every workspace package into the VitePress site, so each package keeps its README and
// docs/ folder as the single source:
//
//   <package>/README.md       -> docs/packages/<slug>/index.md
//   <package>/docs/<name>.md  -> docs/packages/<slug>/<name>.md
//
// Relative links are rewritten: a link to another collected page becomes a site link, any other file in the repository
// becomes a GitHub link. Writes docs/.vitepress/generated.json (packages and pages, in sidebar order). The copied
// pages are git-ignored; run `pnpm docs:sync` (done by every docs script) after changing a README or a docs folder.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const siteDir = join(root, 'docs', 'packages')
const REPOSITORY = 'https://github.com/sfxcode/quillmancer'
const BRANCH = 'main'
const SCOPE = '@sfxcode/quillmancer-'

const KINDS = [
  { dir: 'packages', key: 'core', title: 'Core' },
  { dir: 'rulesets', key: 'rulesets', title: 'Rulesets' },
  { dir: 'ui', key: 'ui', title: 'UI' },
  { dir: 'pocs', key: 'pocs', title: 'Proofs of concept' },
  { dir: 'apps', key: 'apps', title: 'Apps' }
]

const packages = KINDS.flatMap(kind =>
  readdirSync(join(root, kind.dir))
    .filter(name => existsSync(join(root, kind.dir, name, 'package.json')))
    .map((name) => {
      const dir = join(root, kind.dir, name)
      const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
      return { dir, manifest, kind, slug: manifest.name.replace(SCOPE, ''), repoPath: `${kind.dir}/${name}` }
    })
)

// absolute source file -> site path
const pageOf = new Map()
for (const pkg of packages) {
  pageOf.set(join(pkg.dir, 'README.md'), `/packages/${pkg.slug}/`)
  const docs = join(pkg.dir, 'docs')
  if (existsSync(docs)) {
    for (const file of readdirSync(docs).filter(f => f.endsWith('.md'))) pageOf.set(join(docs, file), `/packages/${pkg.slug}/${file.replace(/\.md$/, '')}`)
  }
}

const problems = []

function rewriteLinks(text, sourceFile) {
  let inFence = false
  const lines = text.split('\n').map((line) => {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence
      return line
    }
    if (inFence) return line
    // eslint-disable-next-line regexp/no-misleading-capturing-group -- the optional angle brackets are matched on purpose
    return line.replace(/(\]\(|^\s*\[[^\]]+\]:\s*)(<?)([^)\s>]+)(>?)/g, (match, open, lt, target, gt) => {
      if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(target)) return match
      const [path, anchor] = target.split('#')
      const absolute = resolve(dirname(sourceFile), path)
      const hash = anchor ? `#${anchor}` : ''
      if (pageOf.has(absolute)) return `${open}${lt}${pageOf.get(absolute)}${hash}${gt}`
      if (!existsSync(absolute) || relative(root, absolute).startsWith('..')) {
        problems.push(`${relative(root, sourceFile)}: link ${target} points to nothing`)
        return match
      }
      const repoPath = relative(root, absolute).split('\\').join('/')
      const kind = statSync(absolute).isDirectory() ? 'tree' : 'blob'
      return `${open}${lt}${REPOSITORY}/${kind}/${BRANCH}/${repoPath}${hash}${gt}`
    })
  })
  return lines.join('\n')
}

// Text that Vue would read as a template: `{{ }}` and angle brackets that are not a known HTML tag, outside code.
const HTML_TAGS = /^(?:[abipu]|br|code|details|div|em|h[1-6]|hr|img|kbd|li|ol|pre|small|span|strong|sub|summary|sup|table|tbody|td|th|thead|tr|ul)$/i
function escapeTemplateSyntax(text) {
  let inFence = false
  return text.split('\n').map((line) => {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence
      return line
    }
    if (inFence) return line
    // split into code spans and prose
    return line.split(/(`[^`]*`)/).map((part, index) => {
      if (index % 2 === 1) return part
      return part
        .replace(/\{\{/g, '&#123;&#123;')
        .replace(/<(\/?)([A-Z][^\s>/]*)([^>]*)>/gi, (all, slash, tag, rest) => (HTML_TAGS.test(tag) && !/[|:]/.test(tag) ? all : `&lt;${slash}${tag}${rest}&gt;`))
    }).join('')
  }).join('\n')
}

const titleOf = (text, fallback) => /^#\s+(.+)$/m.exec(text)?.[1]?.replace(/[`*_]/g, '').trim() ?? fallback

function banner(pkg) {
  const { name, version, private: isPrivate } = pkg.manifest
  const source = `[source](${REPOSITORY}/tree/${BRANCH}/${pkg.repoPath})`
  return isPrivate
    ? `> Proof of concept, version ${version}, not published to npm · ${source}`
    : `> [\`${name}\`](https://www.npmjs.com/package/${name}) · version ${version} · ${source}`
}

// clean the previously copied pages (only the generated folders, never the hand-written docs/packages/index.md)
if (existsSync(siteDir)) {
  for (const entry of readdirSync(siteDir, { withFileTypes: true })) if (entry.isDirectory()) rmSync(join(siteDir, entry.name), { recursive: true })
}
mkdirSync(siteDir, { recursive: true })

const generated = []
for (const pkg of packages) {
  const out = join(siteDir, pkg.slug)
  mkdirSync(out, { recursive: true })

  const readmeFile = join(pkg.dir, 'README.md')
  const readme = readFileSync(readmeFile, 'utf8')
  const docsDir = join(pkg.dir, 'docs')
  const docFiles = existsSync(docsDir) ? readdirSync(docsDir).filter(f => f.endsWith('.md')) : []

  // sidebar order: the order in which the README first links to a page, then the rest alphabetically
  const mentioned = [...readme.matchAll(/\]\(docs\/([^)#\s]+\.md)/g)].map(m => m[1]).filter((file, i, all) => docFiles.includes(file) && all.indexOf(file) === i)
  const ordered = [...mentioned, ...docFiles.filter(f => !mentioned.includes(f)).sort()]

  const convert = (file, isReadme) => {
    let text = rewriteLinks(readFileSync(file, 'utf8'), file)
    text = escapeTemplateSyntax(text)
    if (isReadme) {
      // banner under the title, and the project's own title level stays
      text = text.replace(/^(#\s+.+)$/m, `$1\n\n${banner(pkg)}`)
    }
    const heading = titleOf(text, pkg.slug)
    const title = isReadme ? `${heading}` : `${heading} (${pkg.slug})`
    return `---\ntitle: ${JSON.stringify(title)}\noutline: [2, 3]\n---\n\n${text}`
  }

  writeFileSync(join(out, 'index.md'), convert(readmeFile, true))
  const pages = [{ title: 'Overview', link: `/packages/${pkg.slug}/` }]
  for (const file of ordered) {
    const source = join(docsDir, file)
    writeFileSync(join(out, file), convert(source, false))
    pages.push({ title: titleOf(readFileSync(source, 'utf8'), file.replace(/\.md$/, '')), link: `/packages/${pkg.slug}/${file.replace(/\.md$/, '')}` })
  }
  generated.push({
    slug: pkg.slug,
    name: pkg.manifest.name,
    version: pkg.manifest.version,
    private: Boolean(pkg.manifest.private),
    description: pkg.manifest.description ?? '',
    kind: pkg.kind.key,
    kindTitle: pkg.kind.title,
    pages
  })
}

writeFileSync(join(root, 'docs', '.vitepress', 'generated.json'), `${JSON.stringify({ kinds: KINDS.map(({ key, title }) => ({ key, title })), packages: generated }, null, 2)}\n`)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`collected ${generated.length} packages, ${generated.reduce((n, p) => n + p.pages.length, 0)} pages`)
