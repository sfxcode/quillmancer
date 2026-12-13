# How the packages fit

## Dependency rules

The rules are checked by `pnpm guard` in the repository, so they hold for every release.

| Kind | May depend on |
| --- | --- |
| Core (`story-format`, `generators`, `prompt-kit`) | nothing |
| Ruleset (`ruleset-*`) | `generators` and `story-format`, as peer dependencies only |
| UI (`workshop-ui`) | the core packages, Nuxt and Nuxt UI as peer dependencies |
| Proof of concept (`foundry`, `manuscript`) | `story-format` and `prompt-kit` |

A ruleset never pulls in the UI, and the UI never imports a ruleset: the application registers the rulesets it wants.

## Versions

| Packages | Version |
| --- | --- |
| `story-format`, `generators`, `prompt-kit` | one shared version, always bumped together |
| `ruleset-srd`, `ruleset-oracles` | each its own version |
| `workshop-ui` | its own version |
| `foundry`, `manuscript` | each its own version, private, never published |

Rulesets and the UI accept a range of core versions (`>=0.5.0 <1.0.0`), so a core release does not force a release of
them. Below 1.0 a minor release of the core may break something; the changelog says when it does.

## Licences

The code is MIT. A ruleset carries the licence of its source text: the SRD ruleset is built from the System Reference
Document 5.2.1 (CC BY 4.0), the oracle ruleset from the Ironsworn oracle tables (CC BY). Each ships its attribution
files, and its page here lists the sources.
