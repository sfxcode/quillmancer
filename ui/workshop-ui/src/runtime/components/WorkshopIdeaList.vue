<script setup lang="ts">
import type { Locale, StoryDraft, StoryIdea } from '@sfxcode/quillmancer-story-format'
import { workshopExamples } from '@sfxcode/quillmancer-story-format'
import { computed, ref } from 'vue'
import { workshopText } from '../../locales'
import type { WorkshopTextKey } from '../../locales'
import type { IdeaRecord } from '../../storage'
import { useIdeaMutations, useIdeas } from '../composables/useIdeas'
import { useWorkshopDraft } from '../composables/useWorkshopDraft'
import { useWorkshop } from '../composables/useWorkshop'

// The saved ideas, newest change first: open one, create a new one, delete one after a confirmation
const props = withDefaults(defineProps<{ locale?: Locale }>(), { locale: 'en' })
// `draft` is sent when the story saved with an idea is opened; it is also kept for `WorkshopDraftPanel`, so the
// application only has to show that panel. `example` is sent with the chosen example of an installed system; the application makes a new idea from it
const emit = defineEmits<{ open: [record: IdeaRecord], create: [], draft: [record: IdeaRecord], example: [example: { id: string, title: string, idea: Partial<StoryIdea> }] }>()
const { rulesets } = useWorkshop()
const examples = computed(() => workshopExamples(rulesets.value, props.locale))
const { data: records, isLoading } = useIdeas()
const { remove } = useIdeaMutations()
const t = (key: WorkshopTextKey, params?: Record<string, string | number>) => workshopText(key, props.locale, params)
const date = (time: number) => new Intl.DateTimeFormat(props.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(time)

const shared = useWorkshopDraft()
function savedDraft(record: IdeaRecord) {
  return record.meta?.draft as StoryDraft | undefined
}
function openDraft(record: IdeaRecord) {
  const draft = savedDraft(record)
  if (!draft) return
  shared.value = { draft, hints: 0, ideaId: record.id }
  emit('draft', record)
}
const pending = ref<IdeaRecord>()
const confirming = computed({
  get: () => !!pending.value,
  set: (open: boolean) => {
    if (!open) pending.value = undefined
  }
})

function confirmRemove() {
  if (pending.value) remove.mutate(pending.value.id)
  pending.value = undefined
}
</script>

<template>
  <section class="space-y-4">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-xl font-semibold">
        {{ t('list.title') }}
      </h2>
      <div class="flex items-center gap-2">
        <UDropdownMenu
          v-if="examples.length"
          :items="examples.map(example => ({ label: example.title, onSelect: () => emit('example', example) }))"
        >
          <UButton
            icon="i-lucide-book-open"
            variant="soft"
            :label="t('list.fromExample')"
          />
        </UDropdownMenu>
        <UButton icon="i-lucide-plus" :label="t('list.new')" @click="emit('create')" />
      </div>
    </div>

    <p v-if="isLoading && !records" class="text-muted">
      {{ t('list.loading') }}
    </p>
    <UEmpty
      v-else-if="!records?.length"
      icon="i-lucide-scroll-text"
      :title="t('list.empty')"
      :description="t('list.emptyHint')"
      :actions="[{ label: t('list.new'), icon: 'i-lucide-plus', onClick: () => emit('create') }]"
    />
    <ul v-else class="space-y-2">
      <li v-for="record in records" :key="record.id">
        <UCard :ui="{ body: 'p-3 sm:p-4' }">
          <div class="flex items-center justify-between gap-3">
            <button type="button" class="min-w-0 flex-1 text-left" @click="emit('open', record)">
              <span class="block truncate font-medium">{{ record.idea.title || t('list.untitled') }}</span>
              <span class="block truncate text-sm text-muted">
                {{ t('list.summary', { sessions: record.idea.sessions, from: record.idea.levelFrom, to: record.idea.levelTo }) }}
                · {{ t('list.changed', { date: date(record.updatedAt) }) }}
              </span>
            </button>
            <WorkshopCompleteness
              class="hidden w-52 shrink-0 sm:block"
              :idea="record.idea"
              :rulesets="rulesets"
              :locale="locale"
            />
            <!-- Host data of the row, e.g. a status badge -->
            <slot name="row-meta" :record="record" />
            <UButton
              v-if="savedDraft(record)"
              icon="i-lucide-scroll-text"
              variant="soft"
              size="sm"
              :label="t('list.draft')"
              :aria-label="t('list.draftOpen')"
              @click="openDraft(record)"
            />
            <div class="flex shrink-0 gap-1">
              <UButton
                icon="i-lucide-pencil"
                variant="ghost"
                color="neutral"
                :aria-label="t('list.open')"
                @click="emit('open', record)"
              />
              <UButton
                icon="i-lucide-trash-2"
                variant="ghost"
                color="error"
                :aria-label="t('list.delete')"
                @click="pending = record"
              />
            </div>
          </div>
        </UCard>
      </li>
    </ul>

    <UModal
      v-model:open="confirming"
      :title="t('list.deleteTitle')"
      :description="t('list.deleteHint', { title: pending?.idea.title || t('list.untitled') })"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            variant="ghost"
            color="neutral"
            :label="t('list.cancel')"
            @click="pending = undefined"
          />
          <UButton color="error" :label="t('list.delete')" @click="confirmRemove" />
        </div>
      </template>
    </UModal>
  </section>
</template>
