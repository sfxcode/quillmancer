// The story format as a JSON Schema (draft 2020-12), from the same options as the text spec: for AIs and tools that
// take a schema for structured output, and for editors. It describes the shape, not the rules across the draft (refs
// that resolve, clues per secret); those stay with checkDraft. Lenient where the reader is lenient: unknown keys are
// allowed, so a schema-valid draft is never refused for an extra key.
import { CORE_FIELDS, CORE_SECTIONS, DIFFICULTIES, ENCOUNTER_PREFIX, FORMAT_ID, FORMAT_VERSION, REF_KEYS, RUMOR_TRUTHS } from './format'
import type { RefOwner } from './format'
import { specTypes } from './spec'
import type { SpecOptions } from './spec'

/** A JSON Schema as plain data. */
export type Schema = Record<string, unknown>

const text = { type: 'string' }
// Entry refs are `type:key`; external ones (`creature:Name`) may hold spaces and capitals
const ref = { type: 'string', pattern: '^[a-z][a-zA-Z0-9]*:.+$' }
// The ref keys of an object, from the table the checker reads
const refKeys = (owner: RefOwner): Record<string, Schema> => Object.fromEntries(REF_KEYS[owner].map(key => [key, ref]))
const list = (items: Schema): Schema => ({ type: 'array', items })
const object = (properties: Record<string, Schema>, required: string[] = []): Schema =>
  ({ type: 'object', properties, ...(required.length ? { required } : {}) })

/** Options of `storySchema`: those of the text spec, and the strict profile for structured-output modes. */
export interface SchemaOptions extends SpecOptions {
  /**
   * The strict structured-output profile (OpenAI-style strict mode and similar): every object closed
   * (`additionalProperties: false`), every key required, optional keys as `anyOf` with `null`, no `oneOf`/`const`/`allOf`.
   * Default false: the lenient schema, unchanged.
   */
  strict?: boolean
}

type Node = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any -- schema keywords of any shape

const nullable = (node: Node): Node => {
  const { description, ...rest } = node
  const options = Array.isArray(rest.anyOf) ? rest.anyOf as Node[] : [rest]
  return { ...(description ? { description } : {}), anyOf: [...options, { type: 'null' }] }
}

// The fields of all types in one closed object (the per-type `if/then` branches have no strict form): the union of the
// declared keys, a value choice keeps its `enum` only when every type that declares the key lists values. Keys not
// declared cannot be written; a field without a declared type is text.
function strictFields(branches: Node[]): Node {
  const byKey = new Map<string, Node[]>()
  for (const properties of branches) for (const [key, def] of Object.entries(properties)) byKey.set(key, [...(byKey.get(key) ?? []), def])
  const properties: Record<string, Node> = {}
  for (const [key, defs] of byKey) {
    const types = new Set(defs.map(d => d.type ?? 'string'))
    const type = types.size === 1 ? [...types][0] : 'string'
    const description = defs.find(d => d.description)?.description
    const values = defs.every(d => d.enum) ? [...new Set(defs.flatMap(d => d.enum as string[]))] : undefined
    const minimum = defs.every(d => d.minimum === defs[0]!.minimum) ? defs[0]!.minimum : undefined
    properties[key] = nullable({ type, ...(values ? { enum: values } : {}), ...(minimum === undefined ? {} : { minimum }), ...(description ? { description } : {}) })
  }
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}

// The lenient schema in its strict form. `fields` is replaced by the merged closed object (see strictFields).
function strictNode(node: Node, fields?: Node): Node {
  const out: Node = {}
  for (const [key, value] of Object.entries(node)) {
    if (key === 'allOf' || key === 'if' || key === 'then') continue
    if (key === 'oneOf' || key === 'anyOf') out.anyOf = (value as Node[]).map(n => strictNode(n, fields))
    else if (key === 'const') Object.assign(out, { type: typeof value === 'number' ? 'integer' : 'string', enum: [value] })
    else if (key === 'items') out.items = strictNode(value as Node, fields)
    else if (key === 'type' && Array.isArray(value)) out.anyOf = (value as string[]).map(type => ({ type }))
    else if (key !== 'properties') out[key] = value
  }
  if (out.enum && !out.type && !out.anyOf) out.type = 'string'
  if (node.properties) {
    const required = new Set<string>(node.required ?? [])
    const properties: Record<string, Node> = {}
    for (const [key, child] of Object.entries(node.properties as Record<string, Node>)) {
      const strict = key === 'fields' && fields ? fields : strictNode(child, fields)
      properties[key] = required.has(key) ? strict : nullable(strict)
    }
    out.properties = properties
    out.required = Object.keys(properties)
    out.additionalProperties = false
  }
  return out
}

