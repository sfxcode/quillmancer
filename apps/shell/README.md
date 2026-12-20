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
