import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readDraft } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { renderBook } from '../src/index'

const answersDir = fileURLToPath(new URL('../../../fixtures/model-answers', import.meta.url))

const draft: StoryDraft = {
  campaign: { name: 'The Silent Bells', description: 'A village whose bells stopped ringing.', playerDescription: 'A quiet village.' },
  entries: [
    { ref: 'adventure:bells', type: 'adventure', name: 'The Silent Bells', description: 'Find out who stole the sound.' },
    { ref: 'place:village', type: 'place', name: 'Greyford', description: 'A muddy village, home of @[npc:priest].', rumors: [{ text: 'Lights in the crypt | at night.', truth: 'true', source: 'secret:crypt', carrier: 'npc:priest' }] },
    { ref: 'place:chapel', type: 'place', name: 'The Chapel', parent: 'place:village', rooms: [{ key: 'nave', name: 'Nave', readAloud: 'Dust hangs in the light.', notes: 'A loose flagstone.' }] },
    { ref: 'npc:priest', type: 'npc', name: 'Brother Anselm', description: 'Keeps the keys.', playerInfo: 'A kind old man.', links: [{ target: 'place:chapel', role: 'works' }, { target: 'secret:crypt', role: 'clue' }, { target: 'adventure:bells', role: 'hook' }], conversations: [{ title: 'At the door', goal: 'Hide the crypt', topics: [{ topic: 'The bells', answer: 'Broken, he says.', withholds: 'the crypt' }] }] },
    { ref: 'npc:miller', type: 'npc', name: 'Miller' },
    { ref: 'secret:crypt', type: 'secret', name: 'The open crypt', description: 'Someone opened it.', fields: { holder: 'ref:npc:priest' } },
    { ref: 'secret:lonely', type: 'secret', name: 'No clues here', description: 'x' },
    { ref: 'clock:rite', type: 'clock', name: 'The rite', fields: { segments: 6, filled: 2 } },
    { ref: 'table:omens', type: 'table', name: 'Omens', fields: { die: 'd6' }, rows: [{ roll: '1-3', text: 'A bell tolls.' }, { roll: '4-6', text: 'Silence at @[npc:priest].' }] },
    { ref: 'table:empty', type: 'table', name: 'Empty' }
  ],
  encounters: [{ ref: 'enc:crypt', name: 'Ghouls', place: 'place:chapel', difficulty: 'hard', participants: [{ target: 'creature:Ghoul', count: 3 }] }],
  sessions: [{ number: 1, title: 'Arrival', sections: { npcs: { text: 'Anselm.', links: ['npc:priest'] }, scenes: { text: 'Meet @[npc:priest].', links: ['place:village', 'enc:crypt'] }, opening: { text: 'The bells are silent.' } } }]
}

