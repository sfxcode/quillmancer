<script setup lang="ts">
import type { Locale } from '@sfxcode/quillmancer-story-format'
import { de } from '../locales/de'
import { en } from '../locales/en'
import { PROVIDER_IDS } from '../utils/aiProvider'
import type { ProviderId } from '../utils/aiProvider'

// Settings of the optional AI provider in a collapsed section; with "None" nothing else changes in the workshop
const props = defineProps<{ locale: Locale }>()
const { settings, storyRunner, problem, reset } = useAiProvider()
const t = computed(() => props.locale === 'de' ? de : en)
// The base URL belongs to the selected provider; switching the provider never carries it over
const baseUrl = computed({
  get: () => settings.value.provider === 'none' ? '' : settings.value.baseUrls[settings.value.provider] ?? '',
  set: (value: string) => {
    if (settings.value.provider !== 'none') settings.value.baseUrls = { ...settings.value.baseUrls, [settings.value.provider]: value }
  }
})
const baseUrlError = computed(() => problem.value === 'baseUrl' ? t.value.problem.baseUrl : problem.value === 'baseUrlInsecure' ? t.value.problem.baseUrlInsecure : undefined)
const providers = computed(() => PROVIDER_IDS.map(value => ({ value, label: value === 'none' ? t.value.none : ({ ollama: 'Ollama', openrouter: 'OpenRouter', anthropic: 'Anthropic' } as Record<ProviderId, string>)[value] })))
</script>

<template>
  <details class="rounded-md border border-default p-3" data-testid="ai-provider">
    <summary class="cursor-pointer text-sm font-medium">
      {{ t.title }}
      <UBadge
        v-if="settings.provider !== 'none'"
        :label="storyRunner ? t.active : t.incomplete"
        :color="storyRunner ? 'success' : 'warning'"
        variant="subtle"
        class="ml-2"
      />
    </summary>
    <div class="mt-3 space-y-3">
      <p class="text-xs text-muted">
        {{ t.proofOfConcept }}
      </p>
      <div class="grid gap-3 sm:grid-cols-2">
        <UFormField :label="t.provider">
          <USelect v-model="settings.provider" :items="providers" class="w-full" />
        </UFormField>
        <template v-if="settings.provider !== 'none'">
          <UFormField :label="t.model" :error="problem === 'model' ? t.problem.model : undefined">
            <UInput v-model="settings.model" class="w-full" autocomplete="off" />
          </UFormField>
          <UFormField :label="t.baseUrl" :error="baseUrlError">
            <UInput v-model="baseUrl" class="w-full" autocomplete="off" />
          </UFormField>
          <UFormField v-if="settings.provider !== 'ollama'" :label="t.apiKey" :error="problem === 'apiKey' ? t.problem.apiKey : undefined">
            <UInput
              v-model="settings.apiKey"
              type="password"
              class="w-full"
              autocomplete="off"
            />
          </UFormField>
        </template>
      </div>
      <UAlert
        v-if="settings.provider === 'ollama'"
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        :description="t.ollamaHint"
      />
      <UAlert
        v-else-if="settings.provider !== 'none'"
        color="warning"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :description="t.keyWarning"
      />
      <UButton
        v-if="storyRunner"
        size="sm"
        color="neutral"
        variant="outline"
        icon="i-lucide-message-square-plus"
        :label="t.newConversation"
        @click="reset"
      />
    </div>
  </details>
</template>
