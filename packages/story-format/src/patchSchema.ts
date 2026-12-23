// The patch format as a JSON Schema (see ./patch): the operations as a union by `op`, the bodies of entries, encounters
// and sessions taken from `storySchema`. Lenient by default; `strict` is the structured-output profile (closed objects,
// every key required, optional keys as `anyOf` with `null`, no `oneOf`/`const`).
import { PATCH_FORMAT_ID, PATCH_VERSION } from './patch'
import { storySchema } from './schema'
import type { Schema, SchemaOptions } from './schema'

type Node = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any -- schema keywords of any shape

const text: Node = { type: 'string' }
// Nodes that allow null already are not wrapped again
const allowsNull = (node: Node): boolean => node.type === 'null' || (Array.isArray(node.type) && node.type.includes('null')) || (Array.isArray(node.anyOf) && node.anyOf.some((n: Node) => allowsNull(n)))
const nullable = (node: Node): Node => allowsNull(node) ? node : { anyOf: [node, { type: 'null' }] }
const listOf = (items: Node): Node => ({ type: 'array', items })
// The item schema of a list property (in the strict profile an optional list is `anyOf` with `null`)
const itemsOf = (node: Node): Node => (node.items ?? node.anyOf[0].items) as Node

/**
 * The patch format as a JSON Schema (draft 2020-12), from the same options as `storySchema`. The lenient schema allows
 * any JSON as the `value` of `set`. The strict profile cannot say "any JSON": there `set` takes a string, a whole
 * number, a boolean or a list of strings; anything structured is written with `replace`. `null` marks an unused key and
 * is read as missing, so `null` cannot be a value either (use `unset`).
 */
export function patchSchema(options: SchemaOptions = {}): Schema {
  const strict = options.strict === true
  const story = storySchema(options).properties as Record<string, Node>
  const body: Node = { anyOf: [itemsOf(story.entries!), itemsOf(story.encounters!), itemsOf(story.sessions!)] }
  const campaign = story.campaign!.properties as Record<string, Node>

  // One operation: its `op` and keys; the optional ones are nullable in the strict profile
  const operation = (name: string, required: Record<string, Node>, optional: Record<string, Node> = {}): Node => {
    const properties: Record<string, Node> = {
      op: strict ? { type: 'string', enum: [name] } : { const: name },
      ...required,
      ...(strict ? Object.fromEntries(Object.entries(optional).map(([k, v]) => [k, nullable(v)])) : optional)
    }
    return {
      type: 'object',
      properties,
      required: strict ? Object.keys(properties) : ['op', ...Object.keys(required)],
      ...(strict ? { additionalProperties: false } : {})
    }
  }
  const ref = { type: 'string', description: 'entry ref (type:key), encounter ref (enc:key) or session (session:<number>)' }
  const path = { ...listOf(text), description: 'key names, list indexes as strings' }
  const value: Node = strict
    ? { anyOf: [{ type: 'string' }, { type: 'integer' }, { type: 'boolean' }, listOf(text)] }
    : { description: 'any JSON value' }
  const campaignSet: Node = strict
    ? { type: 'object', properties: Object.fromEntries(Object.entries(campaign).map(([k, v]) => [k, nullable(v)])), required: Object.keys(campaign), additionalProperties: false }
    : { type: 'object' }

  const ops = [
    operation('add', { entry: body }, { after: ref, first: { type: 'boolean' } }),
    operation('remove', { ref }),
    operation('replace', { ref, entry: body }),
    operation('set', { ref, path, value }),
    operation('unset', { ref, path }),
    operation('campaign', {}, { set: campaignSet, unset: listOf(text) }),
    operation('replaceList', { list: strict ? { type: 'string', enum: ['entries', 'encounters', 'sessions'] } : { enum: ['entries', 'encounters', 'sessions'] }, items: listOf(body) })
  ]
  const opsSchema = listOf(strict ? { anyOf: ops } : { oneOf: ops })
  const properties: Record<string, Node> = {
    format: strict ? { type: 'string', enum: [PATCH_FORMAT_ID] } : { const: PATCH_FORMAT_ID },
    version: strict ? { type: 'integer', enum: [PATCH_VERSION] } : { const: PATCH_VERSION },
    ops: opsSchema
  }
  if (strict) {
    return { title: 'Story patch', type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `urn:quillmancer:story-patch:v${PATCH_VERSION}`,
    title: 'Story patch',
    type: 'object',
    properties,
    required: ['ops']
  }
}
