<script setup lang="ts">
import { de } from '../locales/de'
import { en } from '../locales/en'
import { AI_ENV_NAMES, TEST_PROMPT, errorText, modelChoices, providerChoices } from '../utils/aiPage'
import type { AiProviderId } from '../utils/aiProvider'

// Provider and model of the optional AI. The keys live on the server; this page only picks among what the server offers.
const locale = useAppLocale()
const t = computed(() => locale.value === 'de' ? de : en)
const { checked, available, status, selection, select, storyRunner, reset } = useAiProvider()
const choices = computed(() => providerChoices(status.value, t.value))
const models = computed(() => modelChoices(status.value, selection.value?.provider))
const provider = computed({
  get: () => selection.value?.provider ?? 'off',
  set: (value: AiProviderId | 'off') => select(value)
})
const model = computed({
  get: () => selection.value?.model,
  set: (value: string | undefined) => selection.value && select(selection.value.provider, value)
})

const test = ref<{ state: 'idle' | 'running' | 'ok' | 'error', message: string }>({ state: 'idle', message: '' })
async function testConnection() {
  const runner = storyRunner.value
  if (!runner) return
  test.value = { state: 'running', message: '' }
  // The test turn must not stay in the story conversation: it is reset afterwards
  try {
    await runner(TEST_PROMPT)
    test.value = { state: 'ok', message: t.value.testOk }
  } catch (error) {
    test.value = { state: 'error', message: errorText(error, t.value) }
  } finally {
    reset()
  }
}
</script>

<template>
  <div class="space-y-6" data-testid="ai-page">
    <div>
      <h2 class="text-xl font-semibold">
        {{ t.title }}
      </h2>
      <p class="mt-1 text-sm text-muted">
        {{ t.intro }}
      </p>
    </div>
    <UAlert
      v-if="!checked"
      color="neutral"
      variant="subtle"
      icon="i-lucide-loader"
      :description="t.checking"
    />
    <UAlert
      v-else-if="!available"
      color="warning"
      variant="subtle"
      icon="i-lucide-server-off"
      :title="t.serverOff"
      :description="t.serverOffHint"
      data-testid="ai-unavailable"
    />
    <div v-if="checked && !available" class="space-y-1">
      <p class="text-sm font-medium">
        {{ t.envNames }}
      </p>
      <ul class="font-mono text-xs">
        <li v-for="name in AI_ENV_NAMES" :key="name">
          {{ name }}
        </li>
      </ul>
    </div>
    <template v-if="checked">
      <UAlert
        v-if="available"
        color="success"
        variant="subtle"
        icon="i-lucide-server"
        :title="t.serverOn"
      />
      <fieldset class="space-y-2" :disabled="!available">
        <legend class="text-sm font-medium">
          {{ t.provider }}
        </legend>
        <URadioGroup
          v-model="provider"
          :items="choices.map(c => ({ value: c.value, label: c.label, disabled: c.disabled || !available && c.value !== 'off', description: c.disabled && c.value !== 'off' ? t.notConfigured : undefined }))"
          :aria-label="t.provider"
        />
      </fieldset>
      <UFormField v-if="selection" :label="t.model">
        <USelect
          v-model="model"
          :items="models"
          class="w-full max-w-sm"
          :aria-label="t.model"
        />
      </UFormField>
      <div v-if="selection" class="flex flex-wrap items-center gap-3">
        <UButton
          icon="i-lucide-message-square-plus"
          color="neutral"
          variant="outline"
          :label="t.newConversation"
          @click="reset"
        />
        <UButton
          icon="i-lucide-plug-zap"
          variant="soft"
          :label="test.state === 'running' ? t.testing : t.testConnection"
          :loading="test.state === 'running'"
          @click="testConnection"
        />
        <span
          v-if="test.state === 'ok' || test.state === 'error'"
          role="status"
          class="text-sm"
          :class="test.state === 'ok' ? 'text-success' : 'text-error'"
          data-testid="ai-test-result"
        >{{ test.message }}</span>
      </div>
    </template>
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-key-round"
      :description="t.keysNote"
    />
  </div>
</template>
