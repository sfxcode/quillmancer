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

/** The story format as a JSON Schema (draft 2020-12). `options.types` replaces the core types in the entry type enum, `options.extraTypes` adds to them. */
export function storySchema(options: SpecOptions = {}): Schema {
  const types = specTypes(options).map(t => t.type)
  const link = { oneOf: [ref, object({ target: ref, role: text }, ['target'])] }
  const section = object({ text, links: list(ref) })

  // Fields per type: one branch per type with its own `fields`
  const fieldBranches = types.map((type) => {
    const fields = options.fields?.[type] ?? []
    const properties = Object.fromEntries([...Object.entries(CORE_FIELDS[type] ?? {}) as Array<[string, Schema]>, ...fields.map(f => [f.key, {
      description: f.description,
      ...(f.values?.length ? { enum: [...f.values] } : {})
    }] as [string, Schema])])
    const required = fields.filter(f => f.required).map(f => f.key)
    return {
      if: object({ type: { const: type } }, ['type']),
      then: object({ fields: object(properties, required) })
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

  return {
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
}
