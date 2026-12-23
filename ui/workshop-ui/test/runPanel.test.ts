// @vitest-environment happy-dom
import { PiniaColada } from '@pinia/colada'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { ideaSkeleton, NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import { createApp, defineComponent, h, nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { blankIdea } from '../src/editor'
import WorkshopPromptPanel from '../src/runtime/components/WorkshopPromptPanel.vue'
import workshopPlugin from '../src/runtime/plugins/workshop'
import { nuxtApp, resetState } from './shims/nuxt'

// The prompt panel with a runner: buttons are real here (the other mount test stubs them as plain divs)
const button = defineComponent({ name: 'UButton', inheritAttrs: false, props: { label: { type: String, default: '' } }, setup: (props, { attrs }) => () => h('button', { type: 'button', onClick: attrs.onClick as () => void }, props.label) })
const plain = (name: string) => defineComponent({ name, inheritAttrs: false, setup: (_, { slots }) => () => h('div', slots.default?.()) })
const stubs = { UButton: button, ...Object.fromEntries(['UAlert', 'UBadge', 'UFormField', 'UTextarea'].map(n => [n, plain(n)])) }

const idea = { ...blankIdea([NEUTRAL_WORKSHOP]), id: 'idea-1', title: 'Reeds', sessions: 2 }
const good = JSON.stringify({
  ...ideaSkeleton(idea),
  sessions: [{ number: 1, title: 'Arrival', adventure: 'adventure:main', sections: {} }, { number: 2, title: 'The Mill', adventure: 'adventure:main', sections: {} }],
  campaign: { name: 'Reeds', description: 'GM text', playerDescription: 'Player text' },
  entries: [{ ref: 'adventure:main', type: 'adventure', name: 'Reeds', fields: {}, description: 'A marsh.' }]
})

async function mountPanel(props: Record<string, unknown>, slots: Record<string, () => unknown> = {}) {
  const pinia = createPinia()
  const host = createApp({ render: () => h('div') }).use(pinia).use(PiniaColada)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the plugin object of `defineNuxtPlugin` as the shim returns it
  nuxtApp.$workshop = (await host.runWithContext(() => (workshopPlugin as any).setup())).provide.workshop
  const wrapper = mount(WorkshopPromptPanel, { props: { idea, ...props }, slots: slots as never, global: { plugins: [pinia, PiniaColada], components: stubs } })
  await nextTick()
  return wrapper
}
const labels = (w: Awaited<ReturnType<typeof mountPanel>>) => w.findAll('button').map(b => b.text())
async function flush() {
  for (let i = 0; i < 5; i++) await nextTick()
}

describe('WorkshopPromptPanel with a runner', () => {
  beforeEach(() => resetState())

  it('shows no run button without a runner', async () => {
    const wrapper = await mountPanel({})
    expect(labels(wrapper)).not.toContain('Ask the AI')
    expect(labels(wrapper)).not.toContain('Cancel')
  })

  it('renders the actions slot beside the buttons', async () => {
    const wrapper = await mountPanel({}, { actions: () => h('button', { type: 'button' }, 'Extra') })
    expect(labels(wrapper)).toContain('Extra')
  })

  it('shows the run button with a runner and hands a valid story on', async () => {
    const wrapper = await mountPanel({ runner: async () => good })
    expect(labels(wrapper)).toContain('Ask the AI')
    await wrapper.findAll('button').find(b => b.text() === 'Ask the AI')!.trigger('click')
    await flush()
    const checked = wrapper.emitted('checked')
    expect(checked).toHaveLength(1)
    expect((checked![0]![0] as { draft?: unknown }).draft).toBeDefined()
    expect(wrapper.text()).toContain('Round 1: valid')
  })

  it('cancel aborts the run', async () => {
    let signal: AbortSignal | undefined
    const runner = (_p: string, ctx?: { signal?: AbortSignal }) => new Promise<string>((resolve) => {
      signal = ctx?.signal
      signal?.addEventListener('abort', () => resolve(good))
    })
    const wrapper = await mountPanel({ runner })
    await wrapper.findAll('button').find(b => b.text() === 'Ask the AI')!.trigger('click')
    await nextTick()
    await wrapper.findAll('button').find(b => b.text() === 'Cancel')!.trigger('click')
    await flush()
    expect(signal?.aborted).toBe(true)
    expect(wrapper.text()).toContain('Cancelled.')
    expect(labels(wrapper)).not.toContain('Cancel')
  })

  it('unmount during a run aborts the signal and does not throw', async () => {
    let signal: AbortSignal | undefined
    const runner = (_p: string, ctx?: { signal?: AbortSignal }) => new Promise<string>((resolve) => {
      signal = ctx?.signal
      signal?.addEventListener('abort', () => resolve(good))
    })
    const wrapper = await mountPanel({ runner })
    await wrapper.findAll('button').find(b => b.text() === 'Ask the AI')!.trigger('click')
    await nextTick()
    wrapper.unmount()
    await flush()
    expect(signal?.aborted).toBe(true)
  })

  it('passes maxRounds on to the loop', async () => {
    let calls = 0
    const wrapper = await mountPanel({ maxRounds: 1, runner: async () => {
      calls++
      return 'nope'
    } })
    await wrapper.findAll('button').find(b => b.text() === 'Ask the AI')!.trigger('click')
    await flush()
    expect(calls).toBe(1)
  })

  it('shows the streaming answer as safe Markdown and hands the final text on', async () => {
    let release: (() => void) | undefined
    let signal: AbortSignal | undefined
    const evil = '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1))\n\n```js\nlet a\n```\n\n**bold'
    const runner = (_p: string, ctx?: { signal?: AbortSignal, onPartial?: (t: string) => void }) => new Promise<string>((resolve) => {
      signal = ctx?.signal
      ctx?.onPartial?.(evil)
      release = () => resolve(good)
    })
    const wrapper = await mountPanel({ runner })
    await wrapper.findAll('button').find(b => b.text() === 'Ask the AI')!.trigger('click')
    for (let i = 0; i < 30; i++) await new Promise(r => setTimeout(r, 10))
    const box = wrapper.find('[data-testid="partial-answer"]')
    expect(box.exists()).toBe(true)
    expect(box.find('strong').exists()).toBe(true)
    expect(box.find('pre').exists()).toBe(true)
    expect(box.find('script').exists()).toBe(false)
    expect(box.find('img').exists()).toBe(false)
    expect([...box.element.querySelectorAll('*')].flatMap(el => el.getAttributeNames())).not.toContain('onerror')
    expect(box.find('a').exists()).toBe(false)
    release!()
    await flush()
    expect(wrapper.find('[data-testid="partial-answer"]').exists()).toBe(false)
    expect(signal?.aborted).toBe(false)
    expect(wrapper.emitted('checked')).toHaveLength(1)
  })

  it('labels the partial box with the round and drops the text of the round before', async () => {
    let second: (() => void) | undefined
    const runner = (_p: string, ctx?: { round?: number, onPartial?: (t: string) => void }) => new Promise<string>((resolve) => {
      if (ctx?.round === 1) {
        ctx.onPartial?.('first round text')
        setTimeout(() => resolve('not json'), 200)
      } else {
        second = () => resolve(good)
      }
    })
    const wrapper = await mountPanel({ runner })
    await wrapper.findAll('button').find(b => b.text() === 'Ask the AI')!.trigger('click')
    for (let i = 0; i < 10; i++) await new Promise(r => setTimeout(r, 10))
    let box = wrapper.find('[data-testid="partial-answer"]')
    expect(box.attributes('aria-busy')).toBe('true')
    expect(box.attributes('aria-label')).toBe('Round 1: answer so far')
    expect(box.text()).toContain('first round text')
    for (let i = 0; i < 40; i++) await new Promise(r => setTimeout(r, 10))
    // round 2 is pending and has not streamed yet: no stale text of round 1
    expect(wrapper.text()).not.toContain('first round text')
    box = wrapper.find('[data-testid="partial-answer"]')
    expect(box.exists()).toBe(false)
    second?.()
    await flush()
  })
})
