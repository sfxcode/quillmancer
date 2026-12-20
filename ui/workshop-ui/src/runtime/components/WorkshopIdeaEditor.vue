<script setup lang="ts">
import type { Locale, StoryIdea, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { DETAIL_LEVELS, findingLine, LETHALITIES, localized, REWARD_LEVELS, workshopIdeaOptions } from '@sfxcode/quillmancer-story-format'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import {
  addCustomBlock, addWantedCreature, blockOutline, blockRows, finishIdea, removeBlock, removeWantedCreature, renameBlock, sameIdea,
  setBlockGmOnly, setBlockText, setSetting, settingsOf
} from '../../editor'
import { workshopText } from '../../locales'
import type { WorkshopTextKey } from '../../locales'
import { useWorkshop } from '../composables/useWorkshop'

// Edits one idea: the general settings, the building blocks of the chosen systems, the settings of each system.
// It works on a copy and hands the finished idea to `save`; the application stores it. The `block-editor` slot
// replaces the plain text field of a block (props: `text`, `update`, `row`).
const props = withDefaults(defineProps<{
  idea: StoryIdea
  // Ids of the systems the idea uses; default: all registered
  rulesetIds?: string[]
  locale?: Locale
}>(), { rulesetIds: undefined, locale: 'en' })
// `dirty` tells the host whether the draft differs from the saved idea (e.g. to hold back snapshots)
const emit = defineEmits<{ save: [idea: StoryIdea], cancel: [], dirty: [dirty: boolean] }>()

const { rulesets: registered } = useWorkshop()
const rulesets = computed<readonly WorkshopRuleset[]>(() => props.rulesetIds ? registered.value.filter(r => props.rulesetIds!.includes(r.id)) : registered.value)
const t = (key: WorkshopTextKey, params?: Record<string, string | number>) => workshopText(key, props.locale, params)

// structuredClone throws on Vue reactive proxies; a JSON round trip reads through them.
const cloneIdea = (idea: StoryIdea): StoryIdea => JSON.parse(JSON.stringify(idea))

const draft = ref<StoryIdea>(cloneIdea(props.idea))
watch(() => props.idea, (idea) => {
  draft.value = cloneIdea(idea)
})
const rows = computed(() => blockRows(draft.value, rulesets.value, props.locale))
const levels = computed(() => workshopIdeaOptions(rulesets.value).levels ?? [0, 50] as const)
const result = computed(() => finishIdea(draft.value, rulesets.value))
const hints = computed(() => result.value.findings.map(f => findingLine(f, props.locale)))
// The draft counts as changed when it differs from the idea as the editor first shows it. Controls may adjust a value
// while they mount (a number clamped into its range), which is not a change by the user, so the starting point is taken
// again once the editor has settled. A draft put in by `replace` is compared with that starting point, so it stays unsaved.
const start = ref<StoryIdea | undefined>(finishIdea(props.idea, rulesets.value).idea)
async function settle() {
  await nextTick()
  await nextTick()
  start.value = finishIdea(draft.value, rulesets.value).idea ?? start.value
}
onMounted(settle)
watch(() => props.idea, () => {
  start.value = finishIdea(props.idea, rulesets.value).idea
  settle()
})
const dirty = computed(() => !!result.value.idea && !!start.value && !sameIdea(result.value.idea, start.value))
watch(dirty, value => emit('dirty', value), { immediate: true })
// The host may change the draft (e.g. a rolled suggestion): `current` is the draft as it stands, `replace` puts another
// idea into it; either way the idea counts as unsaved until it is saved
// The block editors are remounted by `replace`, so they show the new texts
const replaced = ref(0)
defineExpose({
  current: (): StoryIdea => cloneIdea(draft.value),
  replace: (idea: StoryIdea) => {
    draft.value = cloneIdea(idea)
    replaced.value++
  }
})
// The shortcut menu next to the form: always in view, jumps to a part of the form or to one block
const uid = useId()
const anchor = (key: string) => `${uid}-${key}`
const outline = computed(() => blockOutline(rows.value))
function jump(key: string) {
  document.getElementById(anchor(key))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
// The menu follows the form: the entry of the part at the top of the window is marked, and the menu scrolls to keep it
// in view. Nothing is observed in a nested scroll container, so a capturing scroll listener on the window does it.
const active = ref('general')
const menu = ref<HTMLElement>()
const targets = computed(() => [
  'general', 'size',
  ...withSettings.value.map(ruleset => `system-${ruleset.id}`),
  ...outline.value.flatMap(group => [`group-${group.key}`, ...group.items.map(item => `block-${item.key}`)]),
  'custom',
  'creatures'
])
function follow() {
  // The last part whose top has passed the upper quarter of the window, so a part reached by a jump counts as the current one
  const line = window.innerHeight * 0.25
  let current = targets.value[0]!
  for (const key of targets.value) {
    const element = document.getElementById(anchor(key))
    if (element && element.getBoundingClientRect().top <= line) current = key
  }
  active.value = current
  const entry = menu.value?.querySelector<HTMLElement>(`[data-jump="${CSS.escape(current)}"]`)
  const box = menu.value
  if (!entry || !box) return
  const top = entry.offsetTop
  if (top < box.scrollTop) box.scrollTop = top - 8
  else if (top + entry.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + entry.offsetHeight - box.clientHeight + 8
}
let frame = 0
const onScroll = () => {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(follow)
}
onMounted(() => {
  window.addEventListener('scroll', onScroll, { capture: true, passive: true })
  follow()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll, { capture: true })
  cancelAnimationFrame(frame)
})

// The same targets as a dropdown for small windows, where the side menu does not fit. A menu gives the focus back to its
// button when it closes, which would scroll the page back, so the jump waits until it is closed.
// A part picked in the completeness overview: title and premise are in the general part, the rest are blocks
const jumpToPart = (key: string) => jump(key === 'title' || key === 'premise' ? 'general' : `block-${key}`)
const jumpLater = (key: string) => setTimeout(() => jump(key), 200)
const jumpItems = computed(() => [
  [
    { label: t('editor.navGeneral'), onSelect: () => jumpLater('general') },
    { label: `${t('editor.size')} · ${t('editor.style')}`, onSelect: () => jumpLater('size') },
    ...withSettings.value.map(ruleset => ({ label: localized(ruleset.label, props.locale), onSelect: () => jumpLater(`system-${ruleset.id}`) }))
  ],
  ...outline.value.filter(group => group.items.length).map(group => [
    ...(group.title ? [{ label: group.title, type: 'label' as const }] : []),
    ...group.items.map(item => ({
      label: item.title,
      icon: item.filled ? 'i-lucide-circle-check' : 'i-lucide-circle',
      onSelect: () => jumpLater(`block-${item.key}`)
    }))
  ]),
  [
    { label: t('editor.customBlocks'), onSelect: () => jumpLater('custom') },
    { label: t('editor.creatures'), onSelect: () => jumpLater('creatures') }
  ]
])
const withSettings = computed(() => rulesets.value.filter(r => r.settings?.length))
const options = (keys: readonly string[], prefix: 'detail' | 'lethality' | 'reward') => keys.map(value => ({ value, label: t(`${prefix}.${value}` as WorkshopTextKey) }))

function save() {
  if (result.value.idea) emit('save', result.value.idea)
}
</script>

<template>
  <div class="gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_13rem]">
    <div class="min-w-0">
      <div class="sticky top-0 z-10 -mx-1 mb-4 bg-default/90 px-1 py-2 backdrop-blur lg:hidden">
        <UDropdownMenu :items="jumpItems" :content="{ align: 'start' }">
          <UButton
            icon="i-lucide-list"
            trailing-icon="i-lucide-chevron-down"
            color="neutral"
            variant="subtle"
            :label="t('editor.nav')"
          />
        </UDropdownMenu>
      </div>
      <WorkshopCompleteness
        class="mb-6"
        :idea="result.idea ?? draft"
        :rulesets="rulesets"
        :locale="locale"
        expandable
        @select="jumpToPart"
      />
      <form class="space-y-8" @submit.prevent="save">
        <section :id="anchor('general')" class="scroll-mt-4 space-y-4">
          <UFormField :label="t('editor.title')" class="border-l-2 border-primary/60 pl-3">
            <UInput v-model="draft.title" class="w-full" />
          </UFormField>
          <UFormField
            :label="t('editor.premise')"
            :hint="t('editor.premiseHint')"
            class="border-l-2 border-primary/60 pl-3"
          >
            <UTextarea
              v-model="draft.premise"
              :rows="3"
              autoresize
              class="w-full"
            />
          </UFormField>
          <UFormField :label="t('editor.tone')" :hint="t('editor.toneHint')">
            <UInputTags v-model="draft.tone" class="w-full" />
          </UFormField>
          <UFormField :label="t('editor.setting')" :hint="t('editor.settingHint')">
            <UInput v-model="draft.setting" class="w-full" />
          </UFormField>
        </section>

        <section :id="anchor('size')" class="scroll-mt-4 space-y-4">
          <h3 class="font-semibold">
            {{ t('editor.size') }}
          </h3>
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <UFormField :label="t('editor.levelFrom')">
              <UInputNumber v-model="draft.levelFrom" :min="levels[0]" :max="levels[1]" />
            </UFormField>
            <UFormField :label="t('editor.levelTo')">
              <UInputNumber v-model="draft.levelTo" :min="levels[0]" :max="levels[1]" />
            </UFormField>
            <UFormField :label="t('editor.groupSize')">
              <UInputNumber v-model="draft.groupSize" :min="1" :max="20" />
            </UFormField>
            <UFormField :label="t('editor.sessions')">
              <UInputNumber v-model="draft.sessions" :min="1" :max="50" />
            </UFormField>
            <UFormField :label="t('editor.hoursFrom')">
              <UInputNumber v-model="draft.hoursFrom" :min="1" :max="24" />
            </UFormField>
            <UFormField :label="t('editor.hoursTo')">
              <UInputNumber v-model="draft.hoursTo" :min="1" :max="24" />
            </UFormField>
          </div>
        </section>

        <section :id="anchor('style')" class="scroll-mt-4 space-y-4">
          <h3 class="font-semibold">
            {{ t('editor.style') }}
          </h3>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <UFormField :label="t('editor.detail')">
              <USelect v-model="draft.detail" :items="options(DETAIL_LEVELS, 'detail')" class="w-full" />
            </UFormField>
            <UFormField :label="t('editor.lethality')">
              <USelect v-model="draft.lethality" :items="options(LETHALITIES, 'lethality')" class="w-full" />
            </UFormField>
            <UFormField :label="t('editor.reward')">
              <USelect v-model="draft.reward" :items="options(REWARD_LEVELS, 'reward')" class="w-full" />
            </UFormField>
          </div>
        </section>

        <section
          v-for="ruleset in withSettings"
          :id="anchor(`system-${ruleset.id}`)"
          :key="ruleset.id"
          class="scroll-mt-4 space-y-4"
          :class="ruleset.application ? '' : 'rounded-lg border border-primary/40 border-l-4 border-l-primary bg-primary/5 p-4'"
          :data-system="ruleset.application ? undefined : ruleset.id"
        >
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="font-semibold">
              {{ t('editor.system', { system: localized(ruleset.label, locale) }) }}
            </h3>
            <UBadge
              v-if="!ruleset.application"
              icon="i-lucide-dices"
              :label="t('editor.systemBadge')"
              variant="subtle"
              size="sm"
            />
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <WorkshopSettingField
              v-for="setting in ruleset.settings"
              :key="setting.key"
              :class="{ 'sm:col-span-2': setting.kind === 'multi' || setting.kind === 'list' }"
              :setting="setting"
              :locale="locale"
              :add-label="t('setting.addRow')"
              :remove-label="t('setting.removeRow')"
              :model-value="settingsOf(draft, ruleset)[setting.key]"
              @update:model-value="(v: unknown) => setSetting(draft, ruleset, setting.key, v)"
            />
          </div>
        </section>

        <section v-if="rows.catalogue.length" class="space-y-4">
          <h3 class="font-semibold">
            {{ t('editor.blocks') }}
          </h3>
          <div
            v-for="group in rows.groups"
            :id="anchor(`group-${group.key}`)"
            :key="group.key"
            class="scroll-mt-4 space-y-4"
          >
            <div v-if="group.title">
              <h4 class="font-medium">
                {{ group.title }}
              </h4>
              <p v-if="group.hint" class="text-sm text-muted">
                {{ group.hint }}
              </p>
            </div>
            <WorkshopBlockEditor
              v-for="row in group.rows"
              :id="anchor(`block-${row.key}`)"
              :key="`${row.key}-${replaced}`"
              class="scroll-mt-4"
              :title="row.title"
              :hint="row.hint"
              :tag="row.tag"
              :tier="row.tier"
              :placeholder="row.placeholder"
              :template="row.template"
              :template-label="t('editor.insertTemplate')"
              :gm-only="row.gmOnly"
              :gm-only-label="t('editor.gmOnly')"
              :model-value="row.text"
              @update:model-value="(v: string) => setBlockText(draft, row.key, v, row.title, row.gmOnly)"
              @update:gm-only="(v: boolean) => setBlockGmOnly(draft, row.key, v)"
            >
              <template #editor="{ modelValue, update }">
                <slot
                  name="block-editor"
                  :text="modelValue"
                  :update="update"
                  :row="row"
                >
                  <UTextarea
                    :model-value="modelValue"
                    :placeholder="row.placeholder"
                    :rows="4"
                    autoresize
                    class="w-full"
                    @update:model-value="update"
                  />
                </slot>
              </template>
            </WorkshopBlockEditor>
          </div>
        </section>
        <section :id="anchor('custom')" class="scroll-mt-4 space-y-4">
          <h3 class="font-semibold">
            {{ t('editor.customBlocks') }}
          </h3>
          <WorkshopBlockEditor
            v-for="row in rows.custom"
            :id="anchor(`block-${row.key}`)"
            :key="row.key"
            class="scroll-mt-4"
            custom
            :title="row.title"
            :gm-only="row.gmOnly"
            :gm-only-label="t('editor.gmOnly')"
            :title-label="t('editor.blockTitle')"
            :remove-label="t('editor.removeBlock')"
            :model-value="row.text"
            @update:model-value="(v: string) => setBlockText(draft, row.key, v, row.title, row.gmOnly)"
            @update:gm-only="(v: boolean) => setBlockGmOnly(draft, row.key, v)"
            @rename="(title: string) => renameBlock(draft, row.key, title)"
            @remove="removeBlock(draft, row.key)"
          >
            <template #editor="{ modelValue, update }">
              <slot
                name="block-editor"
                :text="modelValue"
                :update="update"
                :row="row"
              >
                <UTextarea
                  :model-value="modelValue"
                  :rows="4"
                  autoresize
                  class="w-full"
                  @update:model-value="update"
                />
              </slot>
            </template>
          </WorkshopBlockEditor>
          <UButton
            icon="i-lucide-plus"
            variant="soft"
            color="neutral"
            :label="t('editor.addBlock')"
            @click="addCustomBlock(draft)"
          />
        </section>

        <section :id="anchor('creatures')" class="scroll-mt-4 space-y-4">
          <h3 class="font-semibold">
            {{ t('editor.creatures') }}
          </h3>
          <p class="text-sm text-muted">
            {{ t('editor.creaturesHint') }}
          </p>
          <div v-for="(creature, index) in draft.wantedCreatures" :key="index" class="grid grid-cols-[1fr_1fr_6rem_auto] items-end gap-2">
            <UFormField :label="t('editor.creatureName')">
              <UInput v-model="creature.name" class="w-full" />
            </UFormField>
            <UFormField :label="t('editor.creatureRole')">
              <UInput v-model="creature.role" class="w-full" />
            </UFormField>
            <UFormField :label="t('editor.creatureCount')">
              <UInputNumber v-model="creature.count" :min="1" :max="99" />
            </UFormField>
            <UButton
              icon="i-lucide-trash-2"
              variant="ghost"
              color="error"
              :aria-label="t('editor.removeCreature')"
              @click="removeWantedCreature(draft, index)"
            />
          </div>
          <UButton
            icon="i-lucide-plus"
            variant="soft"
            color="neutral"
            :label="t('editor.addCreature')"
            @click="addWantedCreature(draft)"
          />
        </section>

        <section>
          <UFormField :label="t('editor.fixedNames')" :hint="t('editor.fixedNamesHint')">
            <UInputTags v-model="draft.fixedNames" class="w-full" />
          </UFormField>
        </section>

        <UAlert
          v-if="hints.length"
          color="warning"
          variant="subtle"
          icon="i-lucide-info"
          :title="t('editor.hints')"
        >
          <template #description>
            <ul class="list-disc pl-5">
              <li v-for="hint in hints" :key="hint">
                {{ hint }}
              </li>
            </ul>
          </template>
        </UAlert>

        <div class="flex items-center justify-between gap-3">
          <UButton
            variant="ghost"
            color="neutral"
            :label="t('editor.cancel')"
            @click="emit('cancel')"
          />
          <div class="flex items-center gap-3">
            <UBadge
              v-if="dirty"
              color="warning"
              variant="subtle"
              :label="t('editor.unsaved')"
            />
            <UButton type="submit" icon="i-lucide-save" :label="t('editor.save')" />
          </div>
        </div>
      </form>
    </div>
    <nav class="hidden lg:block" :aria-label="t('editor.nav')">
      <div ref="menu" class="sticky top-4 max-h-[calc(100vh-6rem)] space-y-3 overflow-y-auto pr-1 text-sm">
        <p class="font-semibold">
          {{ t('editor.nav') }}
        </p>
        <ul class="space-y-1">
          <li>
            <button
              type="button"
              class="text-left hover:underline"
              :data-jump="'general'"
              :class="{ 'font-semibold text-primary': active === 'general' }"
              @click="jump('general')"
            >
              {{ t('editor.navGeneral') }}
            </button>
          </li>
          <li>
            <button
              type="button"
              class="text-left hover:underline"
              :data-jump="'size'"
              :class="{ 'font-semibold text-primary': active === 'size' }"
              @click="jump('size')"
            >
              {{ t('editor.size') }} · {{ t('editor.style') }}
            </button>
          </li>
          <li v-for="ruleset in withSettings" :key="ruleset.id">
            <button
              type="button"
              class="text-left hover:underline"
              :data-jump="`system-${ruleset.id}`"
              :class="{ 'font-semibold text-primary': active === `system-${ruleset.id}` }"
              @click="jump(`system-${ruleset.id}`)"
            >
              <UIcon v-if="!ruleset.application" name="i-lucide-dices" class="mr-1 size-3.5 align-text-bottom" />{{ localized(ruleset.label, locale) }}
            </button>
          </li>
        </ul>
        <div v-for="group in outline" :key="group.key" class="space-y-1">
          <button
            v-if="group.title"
            type="button"
            class="text-left font-medium hover:underline"
            :data-jump="`group-${group.key}`"
            :class="{ 'font-semibold text-primary': active === `group-${group.key}` }"
            @click="jump(`group-${group.key}`)"
          >
            {{ group.title }}
          </button>
          <ul class="space-y-0.5">
            <li v-for="item in group.items" :key="item.key">
              <button
                type="button"
                class="flex w-full items-center gap-1.5 text-left hover:underline"
                :data-jump="`block-${item.key}`"
                :class="{ 'font-semibold text-primary': active === `block-${item.key}` }"
                @click="jump(`block-${item.key}`)"
              >
                <UIcon :name="item.filled ? 'i-lucide-circle-check' : 'i-lucide-circle'" :class="item.filled ? 'text-primary' : 'text-muted'" class="size-3.5 shrink-0" />
                <span class="truncate" :class="{ 'font-medium': item.tier === 'minimum' }">{{ item.title }}</span>
              </button>
            </li>
          </ul>
        </div>
        <ul class="space-y-1">
          <li>
            <button
              type="button"
              class="text-left hover:underline"
              :data-jump="'custom'"
              :class="{ 'font-semibold text-primary': active === 'custom' }"
              @click="jump('custom')"
            >
              {{ t('editor.customBlocks') }}
            </button>
          </li>
          <li>
            <button
              type="button"
              class="text-left hover:underline"
              :data-jump="'creatures'"
              :class="{ 'font-semibold text-primary': active === 'creatures' }"
              @click="jump('creatures')"
            >
              {{ t('editor.creatures') }}
            </button>
          </li>
        </ul>
      </div>
    </nav>
  </div>
</template>
