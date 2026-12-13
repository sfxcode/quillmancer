// Reference ruleset built from the System Reference Document 5.2.1: the imported data
// (B1) and the ruleset for the generator engine in English and German (B2).

export const SRD_VERSION = '5.2.1'

export const SRD_LANGUAGES: readonly ('en' | 'de')[] = ['en', 'de']

// The attribution statement the English edition asks for, word for word (ATTRIBUTION.md). Show it wherever data of
// this package is used; the German edition's statement is in ATTRIBUTION.de.md.
export const SRD_ATTRIBUTION = 'This work includes material from the System Reference Document 5.2.1 (\u201CSRD 5.2.1\u201D) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.'

export * from './data.ts'
export * from './locale.ts'
export * from './catalog.ts'
export * from './encounters.ts'
export * from './encounterRules.ts'
export * from './encounterStory.ts'
export * from './npcRules.ts'
export * from './npcStory.ts'
export * from './loot.ts'
export * from './ruleset.ts'
export * from './story.ts'
export * from './workshop.ts'
