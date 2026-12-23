---
'@sfxcode/quillmancer-workshop-ui': minor
---

The prompt panel shows the AI answer while it streams, rendered as Markdown with Comark (unterminated bold or code fences are closed on every frame, raw HTML and components stay text). `runPrompt` takes an optional `onPartial(textSoFar, { round })` and passes `ctx.onPartial` to a runner that can stream; the `PromptRunner` type gains that optional field. Runners without streaming work as before. The streaming box is labelled with its round (`Round N: answer so far`, `aria-busy`) and is emptied when a round ends, so the text of the round before never stays on screen.
