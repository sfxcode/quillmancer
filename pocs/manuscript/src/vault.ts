import type { Loose, StoryDraft } from '@sfxcode/quillmancer-story-format'
import { toFrontmatter } from './frontmatter'
import type { YamlValue } from './frontmatter'

// Story format -> an Obsidian vault: one Markdown note per entry, encounter and session, `@[type:key]` mentions as
// wiki links, YAML frontmatter, and an index note. Pure and deterministic: no files, no clock, no randomness.
// Headings are English; the format has no locale to follow.

export interface VaultFile {
  // Relative, with `/`, never absolute, never `..`
  path: string
  content: string
}

export interface VaultFinding {
  level: 'warning' | 'hint'
  code: 'unknownMention' | 'unknownLink' | 'unknownParent' | 'renamedNote' | 'duplicateRef' | 'skippedEntry'
  // Where it was found: `npc:oswin.description`
  path: string
  text: string
}

export interface VaultOptions {
  // Folder per entry type, merged over `TYPE_FOLDERS`; `Encounters` and `Sessions` can be set with the keys `enc` and `session`
  folders?: Record<string, string>
  // Write `<Campaign name>.md`, the index of all notes (default true)
  includeIndex?: boolean
  // YAML frontmatter (default true); when false the same facts are a list at the top of the note
  frontmatter?: boolean
}

export interface VaultResult {
  files: VaultFile[]
  findings: VaultFinding[]
}

/** Folder of each core entry type; any other type gets its title-cased plural (`caravanStop` -> `Caravan stops`). */
export const TYPE_FOLDERS: Readonly<Record<string, string>> = {
  adventure: 'Adventures',
  place: 'Places',
  npc: 'NPCs',
  faction: 'Factions',
  quest: 'Quests',
  secret: 'Secrets',
  item: 'Items',
  clock: 'Clocks',
  event: 'Events',
  note: 'Notes',
  table: 'Tables',
  enc: 'Encounters',
  session: 'Sessions'
}

