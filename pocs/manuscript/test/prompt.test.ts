import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readDraft } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { chapterCorrectionPrompt, chapterPrompt, checkChapter, renderBook } from '../src/index'

const answersDir = fileURLToPath(new URL('../../../fixtures/model-answers', import.meta.url))

const draft: StoryDraft = {
  campaign: { name: 'The Silent Bells', description: 'A village whose bells stopped ringing.' },
  entries: [
    { ref: 'place:village', type: 'place', name: 'Greyford' },
    { ref: 'npc:priest', type: 'npc', name: 'Brother Anselm', description: 'Keeps the keys of @[place:village].' },
    { ref: 'secret:crypt', type: 'secret', name: 'The open crypt', description: 'Someone opened it.' }
  ],
  encounters: [],
  sessions: [{ number: 1, title: 'Arrival', sections: { scenes: { text: 'Meet @[npc:priest].', links: ['place:village'] } } }]
}
const book = renderBook(draft)

describe('chapterPrompt', () => {
  it('holds the task, the names, the chapter and the answer format', () => {
    const prompt = chapterPrompt(book, 'place')
    expect(prompt).toContain('## Task')
    expect(prompt).toContain('- Brother Anselm (#npc-priest)')
    expect(prompt).toContain('> **TODO:** describe Greyford.')
    expect(prompt).toContain('starting with the heading `## Places`')
    expect(prompt).toContain('Write no rules values of any game system')
  })

  it('speaks as a book author', () => {
    const prompt = chapterPrompt(book, 'npc')
    expect(prompt).toContain('the player characters are the protagonists')
    expect(prompt).toContain('addressed to the protagonists')
    expect(prompt).toContain('the supporting characters')
  })

  it('takes a style', () => {
    const prompt = chapterPrompt(book, 'npc', { style: 'grim and quiet' })
    expect(prompt).toContain('- Style: grim and quiet.')
  })

  it('works for a session chapter and refuses an unknown one', () => {
    expect(chapterPrompt(book, 'session-1')).toContain('## Chapter 1: Arrival')
    expect(() => chapterPrompt(book, 'nope')).toThrow(/No chapter "nope"/)
  })
})

describe('checkChapter', () => {
  const chapter = book.chapters.find(c => c.id === 'place')!
  const finished = chapter.markdown.replace('> **TODO:** describe Greyford.', 'Fog lies over the ford, and the houses keep their shutters closed.')

  it('accepts a finished chapter, also inside a code fence', () => {
    expect(checkChapter(book, 'place', finished).errors).toEqual([])
    expect(checkChapter(book, 'place', `\`\`\`markdown\n${finished}\n\`\`\``).errors).toEqual([])
    expect(chapterCorrectionPrompt(checkChapter(book, 'place', finished))).toBe('')
  })

  it('finds an unfinished chapter, a wrong heading and old syntax', () => {
    const texts = checkChapter(book, 'place', `# Places\n\n${chapter.markdown}\nSee @[npc:priest].`).errors.map(e => e.text)
    expect(texts.some(t => t.startsWith('The answer must start with the heading `## Places`'))).toBe(true)
    expect(texts.some(t => t.includes('TODO marker is still there'))).toBe(true)
    expect(texts.some(t => t.includes('@[type:key]'))).toBe(true)
  })

  it('finds lost anchors and links, and links to nothing', () => {
    const npc = book.chapters.find(c => c.id === 'npc')!
    expect(npc.markdown).toContain('(#place-village)')
    const lost = npc.markdown.replace('<a id="npc-priest"></a>\n', '').replace('[Greyford](#place-village)', 'Greyford')
    const errors = checkChapter(book, 'npc', lost).errors
    expect(errors.map(e => e.path)).toEqual(expect.arrayContaining(['npc-priest', 'place-village']))
    const invented = checkChapter(book, 'npc', `${npc.markdown}\nSee [Ghost](#npc-ghost).`).errors
    expect(invented.map(e => e.path)).toEqual(['npc-ghost'])
  })

  it('asks to start again when the answer is empty', () => {
    const check = checkChapter(book, 'place', '  ')
    expect(check.truncated).toBe(true)
    expect(chapterCorrectionPrompt(check)).toContain('cut off or empty')
  })

  it('turns the errors into a correction prompt with the places', () => {
    const prompt = chapterCorrectionPrompt(checkChapter(book, 'place', chapter.markdown.replace('<a id="place-village"></a>\n', '')))
    expect(prompt).toContain('Your chapter has problems.')
    expect(prompt).toContain('`place-village`: The anchor')
    expect(prompt).toContain('TODO marker')
  })
})

describe.skipIf(!existsSync(answersDir))('saved model answers', () => {
  const files = existsSync(answersDir)
    ? readdirSync(answersDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
        .flatMap(model => readdirSync(join(answersDir, model)).filter(f => f.endsWith('.txt')).map(f => join(answersDir, model, f)))
    : []

  // An unchanged chapter of a book without gap marks is a valid answer, and every chapter has a prompt
  it('prompts every chapter and accepts it back unchanged', () => {
    let chapters = 0
    for (const file of files) {
      const read = readDraft(readFileSync(file, 'utf8'))
      if (!read.data || !Array.isArray(read.data.entries)) {
        continue
      }
      const real = renderBook({ encounters: [], sessions: [], ...read.data } as unknown as StoryDraft, { gaps: false })
      for (const chapter of real.chapters) {
        expect(chapterPrompt(real, chapter.id)).toContain(chapter.markdown.trim())
        expect(checkChapter(real, chapter.id, chapter.markdown).errors, `${file} ${chapter.id}`).toEqual([])
        chapters++
      }
    }
    expect(chapters).toBeGreaterThan(300)
  })
})
