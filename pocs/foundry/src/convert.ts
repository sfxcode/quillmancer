import type { Loose, StoryDraft } from '@sfxcode/quillmancer-story-format'
import { foundryId } from './ids'
import { refLabel, toHtml, escapeHtml } from './text'
import type { MentionResolver } from './text'

// Story format -> Foundry VTT source documents. One way, no Foundry runtime needed.
// Scope of the first step: Folder, JournalEntry and RollTable. Actors and items depend on the game system and are not
// converted; `creature:` refs and similar stay plain text.
//
// The shapes follow Foundry's document source (`_source`) as used by `fvtt package pack`. They are written from the
// documented data model and not yet checked against a running Foundry: treat `coreVersion` and the table result type
// as the first things to verify on import.

export interface ConvertOptions {
  // Foundry core version written to `_stats` (default 12.331)
  coreVersion?: string
  // Name of the root folder; default is the campaign name
  rootName?: string
  // Seed that keeps ids of two campaigns apart (default: the campaign name)
  idSeed?: string
}

export interface FoundryFolder {
  _id: string
  name: string
  type: 'JournalEntry' | 'RollTable'
  folder: string | null
  description: string
  sorting: 'a' | 'm'
  sort: number
  color: string | null
  flags: Record<string, unknown>
  _stats: FoundryStats
}

export interface FoundryStats {
  coreVersion: string
  systemId: string | null
  systemVersion: string | null
}

export interface FoundryPage {
  _id: string
  name: string
  type: 'text'
  text: { format: 1, content: string }
  title: { show: boolean, level: number }
  sort: number
  ownership: { default: number }
  flags: Record<string, unknown>
}

export interface FoundryJournalEntry {
  _id: string
  name: string
  pages: FoundryPage[]
  folder: string
  sort: number
  ownership: { default: number }
  flags: Record<string, unknown>
  _stats: FoundryStats
}

export interface FoundryTableResult {
  _id: string
  type: number | string
  text: string
  img: string | null
  weight: number
  range: [number, number]
  drawn: boolean
  flags: Record<string, unknown>
}

export interface FoundryRollTable {
  _id: string
  name: string
  description: string
  results: FoundryTableResult[]
  formula: string
  replacement: boolean
  displayRoll: boolean
  folder: string
  sort: number
  ownership: { default: number }
  flags: Record<string, unknown>
  _stats: FoundryStats
}

export interface FoundryPack<TDoc> {
  folders: FoundryFolder[]
  documents: TDoc[]
}

export interface ConvertResult {
  journals: FoundryPack<FoundryJournalEntry>
  tables: FoundryPack<FoundryRollTable>
  // Things that could not be converted exactly; the conversion still finishes
  warnings: string[]
}

const TYPE_FOLDERS: Record<string, string> = {
  adventure: 'Adventures',
  place: 'Places',
  npc: 'NPCs',
  faction: 'Factions',
  quest: 'Quests',
  secret: 'Secrets',
  item: 'Items',
  clock: 'Clocks',
  event: 'Events',
  note: 'Notes'
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '')

function typeFolderName(type: string): string {
  return TYPE_FOLDERS[type] ?? (type ? type[0]!.toUpperCase() + type.slice(1) : 'Entries')
}

// Foundry v13 writes table results as `text`; v10 to v12 use the number 0
function resultType(coreVersion: string): number | string {
  return Number.parseInt(coreVersion, 10) >= 13 ? 'text' : 0
}

// `d6` -> `1d6`; anything else that is not a dice term is dropped
function normalizeFormula(die: unknown): string {
  const text = str(die).trim().toLowerCase()
  const match = /^(\d*)d(\d+)$/.exec(text)
  return match ? `${match[1] || '1'}d${match[2]}` : ''
}

// `3` -> [3,3], `1-2` / `1–2` -> [1,2]; undefined when the roll is not a number or a range
function parseRoll(roll: unknown): [number, number] | undefined {
  if (typeof roll === 'number' && Number.isFinite(roll)) {
    return [roll, roll]
  }
  const match = /^\s*(\d+)\s*(?:[-–—]\s*(\d+)\s*)?$/.exec(str(roll))
  if (!match) {
    return undefined
  }
  const low = Number(match[1])
  const high = match[2] === undefined ? low : Number(match[2])
  return low <= high ? [low, high] : undefined
}

