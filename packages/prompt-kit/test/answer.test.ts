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

describe('custom markdown renderer', () => {
  it('replaces the built-in html and text handling on the cleaned answer', () => {
    const seen: string[] = []
    const render = (markdown: string) => {
      seen.push(markdown)
      return `[${markdown}]`
    }
    expect(markdownToHtml('\n```md\n**a**\n```\n', { render })).toBe('[**a**]')
    expect(markdownToText('  **b**  ', { renderText: render })).toBe('[**b**]')
    expect(seen).toEqual(['**a**', '**b**'])
  })

  it('keeps the html and the text renderer apart', () => {
    expect(markdownToText('**a**', { render: () => '<p>x</p>' } as never)).toBe('a')
    expect(markdownToHtml('**a**', { renderText: () => 'x' } as never)).toBe('<p><strong>a</strong></p>')
  })

  it('works with a parse result that was resolved beforehand', () => {
    const answer = cleanAnswer('```\n**a**\n```')
    const parsed = { source: answer, html: '<p><b>a</b></p>' } // stands for `await parseMarkdown(answer)` and its rendering
    const render = (markdown: string) => {
      if (markdown !== parsed.source) throw new Error('rendered text differs from the parsed text')
      return parsed.html
    }
    expect(markdownToHtml('```\n**a**\n```', { render })).toBe('<p><b>a</b></p>')
  })

  it('skips the renderer for an empty answer and keeps the default without options', () => {
    const render = () => 'x'
    expect(markdownToHtml('  ', { render })).toBe('')
    expect(markdownToText('', { renderText: render })).toBe('')
    expect(markdownToHtml('**a**', {})).toBe('<p><strong>a</strong></p>')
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
