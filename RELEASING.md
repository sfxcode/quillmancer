# Releasing

## Versions

| Packages | Version |
| --- | --- |
| `story-format`, `generators`, `prompt-kit` (core) | one shared version, always bumped together (Changesets `fixed` group) |
| `ruleset-srd`, `ruleset-oracles` | each its own version; `private: true` until their first release (remove it then) |
| `workshop-ui` | its own version |
| `foundry`, `manuscript`, `providers` (proofs of concept) | each its own version, private, never published |

Rulesets and the UI module list the core packages as peer dependencies with the range `>=0.5.0 <1.0.0`, so a core
release does not force a release of them. While the core is below 1.0 a minor release may break; when it breaks a
ruleset or the UI, add a changeset for that package too, and raise its peer range if it needs the new core. Raise the peer ranges of `workshop-ui` on `prompt-kit` and `story-format`
whenever it starts using a new core API.

## Day to day

1. Work on `develop`. Every change to a published package needs a changeset: `pnpm changeset`.
2. CI (`pnpm guard`, lint, typecheck, test, build, `pnpm check:packages`) must be green.
3. Merge `develop` into `main` and start the release workflow by hand (Actions, "Release", Run workflow). It opens a
   "version packages" pull request (versions, changelogs).
4. Merge that pull request and start the workflow again. It builds, checks the tarballs again and publishes to npm with
   provenance. A push never releases on its own.

## First publish of a package

Trusted publishing can only be set up for a package that already exists on npm, so the first release of each package
uses a token:

1. Create an npm granular access token for the `@sfxcode` scope (read and write, two-factor bypass) and store it as the
   repository secret `NPM_TOKEN`; pass it to the release step of `release.yml` as the environment variable
   `NODE_AUTH_TOKEN` (the value is the secret `NPM_TOKEN`, read through the `secrets` context).
2. Merge `develop` into `main` and start the release workflow by hand. With no changeset pending it runs
   `pnpm release`, which publishes every package whose version is not on npm yet.
3. On npmjs.com, add a trusted publisher (this repository, workflow `release.yml`) to the new package, then delete the
   token secret and the `NODE_AUTH_TOKEN` line again.

Done so far: the project was renamed from `rpg-ai` to Quillmancer, so all six public packages are published under the
new scope names (`@sfxcode/quillmancer-*`): the core at 0.8.0, `workshop-ui` at 0.3.0, `ruleset-srd` and
`ruleset-oracles` at 0.2.0. Their first release used a token; each now has a trusted publisher (this repository,
workflow `release.yml`), and the workflow carries no token. The next release is the first to use trusted publishing
only. The old `@sfxcode/rpg-ai-*` packages are deprecated with a pointer to the new names and are not released again.

## Checks before a release

`pnpm build && pnpm check:packages` packs every package, runs `publint` and are-the-types-wrong on the tarballs and
imports every entry point from a clean install. The guards (`pnpm guard`) keep the workspace free of the forbidden
name, written in English and inside its package boundaries.
