---
'@sfxcode/rpg-ai-workshop-ui': patch
---

`workshopCachePersister({ database })` and `createWorkshopIdbStorage(database)` let applications that share an origin keep their workshops apart; `clearWorkshopCache(database)` clears one of them.
