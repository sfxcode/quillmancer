// What the ruleset words in a language besides the SRD's own names: our own design where the SRD has nothing (name
// templates, shop kinds, settlement types and features, inn signs). The texts are in locales/en.ts and locales/de.ts.
import type { Gender, InnSigns } from '@sfxcode/quillmancer-generators'
import type { SrdNpcWords } from './npcRules.ts'

export type ShopKey = 'general' | 'weaponsmith' | 'armorer' | 'alchemist' | 'stable' | 'artisan'
export type SettlementKey = 'hamlet' | 'village' | 'town' | 'city'
// Message codes of the story extension's findings (./story.ts)
export type SrdStoryCode = 'unknownCreature' | 'creatureMatched' | 'creatureRefFixed' | 'notACreature' | 'unknownValue'
export type StoryParams = Record<string, string | number>

export type FeatureKey = 'well' | 'shrine' | 'temple' | 'mill' | 'smithy' | 'inn' | 'market' | 'walls' | 'harbour'

// The words of the workshop definition (workshop.ts): its settings, building blocks and the facts in the prompt
export interface SrdWorkshopWords {
  label: string
  settlement: { label: string, hint: string }
  danger: { label: string, hint: string }
  magicItems: string
  encountersBlock: { title: string, hint: string }
  rewardsBlock: { title: string, hint: string }
  section: string
  rules: (p: { from: number, to: number }) => string
  mainSettlement: (p: { type: string }) => string
  budget: (p: { danger: string, level: number, perCharacter: number, total: number, size: number }) => string
  creatures: string
  magic: (p: { allowed: boolean }) => string
}
export interface SrdLocale {
  // The noble form of each name style ({given}, {family}, {seat}), and for women
  noble: Record<string, string>
  feminineNoble: (template: string) => string
  // Epithets of warriors by gender, and how one follows a family name ({epithet})
  epithets: Record<Gender, readonly string[]>
  epithetAfterFamily: string
  shopKinds: Record<ShopKey, string>
  settlementTypes: Record<SettlementKey, string>
  features: Record<FeatureKey, { label: string, descriptions: readonly string[] }>
  innSigns: InnSigns
  // One-line hooks for an encounter: why the creatures are there
  encounterHooks: readonly string[]
  // The words of the NPC roles, traits, wants, secrets and hooks (the ids are in npcRules.ts)
  npc: SrdNpcWords
  // An NPC in a sentence or two for a story entry: the role, traits (joined), want, a secret and a hook
  npcDescription: (p: { role: string, traits: string, want: string, secret?: string, hook?: string }) => string
  // The danger steps in the language
  dangers: Record<'low' | 'moderate' | 'high', string>
  // One line of facts about a rolled encounter for a prompt: the danger, the budget in XP, the creatures and the hook
  encounterFact: (p: { danger: string, budget?: number, creatures: string, hook?: string }) => string
  // The texts of the story extension's findings
  story: Record<SrdStoryCode, (p: StoryParams) => string>
  // What a creature is called in a correction prompt's list of names
  creatureLabel: string
  workshop: SrdWorkshopWords
}
