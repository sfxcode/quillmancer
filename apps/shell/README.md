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

The Prompt tab can run the prompt itself and the Draft tab can revise the story by patch, when an AI provider is set. This is
opt-in and a **proof of concept**: open "AI provider (optional)" above the workshop (en/de strings live in `app/locales`).
With "None" (the default) nothing changes and no runner exists. The settings component is `app/components/AiProviderSettings.vue`,
the runner logic `app/utils/aiProvider.ts` (settings to runner), the state `app/composables/useAiProvider.ts`. The story
flow and the revise dialog get separate runners (own conversations); both start over when another idea is opened or on
"New conversation", and whenever a setting changes.

- **Ollama (local, no key).** Start it so the browser may call it: `OLLAMA_ORIGINS=http://localhost:3000 ollama serve`
  (use the origin of the page), pick "Ollama" and a model you pulled, for example `llama3.1`.
- **OpenRouter or Anthropic.** Pick the provider, enter a model and the API key in the form. The Anthropic runner sends
  `anthropic-dangerous-direct-browser-access: true`, which a direct browser call needs.
- **Security.** The key is held in memory only: never written to localStorage, IndexedDB, the query cache or a snapshot,
  and gone on reload. A key typed into a browser page is exposed to that page and its scripts; for more than a private
  experiment set the base URL to a proxy that holds the key. Provider, model and base URL (not the key) are stored in
  localStorage.
- **Build-time defaults** (non-secret only): `VITE_QUILLMANCER_PROVIDER` (`ollama`, `openrouter`, `anthropic`),
  `VITE_QUILLMANCER_MODEL`, `VITE_QUILLMANCER_OLLAMA_URL`. A key is deliberately never read from the environment: it would
  be baked into the public bundle.
