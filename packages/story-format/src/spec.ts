// The story format described for an AI: a Markdown text with the envelope, every list and key, the rules for refs,
// links, mentions and clues, and a short example. System-neutral; an extension passes its fields per type, value
// lists and external prefixes, and the application wraps the text into its own prompt (in any language).
import type { Locale } from './locales'
import { FORMAT_DE } from './locales/de'
import { CORE_ROLES, CORE_SECTIONS, CORE_TYPES, ENCOUNTER_PREFIX, FORMAT_ID, FORMAT_VERSION, RUMOR_TRUTHS } from './format'

/** A field of an entry type described for the AI (and the schema). */
export interface FieldSpec {
  key: string
  // What goes in, e.g. "number 1-10" or "one of: poor, middle, rich"
  description: string
  required?: boolean
  // The allowed values, when the field is a choice (used by the JSON Schema)
  values?: readonly string[]
}

/** What an extension adds to the story format; the same options serve `describeFormat` and `storySchema`. Note: `types` replaces the core types, `extraTypes` adds to them. */
export interface SpecOptions {
  /**
   * Entry types with a short description. REPLACES the core types (default: the core types without description), so
   * pass the core types too when you want to keep them. To add types to the core ones use `extraTypes`.
   */
  types?: ReadonlyArray<{ type: string, description: string }>
  /**
   * Entry types added to the core types (or to `types`), like `CheckOptions.types`: a plain name or a type with a short
   * description. A type that is already there is not repeated.
   */
  extraTypes?: ReadonlyArray<string | { type: string, description: string }>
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

/**
 * The entry types of the options: `types` (default: the core types) plus `extraTypes`, without repeats.
 * @internal
 */
export function specTypes(options: SpecOptions): Array<{ type: string, description: string }> {
  const base = options.types ?? CORE_TYPES.map(type => ({ type, description: '' }))
  const seen = new Set(base.map(t => t.type))
  const added: Array<{ type: string, description: string }> = []
  for (const extra of options.extraTypes ?? []) {
    const item = typeof extra === 'string' ? { type: extra, description: '' } : extra
    if (seen.has(item.type)) continue
    seen.add(item.type)
    added.push(item)
  }
  return [...base, ...added]
}

const code = (s: string) => `\`${s}\``

/**
 * The prose of the format description per locale. Keys, values, roles and the JSON shapes stay English (they are the
 * format), only the explanations around them are translated.
 */
export interface FormatTexts {
  except: string
  oneObject: string
  campaignName: string
  campaignDescription: string
  campaignPlayerDescription: string
  entryIntro: (c: typeof code) => string
  typesAndFields: string
  fieldsLabel: string
  required: string
  extraKeys: (truths: string, core: string) => string
  coreFields: (parts: string[]) => string
  coreClock: string
  coreEvent: string
  coreTable: string
  linksText: (roles: string) => string
  targetsMay: string
  encounters: (external: boolean) => string
  sessions: (sections: string, prefix: string) => string
  rules: string
  onlyJson: string
  refsExist: (except: string) => string
  clues: (min: number) => string
  mentions: string
  plainText: string
  leaveOut: string
}

const FORMAT_TEXTS: Record<Locale, FormatTexts> = {
  en: {
    except: 'except',
    oneObject: 'One JSON object',
    campaignName: '(required)',
    campaignDescription: '(for the game master only)',
    campaignPlayerDescription: '(spoiler-free, for the players)',
    entryIntro: c => `Every entry: ${c('ref')} (required, ${c('type:key')}, key in lower-case letters, digits and dashes, unique), ${c('type')} (required), ${c('name')} (required), optional ${c('parent')} (ref of an entry of the same type, e.g. a tavern inside a village), ${c('tags')} (list of words), ${c('fields')} (see below), ${c('links')}, ${c('description')} (for the game master), ${c('playerInfo')} (what the players may learn).`,
    typesAndFields: 'Types and their fields:',
    fieldsLabel: 'Fields',
    required: 'required',
    extraKeys: (truths, core) => `Extra keys: places may have ${code('rumors')} (${code('[{ "text", "truth", "source", "carrier" }]')}, ${code('truth')} one of ${truths}, ${code('source')} the ref of what the rumor is about, ${code('carrier')} the ref of who spreads it) and ${code('rooms')} (key rooms only: ${code('[{ "key", "name", "readAloud", "notes" }]')}); npcs may have ${code('conversations')} (${code('[{ "title", "session" (number), "place" (ref), "quest" (ref), "occasion", "goal", "opening", "topics": [{ "topic", "answer", "withholds" }], "ending", "playerText" }]')}).${core}`,
    coreFields: parts => ` Core fields (inside ${code('fields')}): ${parts.join('; ')}.`,
    coreClock: `${code('clock')} fields ${code('segments')} (whole number from 1) and ${code('filled')} (0 up to segments)`,
    coreEvent: `${code('event')} field ${code('when')} (free text)`,
    coreTable: `${code('table')} field ${code('die')} (text such as "d6") and the key ${code('rows')} (${code('[{ "roll", "text" }]')}, ${code('text')} required)`,
    linksText: roles => ` – one direction is enough. Roles: ${roles}; other roles are kept as free text.`,
    targetsMay: 'Targets may also be',
    encounters: external => `; a participant is ${code('{ "target": "npc:key" }')}${external ? ' or ' : ''}`,
    sessions: (sections, prefix) => `; sections: ${sections} (other names are allowed), each ${code('{ "text", "links": ["type:key", ...] }')} (${code('encounters')} links ${code(`${prefix}:`)} refs).`,
    rules: 'Rules',
    onlyJson: 'Only the JSON: no text before or after it, no comments, no trailing commas.',
    refsExist: except => `Every ref you use must exist in the draft${except}; ${code('parent')} only within the same type.`,
    clues: min => `Every secret has at least ${min} clues: links with role ${code('clue')} pointing to the secret, or rumors with the secret as ${code('source')}.`,
    mentions: `In texts, ${code('@[type:key]')} mentions an entry by its ref.`,
    plainText: 'Texts are plain text or light Markdown (paragraphs, lists, **bold**, *italics*); no HTML.',
    leaveOut: 'Leave out what you are unsure about rather than inventing keys or values.'
  },
  de: FORMAT_DE
}

// The core fields of clock, event and table, left out for a type whose fields the extension describes itself
function coreFieldsText(options: SpecOptions, t: FormatTexts): string {
  const own = (type: string) => (options.fields?.[type]?.length ?? 0) > 0
  const parts: string[] = []
  if (!own('clock')) parts.push(t.coreClock)
  if (!own('event')) parts.push(t.coreEvent)
  if (!own('table')) parts.push(t.coreTable)
  return parts.length ? t.coreFields(parts) : ''
}

/** `locale` translates the explanations; keys, values and the descriptions an extension passes stay as they are */
export function describeFormat(options: SpecOptions = {}, locale: Locale = 'en'): string {
  const t = FORMAT_TEXTS[locale]
  const types = specTypes(options)
  const minClues = options.minClues ?? 3
  const roles = [...CORE_ROLES, ...(options.roles ?? [])]
  const external = Object.entries(options.externalPrefixes ?? {})
  const lines: string[] = []

  lines.push('## Format')
  lines.push(`${t.oneObject}: ${code(`{ "format": "${FORMAT_ID}", "version": ${FORMAT_VERSION}${options.extensions?.length ? `, "extensions": ${JSON.stringify(options.extensions)}` : ''}, "campaign": {...}, "entries": [...], "encounters": [...], "sessions": [...] }`)}.`)
  lines.push('')
  lines.push('### campaign')
  lines.push(`- ${code('name')} ${t.campaignName}, ${code('description')} ${t.campaignDescription}, ${code('playerDescription')} ${t.campaignPlayerDescription}`)
  lines.push('')
  lines.push('### entries')
  lines.push(t.entryIntro(code))
  lines.push('')
  lines.push(t.typesAndFields)
  for (const { type, description } of types) {
    const fields = options.fields?.[type] ?? []
    const list = fields.map(f => `${code(f.key)}${f.required ? ` (${t.required})` : ''}: ${f.description}`).join('; ')
    lines.push(`- ${code(type)}${description ? ` – ${description}` : ''}${list ? `. ${t.fieldsLabel}: ${list}` : ''}`)
  }
  lines.push('')
  lines.push(t.extraKeys(RUMOR_TRUTHS.join(', '), coreFieldsText(options, t)))
  lines.push('')
  lines.push('### links')
  lines.push(`${code('links: [{ "target": "type:key", "role": "..." }]')}${t.linksText(roles.join(', '))}`)
  if (external.length) {
    lines.push(`${t.targetsMay}: ${external.map(([prefix, text]) => `${code(`${prefix}:Name`)} (${text})`).join('; ')}.`)
  }
  lines.push('')
  lines.push('### encounters')
  lines.push(`${code(`{ "ref": "${ENCOUNTER_PREFIX}:key", "name", "place" (ref), "participants": [...], "difficulty" (easy, medium, hard or deadly), "notes" }`)}${t.encounters(external.length > 0)}${external.length ? code(`{ "target": "${external[0]![0]}:Name", "count": 3, "name": "optional label" }`) : ''}.`)
  lines.push('')
  lines.push('### sessions')
  lines.push(`${code('{ "number": 1, "title", "adventure" (ref), "sections": { ... } }')}${t.sessions(CORE_SECTIONS.map(code).join(', '), ENCOUNTER_PREFIX)}`)
  lines.push('')
  lines.push(`### ${t.rules}`)
  lines.push(`- ${t.onlyJson}`)
  lines.push(`- ${t.refsExist(external.length ? ` (${t.except} ${external.map(([p]) => code(`${p}:`)).join(', ')})` : '')}`)
  lines.push(`- ${t.clues(minClues)}`)
  lines.push(`- ${t.mentions}`)
  lines.push(`- ${t.plainText}`)
  lines.push(`- ${t.leaveOut}`)
  return lines.join('\n')
}
