// @vitest-environment happy-dom
import { PiniaColada } from '@pinia/colada'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { createApp, defineComponent, h, nextTick } from 'vue'
import type { Component } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { blankIdea } from '../src/editor'
import WorkshopBlockEditor from '../src/runtime/components/WorkshopBlockEditor.vue'
import WorkshopCompleteness from '../src/runtime/components/WorkshopCompleteness.vue'
import WorkshopDraftPanel from '../src/runtime/components/WorkshopDraftPanel.vue'
import WorkshopIdeaEditor from '../src/runtime/components/WorkshopIdeaEditor.vue'
import WorkshopIdeaList from '../src/runtime/components/WorkshopIdeaList.vue'
import WorkshopPromptPanel from '../src/runtime/components/WorkshopPromptPanel.vue'
import WorkshopRulesetPicker from '../src/runtime/components/WorkshopRulesetPicker.vue'
import WorkshopSettingField from '../src/runtime/components/WorkshopSettingField.vue'
import WorkshopSnapshotPanel from '../src/runtime/components/WorkshopSnapshotPanel.vue'
import WorkshopStoryViewer from '../src/runtime/components/WorkshopStoryViewer.vue'
import workshopPlugin from '../src/runtime/plugins/workshop'
import { nuxtApp, resetState } from './shims/nuxt'

// Mounts every runtime component the way the module ships it: the real components, composables and plugin, with
// Nuxt UI replaced by plain elements and `#imports` by a small stand-in (test/shims/nuxt.ts). A component that throws
// in setup (a Nuxt API used without an import, a missing provider) fails here instead of in an application.
const UI = ['UAlert', 'UBadge', 'UButton', 'UCard', 'UCheckboxGroup', 'UDropdownMenu', 'UEmpty', 'UFormField', 'UIcon', 'UInput', 'UInputNumber', 'UInputTags', 'UModal', 'USelect', 'USwitch', 'UTextarea']
const stubs = Object.fromEntries(UI.map(name => [name, defineComponent({ name, inheritAttrs: false, setup: (_, { slots }) => () => h('div', { 'data-ui': name }, slots.default?.()) })]))

const errors: unknown[] = []
// Pinia and Pinia Colada as Nuxt sets them up, then the workshop plugin of the module (it fills the registry)
async function mountContext(component: Component, props: Record<string, unknown>) {
  const pinia = createPinia()
  const host = createApp({ render: () => h('div') }).use(pinia).use(PiniaColada)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the plugin object of `defineNuxtPlugin` as the shim returns it
  const provided = await host.runWithContext(() => (workshopPlugin as any).setup())
  nuxtApp.$workshop = provided.provide.workshop
  const wrapper = mount(component, {
    props,
    global: { plugins: [pinia, PiniaColada], components: stubs, config: { errorHandler: (error: unknown) => { errors.push(error) } } }
  })
  await nextTick()
  return wrapper
}

const idea = blankIdea([NEUTRAL_WORKSHOP])
const draft: StoryDraft = {
  format: 'quillmancer/story',
  version: 1,
  campaign: { name: 'The Reed Wraith' },
  entries: [{ ref: 'place:saltmere', type: 'place', name: 'Saltmere', description: 'A marsh village.' }],
  encounters: [],
  sessions: [{ number: 1, title: 'Lights', sections: { opening: { text: 'The group sees lights.' } } }]
} as unknown as StoryDraft
const record = { id: 'idea-1', createdAt: 1, updatedAt: 1, idea: { ...idea, id: 'idea-1' } }

const cases: Array<[string, Component, Record<string, unknown>]> = [
  ['WorkshopBlockEditor', WorkshopBlockEditor, { title: 'Plot' }],
  ['WorkshopCompleteness', WorkshopCompleteness, { idea, rulesets: [NEUTRAL_WORKSHOP] }],
  ['WorkshopDraftPanel', WorkshopDraftPanel, {}],
  ['WorkshopDraftPanel with a checked story', WorkshopDraftPanel, { checked: { draft, hints: 0 } }],
  ['WorkshopIdeaEditor', WorkshopIdeaEditor, { idea }],
  ['WorkshopIdeaList', WorkshopIdeaList, {}],
  ['WorkshopPromptPanel', WorkshopPromptPanel, { idea }],
  ['WorkshopRulesetPicker', WorkshopRulesetPicker, {}],
  ['WorkshopSettingField', WorkshopSettingField, { setting: { key: 'region', label: 'Region', kind: 'choice', options: [{ value: 'a', label: 'A' }], default: 'a' } }],
  ['WorkshopSnapshotPanel', WorkshopSnapshotPanel, { record }],
  ['WorkshopStoryViewer', WorkshopStoryViewer, {}],
  ['WorkshopStoryViewer with a story', WorkshopStoryViewer, { draft }]
]

describe('runtime components mount', () => {
  beforeEach(() => {
    errors.length = 0
    resetState()
  })

  for (const [name, component, props] of cases) {
    it(name, async () => {
      const wrapper = await mountContext(component, props)
      expect(errors).toEqual([])
      expect(wrapper.html()).not.toBe('')
      wrapper.unmount()
    })
  }

  it('an untouched new idea is not reported as changed', async () => {
    const wrapper = await mountContext(WorkshopIdeaEditor, { idea })
    await nextTick()
    await nextTick()
    const dirty = (wrapper.emitted('dirty') ?? []).map(args => args[0])
    expect(dirty.length).toBeGreaterThan(0)
    expect(dirty.every(value => value === false)).toBe(true)
    wrapper.unmount()
  })
})
