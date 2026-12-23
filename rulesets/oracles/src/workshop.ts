// The Ironsworn oracles as a workshop ruleset (@sfxcode/quillmancer-story-format, WorkshopRuleset): the peoples whose name
// styles the story uses, a block for the questions the oracles answer, and name examples for the prompt. The examples
// are drawn from the oracle name tables with a seed taken from the idea, so the same idea gives the same prompt.
import { createRng, personNameGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import type { WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { PEOPLES } from './names.ts'
import { createOraclesRuleset } from './ruleset.ts'

const PEOPLE_LABELS: Record<typeof PEOPLES[number], string> = { ironlander: 'Ironlanders', elf: 'Elves', giant: 'Giants', varou: 'Varou', troll: 'Trolls' }
const EXAMPLES = 6

/** The oracles ruleset as a workshop ruleset: story checks, oracle generators and prompt facts for the workshop UI. */
export function oraclesWorkshop(): WorkshopRuleset {
  const ruleset = createOraclesRuleset()
  return {
    id: ruleset.id,
    label: 'Ironsworn oracles',
    settings: [{
      key: 'peoples',
      label: 'Peoples',
      hint: 'Whose names appear in the story. The prompt shows name examples for each.',
      kind: 'multi',
      options: PEOPLES.map(value => ({ value, label: PEOPLE_LABELS[value] })),
      default: ['ironlander']
    }],
    blocks: [{ key: 'oracle-questions', title: 'Questions for the oracles', hint: 'Open questions the story answers the way a table would: who is the stranger, what waits in the ruin?' }],
    promptSections: ({ idea, settings }) => {
      const peoples = PEOPLES.filter(p => Array.isArray(settings.peoples) && settings.peoples.includes(p))
      if (!peoples.length) return []
      const seed = idea.id ?? idea.title
      const lines = peoples.map((people) => {
        const rng = createRng(`${seed}:${people}`)
        // Distinct examples: the name tables are short, so a draw can repeat
        const names = new Set<string>()
        for (let attempt = 0; names.size < EXAMPLES && attempt < EXAMPLES * 10; attempt++) names.add(runGenerator(personNameGenerator, { people }, { ruleset, rng }).name)
        return `- ${PEOPLE_LABELS[people]}: ${[...names].join(', ')}`
      })
      return [{ title: 'Name styles (Ironsworn oracles)', body: `Give people of these peoples names in the style of the examples; invent new names in the same style.\n${lines.join('\n')}` }]
    }
  }
}
