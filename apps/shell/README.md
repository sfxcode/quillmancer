# @sfxcode/quillmancer-shell

Nuxt layer shared by the demo apps (private, never published). It brings the module and Nuxt UI setup, the page frame
(title, navigation, language switch, credit footer), the **workshop** page (`/`). Each idea opens with the tabs Idea, Prompt, Draft and Story (once a story is checked or saved), Export and Snapshots.

An app extends it and fills the frame through `app.config.ts`:

```ts
// nuxt.config.ts
export default defineNuxtConfig({ extends: ['../shell'] })

// app/app.config.ts
export default defineAppConfig({
  shell: { title: 'My demo', attribution: 'Credit text', navigation: [{ label: 'Tables', to: '/tables', icon: 'i-lucide-table' }], rulesetIds: ['neutral', 'srd'] }
})
```

The app registers its rulesets in a plugin (after the module's own plugin) and adds its own pages. The layer knows no
game system.

## Using an AI provider in the demos

The Prompt tab can run the prompt itself and the Draft tab can revise the story by patch, when an AI is selected. This is
opt-in. Provider and model are chosen on their own page, `/ai` (linked in the header and by the "AI: ..." chip above the
workshop; en/de strings live in `app/locales`). The browser never calls a provider and never holds a key: it talks to the
server routes of the app (`GET /api/ai/status`, `POST /api/ai/chat`), which hold the keys (`NUXT_AI_*` environment
variables, see `.env.example`).

- **Static builds have no server**, so the page shows "No AI server is available" and the workshop works as before
  (copy the prompt, paste the answer).
- **With a server** (`nuxt dev` or a node build) set `NUXT_AI_DEFAULT_PROVIDER`, `NUXT_AI_OPENROUTER_API_KEY`,
  `NUXT_AI_ANTHROPIC_API_KEY`, `NUXT_AI_OLLAMA_URL` and the `NUXT_AI_*_MODELS` allowlists for the providers you use.
- **State.** `app/composables/useAiProvider.ts` loads the status once and keeps the choice (provider id and model only) in
  localStorage, checked against the status. The story flow and the revise dialog get separate runners
  (`app/utils/aiProvider.ts`, `createChatRunner`) with their own conversations, kept only after a successful answer.


## AI through server routes (keys in the environment)

The layer ships two Nitro routes, so the browser never sees or types a key. They exist under `nuxt dev` and in a Node
server build (`nuxt build`, then `node .output/server/index.mjs`). A static `nuxt generate` has no server and so no AI.

- `GET /api/ai/status` lists the configured providers, their model allowlist and default model, plus the default provider.
  It never holds a key, a URL or a host.
- `POST /api/ai/chat` takes `{ provider, model, messages: [{ role, content }], jsonMode? }` (the browser sends the whole
  history each call; the last message is a user message). The answer is a `text/plain` stream of the answer text only. An
  error before the first byte is JSON `{ kind, message }` with a short constant text (status 400, 403, 404, 405, 413, 429 or 502;
  an upstream 401/403 is a 502 `auth` so the client does not treat it as a logout). An error after bytes were sent ends the
  stream with a final line `\n⟦ai-error:<kind>⟧` (`apps/shell/shared/aiMarker.ts`: `formatAiErrorMarker`, `parseAiErrorMarker`).
- The upstream calls use the adapters of `@sfxcode/quillmancer-providers` (https rule, error kinds, redaction, stream limits).
  The base URL comes from the environment only; a base URL or header in the request body is ignored. The upstream call is
  aborted when the client disconnects.

Configure with `NUXT_AI_*` variables (all private runtime config, nothing public); `.env.example` lists them. A provider is
available when its key (OpenRouter, Anthropic) or URL (Ollama) is set **and** its model list is not empty. The model list is
a comma list: it is the allowlist, and the first entry is the default model. Other variables: `NUXT_AI_DEFAULT_PROVIDER`,
`NUXT_AI_OPENROUTER_BASE_URL`, `NUXT_AI_ANTHROPIC_BASE_URL` (https unless local), `NUXT_AI_MAX_PROMPT_CHARS` (default 400000,
413 above), `NUXT_AI_RATE_LIMIT_PER_HOUR` (default 60, 0 = off).
`NUXT_AI_OPENROUTER_SERVICE_TIER` (`flex`, `priority` or `ultrafast`, case-insensitive; anything else is ignored) sets
`service_tier` for OpenRouter only, never from the client. With `flex`, a request that fails before any text was streamed
(408, 429, 5xx, or a stream that ends empty) is retried once without the tier; auth, credit and client errors, a client abort
and a failure after text was sent are not retried. A retry counts as one request for the rate limit.

Guards: a cross-site `Origin` or `Sec-Fetch-Site` is refused with 403; the request body is capped before it is parsed; at
most 64 messages. The rate limit is a sliding window per client IP held **in memory of one instance** (behind a reverse proxy
every client shares the proxy's address unless the proxy is the peer you trust, and several instances each count on their own).
It is a courtesy, not a cost cap: set a real credit limit on the provider key, that is the hard cap.
