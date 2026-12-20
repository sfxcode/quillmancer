import { cleanAnswer, correctionPrompt, joinBlocks, section } from '@sfxcode/quillmancer-prompt-kit'
import type { CorrectionError, CorrectionTexts } from '@sfxcode/quillmancer-prompt-kit'
import type { BookChapter, BookResult } from './book'

// Prompts for writing a book chapter with a chat AI, and the check of its answer. One chapter at a time, so it fits in
// a chat; a session is one chapter. The story prompts ask for JSON; this one asks for Markdown prose around fixed facts.

export interface ChapterPromptOptions {
  // Tone of the writing, e.g. "grim and quiet"; the model decides when empty
  style?: string
}

const TODO_MARK = /\*\*TODO:\*\*/g
const ANCHOR = /<a id="([^"]+)"><\/a>/g
const LINK = /\]\(#([a-z0-9-]+)\)/g

function find(book: BookResult, id: string): BookChapter {
  const chapter = book.chapters.find(c => c.id === id)
  if (!chapter) {
    throw new Error(`No chapter "${id}" in the book (chapters: ${book.chapters.map(c => c.id).join(', ')}).`)
  }
  return chapter
}

const headingOf = (chapter: BookChapter): string => `## ${chapter.title}`

export function chapterPrompt(book: BookResult, chapterId: string, options: ChapterPromptOptions = {}): string {
  const chapter = find(book, chapterId)
  return joinBlocks([
    'You are helping an author write a campaign book. Below is one chapter of the book as Markdown, with the facts the author has fixed. Finish the chapter.',
    section('Task', [
      '- Replace every `> **TODO:** …` marker with the text it asks for.',
      '- Where a description is thin, add a few sentences of atmosphere and detail. Keep what is there.',
      '- Write read-aloud text as short passages addressed to the protagonists, in the present tense.',
      '- Write as a book author: the player characters are the protagonists, one group, never "the players", "the party" or "PCs"; the people of the world are the supporting characters, never "NPCs"',
      '- Keep every name, fact and number exactly as given. Do not contradict the chapter or the names list.',
      '- Do not introduce new named characters or places. If someone or something is needed, name only its role (the innkeeper, the old bridge).',
      '- Write no rules values of any game system: no stat blocks, difficulty numbers, damage or hit points.',
      '- Keep the structure: the anchors `<a id="…"></a>`, the headings and every link `[Name](#anchor)` exactly as they are. Link a name to its entry where it first appears in a paragraph.',
      options.style?.trim() ? `- Style: ${options.style.trim()}.` : ''
    ]),
    section('Names in the book', book.targets.map(t => `- ${t.name} (#${t.anchor})`)),
    section('Chapter', `\`\`\`\`markdown\n${chapter.markdown.trim()}\n\`\`\`\``),
    `Answer with the complete finished chapter as Markdown only, starting with the heading \`${headingOf(chapter)}\` (an anchor line before it stays). No explanation, no code fence.`
  ])
}

export interface ChapterCheck {
  // The cleaned answer, ready to replace the chapter
  markdown: string
  errors: CorrectionError[]
  // True when the answer is cut off or empty: ask it to continue, not to correct
  truncated: boolean
}

const targets = (markdown: string): Set<string> => new Set([...markdown.matchAll(LINK)].map(m => m[1]!))

export function checkChapter(book: BookResult, chapterId: string, answer: string): ChapterCheck {
  const chapter = find(book, chapterId)
  const markdown = cleanAnswer(answer)
  const errors: CorrectionError[] = []
  if (!markdown) {
    return { markdown, errors: [{ path: '', text: 'The answer is empty.' }], truncated: true }
  }

  const firstLine = markdown.split('\n').find(line => line.trim() && !/^<a id="[^"]+"><\/a>$/.test(line.trim()))
  if (firstLine?.trim() !== headingOf(chapter)) {
    errors.push({ path: '', text: `The answer must start with the heading \`${headingOf(chapter)}\`.` })
  }
  const todos = markdown.match(TODO_MARK)?.length ?? 0
  if (todos) {
    errors.push({ path: '', text: `${todos} TODO marker${todos === 1 ? ' is' : 's are'} still there; replace each with the text it asks for.` })
  }
  if (markdown.includes('@[')) {
    errors.push({ path: '', text: 'Mentions like `@[type:key]` must be written as links `[Name](#anchor)`.' })
  }

  const anchorsBefore = [...chapter.markdown.matchAll(ANCHOR)].map(m => m[1]!)
  const anchorsAfter = new Set([...markdown.matchAll(ANCHOR)].map(m => m[1]!))
  for (const anchor of anchorsBefore.filter(a => !anchorsAfter.has(a))) {
    errors.push({ path: anchor, text: `The anchor \`<a id="${anchor}"></a>\` is missing; keep every anchor before its heading.` })
  }

  const known = new Set([...book.targets.map(t => t.anchor), ...book.chapters.map(c => c.anchor ?? c.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))])
  const after = targets(markdown)
  for (const target of targets(chapter.markdown)) {
    if (!after.has(target)) {
      errors.push({ path: target, text: `The link to #${target} was lost; keep every link of the chapter.` })
    }
  }
  for (const target of after) {
    if (!known.has(target)) {
      errors.push({ path: target, text: `#${target} is not an entry of the book; link only to names in the list.` })
    }
  }
  return { markdown, errors, truncated: false }
}

const CORRECTION: CorrectionTexts = {
  truncated: 'Your answer was cut off or empty. Output the complete chapter as Markdown, starting with its heading, without explanation.',
  intro: 'Your chapter has problems. Correct only these places and then output the complete chapter again as Markdown, starting with its heading, without explanation.',
  names: '',
  possible: '',
  quote: text => `"${text}"`
}

// Empty when the answer is fine
export function chapterCorrectionPrompt(check: ChapterCheck): string {
  return correctionPrompt({ errors: check.errors, truncated: check.truncated }, CORRECTION)
}
