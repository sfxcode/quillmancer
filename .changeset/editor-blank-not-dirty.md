---
'@sfxcode/rpg-ai-workshop-ui': patch
---

`WorkshopIdeaEditor` no longer reports an untouched new idea as changed. The editor compares its draft with the idea as it stands once the editor has settled, so a control that adjusts a value while it mounts (a number clamped into its range) does not count as a change by the user. A draft put in with `replace` still counts as unsaved.
