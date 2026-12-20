# From idea to checked campaign

This walkthrough takes a campaign from the game master's idea to a draft that a program can import, with the four
Quillmancer packages and the SRD 5.2.1. The AI is any chat AI: the application builds the prompt, the user copies it into
the chat and pastes the answer back. Nothing here calls an AI service.

The code blocks form one script; `test/docs.test.ts` runs it, with two pasted answers that stand in for the AI:
`pasted` (a first answer with mistakes, `test/fixtures/wrong-campaign.json`) and `pastedAgain` (the corrected one,
`test/fixtures/example-campaign.json`).

## 1. The idea

The game master fills in a form; the story format reads it tolerantly and checks the wanted creatures against the
SRD's names.

```ts
import { checkIdea, describeFormat, readDraft } from '@sfxcode/quillmancer-story-format'
import { correctionPrompt, joinBlocks, promptSize, section } from '@sfxcode/quillmancer-prompt-kit'
import { createRng, encounterGenerator as engineEncounterGenerator, npcGenerator, runGenerator, settlementGenerator } from '@sfxcode/quillmancer-generators'
import { checkSrdDraft, createSrdRuleset, encounterFact, encounterToStory, encounterTableGenerator, lootGenerator, npcFacts, npcToStory, SRD_ATTRIBUTION, SRD_DATA, SRD_EXTENSION, srdCorrectionInput, srdCreatureNames, srdName, srdStorySpec } from '@sfxcode/quillmancer-ruleset-srd'

const { idea, findings: ideaFindings } = checkIdea({
  title: 'The Silent Mill',
  premise: 'The mill of a marsh village has stopped turning; a cult hides in its cellar.',
  tone: ['eerie', 'hopeful'],
  levelFrom: 2,
  levelTo: 3,
  sessions: 1,
  wantedCreatures: [{ name: 'Swarm of Rats' }, { name: 'Zombie', role: 'drowned dead', count: 4 }]
}, { extensions: [SRD_EXTENSION], creatures: srdCreatureNames('en'), levels: [1, 20] })

if (!idea || ideaFindings.some(f => f.level === 'error')) throw new Error('the idea cannot be used')
```

A wanted creature outside the list would only give a hint: the AI gets it as a wish.

## 2. Facts from the generators

Rolled facts make the story concrete and keep the AI inside the rules: a village with its features, an encounter
table for the level, one rolled encounter on the SRD's XP budget and a hoard. The seed makes every roll reproducible; store it with the campaign.

```ts
const ruleset = createSrdRuleset('en')
const rng = createRng('silent-mill')
const village = runGenerator(settlementGenerator, { type: 'village' }, { ruleset, rng })
const table = runGenerator(encounterTableGenerator, { cr: 1, spread: 1, rows: 6, type: 'undead' }, { ruleset, rng })
const hoard = runGenerator(lootGenerator, { budgetGp: 150 }, { ruleset, rng })

const rolled = runGenerator(engineEncounterGenerator, { level: 3, danger: 'moderate', partySize: 4, tags: ['undead'] }, { ruleset, rng })
const miller = runGenerator(npcGenerator, { role: 'farmer', place: 'village', level: 3 }, { ruleset, rng })

const facts = [
  `Village: ${village.name} (${village.population} people), led by ${village.leader.name}; ${village.features.map(f => f.label).join(', ')}`,
  `Undead in the marsh (d100): ${table.rows.map(r => `${r.from}–${r.to} ${r.name}`).join(', ')}`,
  encounterFact(rolled, 'moderate', 'en'),
  ...npcFacts([miller], 'en').map(line => `Person (write them under this name): ${line}`),
  `Reward: ${[...hoard.magic, ...hoard.items, ...hoard.coins].map(f => `${f.count} × ${f.name}`).join(', ')}`
]
```

## 3. The prompt

The prompt-kit builds the text; the story format describes the answer's format with the SRD extension, so the AI
knows the `creature:` refs and the fields. The creature list keeps the AI to names the check knows.

```ts
const prompt = joinBlocks([
  section('Task', `Write the campaign "${idea.title}" for ${idea.levelFrom === idea.levelTo ? `level ${idea.levelFrom}` : `levels ${idea.levelFrom} to ${idea.levelTo}`}: ${idea.premise}`),
  section('Use these facts', facts.map(fact => `- ${fact}`).join('\n')),
  describeFormat(srdStorySpec()),
  section('Creatures', `Use only these creatures, by name: ${srdCreatureNames('en').join(', ')}`),
  'Answer with the JSON object only.'
])

const size = promptSize(prompt)    // characters and an estimate of the tokens, to warn before a chat limit
```

## 4. Read and check the answer

The user pastes the AI's answer. `readDraft` finds the JSON in it (text around it, comments, trailing commas and a
cut-off end are handled); `checkSrdDraft` runs the core check and resolves the creatures.

```ts
const first = readDraft(pasted)
if (first.truncated) throw new Error('ask the AI to continue')
const firstCheck = checkSrdDraft(first.data!, 'en')
```

## 5. Correct

The errors go back to the AI, each with the JSON path it is about; unknown creatures go back as names to choose from.
The user copies `correction` into the same chat.

```ts
const correction = correctionPrompt(srdCorrectionInput(firstCheck, 'en'), 'en')
```

For the first answer the correction lists, among others:

```text
- `entries[0].fields.size`: Unknown value "metropolis" (allowed: hamlet, village, town, city).
```

and asks which creature "Bridge Gremlin" should be, with the closest SRD creatures to pick from. Repeat steps 4 and
5 until no errors are left.

```ts
const second = checkSrdDraft(readDraft(pastedAgain).data!, 'en')
if (second.findings.some(f => f.level === 'error')) throw new Error('correct again')
```

## 6. Use the draft

`second.draft` is the campaign; `second.creatures` maps every creature name in it to its SRD id, so the application
can show the stat blocks. Show the attribution wherever SRD data appears.

```ts
const statBlocks = Object.values(second.creatures).map((id) => {
  const c = SRD_DATA.creatures.find(creature => creature.id === id)!
  return `${srdName('creatures', id, 'en')}: AC ${c.ac}, HP ${c.hp}, CR ${c.cr}`
})
const footer = SRD_ATTRIBUTION
```

A rolled encounter goes into the draft as it is: `encounterToStory` turns it into an `encounter` entry with `creature:`
participants (the check accepts the names in either language), so what the generator rolled and what the AI wrote sit
side by side and are checked the same way.

```ts
const entry = encounterToStory(rolled, { ref: 'enc:rolled', name: 'Dead in the marsh', place: 'place:marsh', danger: 'moderate' })
const withRolled = { ...second.draft, encounters: [...second.draft.encounters, entry] }
const rolledCheck = checkSrdDraft(withRolled, 'en')
if (rolledCheck.findings.some(f => f.level === 'error')) throw new Error('the rolled encounter does not pass')
```

A rolled NPC goes in the same way: `npcToStory` turns it into an `npc` entry with its description and a
`statBlock` field (`ref:creature:Commoner`) the check reads, and `npcFacts` gave the prompt the names so far.

```ts
const person = npcToStory(miller, { ref: 'npc:rolled-miller', place: 'place:mill', language: 'en' })
const withPerson = { ...withRolled, entries: [...withRolled.entries, person] }
if (checkSrdDraft(withPerson, 'en').findings.some(f => f.level === 'error')) throw new Error('the rolled NPC does not pass')
```

With `'de'` instead of `'en'` the same steps give German creature names, settlement words and findings; the AI may
write the creatures by either name.
