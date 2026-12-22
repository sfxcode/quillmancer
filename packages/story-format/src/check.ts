// Core checks of a read draft: envelope, refs, types, parents, links, mentions and the clue rule. System-neutral:
// an extension adds its own types, link roles and external prefixes (e.g. `creature:` for a bestiary) via options.
import { CORE_ROLES, CORE_TYPES, DIFFICULTIES, ENCOUNTER_PREFIX, FORMAT_ID, FORMAT_VERSION, MENTION_KEYS, REF_KEYS, REF_PATTERN, RUMOR_TRUTHS } from './format'
import type { Loose, MentionOwner, RefOwner, StoryDraft } from './format'
import { draftVersion, upgradeDraft } from './migrate'
import type { Migration } from './migrate'
import { createMatcher } from './match'
import { stripNulls } from './nulls'
import { Findings } from './findings'
import type { Finding } from './findings'

/** Options of `checkDraft`: what the application adds to the core (types, roles, external prefixes). */
export interface CheckOptions {
  // Entry types beyond the core ones
  types?: readonly string[]
  // Link roles beyond the core ones (unknown roles are only a hint)
  roles?: readonly string[]
  // Ref prefixes resolved by the application, not by the draft (e.g. `creature`)
  externalPrefixes?: readonly string[]
  // Migrations for older format versions (default: MIGRATIONS of the package)
  migrations?: Readonly<Record<number, Migration>>
  // Minimum number of clues per secret (links with role `clue` to it, rumors with it as `source`); fewer is a hint
  // (default 3)
  minClues?: number
}

/** The result of `checkDraft`: the draft with missing lists filled in, and the findings. */
export interface CheckResult {
  // The draft with missing lists filled in; undefined when the shape is unusable
  draft?: StoryDraft
  findings: Finding[]
}

const MENTION = /@\[([^\]]+)\]/g
// A field value is a ref only when the whole value is `ref:type:key`; any other text stays text, even if it starts with `ref:`
const FIELD_REF = /^ref:([a-z][a-zA-Z0-9]*:.+)$/

const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v)

