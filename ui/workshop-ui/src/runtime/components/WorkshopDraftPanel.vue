<script setup lang="ts">
import type { Locale } from '@sfxcode/quillmancer-story-format'
import { useIdeaMutations, useIdeas, useToast, useWorkshopDraft } from '#imports'
import type { WorkshopCheckedDraft } from '../composables/useWorkshopDraft'
import { computed } from 'vue'
import { workshopText } from '../../locales'
import type { WorkshopTextKey } from '../../locales'
// The story that passed the check: what it holds, save it with its idea, copy or download it. It reads the story
// `WorkshopPromptPanel` leaves behind, so it can live on any page of an application; the `actions` slot takes the
// application's own buttons (a link back, a next step), the `empty` slot replaces the text shown without a story.
// `checked` shows another story than the last one checked (e.g. the one saved with an idea).
const props = withDefaults(defineProps<{ locale?: Locale, checked?: WorkshopCheckedDraft }>(), { locale: 'en', checked: undefined })
const emit = defineEmits<{ saved: [ideaId: string] }>()
const shared = useWorkshopDraft()
const checked = computed(() => props.checked ?? shared.value)
const { data: records } = useIdeas()
const { save } = useIdeaMutations()
const toast = useToast()
const t = (key: WorkshopTextKey, params?: Record<string, string | number>) => workshopText(key, props.locale, params)
const draft = computed(() => checked.value?.draft)
const record = computed(() => (records.value ?? []).find(r => r.id === checked.value?.ideaId))
const json = computed(() => draft.value ? JSON.stringify(draft.value, null, 2) : '')
const name = computed(() => String(draft.value?.campaign?.name ?? 'Story'))
const fileName = computed(() => `${name.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'story'}.json`)
const saved = computed(() => !!record.value?.meta?.draft && JSON.stringify(record.value.meta.draft) === JSON.stringify(draft.value))
const byType = computed(() => {
  const counts = new Map<string, number>()
  for (const entry of draft.value?.entries ?? []) counts.set(String(entry.type), (counts.get(String(entry.type)) ?? 0) + 1)
  return [...counts].sort(([a], [b]) => a.localeCompare(b))
})
async function store() {
  if (!record.value || !draft.value) return
  await save.mutateAsync({ idea: record.value.idea, id: record.value.id, meta: { ...record.value.meta, draft: draft.value } })
  toast.add({ title: t('draft.savedToast'), color: 'success', icon: 'i-lucide-check' })
  emit('saved', record.value.id)
}
async function copy() {
  await navigator.clipboard.writeText(json.value)
  toast.add({ title: t('draft.copied'), color: 'success', icon: 'i-lucide-check' })
}
function download() {
  const url = URL.createObjectURL(new Blob([json.value], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: fileName.value }).click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <section class="space-y-6">
    <slot v-if="!draft" name="empty">
      <UAlert
        icon="i-lucide-info"
        color="neutral"
        variant="subtle"
        :title="t('draft.empty')"
        :description="t('draft.emptyHint')"
      />
    </slot>
    <template v-else>
      <UAlert
        color="success"
        variant="subtle"
        icon="i-lucide-circle-check"
        :title="t('draft.valid', { name })"
        :description="t('draft.counts', { entries: draft.entries.length, encounters: draft.encounters.length, sessions: draft.sessions.length }) + (checked?.hints ? `, ${t('draft.hints', { count: checked.hints })}` : '')"
      />
      <div class="flex flex-wrap gap-2">
        <UButton
          icon="i-lucide-save"
          :disabled="!record || saved"
          :loading="save.isLoading.value"
          :label="saved ? t('draft.saved') : t('draft.save')"
          @click="store"
        />
        <UButton
          icon="i-lucide-download"
          variant="soft"
          :label="t('draft.download')"
          @click="download"
        />
        <UButton
          icon="i-lucide-copy"
          variant="soft"
          color="neutral"
          :label="t('draft.copy')"
          @click="copy"
        />
        <slot name="actions" />
      </div>
      <p v-if="!record" class="text-sm text-muted">
        {{ t('draft.noIdea') }}
      </p>
      <div class="grid gap-6 lg:grid-cols-2">
        <section class="space-y-2">
          <h2 class="font-semibold">
            {{ t('draft.entries') }}
          </h2>
          <ul class="space-y-1 text-sm">
            <li v-for="[type, count] in byType" :key="type" class="flex justify-between border-b border-default py-1">
              <span>{{ type }}</span><span class="text-muted">{{ count }}</span>
            </li>
          </ul>
        </section>
        <section class="space-y-4">
          <div class="space-y-2">
            <h2 class="font-semibold">
              {{ t('draft.sessions') }}
            </h2>
            <ul class="space-y-1 text-sm">
              <li v-for="s in draft.sessions" :key="s.number">
                {{ s.number }}. {{ s.title }}
              </li>
            </ul>
          </div>
          <div class="space-y-2">
            <h2 class="font-semibold">
              {{ t('draft.encounters') }}
            </h2>
            <ul class="space-y-1 text-sm">
              <li v-for="e in draft.encounters" :key="e.ref">
                {{ e.name }} <span class="text-muted">({{ e.difficulty }})</span>
              </li>
            </ul>
          </div>
        </section>
      </div>
      <UTextarea
        :model-value="json"
        readonly
        :rows="16"
        class="w-full font-mono text-xs"
      />
    </template>
  </section>
</template>
