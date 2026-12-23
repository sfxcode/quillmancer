---
'@sfxcode/quillmancer-prompt-kit': minor
---

`markdownToHtml` takes an optional second argument `{ render }` (type `HtmlRenderer`) and `markdownToText` takes `{ renderText }` (type `TextRenderer`) to plug in a full Markdown renderer; both must be synchronous, the dependency-free implementations stay the default. Also exports `MarkdownHtmlOptions` and `MarkdownTextOptions`. HTML from a custom `render` is used as is, so it must sanitise.
