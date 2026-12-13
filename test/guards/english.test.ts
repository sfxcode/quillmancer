import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { KINDS, rel, repoFiles, ROOT } from './lib'

// Guard: everything in the workspace is English. German is allowed only in a locale file named de.ts and in the few
// files below, where an edition of a source text is carried word for word (attribution statements, a German data file,
// German golden files of the UI).
const ALLOWED_GERMAN = /[\\/]locales[\\/]de\.ts$|^rulesets[\\/]srd[\\/](?:ATTRIBUTION(?:\.de)?\.md|data[\\/]de\.json)$|^ui[\\/]workshop-ui[\\/]test[\\/]golden[\\/][^\\/]+\.de\.md$/

const GERMAN_CHARACTERS = /[äöüß„“‚‘]/i
const GERMAN_WORDS = ['und', 'oder', 'nicht', 'mit', 'ein', 'eine', 'einer', 'kein', 'keine', 'für', 'ist', 'sind', 'wird',
  'werden', 'wenn', 'auch', 'noch', 'nur', 'zeile', 'spalte', 'antwort', 'kampagne', 'eintraege', 'eintrag', 'felder', 'sitzung',
  'sitzungen', 'begegnung', 'begegnungen', 'ziel', 'rolle', 'spieler', 'abenteuer', 'beschreibung', 'befund', 'befunde', 'fehler',
  'hinweis', 'pruefen', 'lesen']

export function germanFound(text: string): string[] {
  return [
    ...(GERMAN_CHARACTERS.test(text) ? [`character ${GERMAN_CHARACTERS.exec(text)![0]}`] : []),
    ...(/(?<![\p{L}\p{N}])KI(?![\p{L}\p{N}])/u.test(text) ? ['KI'] : []),
    // the licence name MIT (capitals) is not the German word
    ...GERMAN_WORDS.filter(word => [...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}_])${word}(?![\\p{L}\\p{N}_])`, 'giu'))].some(m => m[0] !== 'MIT'))
  ]
}

const inScope = (path: string): boolean => {
  const name = rel(path)
  const top = name.split(/[\\/]/)[0]!
  const root = !name.includes('/') && /\.(?:md|json|ts|mjs|yml)$/.test(name)
  // the saved model answers are real chat-AI output, whose wording is not ours to police
  if (top === 'fixtures') return false
  return (root || [...KINDS, 'apps', 'docs', 'test', 'scripts'].includes(top)) && /\.(?:ts|vue|js|mjs|md|json|yml)$/.test(name) && !/(?:^|[\\/])(?:pnpm-lock\.yaml|llms-full\.txt)$/.test(name)
}

const files = repoFiles().filter(inScope).filter(path => !ALLOWED_GERMAN.test(rel(path)))

describe('English only', () => {
  it('scans a sensible number of files', () => {
    expect(files.length).toBeGreaterThan(50)
    expect(ROOT.length).toBeGreaterThan(0)
  })

  it.each(files.map(file => [rel(file), file]))('%s is written in English', (_, file) => {
    // this guard names German words on purpose
    if (rel(file).startsWith('test/guards/')) return
    expect(germanFound(readFileSync(file, 'utf8'))).toEqual([])
  })

  it('allows German only in the named files', () => {
    expect(ALLOWED_GERMAN.test('packages/prompt-kit/src/locales/de.ts')).toBe(true)
    expect(ALLOWED_GERMAN.test('rulesets/srd/ATTRIBUTION.de.md')).toBe(true)
    expect(ALLOWED_GERMAN.test('rulesets/srd/data/de.json')).toBe(true)
    expect(ALLOWED_GERMAN.test('rulesets/srd/src/index.ts')).toBe(false)
    expect(ALLOWED_GERMAN.test('rulesets/srd/README.md')).toBe(false)
    expect(ALLOWED_GERMAN.test('packages/generators/data/de.json')).toBe(false)
  })

  it('the guard itself catches German', () => {
    expect(germanFound('Antwort abgeschnitten')).toContain('antwort')
    expect(germanFound('a chat KI answer')).toEqual(['KI'])
    expect(germanFound('„quoted“')).not.toEqual([])
    expect(germanFound('An English comment with commit, mittens and einstein.')).toEqual([])
    expect(germanFound('Code: MIT.')).toEqual([])
    expect(germanFound('Code mit Lizenz')).toEqual(['mit'])
  })
})