export function convertToFoundry(draft: StoryDraft, options: ConvertOptions = {}): ConvertResult {
  const coreVersion = options.coreVersion ?? '12.331'
  const campaignName = str(draft.campaign?.name) || 'Campaign'
  const seed = options.idSeed ?? campaignName
  const stats: FoundryStats = { coreVersion, systemId: null, systemVersion: null }
  const warnings: string[] = []
  const used = new Set<string>()

  const id = (key: string): string => {
    let value = foundryId(`${seed}|${key}`)
    for (let n = 1; used.has(value); n++) {
      value = foundryId(`${seed}|${key}|${n}`)
    }
    used.add(value)
    return value
  }

  const entries = (draft.entries ?? []).filter((e): e is Loose => !!e && typeof e === 'object')
  const encounters = (draft.encounters ?? []).filter((e): e is Loose => !!e && typeof e === 'object')
  const sessions = (draft.sessions ?? []).filter((e): e is Loose => !!e && typeof e === 'object')

  // 1. Ids and kinds first, so that mentions can be resolved in any order
  const targets = new Map<string, { kind: 'JournalEntry' | 'RollTable', id: string, name: string }>()
  // One document per ref: the first entry with a ref wins, and an encounter wins over an entry that repeats its ref
  // (a model often lists an encounter both as an entry and in encounters). Entries that lose are left out of step 3.
  const encounterRefs = new Set(encounters.map(enc => str(enc.ref)).filter(Boolean))
  const skippedEntries = new Set<Loose>()
  for (const entry of entries) {
    const ref = str(entry.ref)
    if (!ref) {
      warnings.push(`An entry without a ref was skipped (${str(entry.name) || 'no name'}).`)
      continue
    }
    if (targets.has(ref) || encounterRefs.has(ref)) {
      skippedEntries.add(entry)
      warnings.push(`The entry "${str(entry.name) || ref}" repeats the ref ${ref} and was skipped.`)
      continue
    }
    targets.set(ref, { kind: entry.type === 'table' ? 'RollTable' : 'JournalEntry', id: id(ref), name: str(entry.name) || refLabel(ref) })
  }
  for (const enc of encounters) {
    const ref = str(enc.ref)
    if (ref && !targets.has(ref)) {
      targets.set(ref, { kind: 'JournalEntry', id: id(ref), name: str(enc.name) || refLabel(ref) })
    }
  }

  const resolve: MentionResolver = (ref) => {
    const target = targets.get(ref)
    if (!target) {
      return undefined
    }
    return `@UUID[${target.kind}.${target.id}]{${escapeHtml(target.name).replace(/[{}]/g, '')}}`
  }
  const html = (text: unknown) => toHtml(text, resolve)
  const linkOrLabel = (ref: string) => resolve(ref) ?? escapeHtml(refLabel(ref))

  // 2. Folders: <root>/<one per type>, separately for journals and tables
  const rootName = options.rootName ?? campaignName
  const journalFolders: FoundryFolder[] = []
  const tableFolders: FoundryFolder[] = []
  const folderIds = new Map<string, string>()

  const makeFolder = (pack: FoundryFolder[], type: FoundryFolder['type'], name: string, parent: string | null, sort: number): string => {
    const key = `${type}:${parent ?? ''}:${name}`
    const existing = folderIds.get(key)
    if (existing) {
      return existing
    }
    const folderId = id(`folder:${key}`)
    folderIds.set(key, folderId)
    pack.push({ _id: folderId, name, type, folder: parent, description: '', sorting: 'a', sort, color: null, flags: {}, _stats: stats })
    return folderId
  }
  const journalRoot = makeFolder(journalFolders, 'JournalEntry', rootName, null, 0)
  const tableRoot = makeFolder(tableFolders, 'RollTable', rootName, null, 0)
  let folderSort = 0
  const journalFolder = (name: string) => makeFolder(journalFolders, 'JournalEntry', name, journalRoot, (folderSort += 100000))

  const page = (key: string, name: string, content: string, sort: number): FoundryPage => ({
    _id: id(`page:${key}`),
    name,
    type: 'text',
    text: { format: 1, content },
    title: { show: true, level: 1 },
    sort,
    ownership: { default: -1 },
    flags: {}
  })
  const journal = (key: string, name: string, folder: string, pages: FoundryPage[], sort: number): FoundryJournalEntry => ({
    _id: targets.get(key)?.id ?? id(key),
    name,
    pages: pages.length ? pages : [page(`${key}:empty`, name, '', 100000)],
    folder,
    sort,
    ownership: { default: 0 },
    flags: {},
    _stats: stats
  })
  const list = (items: string[]) => (items.length ? `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>` : '')

  const journals: FoundryJournalEntry[] = []
  const tables: FoundryRollTable[] = []
  let order = 0

  // 3. Entries
  for (const entry of entries) {
    const ref = str(entry.ref)
    const target = targets.get(ref)
    if (!target || skippedEntries.has(entry)) {
      continue
    }
    const type = str(entry.type)
    order += 100000

    if (type === 'table') {
      tables.push(convertTable(entry, ref, target.id, target.name, tableRoot, order))
      continue
    }

    const pages: FoundryPage[] = []
    const add = (suffix: string, name: string, content: string) => {
      if (content) {
        pages.push(page(`${ref}:${suffix}`, name, content, (pages.length + 1) * 100000))
      }
    }

    const facts: string[] = []
    const fields: Loose = entry.fields && typeof entry.fields === 'object' ? entry.fields : {}
    if (type === 'clock' && Number.isFinite(Number(fields.segments))) {
      const filled = Number(fields.filled ?? 0)
      facts.push(`<strong>Clock:</strong> ${Number.isFinite(filled) ? filled : 0} / ${Number(fields.segments)}`)
    }
    // Every other field, in its own order: `ref:` values become links, the rest is shown as it is
    for (const [key, value] of Object.entries(fields)) {
      if ((type === 'clock' && (key === 'segments' || key === 'filled')) || value === null || value === undefined || value === '') {
        continue
      }
      const shown = typeof value === 'string' && value.startsWith('ref:') ? linkOrLabel(value.slice(4)) : escapeHtml(String(value))
      facts.push(`<strong>${escapeHtml(key[0]!.toUpperCase() + key.slice(1))}:</strong> ${shown}`)
    }
    if (Array.isArray(entry.tags) && entry.tags.length) {
      facts.push(`<strong>Tags:</strong> ${entry.tags.map((tag: unknown) => escapeHtml(String(tag))).join(', ')}`)
    }
    if (str(entry.parent)) {
      facts.push(`<strong>Part of:</strong> ${linkOrLabel(str(entry.parent))}`)
    }
    add('overview', 'Overview', list(facts) + html(entry.description))
    add('players', 'Player info', html(entry.playerInfo))

    const rooms = Array.isArray(entry.rooms) ? entry.rooms.filter((r: unknown): r is Loose => !!r && typeof r === 'object') : []
    add('rooms', 'Rooms', rooms.map((room: Loose) =>
      `<h2>${escapeHtml(str(room.name))}</h2>${html(room.readAloud)}${html(room.notes)}`).join(''))

    const rumors = Array.isArray(entry.rumors) ? entry.rumors.filter((r: unknown): r is Loose => !!r && typeof r === 'object') : []
    add('rumors', 'Rumors', list(rumors.map((rumor: Loose) => {
      const truth = str(rumor.truth)
      const carrier = str(rumor.carrier) ? ` (${linkOrLabel(str(rumor.carrier))})` : ''
      return `${html(rumor.text).replace(/^<p>|<\/p>$/g, '')}${truth ? ` <em>[${escapeHtml(truth)}]</em>` : ''}${carrier}`
    })))

    const conversations = Array.isArray(entry.conversations) ? entry.conversations.filter((c: unknown): c is Loose => !!c && typeof c === 'object') : []
    add('conversations', 'Conversations', conversations.map((conv: Loose) => {
      const facts = [['Goal', conv.goal], ['Occasion', conv.occasion], ['Opening', conv.opening]]
        .filter(([, value]) => str(value))
        .map(([label, value]) => `<strong>${label}:</strong> ${toHtml(value, resolve).replace(/^<p>|<\/p>$/g, '')}`)
      const topics = (Array.isArray(conv.topics) ? conv.topics : [])
        .filter((t: unknown): t is Loose => !!t && typeof t === 'object' && !!str((t as Loose).topic))
        .map((t: Loose) => `<strong>${escapeHtml(str(t.topic))}:</strong> ${toHtml(t.answer, resolve).replace(/^<p>|<\/p>$/g, '')}${str(t.withholds) ? ` <em>(withholds: ${toHtml(t.withholds, resolve).replace(/^<p>|<\/p>$/g, '')})</em>` : ''}`)
      const ending = str(conv.ending) ? [`<strong>Ending:</strong> ${toHtml(conv.ending, resolve).replace(/^<p>|<\/p>$/g, '')}`] : []
      return `<h2>${escapeHtml(str(conv.title) || 'Conversation')}</h2>${list([...facts, ...topics, ...ending])}${html(conv.playerText)}`
    }).join(''))

    const links = Array.isArray(entry.links) ? entry.links : []
    add('links', 'Links', list(links.map((link: unknown) => {
      const targetRef = typeof link === 'string' ? link : str((link as Loose)?.target)
      const role = typeof link === 'string' ? '' : str((link as Loose)?.role)
      return `${role ? `<em>${escapeHtml(role)}</em>: ` : ''}${linkOrLabel(targetRef)}`
    }).filter(Boolean)))

    journals.push(journal(ref, target.name, journalFolder(typeFolderName(type)), pages, order))
  }

  // 4. Encounters
  const emittedEncounters = new Set<string>()
  for (const enc of encounters) {
    const ref = str(enc.ref)
    const target = targets.get(ref)
    if (!target || emittedEncounters.has(ref)) {
      continue
    }
    emittedEncounters.add(ref)
    order += 100000
    const facts: string[] = []
    if (str(enc.place)) {
      facts.push(`<strong>Place:</strong> ${linkOrLabel(str(enc.place))}`)
    }
    const participants = Array.isArray(enc.participants) ? enc.participants : []
    facts.push(...participants.map((p: unknown) => {
      const targetRef = typeof p === 'string' ? p : str((p as Loose)?.target)
      const role = typeof p === 'string' ? '' : str((p as Loose)?.role)
      return `${role ? `<em>${escapeHtml(role)}</em>: ` : ''}${linkOrLabel(targetRef)}`
    }))
    journals.push(journal(ref, target.name, journalFolder('Encounters'), [
      page(`${ref}:overview`, 'Overview', list(facts) + html(enc.description), 100000)
    ], order))
  }

  // 5. Sessions: one journal each, one page per section
  for (const session of sessions) {
    const number = session.number ?? journals.length
    const key = `session:${number}`
    const title = str(session.title)
    const name = `Session ${number}${title ? `: ${title}` : ''}`
    const sections = session.sections && typeof session.sections === 'object' ? session.sections as Loose : {}
    const pages: FoundryPage[] = []
    for (const [section, value] of Object.entries(sections)) {
      const body = html(value?.text)
      const links = Array.isArray(value?.links) ? list(value.links.map((r: unknown) => linkOrLabel(str(r))).filter(Boolean)) : ''
      if (body || links) {
        pages.push(page(`${key}:${section}`, section[0]!.toUpperCase() + section.slice(1), body + links, (pages.length + 1) * 100000))
      }
    }
    order += 100000
    journals.push(journal(key, name, journalFolder('Sessions'), pages, order))
  }

  function convertTable(entry: Loose, ref: string, tableId: string, name: string, folder: string, sort: number): FoundryRollTable {
    const rows = Array.isArray(entry.rows) ? entry.rows.filter((r: unknown): r is Loose => !!r && typeof r === 'object') : []
    const declared = normalizeFormula(entry.fields?.die)
    if (str(entry.fields?.die) && !declared) {
      warnings.push(`Table ${ref}: die "${str(entry.fields.die)}" is not a plain dice term; the rows are read in order.`)
    }
    const parsed = rows.map((row: Loose) => parseRoll(row.roll))
    // The die is only trusted when every row has a usable roll; otherwise rows run 1..n in their order
    const useRolls = !!declared && parsed.length > 0 && parsed.every(Boolean)
    const type = resultType(coreVersion)
    const results: FoundryTableResult[] = rows.map((row: Loose, i: number) => {
      const range = (useRolls ? parsed[i]! : [i + 1, i + 1]) as [number, number]
      return {
        _id: id(`result:${ref}:${i}`),
        type,
        text: toHtml(row.text, resolve).replace(/^<p>|<\/p>$/g, ''),
        img: null,
        weight: range[1] - range[0] + 1,
        range,
        drawn: false,
        flags: {}
      }
    })
    return {
      _id: tableId,
      name,
      description: toHtml(entry.description, resolve),
      results,
      formula: useRolls ? declared : (results.length ? `1d${results.length}` : ''),
      replacement: true,
      displayRoll: true,
      folder,
      sort,
      ownership: { default: 0 },
      flags: {},
      _stats: stats
    }
  }

  return {
    journals: { folders: journalFolders, documents: journals },
    tables: { folders: tableFolders, documents: tables },
    warnings
  }
}
