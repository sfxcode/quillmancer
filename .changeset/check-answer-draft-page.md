---
"@sfxcode/rpg-ai-workshop-ui": minor
---

New `WorkshopDraftPanel` shows the story that passed the check (save it with its idea, copy, download) and works on any page. `WorkshopPromptPanel` keeps a valid story for it (`useWorkshopDraft`), takes an optional `ideaId` and emits `checked` after every check. New `WorkshopStoryViewer` shows every item of the story with its links. `WorkshopIdeaList` shows a Story button for an idea with a saved story and emits `draft` (the story is kept for the draft panel).
