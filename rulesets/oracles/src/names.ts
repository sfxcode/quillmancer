// Name styles from the name oracles: Ironlanders (tables A and B), elves, giants, varou and trolls. Ironsworn's names
// are not by gender, so both genders draw from the same list. Family names, the noble form and place names are our own
// design over the quick settlement name parts (prefix + suffix: "Bleakmoor"); Ironsworn itself gives people one name.
import type { NameRules, NameStyle } from '@sfxcode/quillmancer-generators'
import { oracleTexts } from './data.ts'

export const PEOPLES = ['ironlander', 'elf', 'giant', 'varou', 'troll'] as const
export type People = typeof PEOPLES[number]

const GIVEN: Record<People, readonly string[]> = {
  ironlander: [...oracleTexts('name-ironlander-a'), ...oracleTexts('name-ironlander-b')],
  elf: oracleTexts('name-elf'),
  giant: oracleTexts('name-other-giants'),
  varou: oracleTexts('name-other-varou'),
  troll: oracleTexts('name-other-trolls')
}

// "fall(s)" in the suffix list: the plural reads better in a name
const part = (text: string) => text.replace('(s)', 's')
const PREFIXES = oracleTexts('settlement-quick-name-prefix').map(part)
const SUFFIXES = oracleTexts('settlement-quick-name-suffix').map(part)

function styleOf(people: People): NameStyle {
  return {
    id: people,
    given: { m: GIVEN[people], f: GIVEN[people] },
    family: { parts: [PREFIXES, SUFFIXES] },
    noble: '{given} of {seat}',
    place: { start: PREFIXES, end: SUFFIXES }
  }
}

export const NAME_STYLES: Readonly<Record<People, NameStyle>> = {
  ironlander: styleOf('ironlander'),
  elf: styleOf('elf'),
  giant: styleOf('giant'),
  varou: styleOf('varou'),
  troll: styleOf('troll')
}

const isPeople = (value: string | undefined): value is People => (PEOPLES as readonly string[]).includes(value ?? '')

// The style for a people (default: Ironlanders); draws nothing
export const ORACLE_NAMES: NameRules = {
  styleFor: ({ people }) => NAME_STYLES[isPeople(people) ? people : 'ironlander']
}
