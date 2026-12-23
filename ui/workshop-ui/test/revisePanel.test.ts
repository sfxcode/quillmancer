// @vitest-environment happy-dom
import { PiniaColada } from '@pinia/colada'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { checkDraft, ideaSkeleton, NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { createApp, defineComponent, h, nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { blankIdea } from '../src/editor'
import WorkshopReviseDialog from '../src/runtime/components/WorkshopReviseDialog.vue'
import workshopPlugin from '../src/runtime/plugins/workshop'
import { nuxtApp, resetState } from './shims/nuxt'

const button = defineComponent({ name: 'UButton', inheritAttrs: false, props: { label: { type: String, default: '' } }, setup: (props, { attrs }) => () => h('button', { type: 'button', onClick: attrs.onClick as () => void }, props.label) })
const textarea = defineComponent({ name: 'UTextarea', inheritAttrs: false, props: { modelValue: { type: String, default: '' } }, emits: ['update:modelValue'], setup: (props, { emit }) => () => h('textarea', { value: props.modelValue, onInput: (e: Event) => emit('update:modelValue', (e.target as HTMLTextAreaElement).value) }) })
const plain = (name: string) => defineComponent({ name, inheritAttrs: false, setup: (_, { slots }) => () => h('div', slots.default?.()) })
const stubs = { UButton: button, UTextarea: textarea, ...Object.fromEntries(['UAlert', 'UFormField', 'USelectMenu'].map(n => [n, plain(n)])) }

const idea = { ...blankIdea([NEUTRAL_WORKSHOP]), id: 'idea-1', title: 'Reeds', sessions: 1 }
const draft = checkDraft({
  ...ideaSkeleton(idea),
  sessions: [{ number: 1, title: 'Arrival', adventure: 'adventure:main', sections: {} }],
  campaign: { name: 'Reeds', description: 'GM text', playerDescription: 'Player text' },
  entries: [
    { ref: 'adventure:main', type: 'adventure', name: 'Reeds', fields: {}, description: 'A marsh.' },
    { ref: 'npc:priest', type: 'npc', name: 'Orin', fields: {}, description: 'A tired priest.' }
  ]
}).draft as StoryDraft
const answer = JSON.stringify({ format: 'quillmancer/story-patch', version: 1, ops: [{ op: 'set', ref: 'npc:priest', path: ['description'], value: 'A cheerful priest.' }] })

async function mountDialog(props: Record<string, unknown>) {
  const pinia = createPinia()
  const host = createApp({ render: () => h('div') }).use(pinia).use(PiniaColada)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the plugin object of `defineNuxtPlugin` as the shim returns it
  nuxtApp.$workshop = (await host.runWithContext(() => (workshopPlugin as any).setup())).provide.workshop
  const wrapper = mount(WorkshopReviseDialog, { props, global: { plugins: [pinia, PiniaColada], components: stubs } })
  await nextTick()
  return wrapper
}
type W = Awaited<ReturnType<typeof mountDialog>>
const click = (w: W, label: string) => w.findAll('button').find(b => b.text() === label)!.trigger('click')
async function flush() {
  for (let i = 0; i < 6; i++) await nextTick()
}
async function ask(w: W) {
  await w.find('textarea').setValue('Make the priest cheerful')
  await click(w, 'Revise')
  await flush()
}

describe('WorkshopReviseDialog', () => {
  beforeEach(() => resetState())

  it('is absent without a runner or without a draft', async () => {
    expect((await mountDialog({ draft })).find('[data-testid="revise"]').exists()).toBe(false)
    expect((await mountDialog({ runner: async () => answer })).find('[data-testid="revise"]').exists()).toBe(false)
  })

  it('is present with a runner and a draft', async () => {
    expect((await mountDialog({ draft, runner: async () => answer })).find('[data-testid="revise"]').exists()).toBe(true)
  })

  it('previews the patch and hands the patched draft on with Accept', async () => {
    const wrapper = await mountDialog({ draft, runner: async () => answer })
    await ask(wrapper)
    expect(wrapper.text()).toContain('Round 1: patch applied')
    expect(wrapper.text()).toContain('npc:priest › description')
    expect(wrapper.text()).toContain('A cheerful priest.')
    await click(wrapper, 'Accept')
    const emitted = wrapper.emitted('draft')!
    expect(emitted).toHaveLength(1)
    expect((emitted[0]![0] as StoryDraft).entries.find(e => e.ref === 'npc:priest')!.description).toBe('A cheerful priest.')
  })

  it('Discard leaves the draft untouched', async () => {
    const wrapper = await mountDialog({ draft, runner: async () => answer })
    await ask(wrapper)
    await click(wrapper, 'Discard')
    expect(wrapper.emitted('draft')).toBeUndefined()
    expect(wrapper.text()).not.toContain('Accept')
    expect(draft.entries.find(e => e.ref === 'npc:priest')!.description).toBe('A tired priest.')
  })

  it('Cancel aborts the run', async () => {
    let signal: AbortSignal | undefined
    const runner = (_p: string, ctx?: { signal?: AbortSignal }) => new Promise<string>((resolve) => {
      signal = ctx?.signal
      signal?.addEventListener('abort', () => resolve(answer))
    })
    const wrapper = await mountDialog({ draft, runner })
    await wrapper.find('textarea').setValue('x')
    await click(wrapper, 'Revise')
    await nextTick()
    await click(wrapper, 'Cancel')
    await flush()
    expect(signal?.aborted).toBe(true)
    expect(wrapper.text()).toContain('Cancelled.')
  })

  it('unmount during a run aborts the signal and does not throw', async () => {
    let signal: AbortSignal | undefined
    const runner = (_p: string, ctx?: { signal?: AbortSignal }) => new Promise<string>((resolve) => {
      signal = ctx?.signal
      signal?.addEventListener('abort', () => resolve(answer))
    })
    const wrapper = await mountDialog({ draft, runner })
    await wrapper.find('textarea').setValue('x')
    await click(wrapper, 'Revise')
    await nextTick()
    wrapper.unmount()
    await flush()
    expect(signal?.aborted).toBe(true)
  })

  it('passes maxRounds on to the loop', async () => {
    let calls = 0
    const wrapper = await mountDialog({ draft, maxRounds: 1, runner: async () => {
      calls++
      return 'nope'
    } })
    await ask(wrapper)
    expect(calls).toBe(1)
  })

  it('does not overwrite a story that changed while the patch was prepared', async () => {
    const wrapper = await mountDialog({ draft, runner: async () => answer })
    await ask(wrapper)
    const other = { ...draft, entries: draft.entries.slice(0, 1) } as StoryDraft
    await wrapper.setProps({ draft: other })
    await click(wrapper, 'Accept')
    expect(wrapper.emitted('draft')).toBeUndefined()
    expect(wrapper.find('[role="alert"]').text()).toContain('The story changed')
    expect(wrapper.text()).not.toContain('Accept')
    await click(wrapper, 'Discard')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('shows Discard after a cancelled run', async () => {
    const runner = (_p: string, ctx?: { signal?: AbortSignal }) => new Promise<string>((resolve) => {
      ctx?.signal?.addEventListener('abort', () => resolve(answer))
    })
    const wrapper = await mountDialog({ draft, runner })
    await wrapper.find('textarea').setValue('x')
    await click(wrapper, 'Revise')
    await nextTick()
    await click(wrapper, 'Cancel')
    await flush()
    expect(wrapper.text()).toContain('Discard')
  })
})
