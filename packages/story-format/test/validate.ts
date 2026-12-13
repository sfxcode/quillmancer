// A small validator for the keywords storySchema uses; enough to keep schema and drafts in step without a dependency
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- schema keywords of any shape
type S = Record<string, any>
export type { S as SchemaNode }
export function validate(schema: S, value: unknown, path = ''): string[] {
  const out: string[] = []
  if ('const' in schema && value !== schema.const) out.push(`${path} const`)
  if (schema.enum && !schema.enum.includes(value)) out.push(`${path} enum`)
  if (schema.type === 'string' && typeof value !== 'string') return [...out, `${path} string`]
  if (schema.type === 'integer' && !Number.isInteger(value)) return [...out, `${path} integer`]
  if (schema.type === 'array') {
    if (!Array.isArray(value)) return [...out, `${path} array`]
    value.forEach((v, i) => out.push(...validate(schema.items ?? {}, v, `${path}[${i}]`)))
  }
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [...out, `${path} object`]
    const o = value as Record<string, unknown>
    for (const k of schema.required ?? []) if (!(k in o)) out.push(`${path}.${k} required`)
    for (const [k, s] of Object.entries(schema.properties ?? {})) if (k in o) out.push(...validate(s as S, o[k], `${path}.${k}`))
  }
  if (schema.pattern && typeof value === 'string' && !new RegExp(schema.pattern).test(value)) out.push(`${path} pattern`)
  if (schema.oneOf && schema.oneOf.filter((s: S) => !validate(s, value, path).length).length !== 1) out.push(`${path} oneOf`)
  for (const branch of schema.allOf ?? []) {
    if (!validate(branch.if, value, path).length) out.push(...validate(branch.then, value, path))
  }
  return out
}
