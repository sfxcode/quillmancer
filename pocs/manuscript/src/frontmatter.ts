// A tiny YAML writer for note frontmatter: flat maps of strings, numbers, booleans, null and lists of those. No parser,
// no dependency. Strings that YAML could misread are written double-quoted (JSON escapes are valid YAML escapes).

export type YamlScalar = string | number | boolean | null
export type YamlValue = YamlScalar | YamlScalar[]

// Plain scalars: start with a letter or digit, then only words, spaces and a few harmless marks (no `:`, `#`, quotes)
const PLAIN = /^[\p{L}\p{N}][\p{L}\p{N} _.'()/-]*$/u
const RESERVED = /^(?:true|false|null|yes|no|on|off|[yn~])$/i
// Would be read as a number, a date or a time
const NUMBERISH = /^\d[\d_.,:e+-]*$/i

export function yamlString(text: string): string {
  const plain = PLAIN.test(text) && !text.endsWith(' ') && !RESERVED.test(text) && !NUMBERISH.test(text) && Number.isNaN(Number(text))
  if (plain) {
    return text
  }
  return JSON.stringify(text).replace(/[\u0085\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
}

export function yamlScalar(value: YamlScalar): string {
  if (value === null) {
    return 'null'
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'null'
  }
  return typeof value === 'boolean' ? String(value) : yamlString(value)
}

const KEY = /^[A-Z_][\w-]*$/i

/** `---` block for a map; an empty list is `[]`, a list is a block sequence. Always ends with a newline. */
export function toFrontmatter(meta: Record<string, YamlValue>): string {
  const lines = ['---']
  for (const [key, value] of Object.entries(meta)) {
    const k = KEY.test(key) ? key : yamlString(key)
    if (Array.isArray(value)) {
      lines.push(value.length ? `${k}:` : `${k}: []`, ...value.map(v => `  - ${yamlScalar(v)}`))
    } else {
      lines.push(`${k}: ${yamlScalar(value)}`)
    }
  }
  lines.push('---')
  return `${lines.join('\n')}\n`
}
