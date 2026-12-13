// Stat blocks of an SRD 5.2.1 edition. A block is found by its armour class line; the size line and the name are the
// first lines above it (the extracted text interleaves columns, so blank and stray lines are skipped). The fingerprint
// (armour class, hit points with their dice, challenge rating, the six scores) is the same in every edition and pairs
// the blocks across languages.
import type { Ability, Vocabulary } from './vocabulary.ts'

export interface ParsedCreature {
  name: string
  // the size, type and alignment line as printed
  sizeLine: string
  ac: number
  hp: number
  hpDice: string
  cr: string
  xp: number
  scores: Record<Ability, number>
  fingerprint: string
  // without the hit dice: pairs entries whose dice differ between the editions (errata)
  looseFingerprint: string
}

const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// dice in either notation, without spaces: 20d10+40
export const normalDice = (s: string) => s.replace(/\s+/g, '').replace(/W/g, 'd').replace(/[−–]/g, '-')

// Spell stat blocks (summoned creatures) have no challenge rating: they are skipped and only counted
export function parseCreatures(lines: readonly string[], v: Vocabulary): { creatures: ParsedCreature[], problems: string[], spellCreatures: string[] } {
  const c = v.creature
  const acLine = new RegExp(`^${escape(c.ac)} (\\d+)`)
  const hpLine = new RegExp(`^${escape(c.hp)} (\\d+) \\(([^)]+)\\)`)
  // the XP come before or after their number: CR 10 (XP 5,900 …) or CR 3 (700 XP …)
  const crLine = new RegExp(`^${escape(c.cr)} ([\\d/]+) \\((?:${escape(c.xp)} )?([\\d.,]+)`)
  const scoreLine = (a: Ability) => new RegExp(`(?:^|\\s)${escape(c.abilities[a])} ?(\\d+)\\s+[+\\-−]`)
  const starts = lines.flatMap((l, i) => (acLine.test(l) ? [i] : []))
  const creatures: ParsedCreature[] = []
  const problems: string[] = []
  const spellCreatures: string[] = []
  for (const [n, start] of starts.entries()) {
    const end = starts[n + 1] ?? Math.min(lines.length, start + 80)
    const block = lines.slice(start, end)
    // above: the size line (maybe wrapped onto two lines), then the name
    let i = start - 1
    const above = () => {
      while (i >= 0 && !lines[i]!.trim()) i--
      return i >= 0 ? lines[i--]!.trim() : ''
    }
    let sizeLine = above()
    if (!c.sizeLine.test(sizeLine)) {
      const first = above()
      if (c.sizeLine.test(first)) sizeLine = `${first} ${sizeLine}`
      else {
        problems.push(`no size line above line ${start + 1}: "${sizeLine}"`)
        continue
      }
    }
    const name = above()
    const ac = Number(acLine.exec(lines[start]!)![1])
    const hp = block.map(l => hpLine.exec(l)).find(Boolean)
    const cr = block.map(l => crLine.exec(l)).find(Boolean)
    const scores = Object.fromEntries(ABILITIES.map(a => [a, Number(block.map(l => scoreLine(a).exec(l)).find(Boolean)?.[1])])) as Record<Ability, number>
    if (!cr) {
      spellCreatures.push(name)
      continue
    }
    if (!hp || ABILITIES.some(a => Number.isNaN(scores[a]))) {
      problems.push(`incomplete stat block "${name}" at line ${start + 1}`)
      continue
    }
    const hpDice = normalDice(hp[2]!)
    creatures.push({
      name, sizeLine, ac, hp: Number(hp[1]), hpDice, cr: cr[1]!, xp: Number(cr[2]!.replace(/[.,]/g, '')), scores,
      fingerprint: [ac, hp[1], hpDice, cr[1], ...ABILITIES.map(a => scores[a])].join('|'),
      looseFingerprint: [ac, hp[1], cr[1], ...ABILITIES.map(a => scores[a])].join('|')
    })
  }
  return { creatures, problems, spellCreatures }
}
