---
'@sfxcode/quillmancer-prompt-kit': minor
---

Add `revisePrompt`, a pure prompt builder that asks an AI to revise a draft with a patch instead of the whole draft (optional refs and focus, strict variant, overridable `patchSpec`), and `patchCorrection` / `patchCorrectionFor` to drive a patch conversation with `correctionLoop`. Also exports `DEFAULT_PATCH_SPEC`; `CorrectionTexts` gets an optional `patch` entry.
