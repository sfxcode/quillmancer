<script setup lang="ts">
// One building block: a title with a hint and a text field. The `editor` slot replaces the plain textarea, e.g. by a
// rich-text editor; it gets the text and an `update` function.
withDefaults(defineProps<{
  title: string
  hint?: string
  gmOnly?: boolean
  gmOnlyLabel?: string
  // A block of the user's own: its title is editable and it can be removed
  custom?: boolean
  titleLabel?: string
  removeLabel?: string
  // Shown in the empty plain field
  placeholder?: string
  // A short label next to the title
  tag?: string
  // The block's default text; with it, a button puts it into the field
  template?: string
  templateLabel?: string
  // Core (`minimum`) and recommended (`medium`) blocks get a thin accent bar; nothing is required to save
  tier?: 'minimum' | 'medium'
}>(), { hint: '', gmOnly: false, gmOnlyLabel: 'GM only', custom: false, titleLabel: 'Block title', removeLabel: 'Remove', placeholder: '', tag: '', template: '', templateLabel: 'Insert template' })

const text = defineModel<string>({ default: '' })
const emit = defineEmits<{ 'rename': [title: string], 'remove': [], 'update:gmOnly': [value: boolean] }>()
</script>

<template>
  <UFormField
    :label="custom ? undefined : (tag ? `${title} (${tag})` : title)"
    :hint="custom ? undefined : hint"
    class="border-l-2 pl-3"
    :class="tier === 'minimum' ? 'border-primary/60' : tier === 'medium' ? 'border-primary/25' : 'border-transparent'"
  >
    <template v-if="custom" #label>
      <UInput
        :model-value="title"
        :placeholder="titleLabel"
        :aria-label="titleLabel"
        size="sm"
        @update:model-value="(v: string) => emit('rename', v)"
      />
    </template>
    <div class="space-y-2">
      <slot name="editor" :model-value="text" :update="(v: string) => (text = v)">
        <UTextarea
          v-model="text"
          :placeholder="placeholder"
          :rows="4"
          autoresize
          class="w-full"
        />
      </slot>
      <div class="flex items-center justify-between gap-2">
        <USwitch
          :model-value="gmOnly"
          :label="gmOnlyLabel"
          size="sm"
          @update:model-value="(v: boolean) => emit('update:gmOnly', v)"
        />
        <UButton
          v-if="template && text !== template"
          icon="i-lucide-file-text"
          variant="ghost"
          size="sm"
          :label="templateLabel"
          @click="text = template"
        />
        <UButton
          v-if="custom"
          icon="i-lucide-trash-2"
          variant="ghost"
          color="error"
          size="sm"
          :label="removeLabel"
          @click="emit('remove')"
        />
      </div>
    </div>
  </UFormField>
</template>
