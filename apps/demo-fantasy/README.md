# @sfxcode/quillmancer-demo-fantasy

> Live: https://sfxcode.github.io/quillmancer/demo-fantasy/ (published with the docs by the `Docs` workflow).

Demo app: the campaign workshop used as an idea board for a fantasy book. It registers no game system, so the idea editor offers the system-neutral blocks only (plot, places, people, secrets and so on).

The two demo ideas, each with a checked story (Draft and Story tabs), are saved once on the first visit and can be restored with a button. Ideas are stored per user in the browser (IndexedDB); nothing is stored centrally.

## Run

```sh
pnpm --filter @sfxcode/quillmancer-demo-fantasy dev
```

## AI provider (server, optional)

The AI routes (`/api/ai/*`) take their keys from environment variables, never from the browser: `NUXT_AI_OPENROUTER_API_KEY`
and `NUXT_AI_OPENROUTER_MODELS`, `NUXT_AI_ANTHROPIC_API_KEY` and `NUXT_AI_ANTHROPIC_MODELS`, `NUXT_AI_OLLAMA_URL` and
`NUXT_AI_OLLAMA_MODELS`, `NUXT_AI_OPENROUTER_SERVICE_TIER` (`flex` is cheaper; a rejected flex request is retried once without it) (and more, see `apps/shell/.env.example` and the shell README). They need `dev` or a Node server build
(`nuxt build`, `node .output/server/index.mjs`); the static site has no AI.
