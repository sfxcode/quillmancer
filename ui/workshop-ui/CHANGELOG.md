# @sfxcode/rpg-ai-workshop-ui

## 0.1.1

### Patch Changes

- 1a8ad6e: The idea editor copies ideas through a JSON round trip, so opening an idea no longer throws on Vue reactive proxies.
- f520f49: Export `buildPrompt` and `promptFileName` from `@sfxcode/rpg-ai-workshop-ui/editor`, as the README already said.
- 0cef17f: `workshopCachePersister({ database })` and `createWorkshopIdbStorage(database)` let applications that share an origin keep their workshops apart; `clearWorkshopCache(database)` clears one of them.
