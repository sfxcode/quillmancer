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

async function mountPanel(props: Record<string, unknown>) {
  const pinia = createPinia()
  const host = createApp({ render: () => h('div') }).use(pinia).use(PiniaColada)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the plugin object of `defineNuxtPlugin` as the shim returns it
  nuxtApp.$workshop = (await host.runWithContext(() => (workshopPlugin as any).setup())).provide.workshop
  const wrapper = mount(WorkshopPromptPanel, { props: { idea, ...props }, global: { plugins: [pinia, PiniaColada], components: stubs } })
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
})
