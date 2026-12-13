// Weapons and armour of an SRD 5.2.1 edition, from the table rows of the layout text (one row per line, the table runs
// across the page). The fingerprint is language-neutral: dice, damage type and mastery as keys, armour values, weight
// in kilograms and the price in copper – the German edition prints kilograms (half the pounds) and its own coin names.
import type { DamageType, Mastery, Vocabulary } from './vocabulary.ts'

export interface ParsedWeapon {
  name: string
  // simple-melee, martial-ranged …, from the table's group headers (English edition)
  category?: string
  dice: string
  damageType: DamageType
  properties: string[]
  mastery: Mastery
  weightKg: number | null
  priceCp: number
  fingerprint: string
}

export interface ParsedArmor {
  name: string
  // light, medium, heavy or shield, from the armour class formula
  category: 'light' | 'medium' | 'heavy' | 'shield'
  ac: number
  dexMax?: number
  strength?: number
  stealthDisadvantage: boolean
  weightKg: number
  priceCp: number
  fingerprint: string
}

const keyOf = <K extends string>(map: Record<K, string>, word: string): K | undefined =>
  (Object.keys(map) as K[]).find(k => map[k] === word)

// A short line right below a row that only continues its properties ("Two-Handed")
const continuation = (line: string | undefined) => !!line && /^\s*[A-Z][\w-]+(?: \([^)]*\))?(?:, [A-Z][\w-]+(?: \([^)]*\))?)*\s*$/.test(line) && line.trim().length < 40

export function parseWeapons(lines: readonly string[], v: Vocabulary): ParsedWeapon[] {
  const e = v.equipment
  let category: string | undefined
  const weapons: ParsedWeapon[] = []
  for (const [i, line] of lines.entries()) {
    const header = e.weaponCategory?.exec(line.trim())
    if (header) category = `${header[1]!.toLowerCase()}-${header[2]!.toLowerCase()}`
    const m = e.weaponRow.exec(line)
    if (!m?.groups) continue
    const damageType = keyOf(e.damageTypes, m.groups.type!)
    const mastery = keyOf(e.masteries, m.groups.mastery!)
    if (!damageType || !mastery) continue
    let props = m.groups.props!.trim()
    if (continuation(lines[i + 1])) props = `${props} ${lines[i + 1]!.trim()}`
    const dice = m.groups.dice!.replace(/W/g, 'd')
    const weightKg = e.weightKg(m.groups.weight!)
    const priceCp = e.priceCp(m.groups.cost!)
    weapons.push({
      name: m.groups.name!.trim(), ...(category ? { category } : {}), dice, damageType,
      properties: props === '—' || props === '−' ? [] : props.replace(/,$/, '').split(/,\s*(?![^(]*\))/).map(p => p.trim()).filter(Boolean),
      mastery, weightKg, priceCp,
      fingerprint: [dice, damageType, mastery, weightKg ?? '-', priceCp].join('|')
    })
  }
  return weapons
}

export function parseArmor(lines: readonly string[], v: Vocabulary): ParsedArmor[] {
  const e = v.equipment
  return lines.flatMap((line) => {
    const m = e.armorRow.exec(line)
    if (!m?.groups) return []
    const acText = m.groups.ac!
    const shield = acText.startsWith('+')
    const ac = Number(/\d+/.exec(acText)![0])
    const dex = /\+ \S/.test(acText) && !shield
    const max = /\d+\)?$/.exec(acText.replace(/^\d+/, ''))
    const dexMax = dex && max ? Number(/\d+/.exec(max[0])![0]) : undefined
    const strength = /\d+/.exec(m.groups.str!)?.[0]
    const stealthDisadvantage = m.groups.stealth === e.disadvantage
    const weightKg = e.weightKg(m.groups.weight!)!
    const priceCp = e.priceCp(m.groups.cost!)
    const category = shield ? 'shield' : !dex ? 'heavy' : dexMax !== undefined ? 'medium' : 'light'
    return [{
      name: m.groups.name!.trim(), category, ac, ...(dexMax !== undefined ? { dexMax } : {}), ...(strength ? { strength: Number(strength) } : {}),
      stealthDisadvantage, weightKg, priceCp,
      fingerprint: [category, ac, dexMax ?? '-', strength ?? '-', stealthDisadvantage, weightKg, priceCp].join('|')
    }]
  })
}
