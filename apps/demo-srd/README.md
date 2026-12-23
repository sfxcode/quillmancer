# @sfxcode/quillmancer-demo-srd

Demo app of the campaign workshop with one game system: the SRD 5.2.1 ruleset. It is private (never published) and
versions on its own.

> **Status:** version `0.1.0`. A static, client-side Nuxt 4 + Nuxt UI app; nothing runs on a server.
> Live: https://sfxcode.github.io/quillmancer/demo-srd/ (published with the docs by the `Docs` workflow).

## Pages

- **Workshop** (`/`, from the shell layer): the components of `@sfxcode/quillmancer-workshop-ui` with `@sfxcode/quillmancer-ruleset-srd` registered
  (and the module's system-neutral building blocks): collect an idea, keep versions, build the prompt.
- **SRD reference** (`/reference`): a read-only browser for the imported SRD data (creatures, weapons, armor, magic
  items, gear) with search, names in English or German.
- **Export** (a tab of every idea, from the shell layer): the idea as story idea JSON and as the prompt text for a chat AI, with copy and download.

The language switch in the header changes the workshop and the reference browser; the page texts are English.
The SRD attribution statement is shown in the footer of every page.

## Run

```sh
pnpm --filter @sfxcode/quillmancer-demo-srd dev        # development server
pnpm --filter @sfxcode/quillmancer-demo-srd build      # static site in apps/demo-srd/.output/public
```

Ideas are kept in the browser (IndexedDB through the workshop's cache persister), so a cleared browser is a lost
workshop. Set `NUXT_APP_BASE_URL` (for example `/quillmancer/demo-srd/`) to build for a sub-path.

## AI provider (server, optional)

The AI routes (`/api/ai/*`) take their keys from environment variables, never from the browser: `NUXT_AI_OPENROUTER_API_KEY`
and `NUXT_AI_OPENROUTER_MODELS`, `NUXT_AI_ANTHROPIC_API_KEY` and `NUXT_AI_ANTHROPIC_MODELS`, `NUXT_AI_OLLAMA_URL` and
`NUXT_AI_OLLAMA_MODELS`, `NUXT_AI_OPENROUTER_SERVICE_TIER` (`flex` is cheaper; a rejected flex request is retried once without it) (and more, see `apps/shell/.env.example` and the shell README). They need `dev` or a Node server build
(`nuxt build`, `node .output/server/index.mjs`); the static site has no AI.
