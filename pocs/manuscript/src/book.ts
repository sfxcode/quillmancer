import type { Loose, StoryDraft } from '@sfxcode/quillmancer-story-format'

// Story format -> a Markdown book: the base of a manuscript the author goes on writing. One way, pure, no files.
// Strictly neutral: only the story is rendered. The package knows no game system and takes no rules content.

export interface BookChapter {
  id: string
  title: string
  // Target of links to the chapter; default is the one Markdown makes from the title
  anchor?: string
  markdown: string
}

export interface BookOptions {
  // Title of the book; default is the campaign name
  title?: string
  // Mark what is missing for the author (default true): `> **TODO:** …`
  gaps?: boolean
}

export interface BookTarget {
  ref: string
  name: string
  anchor: string
}

export interface BookResult {
  chapters: BookChapter[]
  // Everything a link can point to (entries and encounters), for tools that work on a chapter at a time
  targets: BookTarget[]
  // The whole book: title, contents and all chapters
  markdown: string
  // Refs that point to nothing in the draft; they are written as plain text
  warnings: string[]
}

// Chapters of the entry types, in reading order; any other type follows with its own name
const TYPE_CHAPTERS: Array<[string, string]> = [
  ['place', 'Places'],
  ['npc', 'Cast of characters'],
  ['faction', 'Organizations'],
  ['quest', 'Plotlines'],
  ['secret', 'Secrets and clues'],
  ['event', 'Events'],
  ['note', 'Notes']
]

// Reference material at the back of the book, lettered in this order (Appendix A, B …)
const APPENDIX_TYPES: Array<[string, string]> = [
  ['table', 'Tables'],
  ['item', 'Items'],
  ['clock', 'Countdowns']
]

// The core sections of a session in the order of an evening's preparation; other sections follow
const SECTION_ORDER = ['characters', 'opening', 'scenes', 'secrets', 'places', 'npcs', 'encounters', 'rewards']

// Section names that capitalising alone does not make readable
// The book speaks to an author: the player characters are the protagonists, the people of the world the supporting characters
const SECTION_LABELS: Record<string, string> = { characters: 'Protagonists', npcs: 'Supporting characters', encounters: 'Set pieces' }

const NEEDS_DESCRIPTION = new Set(['adventure', 'place', 'npc', 'faction', 'quest', 'secret'])

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')
const objects = (value: unknown): Loose[] =>
  (Array.isArray(value) ? value.filter((v): v is Loose => !!v && typeof v === 'object') : [])