/**
 * The story format as a JSON Schema (draft 2020-12). `options.types` replaces the core types in the entry type enum,
 * `options.extraTypes` adds to them. With `options.strict` the strict structured-output profile (see `SchemaOptions`).
 */
export function storySchema(options: SchemaOptions = {}): Schema {
  const types = specTypes(options).map(t => t.type)
  const link = { oneOf: [ref, object({ target: ref, role: text }, ['target'])] }
  const section = object({ text, links: list(ref) })

  // Fields per type: one branch per type with its own `fields`
  const fieldProperties = types.map((type) => {
    const fields = options.fields?.[type] ?? []
    return Object.fromEntries([...Object.entries(CORE_FIELDS[type] ?? {}) as Array<[string, Schema]>, ...fields.map(f => [f.key, {
      description: f.description,
      ...(f.values?.length ? { enum: [...f.values] } : {})
    }] as [string, Schema])])
  })
  const fieldBranches = types.map((type, i) => {
    const required = (options.fields?.[type] ?? []).filter(f => f.required).map(f => f.key)
    return {
      if: object({ type: { const: type } }, ['type']),
      then: object({ fields: object(fieldProperties[i]!, required) })
    }
  })

  const entry = {
    ...object({
      // The same shape as REF_PATTERN, without its groups
      ref: { type: 'string', pattern: '^[a-z][a-zA-Z0-9]*:[a-z0-9][a-z0-9-]*$' },
      type: { enum: types },
      name: text,
      parent: ref,
      tags: list(text),
      fields: { type: 'object' },
      links: list(link),
      description: text,
      playerInfo: text,
      // The list of a table's rows (its other core fields are in `fields`, see CORE_FIELDS)
      rows: list(object({ roll: { type: ['string', 'integer'] }, text }, ['text'])),
      rumors: list(object({ text, truth: { enum: [...RUMOR_TRUTHS] }, ...refKeys('rumor') }, ['text'])),
      rooms: list(object({ key: text, name: text, readAloud: text, notes: text }, ['name'])),
      conversations: list(object({
        title: text,
        session: { type: 'integer', minimum: 1 },
        ...refKeys('conversation'),
        occasion: text,
        goal: text,
        opening: text,
        topics: list(object({ topic: text, answer: text, withholds: text }, ['topic'])),
        ending: text,
        playerText: text
      }, ['title']))
    }, ['ref', 'type', 'name']),
    allOf: fieldBranches
  }

  const encounter = object({
    ref: { type: 'string', pattern: `^${ENCOUNTER_PREFIX}:[a-z0-9][a-z0-9-]*$` },
    name: text,
    ...refKeys('encounter'),
    participants: list({ oneOf: [ref, object({ target: ref, count: { type: 'integer', minimum: 1 }, name: text }, ['target'])] }),
    difficulty: { enum: [...DIFFICULTIES] },
    notes: text
  }, ['ref', 'name'])

  const session = object({
    number: { type: 'integer', minimum: 1 },
    title: text,
    ...refKeys('session'),
    sections: object(Object.fromEntries(CORE_SECTIONS.map(s => [s, section])))
  }, ['number', 'title'])

  const full = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `urn:quillmancer:story:v${FORMAT_VERSION}`,
    title: 'Story draft',
    ...object({
      format: { const: FORMAT_ID },
      version: { const: FORMAT_VERSION },
      extensions: options.extensions?.length ? { type: 'array', items: { enum: [...options.extensions] } } : list(text),
      campaign: object({ name: text, description: text, playerDescription: text }, ['name']),
      entries: list(entry),
      encounters: list(encounter),
      sessions: list(session)
    }, ['campaign', 'entries'])
  }
  if (!options.strict) return full
  // `$schema` and `$id` are left out: providers take the schema as a parameter and some reject the identifiers
  const { $schema: _schema, $id: _id, ...rest } = full
  return strictNode(rest, strictFields(fieldProperties))
}
