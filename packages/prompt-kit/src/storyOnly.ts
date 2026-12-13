// Prompt block for the story-only profile (no ruleset): the rules an AI must follow when only the story format and a few
// free-source facts are given. Put it after the facts and before the format description.
import { bullets, section } from './sections'

export function storyOnlySection(): string {
  return section('Story only', [
    'There is no rules system for this campaign. Write the story only.',
    bullets([
      'Use only the core entry types; do not use any other ref prefix and do not add `extensions`, `fields` or `rules`.',
      'Write encounters as narrative text (who, where, what is at stake); give no stat blocks, numbers of hit points or challenge values.',
      'Keep every name from the facts exactly as written.',
      'A secret needs at least three clues that appear in other entries.'
    ])
  ])
}
