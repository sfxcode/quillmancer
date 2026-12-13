import { describe, expect, it } from 'vitest'
import { bullets, joinBlocks, promptSize, section, shortenAtWord, slugify } from '../src'

describe('slugify', () => {
  it('lowers, drops accents and joins words with dashes', () => {
    expect(slugify('Ferry of Osk – Part 2!')).toBe('ferry-of-osk-part-2')
    expect(slugify('Vælmoor Café')).toBe('v-lmoor-cafe')
    expect(slugify('Vælmoor', { replacements: { æ: 'ae' } })).toBe('vaelmoor')
    expect(slugify('!!!', { fallback: 'campaign' })).toBe('campaign')
    expect(slugify('')).toBe('prompt')
  })
})

describe('shortenAtWord', () => {
  it('keeps short text and cuts long text at a word', () => {
    expect(shortenAtWord('A short\n\n line.', 40)).toBe('A short line.')
    expect(shortenAtWord('The ferry of Osk crosses the marsh at dawn', 20)).toBe('The ferry of Osk …')
  })

  it('cuts inside a long word, keeping at least 60 %', () => {
    expect(shortenAtWord('A Glasmarshglasmarshglasmarsh', 10)).toBe('A Glas …')
  })
})

describe('promptSize', () => {
  it('counts characters and words', () => {
    expect(promptSize('Two words')).toEqual({ characters: 9, words: 2 })
    expect(promptSize('  ')).toEqual({ characters: 2, words: 0 })
  })
})

describe('sections', () => {
  it('drops empty parts', () => {
    expect(joinBlocks(['# Title', '', undefined, false, 'Body'])).toBe('# Title\n\nBody')
    expect(bullets(['one', '', undefined, 'two'])).toBe('- one\n- two')
    expect(section('Task', ['- write', undefined, '- check'])).toBe('## Task\n- write\n- check')
    expect(section('Empty', [undefined, ''])).toBe('')
    expect(section('Blank', ['  ', '\t'])).toBe('')
    expect(section('Task', ['- write', '   ', '- check'])).toBe('## Task\n- write\n- check')
    expect(section('Deep', 'Text', 3)).toBe('### Deep\nText')
  })
})
