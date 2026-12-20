// Prompt and check for writing one chapter of the book with a chat AI. Not shipped.
//
//   pnpm exec jiti pocs/manuscript/scripts/chapter.ts prompt <answer.txt|draft.json> <chapter-id> [--style "grim"]
//   pnpm exec jiti pocs/manuscript/scripts/chapter.ts check <answer.txt|draft.json> <chapter-id> <chapter-answer.md>
//   pnpm exec jiti pocs/manuscript/scripts/chapter.ts list <answer.txt|draft.json>
//
// `prompt` prints the prompt to paste into a chat. `check` reads the chat's answer, prints a correction prompt when
// something is wrong (exit code 1) and nothing when it is fine. `list` prints the chapter ids.
import { readFileSync } from 'node:fs'
import { readDraft } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { chapterCorrectionPrompt, chapterPrompt, checkChapter, renderBook } from '../src/index'

const args = process.argv.slice(2)
const [mode, input, chapterId, answerFile] = args
if (!['prompt', 'check', 'list'].includes(mode ?? '') || !input || (mode !== 'list' && !chapterId) || (mode === 'check' && !answerFile)) {
  console.error('usage: chapter.ts prompt|check|list <answer.txt|draft.json> [chapter-id] [chapter-answer.md] [--style <text>]')
  process.exit(1)
}

const read = readDraft(readFileSync(input, 'utf8'))
if (!read.data || !Array.isArray(read.data.entries)) {
  console.error(`${input}: no readable draft`)
  process.exit(1)
}
const book = renderBook({ encounters: [], sessions: [], ...read.data } as unknown as StoryDraft)

if (mode === 'list') {
  console.log(book.chapters.map(c => c.id).join('\n'))
} else if (mode === 'prompt') {
  const styleAt = args.indexOf('--style')
  console.log(chapterPrompt(book, chapterId!, { style: styleAt >= 0 ? args[styleAt + 1] : undefined }))
} else {
  const prompt = chapterCorrectionPrompt(checkChapter(book, chapterId!, readFileSync(answerFile!, 'utf8')))
  if (prompt) {
    console.log(prompt)
    process.exit(1)
  }
}
