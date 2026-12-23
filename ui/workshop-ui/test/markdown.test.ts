// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, Suspense } from 'vue'
import WorkshopStreamMarkdown from '../src/runtime/components/WorkshopStreamMarkdown.vue'
import WorkshopMarkdown from '../src/runtime/components/WorkshopMarkdown.vue'
import { sanitizeNodes } from '../src/runtime/utils/markdown'

async function render(text: string) {
  const wrapper = mount(WorkshopMarkdown, { props: { text } })
  for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 0))
  await nextTick()
  return wrapper
}

describe('WorkshopMarkdown', () => {
  it('renders bold, italic, lists and headings', async () => {
    const w = await render('# Title\n\nA **bold** and *soft* word\n\n- one\n- two')
    expect(w.find('h1').text()).toBe('Title')
    expect(w.find('strong').text()).toBe('bold')
    expect(w.find('em').text()).toBe('soft')
    expect(w.findAll('li').map(li => li.text())).toEqual(['one', 'two'])
  })

  it('renders safe links and drops unsafe ones', async () => {
    const w = await render('[ok](https://example.org) [bad](javascript:alert(1)) [data](data:text/html,x)')
    const links = w.findAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]!.attributes('href')).toBe('https://example.org')
    expect(links[0]!.attributes('rel')).toContain('noopener')
    expect(w.html()).not.toMatch(/href="[^"]*(javascript|data):/)
  })

  it('never renders raw HTML, images or Comark components', async () => {
    const w = await render('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n![pic](http://x/y.png)\n\n::foo{a="1"}\ninside\n::\n\n:bar{x=1} <b onclick="x()">t</b>')
    expect(w.find('script').exists()).toBe(false)
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('foo').exists()).toBe(false)
    expect(w.find('bar').exists()).toBe(false)
    expect(w.find('b').exists()).toBe(false)
    const attrs = [...w.element.querySelectorAll('*')].flatMap(el => el.getAttributeNames())
    expect(attrs.filter(a => a.startsWith('on'))).toEqual([])
    expect(w.text()).toContain('<script>')
  })

  it('sanitizeNodes drops tags and attributes outside the allowlist even from a hostile tree', () => {
    const out = sanitizeNodes([['script', {}, 'x'], ['p', { onclick: 'x()', style: 'a' }, ['foo', {}, 'in'], ['img', { src: 'x', alt: 'alt' }]], ['a', { href: ' JavaScript:1' }, 'l']])
    expect(JSON.stringify(out)).toBe('["x",["p",{},"in","alt"],"l"]')
  })

  const hostile = ['*a '.repeat(2966), '*'.repeat(3750) + 'x']

  it.each(hostile)('does not throw on a hostile text and keeps the text visible (viewer)', async (text) => {
    const w = await render(text)
    expect(w.text()).toMatch(/[ax]/)
    expect(w.text().length).toBeGreaterThan(100)
  })

  it.each(hostile)('does not throw on a hostile text and keeps the text visible (stream)', async (text) => {
    const w = mount(WorkshopStreamMarkdown, { props: { text } })
    for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 0))
    expect(w.text().length).toBeGreaterThan(100)
  })

  it('sanitizeNodes flattens a very deep tree to text', () => {
    let node: unknown = 'core'
    for (let i = 0; i < 20000; i++) node = ['blockquote', {}, node]
    const out = sanitizeNodes([node])
    expect(JSON.stringify(out)).toContain('core')
  })

  it('ignores globally registered prose components of the host', async () => {
    const ProseA = defineComponent({ setup: () => () => h('span', { class: 'host-a' }, 'host') })
    const ProseH1 = defineComponent({ setup: () => () => h('div', { class: 'host-h1' }, 'host') })
    const w = mount(WorkshopMarkdown, { props: { text: '# Title\n\n[x](https://example.org)' }, global: { components: { ProseA, ProseH1 } } })
    for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 0))
    expect(w.find('.host-a').exists()).toBe(false)
    expect(w.find('.host-h1').exists()).toBe(false)
    expect(w.find('h1').text()).toBe('Title')
    expect(w.find('a').attributes('href')).toBe('https://example.org')
  })

  it('shows its text inside a Suspense boundary of the host', async () => {
    const Host = defineComponent({
      setup: () => () => h(Suspense, null, { default: () => h('div', [h(WorkshopMarkdown, { text: 'Some **bold** words' })]) })
    })
    const w = mount(Host)
    await flushPromises()
    expect(w.text()).toContain('Some bold words')
    expect(w.find('strong').text()).toBe('bold')
  })
})
