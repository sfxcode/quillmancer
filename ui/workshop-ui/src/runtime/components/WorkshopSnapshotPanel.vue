<script setup lang="ts">
import type { Locale, StoryIdea } from '@sfxcode/quillmancer-story-format'
import { computed, ref } from 'vue'
import { workshopText } from '../../locales'
import type { WorkshopTextKey } from '../../locales'
import type { IdeaSnapshot } from '../../snapshot'
import type { IdeaRecord } from '../../storage'
import { useSnapshots } from '../composables/useSnapshots'
// The snapshots (save points) of one saved idea: save the current state under a name, restore an earlier one (the
// current state is saved automatically first, so a restore can be undone), delete one after a confirmation.
// Unsaved changes of the editor are saved by the host first: while `dirty` is set, saving a snapshot is off.
const props = withDefaults(defineProps<{ record: IdeaRecord, dirty?: boolean, locale?: Locale }>(), { dirty: false, locale: 'en' })
const emit = defineEmits<{ restored: [idea: StoryIdea] }>()
const t = (key: WorkshopTextKey, params?: Record<string, string | number>) => workshopText(key, props.locale, params)
const { list, create, restore, remove } = useSnapshots(() => props.record.id)
const snapshots = computed(() => list.data.value ?? [])
const name = ref('')
const date = (time: number) => new Intl.DateTimeFormat(props.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(time)
function clearName() {
  name.value = ''
}
function save() {
  create.mutateAsync({ idea: props.record.idea, name: name.value }).then(clearName, () => {})
}
function restoreOne(snapshot: IdeaSnapshot) {
  restore.mutateAsync({ snapshot, current: props.record }).then(record => emit('restored', record.idea), () => {})
}
const pending = ref<IdeaSnapshot>()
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
    <h3 class="font-semibold">
      {{ t('snapshots.title') }}
    </h3>
    <p v-if="dirty" class="text-sm text-muted">
      {{ t('snapshots.saveFirst') }}
    </p>
    <form class="flex items-end gap-2" @submit.prevent="save">
      <UFormField :label="t('snapshots.name')" class="flex-1">
        <UInput
          v-model="name"
          :placeholder="t('snapshots.namePlaceholder')"
          :maxlength="80"
          class="w-full"
        />
      </UFormField>
      <UButton
        type="submit"
        icon="i-lucide-save"
        :label="t('snapshots.save')"
        :disabled="dirty"
        :loading="create.isLoading.value"
      />
    </form>
    <UAlert
      v-if="create.error.value || restore.error.value || remove.error.value"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="(create.error.value ?? restore.error.value ?? remove.error.value)?.message"
    />
    <p v-if="!snapshots.length" class="text-sm text-muted">
      {{ t('snapshots.empty') }}
    </p>
    <ul v-else class="space-y-2">
      <li v-for="snapshot in snapshots" :key="snapshot.id">
        <UCard :ui="{ body: 'p-3 sm:p-3' }">
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0">
              <span class="block truncate font-medium">{{ snapshot.name || t('snapshots.automatic') }}</span>
              <span class="block text-sm text-muted">
                {{ date(snapshot.createdAt) }} ·
                {{ t('snapshots.summary', { sessions: snapshot.summary.sessions, from: snapshot.summary.levelFrom, to: snapshot.summary.levelTo, blocks: snapshot.summary.blocks }) }}
              </span>
            </div>
            <div class="flex shrink-0 gap-1">
              <UButton
                icon="i-lucide-history"
                variant="ghost"
                color="neutral"
                :label="t('snapshots.restore')"
                :disabled="dirty"
                @click="restoreOne(snapshot)"
              />
              <UButton
                icon="i-lucide-trash-2"
                variant="ghost"
                color="error"
                :aria-label="t('snapshots.delete')"
                @click="pending = snapshot"
              />
            </div>
          </div>
        </UCard>
      </li>
    </ul>

    <UModal
      v-model:open="confirming"
      :title="t('snapshots.deleteTitle')"
      :description="t('snapshots.deleteHint', { name: pending?.name || t('snapshots.automatic') })"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            variant="ghost"
            color="neutral"
            :label="t('list.cancel')"
            @click="pending = undefined"
          />
          <UButton color="error" :label="t('snapshots.delete')" @click="confirmRemove" />
        </div>
      </template>
    </UModal>
  </section>
</template>
