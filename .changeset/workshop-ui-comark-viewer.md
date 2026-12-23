---
'@sfxcode/quillmancer-workshop-ui': minor
---

The story viewer renders the Markdown of AI-written texts with Comark instead of a hand-rolled escape-and-replace function. Headings, lists, blockquotes, code, links and tables now render, not only bold and italic. Raw HTML and Comark component syntax stay plain text, images become their alt text, and only http(s) and mailto links are kept, so AI text cannot inject elements, components or scripts. `comark` is a new dependency of the module (pinned, built from the light `comark/core` entry without plugins). The sanitized tree is rendered with plain elements, so a host's prose components never apply and no `Suspense` boundary is needed. A text that makes the parser fail is shown as one plain paragraph.
