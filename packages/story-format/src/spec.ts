// The story format described for an AI: a Markdown text with the envelope, every list and key, the rules for refs,
// links, mentions and clues, and a short example. System-neutral; an extension passes its fields per type, value
// lists and external prefixes, and the application wraps the text into its own prompt (in any language).
import { CORE_ROLES, CORE_SECTIONS, CORE_TYPES, ENCOUNTER_PREFIX, FORMAT_ID, FORMAT_VERSION, RUMOR_TRUTHS } from './format'

export interface FieldSpec {
  key: string
  // What goes in, e.g. "number 1-10" or "one of: poor, middle, rich"
  description: string
  required?: boolean
  // The allowed values, when the field is a choice (used by the JSON Schema)
  values?: readonly string[]
}

export interface SpecOptions {
  // Entry types with a short description; default: the core types without description
  types?: ReadonlyArray<{ type: string, description: string }>
  // Fields per entry type (inside `fields`)
  fields?: Readonly<Record<string, readonly FieldSpec[]>>
  // Ref prefixes the application resolves (e.g. `creature` → "a creature of the bestiary, exact name")
  externalPrefixes?: Readonly<Record<string, string>>
  // Extra link roles besides the core ones
  roles?: readonly string[]
  // Minimum clues per secret (default 3)
  minClues?: number
  // Extension ids written into the envelope
  extensions?: readonly string[]
}

const code = (s: string) => `\`${s}\``
// The core fields of clock, event and table, left out for a type whose fields the extension describes itself
function coreFieldsText(options: SpecOptions): string {
  const own = (type: string) => (options.fields?.[type]?.length ?? 0) > 0
  const parts: string[] = []
  if (!own('clock')) parts.push(`${code('clock')} fields ${code('segments')} (whole number from 1) and ${code('filled')} (0 up to segments)`)
  if (!own('event')) parts.push(`${code('event')} field ${code('when')} (free text)`)
  if (!own('table')) parts.push(`${code('table')} field ${code('die')} (text such as "d6") and the key ${code('rows')} (${code('[{ "roll", "text" }]')}, ${code('text')} required)`)
  return parts.length ? ` Core fields (inside ${code('fields')}): ${parts.join('; ')}.` : ''
}

export function describeFormat(options: SpecOptions = {}): string {
  const types = options.types ?? CORE_TYPES.map(type => ({ type, description: '' }))
  const minClues = options.minClues ?? 3
  const roles = [...CORE_ROLES, ...(options.roles ?? [])]
  const external = Object.entries(options.externalPrefixes ?? {})
  const lines: string[] = []

  lines.push('## Format')
  lines.push(`One JSON object: ${code(`{ "format": "${FORMAT_ID}", "version": ${FORMAT_VERSION}${options.extensions?.length ? `, "extensions": ${JSON.stringify(options.extensions)}` : ''}, "campaign": {...}, "entries": [...], "encounters": [...], "sessions": [...] }`)}.`)
  lines.push('')
  lines.push('### campaign')
  lines.push(`- ${code('name')} (required), ${code('description')} (for the game master only), ${code('playerDescription')} (spoiler-free, for the players)`)
  lines.push('')
  lines.push('### entries')
  lines.push(`Every entry: ${code('ref')} (required, ${code('type:key')}, key in lower-case letters, digits and dashes, unique), ${code('type')} (required), ${code('name')} (required), optional ${code('parent')} (ref of an entry of the same type, e.g. a tavern inside a village), ${code('tags')} (list of words), ${code('fields')} (see below), ${code('links')}, ${code('description')} (for the game master), ${code('playerInfo')} (what the players may learn).`)
  lines.push('')
  lines.push('Types and their fields:')
  for (const { type, description } of types) {
    const fields = options.fields?.[type] ?? []
    const list = fields.map(f => `${code(f.key)}${f.required ? ' (required)' : ''}: ${f.description}`).join('; ')
    lines.push(`- ${code(type)}${description ? ` – ${description}` : ''}${list ? `. Fields: ${list}` : ''}`)
  }
  lines.push('')
  lines.push(`Extra keys: places may have ${code('rumors')} (${code('[{ "text", "truth", "source", "carrier" }]')}, ${code('truth')} one of ${RUMOR_TRUTHS.join(', ')}, ${code('source')} the ref of what the rumor is about, ${code('carrier')} the ref of who spreads it) and ${code('rooms')} (key rooms only: ${code('[{ "key", "name", "readAloud", "notes" }]')}); npcs may have ${code('conversations')} (${code('[{ "title", "session" (number), "place" (ref), "quest" (ref), "occasion", "goal", "opening", "topics": [{ "topic", "answer", "withholds" }], "ending", "playerText" }]')}).${coreFieldsText(options)}`)
  lines.push('')
  lines.push('### links')
  lines.push(`${code('links: [{ "target": "type:key", "role": "..." }]')} – one direction is enough. Roles: ${roles.join(', ')}; other roles are kept as free text.`)
  if (external.length) {
    lines.push(`Targets may also be: ${external.map(([prefix, text]) => `${code(`${prefix}:Name`)} (${text})`).join('; ')}.`)
  }
  lines.push('')
  lines.push('### encounters')
  lines.push(`${code(`{ "ref": "${ENCOUNTER_PREFIX}:key", "name", "place" (ref), "participants": [...], "difficulty" (easy, medium, hard or deadly), "notes" }`)}; a participant is ${code('{ "target": "npc:key" }')}${external.length ? ` or ${code(`{ "target": "${external[0]![0]}:Name", "count": 3, "name": "optional label" }`)}` : ''}.`)
  lines.push('')
  lines.push('### sessions')
  lines.push(`${code('{ "number": 1, "title", "adventure" (ref), "sections": { ... } }')}; sections: ${CORE_SECTIONS.map(code).join(', ')} (other names are allowed), each ${code('{ "text", "links": ["type:key", ...] }')} (${code('encounters')} links ${code(`${ENCOUNTER_PREFIX}:`)} refs).`)
  lines.push('')
  lines.push('### Rules')
  lines.push('- Only the JSON: no text before or after it, no comments, no trailing commas.')
  lines.push(`- Every ref you use must exist in the draft${external.length ? ` (except ${external.map(([p]) => code(`${p}:`)).join(', ')})` : ''}; ${code('parent')} only within the same type.`)
  lines.push(`- Every secret has at least ${minClues} clues: links with role ${code('clue')} pointing to the secret, or rumors with the secret as ${code('source')}.`)
  lines.push(`- In texts, ${code('@[type:key]')} mentions an entry by its ref.`)
  lines.push('- Texts are plain text or light Markdown (paragraphs, lists, **bold**, *italics*); no HTML.')
  lines.push('- Leave out what you are unsure about rather than inventing keys or values.')
  return lines.join('\n')
}
