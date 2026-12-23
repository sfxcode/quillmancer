# The demo apps

Four Nuxt apps in `apps/` show the workshop end to end. They are static, client-side Nuxt 4 + Nuxt UI sites (nothing runs
on a server), private (never published) and are deployed with this documentation:

| App | System | Live | Adds to the workshop |
| --- | --- | --- | --- |
| `demo-fantasy` | none (system-neutral blocks only) | [demo-fantasy](https://sfxcode.github.io/quillmancer/demo-fantasy/) | nothing: the plain idea board |
| `demo-srd` | SRD 5.2.1 (`ruleset-srd`) | [demo-srd](https://sfxcode.github.io/quillmancer/demo-srd/) | SRD reference browser |
| `demo-oracles` | Ironsworn oracles (`ruleset-oracles`) | [demo-oracles](https://sfxcode.github.io/quillmancer/demo-oracles/) | tables, generators, story-only page |
| `shell` | – | – | the shared Nuxt layer all three extend |

Run one with `pnpm --filter @sfxcode/quillmancer-demo-<name> dev` (`fantasy`, `srd` or `oracles`) and build it with
`pnpm --filter @sfxcode/quillmancer-demo-<name> build`. Set `NUXT_APP_BASE_URL` (for example `/quillmancer/demo-srd/`) to build for
a sub-path.

## How they are built

`apps/shell` is a Nuxt layer. It brings the workshop module (`@sfxcode/quillmancer-workshop-ui`), Nuxt UI, the page frame
(title, navigation, language switch, credit footer) and the **workshop page** at `/`. It knows no game system. A demo
extends it and fills the frame in `app/app.config.ts`:

```ts
export default defineAppConfig({
  shell: {
    title: 'Quillmancer demo: SRD 5.2.1',
    attribution: SRD_ATTRIBUTION,                 // credit text, shown in the footer of every page
    navigation: [{ label: 'SRD reference', to: '/reference', icon: 'i-lucide-book-open' }],
    rulesetIds: ['neutral', SRD_EXTENSION],       // the systems an idea starts with
    demoIdea: { /* first demo idea */ },
    demoIdeas: [ /* more demo ideas */ ]
  }
})
```

A demo registers its ruleset in a plugin (after the module's own plugin) and adds pages of its own. Everything else,
the workshop included, comes from the layer.

![The workshop's story viewer, filled with the demo story The Drowned Bell of Saltmere](/screenshots/workshop-story.png)

## The workshop workflow

The workshop page is the same in every demo. It turns a loose idea into a checked story in five steps.

1. **Collect the idea.** The list at `/` shows the saved ideas (with a completeness bar: minimum, medium, optimum).
   *New idea* opens the editor, a click on a saved idea opens it. The editor has the fixed fields (title, premise, tone,
   setting, level range, group size, sessions, hours, detail, lethality, reward) and the blocks: plot, key places,
   background, opponents, goal, key people, rewards, secrets, twists, season, timeline and what the group knows. A block
   may be marked *GM only*. The ruleset picker above the list chooses which systems add their own blocks (the SRD adds
   wanted creatures, key encounters and rewards; the oracles add questions for the oracles).
2. **Build the prompt.** The **Prompt** tab turns the idea and the chosen rulesets into one prompt for a chat AI, with
   its size, *copy* and *download*. With an AI server configured, *Ask the AI* runs it directly; *New conversation*
   (disabled without history, confirmed with "Conversation cleared.") starts the dialogue over.
3. **Check the answer.** The user pastes the AI's answer into the same tab. The workshop reads and checks it against the
   story format and the rulesets. Errors become a correction request to paste back to the AI; findings and hints are
   listed. A valid story is taken on automatically and the workshop jumps to the **Draft** tab.
4. **Review the draft and the story.** Once an idea has a checked story, two more tabs appear:
   - **Draft**: what the story holds, with *save with the idea*, *copy* and *download*, and a *View story* button.
   - **Story**: every item at a glance. Entries by type, encounters and sessions in a searchable list, and for the chosen
     item its texts, fields, rumours, rooms, conversations and the items it links to or is linked from (click a link to
     jump). `@[type:key]` mentions are replaced by the item's name.
5. **Export and keep versions.** The **Export** tab gives the idea as story idea JSON and as the prompt text, with copy and
   download. **Snapshots** (only for a saved idea) lists earlier versions and restores one.

The Draft tab has the same *New conversation* button next to *Revise*. Unsaved edits in the idea editor survive a tab
switch; only *Save* stores them.

A story saved with an idea is shown on the list; opening it from there lands on the **Story** tab.

The language switch in the header changes the workshop and the reference browsers; the page texts are English.

### Where the data lives

Ideas, snapshots and saved stories are kept in the browser (IndexedDB through the workshop's cache persister).
Nothing is stored on a server and a cleared browser is a lost workshop. Export what you want to keep.

### AI (optional, server only)

The demos run without an AI. With `nuxt dev` or a Node server build, the app's routes `GET /api/ai/status` and
`POST /api/ai/chat` can call OpenRouter, Anthropic or Ollama. The keys come from `NUXT_AI_*` environment variables
(see `apps/shell/.env.example`) and are never entered in the browser; provider and model are chosen on the `/ai` page
and only that choice is kept in local storage. A static build (`nuxt generate`) shows "No AI server is available".

### Demo ideas

On the first visit every demo saves its demo ideas, each once, under a flag `quillmancer-demo-seeded:<id>` in local storage.
Deleting one later does not bring it back; the *Restore demo ideas* button on the list saves them all again. A demo idea
is a patch of the idea plus its blocks, and optionally a ready, checked story that is saved with it (so the Draft and
Story tabs can be tried without an AI).

| App | Demo ideas | Saved story |
| --- | --- | --- |
| `demo-fantasy` | *The Cartographer of Ashfall*, *The Last Ferry of the Ember Sea* | none: write the prompt and check your own AI's answer |
| `demo-srd` | *The Drowned Bell of Saltmere*, *The Ninth Lantern of Kestrel Pass* | yes, both (`app/stories/*.json`) |
| `demo-oracles` | *The Last Lantern of Hollowmere*, *The Bone Toll of Ashmoor* | yes, both (`app/stories/*.json`) |

## demo-fantasy: the idea board

Registers no game system, so the editor offers the system-neutral blocks only. Use it as an idea board for a fantasy book
or campaign: no pages besides the workshop and no credit footer. The two demo ideas have no story, so the Prompt tab is
the way to try the full loop: copy the prompt into a chat AI, paste its answer back and watch the Draft and Story tabs
appear.

## demo-srd: one game system

Registers the SRD 5.2.1 ruleset (`@sfxcode/quillmancer-ruleset-srd`). Ideas can name wanted creatures with a role and a count,
and the prompt carries the SRD data the AI may use, so the checked story refers to real creatures, weapons and items.

- **Workshop** (`/`): as above, with the SRD blocks (key encounters, rewards) and the SRD checks on the answer.
- **SRD reference** (`/reference`): a read-only browser for the imported SRD data (creatures, weapons, armor, magic items,
  gear), one table per kind, with search and names in English or German.

The SRD attribution statement is shown in the footer of every page. Typical use: open *The Drowned Bell of Saltmere*,
look at its filled-in blocks and wanted creatures, read its prompt, then open the story and follow an encounter to the
creatures in the reference.

## demo-oracles: tables, generators and the story-only profile

Registers the Ironsworn oracles ruleset (`@sfxcode/quillmancer-ruleset-oracles`), which brings oracle questions as an idea
block. It adds three pages next to the workshop:

- **Tables** (`/tables`): the imported oracle tables, one at a time, with search. A row may name a follow-up table or say
  "roll twice".
- **Generators** (`/generators`): spark, settlement, character, place and ask. Every run takes a seed (the same seed gives
  the same result) and lists the steps of every roll.
- **Story only** (`/story-only`): a separate, workshop-free flow for a campaign that uses only the core story format.
  1. Enter a seed. Facts are rolled on the oracles: a settlement with its troubles, a nearby place, three named people and
     a turning point.
  2. Copy the generated prompt (task, facts, the story-only rules) into a chat AI.
  3. Paste the answer back. The page reads it, lists the findings and what lies outside the profile, and shows the story
     with the oracle credits added.

![Generators page of demo-oracles: a seeded spark roll with the dice and table of every step](/screenshots/oracles-generators.png)

The credit text for the Ironsworn oracle tables (CC BY 4.0) is shown in the footer of every page.

## Adding your own demo

1. Create `apps/demo-<name>` with `extends: ['../shell']` in `nuxt.config.ts`.
2. Fill `shell` in `app/app.config.ts` (title, attribution, navigation, `rulesetIds`, demo ideas).
3. Register the ruleset in a plugin and add pages under `app/pages`.
4. Keep a demo's boundaries: it may use the core packages, its ruleset and `workshop-ui`; the shell stays system-neutral.
