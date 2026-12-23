<p align="center"><img src="assets/logo.svg" alt="Quillmancer logo" width="96"></p>

# Quillmancer

**Write tabletop RPG (TTRPG) campaigns with any chat AI.** An open-source TypeScript toolkit for game masters and tool
builders: a JSON story format that turns a chat AI's answer into a checked, importable campaign, generators (dice,
random tables, villages, encounters), prompt building blocks, free rulesets (D&D-compatible SRD 5.2.1 and Ironsworn
oracles) and a Nuxt module with a campaign workshop (idea editor, versions, prompt builder, story viewer). It works with
any game system: a ruleset supplies the names, catalogues and rules. Everything is plain TypeScript, English throughout.

> **Status:** early (0.x). The packages are on npm under `@sfxcode/quillmancer-*`; the core is at 0.8, so a minor release may
> still break.

[Documentation and demos](https://sfxcode.github.io/quillmancer) · [Getting started](https://sfxcode.github.io/quillmancer/guide/getting-started) · [npm](https://www.npmjs.com/org/sfxcode)

## What is it?

Quillmancer is built for **AI-written roleplaying campaigns**: you let a chat AI (ChatGPT, Claude, Gemini, a local model,
anything you can paste into) write an RPG adventure, and the toolkit makes sure the result is usable. **Nothing in it
calls an AI service.** The application builds the prompt, you paste it into the chat of your choice, and you paste the
answer back.

1. **Idea.** Fill in a form: title, premise, tone, levels, wanted creatures.
2. **Facts.** Seeded generators roll a village, people or an encounter from a ruleset's tables, so the AI stays inside the
   rules and the story gets concrete details.
3. **Prompt.** The prompt kit assembles idea, facts and format description into one prompt and shows its size.
4. **Answer.** The story format reads the pasted JSON, repairs small slips (text around the JSON, trailing commas) and
   checks references, names and ruleset rules. Every finding has a JSON path.
5. **Correction.** If the check finds errors, a correction prompt goes back to the same chat until the draft is clean.

Use it for D&D-compatible (SRD 5.2.1) one-shots, Ironsworn-style solo play, or any other tabletop RPG (TTRPG) system:
a ruleset supplies the names, catalogues and rules, the core knows no game system.

| The workshop: a checked story | The prompt for your AI |
| --- | --- |
| ![Story viewer of the workshop showing the adventure The Drowned Bell of Saltmere with its sessions, places, people and encounters](docs/public/screenshots/workshop-story.png) | ![Prompt builder showing the generated prompt for a chat AI with the idea and wanted creatures](docs/public/screenshots/workshop-prompt.png) |

![Generators of the Ironsworn oracles demo: a seeded roll with its dice steps](docs/public/screenshots/oracles-generators.png)

Screenshots from the [demo apps](https://sfxcode.github.io/quillmancer/guide/demos), which run entirely in your browser.
The Drowned Bell demo uses SRD 5.2.1 content (CC BY 4.0, Wizards of the Coast); the generators demo uses the Ironsworn
oracles (CC BY 4.0, Shawn Tomkin). Both credits are shown in the footer of the demos.

The demo apps can call an AI provider (Ollama, OpenRouter, Anthropic) through their own server routes, opt-in and as a proof of concept; the keys live in the server environment, never in the browser, and a static build has no AI. See "Using an AI provider in the demos" in [apps/shell/README.md](apps/shell/README.md). `pnpm demo:srd:dev`, `pnpm demo:oracles:dev` and `pnpm demo:fantasy:dev` start a demo.

## Packages

| Package | What it does |
| --- | --- |
| `@sfxcode/quillmancer-story-format` | JSON story format for AI answers: tolerant reader, reference and link checks, JSON Schema |
| `@sfxcode/quillmancer-generators` | seeded dice, weighted random tables, villages, encounters and loot, driven by any ruleset |
| `@sfxcode/quillmancer-prompt-kit` | prompt blocks, size estimate, reading the AI's JSON answer, correction and continue prompts |
| `@sfxcode/quillmancer-ruleset-srd` | D&D-compatible SRD 5.2.1: creatures, equipment, magic items and prices (English and German) |
| `@sfxcode/quillmancer-ruleset-oracles` | Ironsworn oracle tables for solo play and campaign writing: names, places, characters, actions, themes |
| `@sfxcode/quillmancer-workshop-ui` | Nuxt module: idea editor, versions, prompt builder, story viewer |

```sh
pnpm add @sfxcode/quillmancer-story-format @sfxcode/quillmancer-generators @sfxcode/quillmancer-prompt-kit
```

## Layout

| Folder | Packages | Versioning | Published |
| --- | --- | --- | --- |
| `packages/` | `story-format`, `generators`, `prompt-kit` (the core) | one shared version (the project version) | yes |
| `rulesets/` | `srd`, `oracles` | own version each | yes |
| `ui/` | `workshop-ui` (Nuxt UI module) | own version | yes |
| `pocs/` | `foundry`, `manuscript`, `providers` | own version each | no (private) |
| `apps/` | Nuxt demo applications, one per ruleset (later) | – | no |
| `docs/` | VitePress documentation: guide, the package READMEs and docs, API reference | – | no |
| `fixtures/` | saved model answers used by the tests | – | no |

Package names are `@sfxcode/quillmancer-<name>`. Every package has its own `README.md` and `docs/` folder; the VitePress site
collects them (`pnpm docs:sync`) and adds a guide and a generated API reference.

Dependency rules (checked by `pnpm guard`):

- a core package depends on nothing;
- a ruleset lists only `generators` and `story-format` as peer dependencies;
- the UI module may use the core packages;
- a proof of concept may use `story-format` and `prompt-kit`.

## Commands

```sh
pnpm install
pnpm test        # all unit tests and the guards
pnpm guard       # only the workspace guards (names, English only, package boundaries)
pnpm typecheck
pnpm lint
pnpm build           # compile the publishable packages into their dist folders
pnpm check:packages  # pack, publint, are-the-types-wrong and a clean consumer install of the tarballs
pnpm docs:dev         # this documentation site (VitePress), with live reload
pnpm docs:build       # collect the package docs, build the API reference and the site
```

Releases are described in [RELEASING.md](RELEASING.md).

## Licence

MIT for the code. A ruleset may carry the licence of its source text; see its `README.md` and attribution files.
