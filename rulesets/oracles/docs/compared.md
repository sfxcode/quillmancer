# What the oracle ruleset shows

The SRD ruleset proves that the engine carries a classic game: creatures by challenge rating, goods with prices,
shops, loot by budget, a story-format extension. This one shows the other half of the engine, on a game built around
tables instead of numbers.

| | SRD 5.2.1 | Ironsworn oracles |
|---|---|---|
| What the data is | values: levels, prices, weights | words: actions, themes, places, names |
| How it is rolled | weighted draws and budgets (`drawWeightedDistinct`, `fillBudget`) | chains of d100 tables (`chainRoller`) |
| What a result is | a finished thing (a shop, a hoard) | steps to interpret, each with its roll |
| Changing one part | roll again | roll again **from a step**, keeping the rest |
| Names | the engine's neutral styles with our templates | styles from the game's own name tables, not by gender |
| Capabilities | the engine's place capabilities and its own | only `oracles.tables` and `names` |
| Languages | English and German | English |

## Chains and steps

A settlement's name comes from a chain: first what it is named after, then a name of that kind. The steps keep both,
and the generator reads the name off the last one.

```ts
import { keptBefore, runGenerator } from '@sfxcode/quillmancer-generators'
import { askGenerator, characterOracleGenerator, createOraclesRuleset, ORACLES_ATTRIBUTION, oracleRollGenerator, settlementOracleGenerator, sparkGenerator } from '@sfxcode/quillmancer-ruleset-oracles'

const ruleset = createOraclesRuleset()
const village = runGenerator(settlementOracleGenerator, {}, { ruleset, seed: 'first-snow' })
const chain = village.steps.map(step => `${step.title} (${step.result}): ${step.text}`)
```

## Rolling again from a step

The game master likes the village but not its trouble: keep the name steps, roll the rest again. The kept steps come
out unchanged whatever the seed.

```ts
const troubleAt = village.steps.findIndex(step => step.source.startsWith('settlement-trouble'))
const retold = runGenerator(settlementOracleGenerator, { fixed: keptBefore(village.steps, troubleAt) }, { ruleset, seed: 'second-try' })
if (retold.name !== village.name) throw new Error('the kept name changed')
```

## Roll twice

Some rows say to roll twice. The ruleset turns that into a follow-up table, so the generator simply gets two results.

```ts
const goals = runGenerator(oracleRollGenerator, { table: 'character-goal', fixed: [{ result: 99 }] }, { ruleset, seed: 'twice' })
if (goals.results.length !== 2) throw new Error('expected two goals')
```

## Oracles as story prompts

Unlike a finished shop, an oracle result is a prompt to interpret – by the game master, or by an AI with the
prompt-kit. A spark (action and theme), a character and a yes/no question are enough to start a scene.

```ts
const spark = runGenerator(sparkGenerator, {}, { ruleset, seed: 'scene-1' })
const stranger = runGenerator(characterOracleGenerator, { people: 'elf' }, { ruleset, seed: 'scene-1' })
const answer = runGenerator(askGenerator, { odds: 'likely' }, { ruleset, seed: 'scene-1' })
const scene = [
  `At ${village.name}, an elf named ${stranger.name.name} (${stranger.descriptor.toLowerCase()} ${stranger.role.toLowerCase()}) wants to ${stranger.goals.join(' and ').toLowerCase()}.`,
  `The scene turns on: ${spark.action} / ${spark.theme}.`,
  `Is the stranger telling the truth? ${answer.yes ? 'Yes' : 'No'}${answer.match ? ', and something unexpected comes with it' : ''}.`,
  ORACLES_ATTRIBUTION
]
```
