// The SRD 5.2.1 as a workshop ruleset (@sfxcode/quillmancer-story-format, WorkshopRuleset): its settings, building blocks, the
// rules facts for the prompt (the XP budget of an encounter at the group's levels), the story extension and the check
// of the creature names. English and German in one definition: the locale of the prompt picks the words.
import type { EncounterDanger } from '@sfxcode/quillmancer-generators'
import type { Locale, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { xpBudgetPerCharacter } from './encounterRules.ts'
import type { SettlementKey } from './locale.ts'
import { SRD_LOCALES } from './ruleset.ts'
import { checkSrdDraft, SRD_EXTENSION, SRD_STORY_CHECK, srdCreatureNames, srdStorySpec, storyFindingText } from './story.ts'

const SETTLEMENTS: readonly SettlementKey[] = ['hamlet', 'village', 'town', 'city']
const DANGERS: readonly EncounterDanger[] = ['low', 'moderate', 'high']
const { en: EN, de: DE } = SRD_LOCALES
// The checks of the extension itself; the core's findings are reported by the workshop already
const OWN_CODES = new Set<string>(Object.keys(EN.story))

const isDanger = (value: unknown): value is EncounterDanger => DANGERS.includes(value as EncounterDanger)

/** The SRD ruleset as a workshop ruleset: story checks, catalogue names, generators and prompt facts for the workshop UI. */
export function srdWorkshop(): WorkshopRuleset {
  const creatures = [...new Set([...srdCreatureNames('en'), ...srdCreatureNames('de')])]
  return {
    id: SRD_EXTENSION,
    label: { en: EN.workshop.label, de: DE.workshop.label },
    levels: [1, 20],
    creatures,
    settings: [
      {
        key: 'settlement', kind: 'choice', default: 'village',
        label: { en: EN.workshop.settlement.label, de: DE.workshop.settlement.label },
        hint: { en: EN.workshop.settlement.hint, de: DE.workshop.settlement.hint },
        options: SETTLEMENTS.map(key => ({ value: key, label: { en: EN.settlementTypes[key], de: DE.settlementTypes[key] } }))
      },
      {
        key: 'danger', kind: 'choice', default: 'moderate',
        label: { en: EN.workshop.danger.label, de: DE.workshop.danger.label },
        hint: { en: EN.workshop.danger.hint, de: DE.workshop.danger.hint },
        options: DANGERS.map(key => ({ value: key, label: { en: EN.dangers[key], de: DE.dangers[key] } }))
      },
      { key: 'magicItems', kind: 'flag', default: true, label: { en: EN.workshop.magicItems, de: DE.workshop.magicItems } }
    ],
    blocks: [
      { key: 'srd-encounters', title: { en: EN.workshop.encountersBlock.title, de: DE.workshop.encountersBlock.title }, hint: { en: EN.workshop.encountersBlock.hint, de: DE.workshop.encountersBlock.hint } },
      { key: 'srd-rewards', title: { en: EN.workshop.rewardsBlock.title, de: DE.workshop.rewardsBlock.title }, hint: { en: EN.workshop.rewardsBlock.hint, de: DE.workshop.rewardsBlock.hint } }
    ],
    promptSections: ({ idea, locale, settings }) => {
      const words = SRD_LOCALES[locale].workshop
      const danger = isDanger(settings.danger) ? settings.danger : 'moderate'
      const settlement = SETTLEMENTS.find(key => key === settings.settlement) ?? 'village'
      const levels = [...new Set([idea.levelFrom, idea.levelTo])]
      const lines = [
        words.rules({ from: idea.levelFrom, to: idea.levelTo }),
        words.mainSettlement({ type: SRD_LOCALES[locale].settlementTypes[settlement] }),
        ...levels.map((level) => {
          const perCharacter = xpBudgetPerCharacter(level, danger)
          return words.budget({ danger: SRD_LOCALES[locale].dangers[danger], level, perCharacter, total: perCharacter * idea.groupSize, size: idea.groupSize })
        }),
        words.creatures,
        words.magic({ allowed: settings.magicItems !== false })
      ]
      return [{ title: words.section, body: lines.map(line => `- ${line}`).join('\n') }]
    },
    story: { spec: srdStorySpec(), check: SRD_STORY_CHECK },
    checkStory: (draft, locale: Locale) => {
      const result = checkSrdDraft(draft as unknown as Record<string, unknown>, locale)
      return {
        lines: result.findings
          .filter(f => OWN_CODES.has(f.code) && f.code !== 'unknownCreature')
          .map(f => ({ level: f.level, path: f.path, text: storyFindingText(f, locale) })),
        names: result.unresolved.map(u => ({ path: u.path, input: u.name, label: SRD_LOCALES[locale].creatureLabel, candidates: u.candidates }))
      }
    }
  }
}