const capitalize = (text: string): string => (text ? text[0]!.toUpperCase() + text.slice(1) : text)
const refLabel = (ref: string): string => ref.slice(ref.indexOf(':') + 1)
const anchorOf = (ref: string): string => ref.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()
const cell = (text: unknown): string => String(text ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim()
const quote = (text: string): string => text.split('\n').map(line => `> ${line}`.trimEnd()).join('\n')
const linkTarget = (link: unknown): { target: string, role: string } =>
  typeof link === 'string' ? { target: link, role: '' } : { target: str((link as Loose)?.target), role: str((link as Loose)?.role) }

export function renderBook(draft: StoryDraft, options: BookOptions = {}): BookResult {
  const gaps = options.gaps ?? true
  const warnings: string[] = []
  const entries = objects(draft.entries).filter(e => str(e.ref))
  const encounters = objects(draft.encounters).filter(e => str(e.ref))
  const sessions = objects(draft.sessions)

  // What can be linked: entries, encounters and sessions
  const names = new Map<string, string>()
  for (const entry of entries) {
    names.set(str(entry.ref), str(entry.name) || refLabel(str(entry.ref)))
  }
  for (const enc of encounters) {
    names.set(str(enc.ref), str(enc.name) || refLabel(str(enc.ref)))
  }

  const reported = new Set<string>()
  const link = (ref: string): string => {
    const name = names.get(ref)
    if (name) {
      return `[${name}](#${anchorOf(ref)})`
    }
    if (ref.includes(':') && !ref.startsWith('creature:') && !reported.has(ref)) {
      reported.add(ref)
      warnings.push(`Reference ${ref} points to nothing in the draft.`)
    }
    return refLabel(ref)
  }
  // Text with `@[ref]` mentions turned into links
  const text = (value: unknown): string => str(value).replace(/@\[([^\]]+)\]/g, (_whole, ref: string) => link(ref.trim()))

  // Where each ref is used in a session: for "Appears in" under an entry
  const usedIn = new Map<string, number[]>()
  const note = (ref: string, number: number) => {
    const list = usedIn.get(ref) ?? []
    if (!list.includes(number)) {
      list.push(number)
    }
    usedIn.set(ref, list)
  }
  sessions.forEach((session, index) => {
    const number = Number(session.number) || index + 1
    for (const section of Object.values<Loose>(session.sections && typeof session.sections === 'object' ? session.sections : {})) {
      for (const ref of Array.isArray(section?.links) ? section.links : []) {
        note(str(ref), number)
      }
      for (const [, ref] of str(section?.text).matchAll(/@\[([^\]]+)\]/g)) {
        note(ref!.trim(), number)
      }
    }
  })

  // Clues for a secret: links with the role `clue` in either direction, and rumors that name it as their source
  const clueSources = new Map<string, string[]>()
  const addClue = (secret: string, from: string) => clueSources.set(secret, [...(clueSources.get(secret) ?? []), from])
  for (const entry of entries) {
    const ref = str(entry.ref)
    for (const l of (Array.isArray(entry.links) ? entry.links : []).map(linkTarget)) {
      if (l.role !== 'clue') {
        continue
      }
      if (entries.some(e => str(e.ref) === l.target && e.type === 'secret')) {
        addClue(l.target, ref)
      } else if (entry.type === 'secret') {
        addClue(ref, l.target)
      }
    }
    for (const rumor of objects(entry.rumors)) {
      if (str(rumor.source)) {
        addClue(str(rumor.source), ref)
      }
    }
  }

  const todo = (message: string): string => (gaps ? `> **TODO:** ${message}\n` : '')

  function renderEntry(entry: Loose, level: number): string {
    const ref = str(entry.ref)
    const type = str(entry.type)
    const out: string[] = [`<a id="${anchorOf(ref)}"></a>`, `${'#'.repeat(Math.min(level, 6))} ${names.get(ref)}`, '']

    const facts: string[] = []
    const fields: Loose = entry.fields && typeof entry.fields === 'object' ? entry.fields : {}
    if (type === 'clock' && Number.isFinite(Number(fields.segments))) {
      facts.push(`**Countdown:** ${Number(fields.filled ?? 0)} of ${Number(fields.segments)} steps done`)
    }
    for (const [key, value] of Object.entries(fields)) {
      if ((type === 'clock' && (key === 'segments' || key === 'filled')) || (type === 'table' && key === 'die') || value === null || value === undefined || value === '') {
        continue
      }
      const shown = typeof value === 'string' && value.startsWith('ref:') ? link(value.slice(4)) : String(value)
      facts.push(`**${capitalize(key)}:** ${shown}`)
    }
    if (Array.isArray(entry.tags) && entry.tags.length) {
      facts.push(`**Tags:** ${entry.tags.join(', ')}`)
    }
    if (str(entry.parent) && names.has(str(entry.parent))) {
      facts.push(`**Part of:** ${link(str(entry.parent))}`)
    }
    if (facts.length) {
      out.push(...facts.map(f => `- ${f}`), '')
    }

    if (str(entry.description)) {
      out.push(text(entry.description), '')
    } else if (NEEDS_DESCRIPTION.has(type)) {
      out.push(todo(`describe ${names.get(ref)}.`))
    }
    if (str(entry.playerInfo)) {
      out.push('**What the protagonists know**', '', quote(text(entry.playerInfo)), '')
    }

    for (const room of objects(entry.rooms)) {
      out.push(`**${str(room.name) || 'Room'}**`, '')
      if (str(room.readAloud)) {
        out.push(quote(`*${text(room.readAloud)}*`), '')
      }
      if (str(room.notes)) {
        out.push(text(room.notes), '')
      }
    }

    const rumors = objects(entry.rumors)
    if (rumors.length) {
      out.push('**Rumors**', '', '| Rumor | Truth | Told by |', '|---|---|---|')
      for (const r of rumors) {
        out.push(`| ${cell(text(r.text))} | ${cell(r.truth)} | ${cell(str(r.carrier) ? link(str(r.carrier)) : '')} |`)
      }
      out.push('')
    }

    for (const conv of objects(entry.conversations)) {
      out.push(`**Conversation: ${str(conv.title) || 'untitled'}**`, '')
      const lines = [['Goal', conv.goal], ['Occasion', conv.occasion], ['Opening', conv.opening]] as const
      for (const [label, value] of lines) {
        if (str(value)) {
          out.push(`- **${label}:** ${text(value)}`)
        }
      }
      for (const topic of objects(conv.topics)) {
        out.push(`- **${str(topic.topic)}:** ${text(topic.answer)}${str(topic.withholds) ? ` *(withholds: ${text(topic.withholds)})*` : ''}`)
      }
      if (str(conv.ending)) {
        out.push(`- **Ending:** ${text(conv.ending)}`)
      }
      out.push('')
      if (str(conv.playerText)) {
        out.push(quote(text(conv.playerText)), '')
      }
    }

    if (type === 'table') {
      const rows = objects(entry.rows)
      if (rows.length) {
        out.push(`| ${str(fields.die) || 'Roll'} | Result |`, '|---|---|', ...rows.map(r => `| ${cell(r.roll ?? '')} | ${cell(text(r.text))} |`), '')
      } else {
        out.push(todo('add rows to this table.'))
      }
    }

    if (type === 'secret') {
      const sources = clueSources.get(ref) ?? []
      out.push('**Clues**', '')
      out.push(...(sources.length
        ? [...new Set(sources)].map(s => `- ${link(s)}`)
        : []), '')
      if (!sources.length) {
        out.push(todo('add clues that lead to this secret.'))
      }
    }

    const links = (Array.isArray(entry.links) ? entry.links : []).map(linkTarget).filter(l => l.target)
    if (links.length) {
      out.push('**Connections**', '', ...links.map(l => `- ${l.role ? `*${l.role}:* ` : ''}${link(l.target)}`), '')
    }
    const sessionsUsed = usedIn.get(ref)
    if (sessionsUsed?.length) {
      out.push(`**Appears in:** ${sessionsUsed.sort((a, b) => a - b).map(n => `[Chapter ${n}](#session-${n})`).join(', ')}`, '')
    }
    return out.join('\n')
  }

  const chapters: BookChapter[] = []
  const chapter = (id: string, title: string, parts: string[], anchor?: string) => {
    const head = anchor ? [`<a id="${anchor}"></a>`, `## ${title}`] : [`## ${title}`]
    chapters.push({ id, title, anchor, markdown: [...head, '', ...parts].join('\n').trimEnd() + '\n' })
  }

  // Overview
  const campaign: Loose = draft.campaign ?? {}
  const bookTitle = options.title ?? (str(campaign.name) || 'Campaign')
  const overview: string[] = []
  if (str(campaign.description)) {
    overview.push(text(campaign.description), '')
  }
  if (str(campaign.playerDescription)) {
    overview.push('**For the protagonists**', '', quote(text(campaign.playerDescription)), '')
  }
  if (!overview.length) {
    overview.push(todo('describe the campaign.'))
  }
  chapter('overview', 'Overview', overview)

  // Background: what led to the conflict the characters are about to join
  const adventures = entries.filter(e => e.type === 'adventure')
  if (adventures.length) {
    chapter('background', 'Background', adventures.map(e => renderEntry(e, 3)))
  }

  // Adventure hooks: links with the role `hook` draw the characters into something
  const hooks = entries.flatMap(entry => (Array.isArray(entry.links) ? entry.links : [])
    .map(linkTarget)
    .filter(l => l.role === 'hook' && l.target)
    .map(l => ({ from: str(entry.ref), to: l.target })))
  if (hooks.length || (adventures.length && gaps)) {
    chapter('hooks', 'Adventure hooks', hooks.length
      ? [...hooks.map(h => `- ${link(h.from)} draws the characters into ${link(h.to)}.`), '']
      : [todo('write hooks that draw the characters into the adventure.')])
  }

  // Sessions: one chapter each, in the order of the draft
  sessions.forEach((session, index) => {
    const number = Number(session.number) || index + 1
    const parts: string[] = []
    const sections: Loose = session.sections && typeof session.sections === 'object' ? session.sections : {}
    const keys = [...SECTION_ORDER.filter(k => k in sections), ...Object.keys(sections).filter(k => !SECTION_ORDER.includes(k))]
    for (const key of keys) {
      const section: Loose = sections[key] ?? {}
      const refs: string[] = (Array.isArray(section.links) ? section.links : []).map(String)
      if (!str(section.text) && !refs.length) {
        continue
      }
      parts.push(`### ${SECTION_LABELS[key] ?? capitalize(key)}`, '')
      if (str(section.text)) {
        parts.push(text(section.text), '')
      }
      if (refs.length) {
        parts.push(...refs.map(r => `- ${link(r)}`), '')
      }
    }
    if (!parts.length) {
      parts.push(todo(`prepare chapter ${number}.`))
    }
    chapter(`session-${number}`, `Chapter ${number}${str(session.title) ? `: ${str(session.title)}` : ''}`, parts, `session-${number}`)
  })

  // Entry chapters; places as a tree through `parent`
  const known = new Set([...TYPE_CHAPTERS, ...APPENDIX_TYPES].map(([type]) => type))
  const extraTypes = [...new Set(entries.map(e => str(e.type)).filter(t => t && t !== 'adventure' && !known.has(t)))]
  const entryChapter = (type: string, title: string, anchor?: string) => {
    const ofType = entries.filter(e => e.type === type)
    if (!ofType.length) {
      return
    }
    if (type === 'place') {
      const refs = new Set(ofType.map(e => str(e.ref)))
      const children = (parent: string) => ofType.filter(e => str(e.parent) === parent)
      const seen = new Set<string>()
      const walk = (entry: Loose, level: number): string[] => {
        const ref = str(entry.ref)
        if (seen.has(ref)) {
          return []
        }
        seen.add(ref)
        return [renderEntry(entry, level), ...children(ref).flatMap(child => walk(child, level + 1))]
      }
      const roots = ofType.filter(e => !refs.has(str(e.parent)))
      const parts = roots.flatMap(e => walk(e, 3))
      // A parent cycle has no root; render what is left so nothing is lost
      parts.push(...ofType.filter(e => !seen.has(str(e.ref))).flatMap(e => walk(e, 3)))
      chapter(type, title, parts, anchor)
    } else {
      chapter(type, title, ofType.map(e => renderEntry(e, 3)), anchor)
    }
  }
  for (const [type, title] of [...TYPE_CHAPTERS, ...extraTypes.map((t): [string, string] => [t, capitalize(t)])]) {
    entryChapter(type, title)
  }

  // Encounters
  if (encounters.length) {
    chapter('encounters', 'Set pieces', encounters.map((enc) => {
      const ref = str(enc.ref)
      const out: string[] = [`<a id="${anchorOf(ref)}"></a>`, `### ${names.get(ref)}`, '']
      if (str(enc.place)) {
        out.push(`- **Place:** ${link(str(enc.place))}`)
      }
      if (str(enc.difficulty)) {
        out.push(`- **Difficulty:** ${str(enc.difficulty)}`)
      }
      for (const p of objects(enc.participants)) {
        const label = str(p.name) || refLabel(str(p.target))
        const who = names.has(str(p.target)) ? link(str(p.target)) : label
        out.push(`- ${p.count && Number(p.count) > 1 ? `${Number(p.count)} × ` : ''}${who}${str(p.role) ? ` *(${str(p.role)})*` : ''}`)
      }
      out.push('')
      if (str(enc.description) || str(enc.notes)) {
        out.push(text(enc.description || enc.notes), '')
      }
      const used = usedIn.get(ref)
      if (used?.length) {
        out.push(`**Appears in:** ${used.sort((a, b) => a - b).map(n => `[Chapter ${n}](#session-${n})`).join(', ')}`, '')
      }
      return out.join('\n')
    }))
  }

  // Handouts: what the characters may be shown, collected from the entries' information for the protagonists
  const handouts = entries.filter(e => str(e.playerInfo))
  if (handouts.length) {
    chapter('handouts', 'Handouts', handouts.map(e => [`### ${link(str(e.ref))}`, '', quote(text(e.playerInfo)), ''].join('\n')))
  }

  // Appendices: tables, items and clocks, lettered
  const appendixTypes = APPENDIX_TYPES.filter(([type]) => entries.some(e => e.type === type))
  appendixTypes.forEach(([type, title], i) => {
    const heading = `Appendix ${String.fromCharCode(65 + i)}: ${title}`
    entryChapter(type, heading)
  })

  const contents = chapters.map(c => `- [${c.title}](#${c.anchor ?? anchorOf(c.title)})`)
  const markdown = [`# ${bookTitle}`, '', '## Contents', '', ...contents, '', ...chapters.map(c => c.markdown)].join('\n')
  const targets = [...names].map(([ref, name]) => ({ ref, name, anchor: anchorOf(ref) }))
  return { chapters, targets, markdown, warnings }
}
