# Recipes

## A prompt for one field

The user wants a description for a place; the application builds the prompt, the user asks any chat AI and pastes
the answer back.

```ts
import { bullets, cleanAnswer, htmlWithAnswer, joinBlocks, markdownToHtml, section, shortenAtWord } from '@sfxcode/quillmancer-prompt-kit'

function placePrompt(place: { name: string, notes?: string }, wishes: string[]): string {
  return joinBlocks([
    section('Task', `Describe the place "${place.name}" in two short paragraphs for the game master.`),
    section('What we know', place.notes ? shortenAtWord(place.notes, 300) : ''),
    section('Wishes', [bullets(wishes)]),
    'Answer in plain text or light Markdown, without a heading.'
  ])
}

function takeAnswer(existingHtml: string, pasted: string, mode: 'replace' | 'append'): string {
  return htmlWithAnswer(existingHtml, markdownToHtml(cleanAnswer(pasted)), mode)
}
```

## A JSON import with a correction loop

Together with `@sfxcode/quillmancer-story-format`: read, check, and send the AI exactly what to fix.

```ts
import { checkDraft, createMatcher, findingText, joinContinuation, readDraft } from '@sfxcode/quillmancer-story-format'
import { correctionPrompt } from '@sfxcode/quillmancer-prompt-kit'

function review(answer: string, creatureNames: string[]) {
  const read = readDraft(answer)
  if (read.truncated) return { next: correctionPrompt({ truncated: true, errors: [] }) }
  if (!read.data) return { next: correctionPrompt({ errors: read.findings.map(f => ({ path: f.path, text: findingText(f) })) }) }

  const { draft, findings } = checkDraft(read.data, { externalPrefixes: ['creature'] })
  const errors = [...read.findings, ...findings].filter(f => f.level === 'error')
    .map(f => ({ path: f.path, text: findingText(f) }))

  const matcher = createMatcher(creatureNames)
  const names = (draft?.encounters ?? []).flatMap((enc, i) => (enc.participants ?? []).flatMap((p: { target?: string }, j: number) => {
    const name = p.target?.startsWith('creature:') ? p.target.slice('creature:'.length) : undefined
    const result = name ? matcher.match(name) : undefined
    return result && result.kind === 'none'
      ? [{ path: `encounters[${i}].participants[${j}].target`, input: name!, label: 'creature', candidates: result.candidates.map(c => c.name) }]
      : []
  }))

  if (errors.length || names.length) return { next: correctionPrompt({ errors, names }) }
  return { draft }
}

// The AI stopped early and the user pasted the continuation separately:
const whole = joinContinuation(firstAnswer, continuation)
```

The user copies `next` into the same chat; the AI answers with the corrected JSON, and the loop runs again until
`draft` comes back.

## German texts

```ts
correctionPrompt(input, 'de')          // the package's German texts
correctionPrompt(input, myTexts)       // your own CorrectionTexts for another language
```

Word the error texts in the same language (`findingText(f, 'de')` in `@sfxcode/quillmancer-story-format`).
