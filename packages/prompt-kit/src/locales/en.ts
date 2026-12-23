import type { CorrectionTexts } from './index'

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

export const en: CorrectionTexts = {
  truncated: 'Your answer was cut off. Continue exactly where it ends – without repeating anything and without an introduction.',
  intro: 'Your JSON answer for the campaign import has errors. Correct only these places and then output the complete JSON again – only the JSON, without explanation.',
  names: 'These names do not exist in the catalogue. Use exactly one of the names given or leave the place out:',
  possible: 'possible',
  quote: text => `"${text}"`,
  clues: count => `A secret needs at least ${NUMBERS[count] ?? count} ${count === 1 ? 'clue that appears' : 'clues that appear'} in other entries.`,
  patch: {
    intro: 'Your patch has problems. Fix only these places and answer with the corrected PATCH again as ONE JSON object – not the whole draft, no explanation.',
    truncated: 'Your patch was cut off. Continue the same JSON object exactly where it ends – without repeating anything and without an introduction.'
  }
}
