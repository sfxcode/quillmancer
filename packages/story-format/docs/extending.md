# Writing an extension

The core knows campaigns, not game systems. An application adds what its system needs – entry types, fields,
references to its own catalogues, link roles – as an **extension**, and passes the same description to the spec,
the schema and the check.

## 1. Describe your extension once

```ts
import type { SpecOptions } from '@sfxcode/quillmancer-story-format'
import { CORE_TYPES } from '@sfxcode/quillmancer-story-format'

export const MY_SYSTEM: SpecOptions = {
  extensions: ['my-system'],
  types: [
    ...CORE_TYPES.map(type => ({ type, description: '' })),
    { type: 'shop', description: 'a shop with its keeper and goods' }
  ],
  fields: {
    place: [{ key: 'size', description: 'one of: hamlet, village, town', values: ['hamlet', 'village', 'town'] }],
    npc: [{ key: 'level', description: 'number 1-20', required: true }]
  },
  externalPrefixes: { creature: 'a creature of the bestiary, exact name' },
  roles: ['patron']
}
```

`types` **replaces** the core types (hence the spread of `CORE_TYPES` above), while `CheckOptions.types` **adds** to them.
To add types the same way in the spec and the schema, use `extraTypes` instead: it adds a name, or a name with a
description, to the core types.

```ts
export const MY_SYSTEM: SpecOptions = {
  extraTypes: [{ type: 'shop', description: 'a shop with its keeper and goods' }, 'guild']
}
```

## 2. Use it in the prompt and for structured output

```ts
import { describeFormat, storySchema } from '@sfxcode/quillmancer-story-format'

const promptPart = describeFormat(MY_SYSTEM)   // Markdown: envelope, types with fields, links, rules
const schema = storySchema(MY_SYSTEM)          // JSON Schema for AIs and tools that accept one
const strict = storySchema({ ...MY_SYSTEM, strict: true }) // for strict structured-output modes: see the README
```

## 3. Check with the same names

```ts
import { checkDraft, readDraft } from '@sfxcode/quillmancer-story-format'

const { data } = readDraft(answer)
const { draft, findings } = checkDraft(data!, {
  types: ['shop'],
  roles: MY_SYSTEM.roles,
  externalPrefixes: Object.keys(MY_SYSTEM.externalPrefixes!),
  minClues: 3
})
```

The core does not validate your `fields` values (they are your system's); check them after `checkDraft` and report
problems the same way, as findings with paths.

## 4. Resolve your external refs

```ts
import { createMatcher } from '@sfxcode/quillmancer-story-format'

const creatures = createMatcher(bestiary.map(c => ({ name: c.name, aliases: c.otherNames, tags: c.terrains })), {
  remembered: userChoices,               // what the user picked last time
  variants: n => [n.replace(/s$/, '')]   // your language's plural forms
})
const result = creatures.match('Grey Wolves', { tags: ['forest'] })
// exact → use result.match; fuzzy → use it, show a hint; none → let the user pick from result.candidates
```

Names that stay unresolved can go back to the AI with `correctionPrompt({ names: [...] })` from
`@sfxcode/quillmancer-prompt-kit`.

## 5. Ideas with system settings

A system's own idea settings (regions, gods, classes …) live under `idea.extensions['my-system']`. Read and check
them in your application; `checkIdea(input, { extensions: ['my-system'], creatures: names, levels: [1, 20] })`
keeps them and only reports unknown extension ids.

## 6. When your extension changes

Keep old drafts loading: if a field is renamed, accept both names when you read it. If the **core** format changes,
add a migration to `MIGRATIONS` and raise `FORMAT_VERSION` – never change what an existing version means.
