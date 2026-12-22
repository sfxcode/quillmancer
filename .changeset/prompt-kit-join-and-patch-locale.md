---
'@sfxcode/quillmancer-prompt-kit': minor
---

Add the optional `join(answer, part)` hook to `correctionLoop` for joining a cut-off answer with its continuation (default stays plain concatenation), the pure helper `stripFences` that removes a leading and a trailing code fence line, and `patchCorrectionForLocale(locale)`, a `buildCorrection` for patch conversations in `'en'`, `'de'` or own `CorrectionTexts`.
