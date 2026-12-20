# Writing a ruleset

A ruleset is a plain object:

```ts
import type { Ruleset } from '@sfxcode/quillmancer-generators'

export const MY_SYSTEM: Ruleset = {
  id: 'my-system',
  version: '1',                         // raise it whenever results for the same seed change
  dice: { letters: ['w'] },             // optional: extra die letters for parseDice
  provides: { names: MY_NAMES, 'catalog.items': MY_ITEMS /* … */ }
}
```

Provide the capabilities the generators you want need. `createRegistry(...).runnable(MY_SYSTEM)` lists what your
ruleset can run.

## Capabilities of the built-in generators

### `names` – `NameRules`

```ts
interface NameRules {
  styleFor: (origin: { people?: string, home?: string }, rng: Rng) => NameStyle   // may draw (several styles)
  epithet?: (archetype: string | undefined, gender: 'm' | 'f', rng: Rng) => string | undefined
  feminineNoble?: (template: string) => string          // "Lord of" → "Lady of"
  epithetAfterFamily?: (epithet: string) => string      // default: after a space
}

interface NameStyle {
  id: string
  given: { m: string[], f: string[] }
  family: string[] | { parts: [string[], string[]] }    // whole names, or first + second part
  patronym?: { m: string, f: string }                   // '{father}son'
  noble: string                                         // '{given} {family} of {seat}'
  place: { start: string[], end: string[], separate?: boolean }
}
```

Social ranks (default `common`):

| Rank | Name |
|---|---|
| `unfree` | the given name, sometimes with an epithet |
| `common` | the given name with a patronym (where the style has one), else sometimes an epithet |
| `middle` | given and family name, sometimes followed by an epithet (`epithetAfterFamily`) |
| `noble` | the `noble` template, with a place name of the same style as `{seat}` |

### `catalog.items` – `CatalogItem[]`

```ts
{ name: string, price: number, priceTo?: number, chance: number /* % in a shop today */, soldBy: string[], rare?: boolean }
```

Prices are in your smallest coin; `priceTo` makes a range. Items sold by `inn` are what an inn serves.

### `shop.kinds` – `ShopKind[]`

`{ key, label, stock: [min, max] }` – how many goods a shop of this kind shows. Rare items: at most one.

### `settlement.types` and `settlement.features`

```ts
SettlementType: { key, label, population: [min, max], features: { [featureKey]: chance 0–1 } }
Feature:        { key, label, descriptions: string[] }
```

### `inn.signs` – `InnSigns`

`{ pattern: 'The {adjective} {noun}', adjectives: string[], nouns: string[] }` – in your ruleset's language.

## The neutral ruleset

`NEUTRAL` is a small ruleset of our own design and the reference for all of the above: two cultures (`riverland`
with two-part family names, `highland` with patronyms and separate place names), 14 goods, three shop kinds, three
settlement sizes with six features, and inn signs. Read `src/neutral.ts` as a template; `NEUTRAL_DATA` is the
`provides` object, `NEUTRAL_NAMES` the name rules.

## Wrapping building blocks as generators

Building blocks take rules as arguments. A ruleset turns them into generators of its own, with its data inside:

```ts
import { createRegistry, defineGenerator, rollWeather } from '@sfxcode/quillmancer-generators'

const weatherDay = defineGenerator<{ zone: Zone, season: Season, yesterday?: Weather }, Weather>({
  id: 'weather.day',
  needs: [],
  generate: (input, { rng }) => rollWeather(input.zone, input.season, input.yesterday, MY_WEATHER_RULES, rng)
})

export const MY_GENERATORS = createRegistry([weatherDay /* , … */])
```

Keep system-specific data out of `provides` when only your own generator uses it; `provides` is for data that
generic generators read.

## Conformance

Run the checks in your tests:

```ts
import { checkConformance, personNameGenerator, PLACE_GENERATORS } from '@sfxcode/quillmancer-generators'

const findings = checkConformance(MY_SYSTEM, [personNameGenerator, ...PLACE_GENERATORS, ...myGenerators], {
  'names.person': [{}, { rank: 'noble', gender: 'f' }],
  'place.settlement': [{ type: 'village' }],
  'weather.day': [{ zone: 'temperate', season: 'winter' }]
})
expect(findings).toEqual([])
```

**Data checks** (`checkRulesetData`), for the capabilities above:

| Code | Meaning |
|---|---|
| `emptyList` | a name style without given or place names, a feature without descriptions, a shop kind nothing is sold by, inn signs without words |
| `badTemplate` | a `noble` template without `{given}`, a patronym without `{father}`, an inn pattern without `{adjective}` and `{noun}` |
| `outOfRange` | negative or reversed prices, ranges or stock sizes; an item chance outside 0–100; a feature chance outside 0–1 |
| `unknownFeature` | a settlement type names a feature that does not exist |

**Run checks** (`checkGenerators`), for every generator with samples, under the seeds `1`, `2` and `'conformance'`:

| Code | Meaning |
|---|---|
| `missingCapability` | the ruleset does not provide what the generator needs |
| `threw` | the generator threw on a sample input (each different message is reported; the other inputs and seeds still run) |
| `notDeterministic` | two runs with the same seed gave different results (ids included) |
| `unseededRandom` | something called `Math.random` during the run – a draw or an id outside the rng |
| `badValue` | a result holds `NaN`, an infinite number or an `undefined` inside a list; the detail names the path |

Generators without samples are skipped, so pass samples for everything you register.

`validateRuleset(ruleset, generators, samples)` runs all of them and returns `{ ok, findings }`.

**Options.** Every check takes an options object as its last argument (`checkConformance` passes it on):
`seeds` (default `1`, `2`, `'conformance'`), `tolerance` (how far an encounter may go over its budget, default 0.15) and
`nameSeeds` (how many seeds look for name styles, default 32, so a ruleset with several styles has each one checked).
