<script setup lang="ts">
import { de } from '../locales/de'
import { en } from '../locales/en'

// The "New conversation" button with its short confirmation, for the places that talk to the AI
const locale = useAppLocale()
const t = computed(() => locale.value === 'de' ? de : en)
const { cleared, canClear, clear } = useConversationReset()
</script>

<template>
  <span class="inline-flex items-center gap-2">
    <UButton
      icon="i-lucide-message-square-plus"
      color="neutral"
      variant="outline"
      :label="t.newConversation"
      :disabled="!canClear"
      @click="clear"
    />
    <span
      v-if="cleared"
      role="status"
      aria-live="polite"
      class="text-sm text-success"
      data-testid="ai-cleared"
    >{{ t.conversationCleared }}</span>
  </span>
</template>
