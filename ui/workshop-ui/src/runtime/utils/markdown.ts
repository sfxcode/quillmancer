// Safe Markdown for AI-written story texts. The Comark parser runs without its default plugins, so raw HTML and the
// `::component` / `:inline{}` syntax stay plain text. `sanitizeNodes` then keeps only an allowlist of plain tags and
// http(s)/mailto links as a second line of defence: everything else is replaced by its text.
import { createMarkdownParser } from 'comark/core'
import { autoCloseMarkdown } from 'comark/auto-close'
import { h } from 'vue'
import type { VNode } from 'vue'

export type MarkdownNode = string | [string, Record<string, unknown>, ...MarkdownNode[]]

const TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'del', 'code', 'pre', 'ul', 'ol', 'li', 'blockquote', 'br', 'hr', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td'])
const VOID = new Set(['br', 'hr'])
const SAFE_LINK = /^(?:https?:\/\/|mailto:)/i

// Deeper than any real story text; a tree below this depth is flattened to its text (no recursion on hostile input)
const MAX_DEPTH = 48

function textOf(node: unknown): string {
  let out = ''
  const stack: unknown[] = [node]
  while (stack.length) {
    const item = stack.pop()
    if (typeof item === 'string') out += item
    else if (Array.isArray(item) && typeof item[0] === 'string') {
      for (let i = item.length - 1; i >= 2; i--) stack.push(item[i])
    }
  }
  return out
}

export function sanitizeNodes(nodes: readonly unknown[], depth = 0): MarkdownNode[] {
  return nodes.flatMap((node): MarkdownNode[] => {
    if (typeof node === 'string') return [node]
    if (!Array.isArray(node) || typeof node[0] !== 'string') return []
    if (depth >= MAX_DEPTH) {
      const text = textOf(node)
      return text ? [text] : []
    }
    const [tag, props, ...rest] = node as [string, Record<string, unknown> | undefined, ...unknown[]]
    const children = sanitizeNodes(rest, depth + 1)
    if (tag === 'img') return typeof props?.alt === 'string' ? [props.alt] : []
    if (!TAGS.has(tag)) return children
    if (VOID.has(tag)) return [[tag, {}]]
    if (tag === 'a') {
      const href = typeof props?.href === 'string' ? props.href.trim() : ''
      if (!SAFE_LINK.test(href)) return children
      return [['a', { href, target: '_blank', rel: 'noopener noreferrer nofollow' }, ...children]]
    }
    return [[tag, {}, ...children]]
  })
}

// The parser has no plugins (raw HTML, Comark components, attributes and frontmatter stay plain text). It comes from the
// light `comark/core` entry, not the full `comark` index that bundles every default plugin. `autoClose` only closes
// unterminated markup while an answer streams. A parse that throws (e.g. a stack overflow on a hostile text) falls back to
// one plain paragraph, so the text stays visible.
export type SafeParse = (text: string, streaming?: boolean) => Promise<MarkdownNode[]>

export function createSafeParser(options: { autoClose?: boolean } = {}): SafeParse {
  const parse = createMarkdownParser({
    autoClose: options.autoClose
      ? (markdown: string, streaming?: boolean) => autoCloseMarkdown(markdown, { syntax: false, attributes: false, frontmatter: false, dropTrailingOpeners: streaming === true })
      : undefined
  }) as unknown as (text: string, options?: { streaming?: boolean }) => Promise<{ nodes: unknown[] }>
  return async (text, streaming = false) => {
    try {
      return sanitizeNodes((await parse(text, streaming ? { streaming: true } : undefined)).nodes)
    } catch {
      return text ? [['p', {}, text]] : []
    }
  }
}

// Renders a sanitized tree with plain elements (no component lookup, so a host's `Prose*` components never apply, and no
// async setup, so no `Suspense` boundary is needed anywhere). Only the allowlisted tags and attributes reach this point.
export function renderNodes(nodes: readonly MarkdownNode[]): VNode[] | string[] {
  return nodes.map((node, index) => {
    if (typeof node === 'string') return node
    const [tag, props, ...children] = node
    return h(tag, { ...props, key: index }, VOID.has(tag) ? undefined : renderNodes(children) as VNode[])
  }) as VNode[]
}
