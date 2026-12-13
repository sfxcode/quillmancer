# Data

All values come from the SRD 5.2.1 (English edition); names are in `data/en.json` and `data/de.json` by id. Weights
are in kilograms, prices and values in copper pieces (1 GP = 100 CP). `SRD_DATA` is the typed record, `SRD_NAMES` the
names, `srdName(kind, id, lang)` one name.

| Kind | Count | Fields |
|---|---|---|
| `creatures` | 331 | `size` (list, e.g. a swarm's), `type`, `tags`, `swarmOf`, `alignment`, `ac`, `hp`, `hpDice`, `cr` ("0", "1/8" … "30"), `xp`, `scores` |
| `weapons` | 38 | `category` (simple/martial, melee/ranged), `dice`, `damageType`, `properties`, `mastery`, `weightKg`, `priceCp` |
| `armor` | 13 | `category` (light, medium, heavy, shield), `ac`, `dexMax`, `strength`, `stealthDisadvantage`, `weightKg`, `priceCp` |
| `magicItems` | 258 | `kind`, `rarities` (several for items like +1/+2/+3 weapons), `attunement` |
| `coins` | 5 | `abbreviation`, `valueCp` |
| `gear` | 175 | `kind`, `weightKg`, `priceCp`, plus by kind: `amount` (ammunition), `capacityKg` (mounts), `ability` and `variantOf` (tools), `group` (food, drink and lodging), `crew`, `passengers`, `ac`, `hp`, `damageThreshold` (ships) |

`magicItemValues` is the SRD's value of a magic item by rarity, in copper (artifacts: `null`, priceless).

Gear kinds: `gear`, `ammunition`, `arcane-focus`, `holy-symbol`, `druidic-focus`, `mount`, `tack`, `ship`, `tool`, `tool-variant`
and `food`.

**Not imported:** spells, classes, species, backgrounds, feats and rules text; lifestyle expenses, hirelings,
spellcasting services and poisons. A missing value is `null` (a weight the SRD leaves out), never a guess.
