---
'@sfxcode/quillmancer-workshop-ui': patch
'@sfxcode/quillmancer-ruleset-srd': patch
---

Workshop UI: create idea ids without `crypto.randomUUID` in insecure contexts and close the IndexedDB connection when another tab needs the database, so clearing the cache no longer hangs. SRD: `xpBudgetPerCharacter` treats a non-finite level as 1 instead of throwing.
