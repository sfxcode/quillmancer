<script setup lang="ts">
import { localized } from '@sfxcode/quillmancer-story-format'
import type { Locale } from '@sfxcode/quillmancer-story-format'
import { computed } from 'vue'
import { useWorkshop } from '../composables/useWorkshop'

// The rulesets the idea uses, by id (v-model); the choice is the application's list of registered rulesets
const selected = defineModel<string[]>({ default: () => [] })
const props = withDefaults(defineProps<{ locale?: Locale }>(), { locale: 'en' })
const { rulesets } = useWorkshop()
const items = computed(() => rulesets.value.map(r => ({ value: r.id, label: localized(r.label, props.locale) })))
</script>

<template>
  <UCheckboxGroup v-model="selected" :items="items" />
</template>
