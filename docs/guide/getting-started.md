# Getting started

All packages are ES modules with bundled type declarations and need Node.js 22 or newer (the UI module needs Nuxt 4).

## Install

The core packages are independent of each other; take what you need.

```sh
pnpm add @sfxcode/quillmancer-story-format @sfxcode/quillmancer-generators @sfxcode/quillmancer-prompt-kit
```

A ruleset lists the engine and the story format as peer dependencies, so install them next to it:

```sh
pnpm add @sfxcode/quillmancer-ruleset-srd @sfxcode/quillmancer-generators @sfxcode/quillmancer-story-format
```

## Roll a village

The same code builds a village for any game system. The seed makes the roll reproducible; store it with the campaign.

```ts
import { NEUTRAL, runGenerator, settlementGenerator } from '@sfxcode/quillmancer-generators'

runGenerator(settlementGenerator, { type: 'village', home: 'riverland' }, { ruleset: NEUTRAL, seed: 'Ashby' })
// { name: 'Ashwick', type: 'village', population: 362,
//   features: [{ key: 'well', label: 'well', description: 'A stone well with a creaking winch.' }, …],
//   leader: { name: 'Fina Millwell', gender: 'f', style: 'riverland' } }
```

## Build a prompt

```ts
import { bullets, joinBlocks, promptSize, section } from '@sfxcode/quillmancer-prompt-kit'

const prompt = joinBlocks([
  section('Task', 'Write a short village description.'),
  section('Wishes', [bullets(['gloomy', wish, 'a mill'])]), // an empty `wish` drops out
  extraContext // '' or undefined drops out too
])
promptSize(prompt) // { characters, words } - show it before the user copies a long prompt
```

## Read and check the answer

```ts
import { checkDraft, findingLine, readDraft } from '@sfxcode/quillmancer-story-format'

const read = readDraft(answer)
if (read.truncated) {
  // The AI stopped early: ask it to continue, then readDraft(joinContinuation(answer, continuation))
}
if (read.data) {
  const { draft, findings } = checkDraft(read.data, { externalPrefixes: ['creature'] })
  for (const f of [...read.findings, ...findings]) console.log(findingLine(f))
  if (draft && !findings.some(f => f.level === 'error')) importIntoYourApp(draft)
}
```

## Next

- The full path with a ruleset: [From idea to checked campaign](/packages/ruleset-srd/walkthrough).
- The format itself: [story-format](/packages/story-format/) and its [format reference](/packages/story-format/format).
- Your own game system: [Building a ruleset](/packages/generators/rulesets) for the engine and
  [the workshop](/packages/workshop-ui/building-a-ruleset) for the UI.
