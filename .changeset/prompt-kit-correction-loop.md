---
'@sfxcode/quillmancer-prompt-kit': minor
---

Add `correctionLoop`, a pure and provider-agnostic loop that sends a prompt, checks the answer with an injected checker and sends corrections (or a continue request for a cut-off answer) until the answer is valid, with `maxRounds`, abort support and a round history. Also exports `defaultCorrection`.