const SECTION_ORDER = ['characters', 'opening', 'scenes', 'secrets', 'places', 'npcs', 'encounters', 'rewards']
const RESERVED_KEYS = new Set(['ref', 'type', 'name', 'tags', 'parent', 'aliases', 'difficulty', 'place', 'number', 'adventure'])
// Illegal characters and control characters become a space; format characters (bidi overrides, zero-width, BOM) vanish
const ILLEGAL = /[\\/:*?"<>|#^[\]\p{Cc}]/gu
const FORMAT = /\p{Cf}/gu
// Tested on the NFKC form of the part before the first dot, so fullwidth letters and superscript digits count
const WINDOWS_DEVICE = /^(?:con|conin\$|conout\$|prn|aux|nul|com[1-9]|lpt[1-9])$/i
const REF_PATTERN = /^[a-z][a-zA-Z0-9]*:[a-z0-9][a-z0-9-]*$/

/**
 * A safe note name: no character that is illegal on Windows, macOS or in an Obsidian link (`\ / : * ? " < > | # ^ [ ]`,
 * control characters), whitespace collapsed, no `..`, no leading or trailing dots or spaces, no Windows device name
 * (`CON` becomes `CON_`; the part before the first dot is checked, case-insensitively, after NFKC and without trailing
 * spaces), no Unicode format or control character, NFC, at most `max` characters, never empty.
 */
export function sanitizeName(raw: unknown, fallback = 'Untitled', max = 80): string {
  let name = String(raw ?? '').normalize('NFC').replace(FORMAT, '').replace(ILLEGAL, ' ').replace(/\.{2,}/g, '.').replace(/\s+/g, ' ').trim()
  name = [...name].slice(0, max).join('').replace(/^[. ]+|[. ]+$/g, '')
  // Windows ignores trailing dots and spaces in the device part, so `con .txt` is `con`
  const device = name.split('.')[0]!.trimEnd()
  if (WINDOWS_DEVICE.test(device.normalize('NFKC'))) {
    name = `${device}_${name.slice(name.includes('.') ? name.indexOf('.') : name.length)}`
  }
  return name || fallback
}

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')
const objects = (value: unknown): Loose[] =>
  (Array.isArray(value) ? value.filter((v): v is Loose => !!v && typeof v === 'object') : [])
const capitalize = (text: string): string => (text ? text[0]!.toUpperCase() + text.slice(1) : text)
const keyOf = (ref: string): string => ref.slice(ref.indexOf(':') + 1)
// Display names keep no brackets: a quoted `[[x]]` in a property would be read as a link by Obsidian
const plain = (text: string): string => text.replace(/\[/g, '(').replace(/\]/g, ')')
const quote = (text: string): string => text.split('\n').map(line => `> ${line}`.trimEnd()).join('\n')
const tagOf = (text: string): string => text.trim().replace(/[\s#]+/g, '-').replace(/[^\p{L}\p{N}_/-]/gu, '')
const linkParts = (link: unknown): { target: string, role: string } =>
  typeof link === 'string' ? { target: link.trim(), role: '' } : { target: str((link as Loose)?.target), role: str((link as Loose)?.role) }

function folderFor(type: string, folders: Record<string, string>): string {
  const own = folders[type] ?? TYPE_FOLDERS[type]
  const words = own ?? (() => {
    const title = capitalize(type.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase())
    return title.endsWith('s') ? title : `${title}s`
  })()
  const parts = words.split('/').map(part => part.trim()).filter(part => part && part !== '.' && part !== '..')
  return parts.map(part => sanitizeName(part, 'Notes')).join('/') || 'Notes'
}

interface Item {
  ref: string
  type: string
  wanted: string
  folder: string
  source: Loose
  name: string
}

export function draftToVault(draft: StoryDraft, options: VaultOptions = {}): VaultResult {
  const folders = options.folders ?? {}
  // Folders that differ only in case (`NPCs`, `Npcs`) are one folder: the first spelling wins, per path prefix
  const spelling = new Map<string, string>()
  const unify = (folder: string): string => {
    let key = ''
    return folder.split('/').map((part) => {
      key += `/${part.toLowerCase()}`
      if (!spelling.has(key)) spelling.set(key, part)
      return spelling.get(key)!
    }).join('/')
  }
  const withFrontmatter = options.frontmatter ?? true
  const findings: VaultFinding[] = []
  const finding = (level: VaultFinding['level'], code: VaultFinding['code'], path: string, text: string) =>
    findings.push({ level, code, path, text })

  const campaign: Loose = draft.campaign ?? {}
  const campaignName = str(campaign.name) || 'Campaign'

  // One shared name table: every note gets its final, unique (case-insensitive) name here, and every link reads it
  const items: Item[] = []
  const add = (kind: 'entry' | 'enc' | 'session', source: Loose, index: number) => {
    const ref = kind === 'session' ? `session:${Number(source.number) || index + 1}` : str(source.ref)
    const type = kind === 'entry' ? str(source.type) || (ref.includes(':') ? ref.slice(0, ref.indexOf(':')) : 'note') : kind
    const pad = String(Number(source.number) || index + 1).padStart(2, '0')
    const wanted = kind === 'session' ? `Session ${pad}` : str(source.name) || keyOf(ref)
    items.push({ ref, type, wanted, folder: unify(folderFor(type, folders)), source, name: '' })
  }
  objects(draft.entries).forEach((entry, i) => {
    if (str(entry.ref)) {
      add('entry', entry, i)
    } else {
      finding('warning', 'skippedEntry', `entries[${i}]`, 'An entry without a ref has no note.')
    }
  })
  objects(draft.encounters).forEach((enc, i) => str(enc.ref) && add('enc', enc, i))
  objects(draft.sessions).forEach((session, i) => add('session', session, i))

  const taken = new Set<string>()
  const claim = (name: string): boolean => !taken.has(name.toLowerCase()) && !!taken.add(name.toLowerCase())
  const indexName = sanitizeName(campaignName, 'Campaign')
  if (options.includeIndex ?? true) {
    claim(indexName)
  }
  const names = new Map<string, string>()
  for (const item of items) {
    const base = sanitizeName(item.wanted, sanitizeName(keyOf(item.ref)))
    let name = base
    if (!claim(name)) {
      name = `${base} (${sanitizeName(keyOf(item.ref), 'copy', 40)})`
      for (let n = 2; !claim(name); n++) {
        name = `${base} (${sanitizeName(keyOf(item.ref), 'copy', 40)}) ${n}`
      }
    }
    item.name = name
    if (names.has(item.ref)) {
      finding('warning', 'duplicateRef', item.ref, `The ref ${item.ref} is used twice; links go to the first note.`)
    } else {
      names.set(item.ref, name)
    }
    if (name !== item.wanted.trim()) {
      finding('hint', 'renamedNote', item.ref, `The note is named "${name}" (wanted "${item.wanted}").`)
    }
  }

  // A wiki link to the note, or null; refs that cannot name a note of the draft (`creature:Wolf`) are external
  const wiki = (ref: string): string | null => (names.has(ref) ? `[[${names.get(ref)}]]` : null)
  const link = (ref: string, path: string, code: VaultFinding['code'] = 'unknownLink'): string => {
    const found = wiki(ref)
    if (found) {
      return found
    }
    if (REF_PATTERN.test(ref)) {
      finding('hint', code, path, `${ref} points to no note; it is kept as text.`)
    }
    return ref.startsWith('ref:') ? ref.slice(4) : ref
  }
  const text = (value: unknown, path: string): string =>
    str(value).replace(/@\[([^\]]+)\]/g, (whole, ref: string) => {
      const found = wiki(ref.trim())
      if (!found && REF_PATTERN.test(ref.trim())) {
        finding('hint', 'unknownMention', path, `${ref.trim()} points to no note; the mention is kept as text.`)
      }
      return found ?? whole
    })

  const files: VaultFile[] = []
  const put = (item: { folder?: string, name: string }, body: string) =>
    files.push({ path: `${item.folder ? `${item.folder}/` : ''}${item.name}.md`, content: body.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n' })

  // Frontmatter, or the same facts as a list when frontmatter is off; list values keep their wiki links
  const head = (meta: Record<string, YamlValue>): string => {
    if (withFrontmatter) {
      return `${toFrontmatter(meta)}\n`
    }
    const lines = Object.entries(meta).map(([k, v]) => `- **${capitalize(k)}:** ${Array.isArray(v) ? v.join(', ') : String(v)}`)
    return `${lines.join('\n')}\n\n`
  }

  for (const item of items) {
    const src = item.source
    const at = (key: string) => `${item.ref}.${key}`
    const out: string[] = []
    const meta: Record<string, YamlValue> = { ref: item.ref, type: item.type }

    if (item.type === 'session') {
      meta.name = plain(str(src.title) || item.name)
      meta.number = Number(src.number) || 0
      meta.tags = ['session']
      if (str(src.adventure)) {
        meta.adventure = link(str(src.adventure), at('adventure'))
      }
      const sections: Loose = src.sections && typeof src.sections === 'object' ? src.sections : {}
      const keys = [...SECTION_ORDER.filter(k => k in sections), ...Object.keys(sections).filter(k => !SECTION_ORDER.includes(k))]
      for (const key of keys) {
        const section: Loose = sections[key] ?? {}
        const refs = (Array.isArray(section.links) ? section.links : []).map(l => String(l).trim()).filter(Boolean)
        if (!str(section.text) && !refs.length) {
          continue
        }
        out.push(`## ${capitalize(key)}`, '', ...(str(section.text) ? [text(section.text, at(`sections.${key}.text`)), ''] : []))
        out.push(...refs.map(r => `- ${link(r, at(`sections.${key}.links`))}`), '')
      }
    } else if (item.type === 'enc') {
      meta.name = plain(str(src.name) || item.name)
      meta.tags = ['encounter']
      if (str(src.place)) {
        meta.place = link(str(src.place), at('place'))
      }
      if (str(src.difficulty)) {
        meta.difficulty = str(src.difficulty)
      }
      if (str(src.notes)) {
        out.push(text(src.notes, at('notes')), '')
      }
      const participants = objects(src.participants)
      if (participants.length) {
        out.push('## Participants', '')
        for (const p of participants) {
          const target = str(p.target)
          const who = wiki(target) ?? (str(p.name) || (target.includes(':') ? keyOf(target) : target))
          const count = Number(p.count) > 1 ? `${Number(p.count)} × ` : ''
          out.push(`- ${count}${who}${wiki(target) && str(p.name) ? ` (${str(p.name)})` : ''}`)
        }
        out.push('')
      }
    } else {
      meta.name = plain(str(src.name) || item.name)
      const tags = [tagOf(item.type), ...(Array.isArray(src.tags) ? src.tags.map(t => tagOf(String(t))) : [])]
      meta.tags = [...new Set(tags.filter(Boolean))]
      if (str(src.parent)) {
        meta.parent = link(str(src.parent), at('parent'), 'unknownParent')
      }
      const fields: Loose = src.fields && typeof src.fields === 'object' ? src.fields : {}
      for (const [key, value] of Object.entries(fields)) {
        if (value === null || value === undefined || value === '') {
          continue
        }
        const k = RESERVED_KEYS.has(key) ? `field_${key}` : key
        if (typeof value === 'string') {
          meta[k] = value.startsWith('ref:') ? link(value.slice(4), at(`fields.${key}`)) : value
        } else {
          meta[k] = typeof value === 'number' || typeof value === 'boolean' ? value : JSON.stringify(value)
        }
      }

      if (str(src.description)) {
        out.push(text(src.description, at('description')), '')
      }
      if (str(src.playerInfo)) {
        out.push('## What the players know', '', quote(text(src.playerInfo, at('playerInfo'))), '')
      }
      const rooms = objects(src.rooms)
      if (rooms.length) {
        out.push('## Rooms', '')
        rooms.forEach((room, i) => {
          out.push(`### ${str(room.name) || 'Room'}`, '')
          if (str(room.readAloud)) {
            out.push(quote(text(room.readAloud, at(`rooms[${i}].readAloud`))), '')
          }
          if (str(room.notes)) {
            out.push(text(room.notes, at(`rooms[${i}].notes`)), '')
          }
        })
      }
      const rumors = objects(src.rumors)
      if (rumors.length) {
        out.push('## Rumors', '')
        rumors.forEach((r, i) => {
          const truth = str(r.truth) ? `#rumor/${tagOf(str(r.truth))} ` : ''
          const about = str(r.source) ? `; about ${link(str(r.source), at(`rumors[${i}].source`))}` : ''
          const by = str(r.carrier) ? ` (told by ${link(str(r.carrier), at(`rumors[${i}].carrier`))}${about})` : (about ? ` (${about.slice(2)})` : '')
          out.push(`- ${truth}${text(r.text, at(`rumors[${i}].text`)).replace(/\n+/g, ' ')}${by}`)
        })
        out.push('')
      }
      const conversations = objects(src.conversations)
      if (conversations.length) {
        out.push('## Conversations', '')
        conversations.forEach((c, i) => {
          const p = `conversations[${i}]`
          out.push(`### ${str(c.title) || 'Untitled'}`, '')
          const facts: Array<[string, string]> = [
            ['Session', Number(c.session) >= 1 ? link(`session:${Number(c.session)}`, at(`${p}.session`)) : ''],
            ['Place', str(c.place) ? link(str(c.place), at(`${p}.place`)) : ''],
            ['Quest', str(c.quest) ? link(str(c.quest), at(`${p}.quest`)) : ''],
            ['Occasion', text(c.occasion, at(`${p}.occasion`))],
            ['Goal', text(c.goal, at(`${p}.goal`))],
            ['Opening', text(c.opening, at(`${p}.opening`))]
          ]
          out.push(...facts.filter(([, v]) => v).map(([k, v]) => `- **${k}:** ${v}`))
          objects(c.topics).forEach((t, j) => {
            const w = str(t.withholds) ? ` *(withholds: ${text(t.withholds, at(`${p}.topics[${j}].withholds`))})*` : ''
            out.push(`- **${text(t.topic, at(`${p}.topics[${j}].topic`))}:** ${text(t.answer, at(`${p}.topics[${j}].answer`))}${w}`)
          })
          if (str(c.ending)) {
            out.push(`- **Ending:** ${text(c.ending, at(`${p}.ending`))}`)
          }
          out.push('')
          if (str(c.playerText)) {
            out.push(quote(text(c.playerText, at(`${p}.playerText`))), '')
          }
        })
      }
      const rows = objects(src.rows)
      if (rows.length) {
        out.push('## Rows', '')
        rows.forEach((r, i) => out.push(`- **${String(r.roll ?? i + 1)}:** ${text(r.text, at(`rows[${i}].text`))}`))
        out.push('')
      }
      const links = (Array.isArray(src.links) ? src.links : []).map(linkParts).filter(l => l.target)
      if (links.length) {
        out.push('## Links', '', ...links.map(l => `- ${l.role ? `*${l.role}:* ` : ''}${link(l.target, at('links'))}`), '')
      }
    }
    put(item, head(meta) + out.join('\n'))
  }

  if (options.includeIndex ?? true) {
    const out: string[] = []
    if (str(campaign.description)) {
      out.push(text(campaign.description, 'campaign.description'), '')
    }
    if (str(campaign.playerDescription)) {
      out.push('## For the players', '', quote(text(campaign.playerDescription, 'campaign.playerDescription')), '')
    }
    const groups = new Map<string, Item[]>()
    for (const item of items) {
      groups.set(item.folder, [...(groups.get(item.folder) ?? []), item])
    }
    for (const [folder, group] of groups) {
      out.push(`## ${folder}`, '', ...group.map(i => `- [[${i.name}]]`), '')
    }
    put({ name: indexName }, head({ name: plain(campaignName), type: 'campaign', tags: ['campaign'] }) + out.join('\n'))
  }

  return { files, findings }
}
