---
'@sfxcode/rpg-ai-story-format': minor
'@sfxcode/rpg-ai-workshop-ui': patch
---

`describeFormat(options, locale)` takes a locale (`'en'` by default, or `'de'`) and translates the explanations of the format section; keys, values and JSON shapes stay English. The workshop prompt passes its locale, so a German prompt no longer has an English "Format" block.
