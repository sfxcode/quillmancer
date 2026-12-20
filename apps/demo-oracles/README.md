# @sfxcode/quillmancer-demo-oracles

Demo app of the campaign workshop with the Ironsworn oracles ruleset (private, versions on its own). It extends the
shared layer `@sfxcode/quillmancer-shell` and adds three pages of its own.

> **Status:** version `0.1.0`. A static, client-side Nuxt 4 + Nuxt UI app.
> Live: https://sfxcode.github.io/quillmancer/demo-oracles/ (published with the docs by the `Docs` workflow).

## Pages

- **Workshop** (`/`, with the Export tab of every idea) from the shell layer, with `@sfxcode/quillmancer-ruleset-oracles` registered.
- **Tables** (`/tables`): the imported oracle tables, one at a time, with search; a row may name a follow-up table or say
  "roll twice".
- **Generators** (`/generators`): spark, settlement, character, place and ask, with a seed (the same seed gives the same
  result) and the steps of every roll.
- **Story only** (`/story-only`): facts rolled on the oracles, the story-only prompt for a chat AI, and the check of a
  pasted answer (findings, what lies outside the profile, the credits added).

The credit text for the Ironsworn oracle tables (CC BY 4.0) is shown in the footer of every page.

## Run

```sh
pnpm --filter @sfxcode/quillmancer-demo-oracles dev        # development server
pnpm --filter @sfxcode/quillmancer-demo-oracles build      # static site in apps/demo-oracles/.output/public
```
