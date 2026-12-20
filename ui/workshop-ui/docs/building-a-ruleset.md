# Building a workshop ruleset

The workshop knows no game system. A system joins it by handing over a `WorkshopRuleset` (the contract lives in
`@sfxcode/quillmancer-story-format`, `src/workshop.ts`). Everything is optional except `id` and `label`: a ruleset that only
adds a few settings is as valid as one that adds a catalogue, a prompt and a check.

```ts
import type { WorkshopRuleset } from '@sfxcode/quillmancer-story-format'

export const tinyQuest: WorkshopRuleset = {
  id: 'tiny-quest',            // key in idea.extensions and the extension name in the story envelope
  label: { en: 'Tiny Quest', de: 'Tiny Quest' },
  levels: [1, 10],
  settings: [
    { key: 'tone', label: 'Danger', kind: 'choice', default: 'normal',
      options: [{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }] },
    { key: 'dungeon', label: 'Dungeon crawl', kind: 'flag' }
  ],
  blockGroups: [{ key: 'plot', title: 'Plot' }],
  blocks: [
    { key: 'villain', title: 'Villain', group: 'plot', placeholder: 'Who stands in the way?', template: 'Name:\nGoal:' },
    { key: 'rooms', title: 'Key rooms', group: 'plot', when: { setting: 'dungeon' } }
  ],
  promptSections: ({ settings }) => [{ title: 'Rules', body: `- Danger: ${String(settings.tone)}` }]
}
```

Register it where the application starts (a plugin, after the module's own plugin):

```ts
export default defineNuxtPlugin(() => { useWorkshop().register(tinyQuest) })
```

The user then picks the systems for an idea in `WorkshopRulesetPicker`; only the picked systems add settings, blocks and
prompt sections.

## What each field does

| Field | Effect |
| --- | --- |
| `settings` | Form fields in the editor. Values are normalized (`normalizeWorkshopSettings`) and stored under `idea.extensions[id][key]`. Kinds: `text`, `number` (`min`, `max`), `choice` and `multi` (`options`), `flag`, `list` (rows of `fields`, at most `maxRows`, default 20). A `choice` option can carry a `prompt` sentence, a text for the prompt while the option is chosen: read it with `workshopOptionPrompt(settings, key, value, locale)`, or set `optionsSectionTitle` on the ruleset and the chosen sentences become one prompt section by themselves. |
| `blocks`, `blockGroups` | Building blocks of the editor, in groups. `placeholder` fills the empty field, `template` is offered as "insert template" and filled into a new idea, `promptTitle` is the heading in the prompt, `tag` a short label, `gmOnly` marks spoilers, `when` offers a block only while a setting has a value (a block with content is always offered). A block can carry a `tier` (`minimum` or `medium`) for the completeness bar; blocks without one are the extras. The neutral workshop (registered by default) already offers the general blocks with tiers (plot, places, background, opponents, goal, people, rewards, secrets, twists, timeline, what the group knows), so a system can ship only the blocks that are its own. |
| `promptSections` | Titled parts of the prompt: the facts and rules of the system. Gets the idea, the locale and the normalized settings. |
| `deriveIdea` | Core values that follow from the settings, e.g. the levels and group size from the members of a `list` setting. Applied by `workshopDerivedIdea` before a prompt is built. |
| `examples` | Finished ideas the user can start from ("from an example" in the list). The settings of the system go into the example's `extensions`. Every value in them (a country, a choice) must exist in the catalog the host passes in, or the check flags it, so test the examples against a real catalog. |
| `creatures` | Names of the creature catalogue, for hints on wanted creatures. |
| `story` | The story extension: `spec` (fields, roles, prefixes) and `check` options for the story-format checker. |
| `checkStory` | The system's own check of a draft that passed the core check: field values and names against its catalogue. An unknown name goes into `names` with candidates, so the correction request can offer them. |

Text can be a plain string or a `Localized` map (`{ en, de }`); the locale of the components picks the entry, English is
the fallback.

## A catalogue from the application

A ruleset that needs data (countries, creatures, classes) is a function of that data: `myRuleset(catalogue)` returns the
`WorkshopRuleset`. The application builds the catalogue from its own source and registers the result again when the data
changes (`register` replaces the ruleset with the same `id`). Keep the catalogue a narrow view type of plain data, so the
ruleset package does not depend on the application.

## Settings that belong to the application

Data that is not about the game, such as a status or a switch for the application's own export, can be settings of a
small host ruleset without blocks or prompt sections. The application reads them with `normalizeWorkshopSettings`. Data
that is not about the idea at all (a link to a created campaign) goes into the record's `meta`: `save(idea, id, meta)`
keeps it next to the idea.

## Testing a ruleset

- Run an idea through `checkWorkshopIdea(input, [ruleset])`: the result is the normalized idea and the findings.
- Build the prompt with `workshopPromptSections(idea, [ruleset], locale)` and compare it to a fixture.
- Run a story draft through `checkStory` for each kind of name the system knows.
- Do not rewrite the common parts. `@sfxcode/quillmancer-story-format` has helpers for them: `checkCatalogueRefs` checks the names of a draft (refs and `@[kind:name]` mentions) against your lists and builds the `checkStory` result, `workshopScope` turns sessions and detail into short, medium or long, and `entriesForLevels` picks the catalogue entries that fit the group (with a limit and a filter of your own).
- Try the whole thing in `playground/` (`pnpm --filter @sfxcode/quillmancer-workshop-ui playground:build` builds it).
