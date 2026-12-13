// Names of persons and places from a name style: given names by gender, family names (whole or from two parts), a
// patronym, a noble form and place names from a start and an end. Which style fits a person, epithets and the wording
// around them come from the ruleset; the order of the draws is part of the seed contract.
import { defineGenerator } from './generator.ts'
import type { Rng } from './random.ts'
import { pickOne } from './random.ts'

export type Gender = 'm' | 'f'
export type SocialRank = 'unfree' | 'common' | 'middle' | 'noble'

export interface NameStyle {
  id: string
  given: Record<Gender, readonly string[]>
  // Whole family names, or two parts joined (first + second)
  family: readonly string[] | { parts: readonly [readonly string[], readonly string[]] }
  // A name from the father's given name, `{father}` marks it: '{father}sson'
  patronym?: Record<Gender, string>
  // `{given}`, `{family}` and `{seat}` (a place name of the same style)
  noble: string
  // Place names: start + end, with a space between when `separate`
  place: { start: readonly string[], end: readonly string[], separate?: boolean }
}

export interface NameRules {
  // The style for an origin; may draw (a country with several styles)
  styleFor: (origin: { people?: string, home?: string }, rng: Rng) => NameStyle
  // An epithet for an archetype, or undefined (no draw then)
  epithet?: (archetype: string | undefined, gender: Gender, rng: Rng) => string | undefined
  // The noble form for women ("Lord of" → "Lady of")
  feminineNoble?: (template: string) => string
  // How an epithet follows a family name; default: after a space
  epithetAfterFamily?: (epithet: string) => string
}

export interface PersonNameInput {
  people?: string
  home?: string
  archetype?: string
  rank?: SocialRank
  gender?: Gender
}

export interface PersonName {
  name: string
  gender: Gender
  style: string
}

export function familyName(style: NameStyle, rng: Rng): string {
  if (Array.isArray(style.family)) return pickOne(style.family as readonly string[], rng)
  const [first, second] = (style.family as { parts: readonly [readonly string[], readonly string[]] }).parts
  return pickOne(first, rng) + pickOne(second, rng)
}

// The core of a place name, capitalised: "Glenmoor", "Wadi al-Hamra"
export function placeCore(style: NameStyle, rng: Rng): string {
  const name = pickOne(style.place.start, rng) + (style.place.separate ? ' ' : '') + pickOne(style.place.end, rng)
  return name.charAt(0).toUpperCase() + name.slice(1)
}

// The `{key}` places of a template filled in one pass: a value is never read as a template or as a `$` pattern
function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole)
}

function patronym(style: NameStyle, gender: Gender, rng: Rng): string | undefined {
  const template = style.patronym?.[gender]
  return template === undefined ? undefined : fill(template, { father: pickOne(style.given.m, rng) })
}

// A person's name by rank: unfree people have only a given name, common folk a patronym or an epithet, the middle
// rank a family name, nobles the style's noble form. An archetype may add an epithet.
export function personName(input: PersonNameInput, rules: NameRules, rng: Rng): PersonName {
  const style = rules.styleFor({ people: input.people, home: input.home }, rng)
  const gender = input.gender ?? (rng() < 0.5 ? 'm' : 'f')
  const given = pickOne(style.given[gender], rng)
  const rank = input.rank ?? 'common'
  const epithet = rules.epithet?.(input.archetype, gender, rng)
  let name: string
  if (rank === 'noble') {
    const template = gender === 'f' && rules.feminineNoble ? rules.feminineNoble(style.noble) : style.noble
    name = fill(template, { given, family: familyName(style, rng), seat: placeCore(style, rng) })
  } else if (rank === 'middle') {
    name = `${given} ${familyName(style, rng)}`
    if (epithet && rng() < 0.3) name += rules.epithetAfterFamily ? rules.epithetAfterFamily(epithet) : ` ${epithet}`
  } else if (rank === 'common') {
    const father = rng() < 0.6 ? patronym(style, gender, rng) : undefined
    name = father ? `${given} ${father}` : epithet && rng() < 0.6 ? `${given} ${epithet}` : given
  } else {
    name = epithet && rng() < 0.4 ? `${given} ${epithet}` : given
  }
  return { name, gender, style: style.id }
}

// Several different suggestions at once (fewer when the style has fewer combinations)
export function distinctSuggestions(create: () => string, count: number): string[] {
  const result = new Set<string>()
  for (let attempt = 0; result.size < count && attempt < count * 10; attempt++) result.add(create())
  return [...result]
}

export const personNameGenerator = defineGenerator<PersonNameInput, PersonName>({
  id: 'names.person',
  needs: ['names'],
  generate: (input, { rng, use }) => personName(input, use('names') as NameRules, rng)
})
