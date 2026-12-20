<script setup lang="ts">
import type { Locale, WorkshopSetting } from '@sfxcode/quillmancer-story-format'
import { localized } from '@sfxcode/quillmancer-story-format'
import { computed } from 'vue'

// One setting of a system, by its kind: text, number, choice, several choices or yes/no
const props = withDefaults(defineProps<{ setting: WorkshopSetting, locale?: Locale, addLabel?: string, removeLabel?: string }>(), { locale: 'en', addLabel: 'Add', removeLabel: 'Remove' })
const model = defineModel<unknown>()

const items = computed(() => (props.setting.options ?? []).map(o => ({ value: o.value, label: localized(o.label, props.locale) })))
const asString = computed({
  get: () => (typeof model.value === 'string' ? model.value : ''),
  set: (v: string) => {
    model.value = v
  }
})
const asNumber = computed({
  get: () => (typeof model.value === 'number' ? model.value : undefined),
  set: (v: number | null | undefined) => {
    model.value = v ?? undefined
  }
})
const asList = computed({
  get: () => (Array.isArray(model.value) ? model.value as string[] : []),
  set: (v: string[]) => {
    model.value = v
  }
})
const rows = computed(() => (Array.isArray(model.value) ? model.value as Array<Record<string, unknown>> : []))
function setRow(index: number, key: string, value: unknown) {
  model.value = rows.value.map((row, i) => (i === index ? { ...row, [key]: value } : row))
}
const addRow = () => {
  model.value = [...rows.value, {}]
}
const removeRow = (index: number) => {
  model.value = rows.value.filter((_, i) => i !== index)
}
const asFlag = computed({
  get: () => model.value === true,
  set: (v: boolean) => {
    model.value = v
  }
})
</script>

<template>
  <UFormField :label="localized(setting.label, locale)" :hint="localized(setting.hint, locale)">
    <UInput v-if="setting.kind === 'text'" v-model="asString" class="w-full" />
    <UInputNumber
      v-else-if="setting.kind === 'number'"
      v-model="asNumber"
      :min="setting.min"
      :max="setting.max"
    />
    <USelect
      v-else-if="setting.kind === 'choice'"
      v-model="asString"
      :items="items"
      class="w-full"
    />
    <UCheckboxGroup
      v-else-if="setting.kind === 'multi'"
      v-model="asList"
      :items="items"
      :ui="{ fieldset: 'grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-4' }"
    />
    <div v-else-if="setting.kind === 'list'" class="space-y-2">
      <div v-for="(row, index) in rows" :key="index" class="flex flex-wrap items-end gap-2">
        <WorkshopSettingField
          v-for="field in setting.fields ?? []"
          :key="field.key"
          :setting="field"
          :locale="locale"
          :model-value="row[field.key]"
          @update:model-value="(v: unknown) => setRow(index, field.key, v)"
        />
        <UButton
          icon="i-lucide-trash-2"
          variant="ghost"
          color="error"
          size="sm"
          :aria-label="removeLabel"
          @click="removeRow(index)"
        />
      </div>
      <UButton
        icon="i-lucide-plus"
        variant="soft"
        size="sm"
        :label="addLabel"
        @click="addRow"
      />
    </div>
    <USwitch v-else v-model="asFlag" />
  </UFormField>
</template>
