// Dice notation: "2d6", "d100", "1d20+2", "d%". A ruleset may add its own die letters (a German ruleset writes "2W6").

export interface Dice {
  count: number
  sides: number
  bonus: number
}

export interface DiceOptions {
  // Letters that mean "die", besides `d` (case is ignored)
  letters?: readonly string[]
}

export const DICE_LIMITS = { count: 20, sides: 1000 }

export function parseDice(notation: string | undefined, options: DiceOptions = {}): Dice | undefined {
  let norm = (notation ?? '').replace(/\s+/g, '').toLowerCase()
  for (const letter of options.letters ?? []) norm = norm.replace(letter.toLowerCase(), 'd')
  norm = norm.replace('d%', 'd100')
  const match = norm.match(/^(\d*)d(\d+)([+-]\d+)?$/)
  if (!match) return undefined
  const count = match[1] ? Number(match[1]) : 1
  const sides = Number(match[2])
  if (count < 1 || count > DICE_LIMITS.count || sides < 2 || sides > DICE_LIMITS.sides) return undefined
  return { count, sides, bonus: match[3] ? Number(match[3]) : 0 }
}

// "2d6+1"
export function formatDice(dice: Dice, letter = 'd'): string {
  return `${dice.count}${letter}${dice.sides}${dice.bonus > 0 ? `+${dice.bonus}` : dice.bonus < 0 ? dice.bonus : ''}`
}

export function diceRange(dice: Dice): { min: number, max: number } {
  return { min: dice.count + dice.bonus, max: dice.count * dice.sides + dice.bonus }
}

// One roll with an injected rng. No clamping: "1d6-2" can give 0 or less, the caller decides.
export function rollDice(dice: Dice, rng: () => number): number {
  let sum = dice.bonus
  for (let i = 0; i < dice.count; i++) sum += Math.min(dice.sides, Math.floor(rng() * dice.sides) + 1)
  return sum
}

// The probability of every result; undefined for very large multi-dice ranges
export function diceDistribution(dice: Dice): Map<number, number> | undefined {
  if (dice.count === 1) return new Map(Array.from({ length: dice.sides }, (_, i) => [i + 1 + dice.bonus, 1 / dice.sides]))
  if (dice.count * dice.sides > 2000) return undefined
  let sums = new Map<number, number>([[0, 1]])
  for (let d = 0; d < dice.count; d++) {
    const next = new Map<number, number>()
    for (const [sum, p] of sums) {
      for (let face = 1; face <= dice.sides; face++) next.set(sum + face, (next.get(sum + face) ?? 0) + p / dice.sides)
    }
    sums = next
  }
  return new Map([...sums].map(([sum, p]) => [sum + dice.bonus, p]))
}
