# Changesets

Every change that should reach npm needs a changeset: run `pnpm changeset`, pick the packages and the bump, and write
one line for the changelog. The three core packages (`story-format`, `generators`, `prompt-kit`) always get the same
version; rulesets, the UI module and the proofs of concept are versioned on their own. See `RELEASING.md`.
