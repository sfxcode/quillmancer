import { describe, expect, it } from 'vitest'
import { cleanAnswer, htmlWithAnswer, markdownToHtml, markdownToText, textWithAnswer } from '../src'

describe('cleanAnswer', () => {
  it('strips a surrounding code fence and outer blank lines', () => {
    expect(cleanAnswer('\n```markdown\nHello **world**\n```\n')).toBe('Hello **world**')
  })

  it('turns an HTML answer into plain text', () => {
    expect(cleanAnswer('<p>First &amp; <strong>second</strong></p><ul><li>one</li><li>two</li></ul>'))
      .toBe('First & second\n\n- one\n- two')
  })
})

describe('markdownToHtml', () => {
  it('builds paragraphs with line breaks and escapes HTML', () => {
    expect(markdownToHtml('You stand before <the> gate.\nIt is cold.\n\nSecond paragraph.'))
      .toBe('<p>You stand before &lt;the&gt; gate.<br>It is cold.</p><p>Second paragraph.</p>')
  })

  it('converts headings, lists, quotes and inline marks', () => {
    expect(markdownToHtml('## Title\n\n- **one**\n- *two*\n\n1. a\n2. b\n\n> Quote'))
      .toBe('<h3>Title</h3><ul><li><p><strong>one</strong></p></li><li><p><em>two</em></p></li></ul><ol><li><p>a</p></li><li><p>b</p></li></ol><blockquote><p>Quote</p></blockquote>')
  })

  it('keeps link text and drops the URL', () => {
    expect(markdownToHtml('See [the map](https://example.org).')).toBe('<p>See the map.</p>')
  })

  it('is empty for an empty answer', () => {
    expect(markdownToHtml('   \n ')).toBe('')
  })
})

describe('markdownToText', () => {
  it('removes marks and heading signs, keeps paragraphs and list markers', () => {
    expect(markdownToText('# Background\n\nBorn in **the north**, _son_ of a fisher.\n\n* Harbour\n* Sea'))
      .toBe('Background\n\nBorn in the north, son of a fisher.\n\n- Harbour\n- Sea')
  })
})

describe('withAnswer', () => {
  it('replaces or appends HTML', () => {
    expect(htmlWithAnswer('<p>old</p>', '<p>new</p>', 'replace')).toBe('<p>new</p>')
    expect(htmlWithAnswer('<p>old</p>', '<p>new</p>', 'append')).toBe('<p>old</p><p>new</p>')
    expect(htmlWithAnswer('<p><img src="a.png"></p>', '<p>new</p>', 'append')).toBe('<p><img src="a.png"></p><p>new</p>')
    expect(htmlWithAnswer('<p></p>', '<p>new</p>', 'append')).toBe('<p>new</p>')
  })

  it('replaces or appends text after a blank line', () => {
    expect(textWithAnswer('old\n', 'new', 'append')).toBe('old\n\nnew')
    expect(textWithAnswer('old', 'new', 'replace')).toBe('new')
    expect(textWithAnswer(undefined, 'new', 'append')).toBe('new')
  })
})
