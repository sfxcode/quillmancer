# @sfxcode/quillmancer-demo-fantasy

> Live: https://sfxcode.github.io/quillmancer/demo-fantasy/ (published with the docs by the `Docs` workflow).

Demo app: the campaign workshop used as an idea board for a fantasy book. It registers no game system, so the idea editor offers the system-neutral blocks only (plot, places, people, secrets and so on).

The two demo ideas, each with a checked story (Draft and Story tabs), are saved once on the first visit and can be restored with a button. Ideas are stored per user in the browser (IndexedDB); nothing is stored centrally.

## Run

```sh
pnpm --filter @sfxcode/quillmancer-demo-fantasy dev
```