/** Checks a draft (already parsed) for shape, refs, links, mentions and clues; never throws. Findings carry a path and a code. */
export function checkDraft(answer: Record<string, unknown>, options: CheckOptions = {}): CheckResult {
  const findings = new Findings()
  // Anything but a plain object (null, a list, a string, a number) has no envelope to check
  if (!isObject(answer)) {
    findings.error('', 'notAnObject')
    return { findings: findings.list }
  }
  // `null` on a key is the same as the key missing (strict structured-output answers fill every key); a `null` in a list stays
  const upgrade = upgradeDraft(stripNulls(answer), options.migrations)
  const data = upgrade.data
  if (upgrade.unsupported !== undefined) findings.error('version', 'unsupportedVersion', { value: upgrade.unsupported, supported: FORMAT_VERSION })
  if (upgrade.from !== undefined) findings.hint('version', 'migrated', { from: upgrade.from, to: FORMAT_VERSION })
  const types = new Set<string>([...CORE_TYPES, ...(options.types ?? [])])
  const roles = new Set<string>([...CORE_ROLES, ...(options.roles ?? [])])
  const external = new Set(options.externalPrefixes ?? [])
  const minClues = options.minClues ?? 3

  // Envelope
  if (data.format !== undefined && data.format !== FORMAT_ID) findings.hint('format', 'unknownFormat', { value: String(data.format) })
  const version = draftVersion(data)
  if (version !== undefined && version > FORMAT_VERSION) {
    findings.error('version', 'newerVersion', { value: version, supported: FORMAT_VERSION })
  }
  if (!isObject(data.campaign)) findings.error('campaign', 'missingCampaign')
  else if (typeof data.campaign.name !== 'string' || !data.campaign.name.trim()) findings.error('campaign.name', 'missingName')
  for (const list of ['entries', 'encounters', 'sessions'] as const) {
    if (data[list] !== undefined && !Array.isArray(data[list])) findings.error(list, 'notAList')
  }
  if (findings.hasErrors) return { findings: findings.list }

  const draft: StoryDraft = {
    ...data,
    campaign: data.campaign as Loose,
    entries: (data.entries as Loose[] | undefined) ?? [],
    encounters: (data.encounters as Loose[] | undefined) ?? [],
    sessions: (data.sessions as Loose[] | undefined) ?? []
  }

  // Refs of entries and encounters, collected first so links may point forward
  const entryTypes = new Map<string, string>()
  draft.entries.forEach((entry, i) => {
    const path = `entries[${i}]`
    if (!isObject(entry)) return findings.error(path, 'notAnObject')
    if (typeof entry.name !== 'string' || !entry.name.trim()) findings.error(`${path}.name`, 'missingName')
    if (!types.has(entry.type)) findings.error(`${path}.type`, 'unknownType', { value: String(entry.type) })
    const match = typeof entry.ref === 'string' ? REF_PATTERN.exec(entry.ref) : null
    if (!match) return findings.error(`${path}.ref`, 'invalidRef', { value: String(entry.ref) })
    if (match[1] !== entry.type) findings.error(`${path}.ref`, 'refTypeMismatch', { ref: entry.ref, type: String(entry.type) })
    if (entryTypes.has(entry.ref)) findings.error(`${path}.ref`, 'duplicateRef', { ref: entry.ref })
    entryTypes.set(entry.ref, entry.type)
  })
  const encounterRefs = new Set<string>()
  draft.encounters.forEach((enc, i) => {
    const path = `encounters[${i}]`
    if (!isObject(enc)) return findings.error(path, 'notAnObject')
    if (typeof enc.name !== 'string' || !enc.name.trim()) findings.error(`${path}.name`, 'missingName')
    const match = typeof enc.ref === 'string' ? REF_PATTERN.exec(enc.ref) : null
    if (!match || match[1] !== ENCOUNTER_PREFIX) return findings.error(`${path}.ref`, 'invalidEncounterRef', { value: String(enc.ref) })
    if (encounterRefs.has(enc.ref)) findings.error(`${path}.ref`, 'duplicateRef', { ref: enc.ref })
    encounterRefs.add(enc.ref)
  })

  // A ref resolves when it names an entry, an encounter (where allowed) or an external prefix
  const resolves = (ref: string, allowEncounter: boolean): boolean => {
    if (entryTypes.has(ref) || (allowEncounter && encounterRefs.has(ref))) return true
    const prefix = ref.split(':')[0]!
    return external.has(prefix) && ref.length > prefix.length + 1
  }
  // The ref of the draft that is closest to one that points to nothing (a typo, a changed key), for the finding
  let matcher: ReturnType<typeof createMatcher> | undefined
  const nearest = (ref: string): { nearest?: string } => {
    matcher ??= createMatcher([...entryTypes.keys(), ...encounterRefs], { minScore: 0.7 })
    const best = matcher.match(ref).candidates[0]
    return best && best.score >= 0.7 ? { nearest: best.name } : {}
  }
  const checkRef = (path: string, ref: unknown, allowEncounter = false): void => {
    if (typeof ref !== 'string' || !resolves(ref, allowEncounter)) findings.error(path, 'unknownRef', { ref: String(ref), ...(typeof ref === 'string' ? nearest(ref) : {}) })
  }
  const checkRefKeys = (owner: RefOwner, at: string, object: Loose): void => {
    for (const key of REF_KEYS[owner]) if (object[key] !== undefined) checkRef(`${at}.${key}`, object[key])
  }
  // Texts that were not checked before (rumors, rooms) only get a hint, so an older draft stays valid
  const hintOnly: ReadonlySet<MentionOwner> = new Set<MentionOwner>(['rumor', 'room'])
  const checkMentionKeys = (owner: MentionOwner, at: string, object: Loose): void => {
    for (const key of MENTION_KEYS[owner]) checkMentions(`${at}.${key}`, object[key], hintOnly.has(owner))
  }
  const checkMentions = (path: string, text: unknown, soft = false): void => {
    if (typeof text !== 'string') return
    for (const m of text.matchAll(MENTION)) {
      if (!resolves(m[1]!, true)) findings[soft ? 'hint' : 'error'](path, 'unknownMention', { ref: m[1]!, ...nearest(m[1]!) })
    }
  }
  // A key that the JSON schema requires but the reader tolerates: a hint
  const needs = (path: string, key: string, object: Loose): void => {
    if (typeof object[key] !== 'string' || !object[key].trim()) findings.hint(`${path}.${key}`, 'missingKey', { key })
  }
  const wholeFrom1 = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 1
  // Clues per secret: links with role `clue` pointing to it and rumors naming it as their source
  const clues = new Map<string, Set<string>>()
  const clue = (ref: unknown, from: string): void => {
    if (typeof ref === 'string') clues.set(ref, (clues.get(ref) ?? new Set<string>()).add(from))
  }
  const checkLinks = (path: string, links: unknown, owner: string): void => {
    if (links === undefined) return
    if (!Array.isArray(links)) return findings.error(path, 'notAList')
    links.forEach((link, j) => {
      const at = `${path}[${j}]`
      if (typeof link === 'string') return checkRef(at, link)
      if (!isObject(link)) return findings.error(at, 'notAnObject')
      checkRef(`${at}.target`, link.target)
      const role = typeof link.role === 'string' ? link.role.toLowerCase() : link.role
      if (role === 'clue') clue(link.target, owner)
      if (role !== undefined && !roles.has(role)) findings.hint(`${at}.role`, 'unknownRole', { value: String(link.role) })
    })
  }

  // Entries: parent, links, refs inside fields, mentions, clues
  draft.entries.forEach((entry, i) => {
    if (!isObject(entry)) return
    const path = `entries[${i}]`
    if (entry.parent !== undefined) {
      if (!entryTypes.has(entry.parent)) findings.error(`${path}.parent`, 'unknownRef', { ref: String(entry.parent), ...(typeof entry.parent === 'string' ? nearest(entry.parent) : {}) })
      else if (entryTypes.get(entry.parent) !== entry.type) findings.error(`${path}.parent`, 'parentTypeMismatch', { ref: entry.parent })
      else if (entry.parent === entry.ref) findings.error(`${path}.parent`, 'parentSelf')
    }
    checkLinks(`${path}.links`, entry.links, path)
    checkMentionKeys('entry', path, entry)
    if (isObject(entry.fields)) {
      for (const [key, value] of Object.entries(entry.fields)) {
        const ref = typeof value === 'string' ? FIELD_REF.exec(value) : null
        if (ref) checkRef(`${path}.fields.${key}`, ref[1])
      }
    }
    if (entry.rumors !== undefined) {
      if (!Array.isArray(entry.rumors)) findings.error(`${path}.rumors`, 'notAList')
      else entry.rumors.forEach((rumor, j) => {
        const at = `${path}.rumors[${j}]`
        if (!isObject(rumor)) return findings.error(at, 'notAnObject')
        if (typeof rumor.text !== 'string' || !rumor.text.trim()) findings.error(`${at}.text`, 'missingText')
        if (rumor.truth !== undefined && !(RUMOR_TRUTHS as readonly string[]).includes(rumor.truth)) {
          findings.error(`${at}.truth`, 'unknownTruth', { value: String(rumor.truth), allowed: RUMOR_TRUTHS.join(', ') })
        }
        checkRefKeys('rumor', at, rumor)
        checkMentionKeys('rumor', at, rumor)
        if (rumor.source !== undefined) clue(rumor.source, at)
      })
    }
    if (Array.isArray(entry.rooms)) {
      entry.rooms.forEach((room, j) => {
        if (!isObject(room)) return
        const at = `${path}.rooms[${j}]`
        needs(at, 'name', room)
        checkMentionKeys('room', at, room)
      })
    }
    if (entry.conversations !== undefined) {
      if (!Array.isArray(entry.conversations)) findings.error(`${path}.conversations`, 'notAList')
      else entry.conversations.forEach((talk, j) => {
        const at = `${path}.conversations[${j}]`
        if (!isObject(talk)) return findings.error(at, 'notAnObject')
        checkRefKeys('conversation', at, talk)
        needs(at, 'title', talk)
        if (talk.session !== undefined && !wholeFrom1(talk.session)) findings.hint(`${at}.session`, 'invalidConversationSession', { value: String(talk.session) })
        checkMentionKeys('conversation', at, talk)
        if (talk.topics !== undefined) {
          if (!Array.isArray(talk.topics)) findings.error(`${at}.topics`, 'notAList')
          else talk.topics.forEach((topic, k) => {
            if (!isObject(topic)) return
            needs(`${at}.topics[${k}]`, 'topic', topic)
            checkMentionKeys('topic', `${at}.topics[${k}]`, topic)
          })
        }
      })
    }
  })

  // Core fields of clock (`segments`, `filled`) and the `rows` of a table (see section 5 of the spec)
  draft.entries.forEach((entry, i) => {
    if (!isObject(entry)) return
    const path = `entries[${i}]`
    const fields = isObject(entry.fields) ? entry.fields : {}
    const whole = (key: string, min: number, max = Infinity): boolean => {
      const value = fields[key]
      if (value === undefined) return true
      if (Number.isInteger(value) && value >= min && value <= max) return true
      findings.error(`${path}.fields.${key}`, 'invalidNumber', { key, value: String(value), min, ...(max === Infinity ? {} : { max }) })
      return false
    }
    if (entry.type === 'clock') {
      const segmentsOk = whole('segments', 1)
      whole('filled', 0, segmentsOk && fields.segments !== undefined ? fields.segments : Infinity)
    }
    if (entry.type === 'table' && entry.rows !== undefined) {
      if (!Array.isArray(entry.rows)) findings.error(`${path}.rows`, 'notAList')
      else entry.rows.forEach((row, j) => {
        const at = `${path}.rows[${j}]`
        if (!isObject(row)) return findings.error(at, 'notAnObject')
        if (typeof row.text !== 'string' || !row.text.trim()) findings.error(`${at}.text`, 'missingText')
        checkMentionKeys('row', at, row)
      })
    }
  })
  draft.entries.forEach((entry, i) => {
    if (!isObject(entry) || entry.type !== 'secret') return
    const count = clues.get(entry.ref)?.size ?? 0
    if (count < minClues) findings.hint(`entries[${i}]`, 'fewClues', { count, min: minClues })
  })

  // Encounters: place and participants
  draft.encounters.forEach((enc, i) => {
    if (!isObject(enc)) return
    const path = `encounters[${i}]`
    checkRefKeys('encounter', path, enc)
    checkLinks(`${path}.participants`, enc.participants, path)
    checkMentionKeys('encounter', path, enc)
    if (enc.difficulty !== undefined && !(DIFFICULTIES as readonly unknown[]).includes(enc.difficulty)) {
      findings.hint(`${path}.difficulty`, 'unknownDifficulty', { value: String(enc.difficulty), allowed: DIFFICULTIES.join(', ') })
    }
    if (Array.isArray(enc.participants)) {
      enc.participants.forEach((p, j) => {
        if (isObject(p) && p.count !== undefined && !wholeFrom1(p.count)) findings.hint(`${path}.participants[${j}].count`, 'invalidParticipantCount', { value: String(p.count) })
      })
    }
  })

  // Sessions: unique numbers, linked entries and encounters in their sections
  const numbers = new Set<number>()
  draft.sessions.forEach((session, i) => {
    const path = `sessions[${i}]`
    if (!isObject(session)) return findings.error(path, 'notAnObject')
    if (!Number.isInteger(session.number) || session.number < 1) findings.error(`${path}.number`, 'invalidSessionNumber', { value: String(session.number) })
    else if (numbers.has(session.number)) findings.error(`${path}.number`, 'duplicateSessionNumber', { value: session.number })
    else numbers.add(session.number)
    if (typeof session.title !== 'string' || !session.title.trim()) findings.error(`${path}.title`, 'missingName')
    checkRefKeys('session', path, session)
    if (isObject(session.sections)) {
      for (const [key, section] of Object.entries(session.sections)) {
        if (!isObject(section)) continue
        checkMentionKeys('section', `${path}.sections.${key}`, section)
        if (Array.isArray(section.links)) section.links.forEach((ref, j) => checkRef(`${path}.sections.${key}.links[${j}]`, ref, true))
      }
    }
  })

  // A chain of parents that leads back to itself (a self-parent has its own finding)
  const parentOf = new Map<string, string>()
  draft.entries.forEach((entry) => {
    if (isObject(entry) && typeof entry.ref === 'string' && typeof entry.parent === 'string' && entry.parent !== entry.ref && entryTypes.has(entry.parent)) {
      parentOf.set(entry.ref, entry.parent)
    }
  })
  const inCycle = new Set<string>()
  draft.entries.forEach((entry, i) => {
    if (!isObject(entry) || typeof entry.ref !== 'string' || inCycle.has(entry.ref)) return
    const chain = [entry.ref]
    for (let next = parentOf.get(entry.ref); next !== undefined; next = parentOf.get(next)) {
      if (next === entry.ref) {
        chain.forEach(ref => inCycle.add(ref))
        findings.error(`entries[${i}].parent`, 'parentCycle', { ref: entry.ref })
        break
      }
      if (chain.includes(next)) break
      chain.push(next)
    }
  })

  return { draft, findings: findings.list }
}