describe('renderBook', () => {
  const book = renderBook(draft)
  const md = book.markdown

  it('has a title, contents and the chapters in reading order', () => {
    expect(md.startsWith('# The Silent Bells\n')).toBe(true)
    expect(book.chapters.map(c => c.id)).toEqual(['overview', 'background', 'hooks', 'session-1', 'place', 'npc', 'secret', 'encounters', 'handouts', 'table', 'clock'])
    expect(md).toContain('- [Places](#places)')
    expect(md).toContain('- [Appendix A: Tables](#appendix-a-tables)')
    expect(md).toContain('- [Appendix B: Countdowns](#appendix-b-countdowns)')
  })

  it('links mentions and refs to anchors that exist', () => {
    expect(md).toContain('[Brother Anselm](#npc-priest)')
    expect(md).toContain('<a id="npc-priest"></a>')
    const anchors = new Set([...md.matchAll(/<a id="([^"]+)"><\/a>/g)].map(m => m[1]))
    for (const [, target] of md.matchAll(/\]\(#([a-z0-9-]+)\)/g)) {
      expect(anchors.has(target!) || ['overview', 'background', 'adventure-hooks', 'places', 'cast-of-characters', 'secrets-and-clues', 'set-pieces', 'handouts', 'appendix-a-tables', 'appendix-b-countdowns'].includes(target!), target).toBe(true)
    }
    expect(md).not.toContain('@[')
  })

  it('nests places through parent', () => {
    expect(md).toMatch(/### Greyford[\s\S]*#### The Chapel/)
    expect(md).toContain('**Part of:** [Greyford](#place-village)')
  })

  it('renders rooms, rumors, conversations, fields and clocks', () => {
    expect(md).toContain('> *Dust hangs in the light.*')
    expect(md).toContain('| Lights in the crypt \\| at night. | true | [Brother Anselm](#npc-priest) |')
    expect(md).toContain('**Conversation: At the door**')
    expect(md).toContain('- **The bells:** Broken, he says. *(withholds: the crypt)*')
    expect(md).toContain('**Holder:** [Brother Anselm](#npc-priest)')
    expect(md).toContain('2 of 6 steps done')
    expect(md).toContain('> A kind old man.')
    expect(md).toContain('**What the protagonists know**')
  })

  it('renders tables, encounters and sessions with backlinks', () => {
    expect(md).toContain('| d6 | Result |')
    expect(md).toContain('| 1-3 | A bell tolls. |')
    expect(md).toContain('3 × Ghoul')
    expect(book.chapters.find(c => c.id === 'session-1')!.markdown).toContain('## Chapter 1: Arrival')
    expect(md).toContain('- [Chapter 1: Arrival](#session-1)')
    expect(md.indexOf('### Opening')).toBeLessThan(md.indexOf('### Scenes'))
    expect(md).toContain('### Supporting characters')
    expect(md).toContain('**Appears in:** [Chapter 1](#session-1)')
  })

  it('lists clues from links in both directions and from rumors', () => {
    const secret = md.slice(md.indexOf('### The open crypt'), md.indexOf('### No clues here'))
    expect(secret).toContain('- [Brother Anselm](#npc-priest)')
    expect(secret).toContain('- [Greyford](#place-village)')
  })

  it('marks what is missing, and can leave the marks out', () => {
    expect(md).toContain('> **TODO:** add clues that lead to this secret.')
    expect(md).toContain('> **TODO:** add rows to this table.')
    expect(md).not.toContain('describe Greyford')
    expect(renderBook(draft, { gaps: false }).markdown).not.toContain('TODO')
  })

  it('keeps refs to nothing as plain text and reports them', () => {
    const odd = renderBook({ ...draft, entries: [{ ref: 'npc:a', type: 'npc', name: 'A', description: 'Knows @[npc:ghost].' }], encounters: [], sessions: [] })
    expect(odd.markdown).toContain('Knows ghost.')
    expect(odd.warnings).toEqual(['Reference npc:ghost points to nothing in the draft.'])
  })

  it('collects hooks and handouts and marks missing hooks', () => {
    expect(md).toContain('- [Brother Anselm](#npc-priest) draws the characters into [The Silent Bells](#adventure-bells).')
    const handouts = book.chapters.find(c => c.id === 'handouts')!.markdown
    expect(handouts).toContain('### [Brother Anselm](#npc-priest)')
    expect(handouts).toContain('> A kind old man.')
    const bare = renderBook({ ...draft, entries: draft.entries.map(e => ({ ...e, links: undefined })) })
    expect(bare.chapters.find(c => c.id === 'hooks')!.markdown).toContain('> **TODO:** write hooks')
    expect(renderBook({ ...draft, entries: draft.entries.map(e => ({ ...e, links: undefined })) }, { gaps: false }).chapters.some(c => c.id === 'hooks')).toBe(false)
  })

  it('is repeatable', () => {
    expect(renderBook(draft).markdown).toBe(md)
  })
})

// The saved model answers (fixtures/model-answers): real AI output, with all its slips
describe.skipIf(!existsSync(answersDir))('saved model answers', () => {
  const files = existsSync(answersDir)
    ? readdirSync(answersDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
        .flatMap(model => readdirSync(join(answersDir, model)).filter(f => f.endsWith('.txt')).map(f => join(answersDir, model, f)))
    : []

  it('renders every readable answer with working links', () => {
    let rendered = 0
    for (const file of files) {
      const read = readDraft(readFileSync(file, 'utf8'))
      if (!read.data || !Array.isArray(read.data.entries)) {
        continue
      }
      const md = renderBook({ encounters: [], sessions: [], ...read.data } as unknown as StoryDraft).markdown
      const anchors = new Set([...md.matchAll(/<a id="([^"]+)"><\/a>/g)].map(m => m[1]))
      const headings = new Set([...md.matchAll(/^## (.+)$/gm)].map(m => m[1]!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')))
      for (const [, target] of md.matchAll(/\]\(#([a-z0-9-]+)\)/g)) {
        expect(anchors.has(target!) || headings.has(target!), `${file}: #${target}`).toBe(true)
      }
      expect(md, file).not.toContain('@[')
      rendered++
    }
    expect(rendered).toBeGreaterThan(20)
  })
})
