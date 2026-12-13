// Oracle ruleset built from the oracle tables of Ironsworn: the pinned source and the
// attribution (C0), the tables as chain tables, name styles and generators (C1).

export const ORACLES_SOURCE = { game: 'Ironsworn', data: '@datasworn/ironsworn-classic', version: '0.0.10' } as const

// The credit text the publisher asks for, word for word (ATTRIBUTION.md). Show it wherever data of this package is
// used.
export const ORACLES_ATTRIBUTION = 'This work is based on Ironsworn, created by Shawn Tomkin, and licensed for our use under the Creative Commons Attribution 4.0 International License (https://creativecommons.org/licenses/by/4.0/).'

export * from './data.ts'
export * from './tables.ts'
export * from './names.ts'
export * from './npcs.ts'
export * from './generators.ts'
export * from './ruleset.ts'
export * from './workshop.ts'

// The credit as a plain object (name and text) that a story-only draft can carry; the text is ORACLES_ATTRIBUTION.
export const ORACLES_CREDIT = { name: 'Ironsworn oracle tables', text: ORACLES_ATTRIBUTION } as const
