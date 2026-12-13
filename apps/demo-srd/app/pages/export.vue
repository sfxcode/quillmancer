<script setup lang="ts">
import { buildPrompt, promptFileName } from '@sfxcode/rpg-ai-workshop-ui/editor'
import type { IdeaRecord } from '@sfxcode/rpg-ai-workshop-ui/storage'

// A saved idea as the story draft input (JSON) and as the prompt for a chat AI (text)
const locale = useAppLocale()
const { rulesets } = useWorkshop()
const { data: records } = useIdeas()
const toast = useToast()
const selected = ref<string>()
const record = computed<IdeaRecord | undefined>(() => (records.value ?? []).find(r => r.id === selected.value) ?? records.value?.[0])
const json = computed(() => record.value ? JSON.stringify(record.value.idea, null, 2) : '')
const prompt = computed(() => record.value ? buildPrompt(record.value.idea, rulesets.value, { locale: locale.value }) : '')

async function copy(text: string, title: string) {
  await navigator.clipboard.writeText(text)
  toast.add({ title, color: 'success', icon: 'i-lucide-check' })
}
function download(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="space-y-4">
    <p v-if="!records?.length" class="text-sm text-muted">
      No saved idea yet. Create one in the workshop first.
    </p>
    <template v-else>
      <USelect
        :model-value="record?.id"
        :items="records.map(r => ({ label: r.idea.title || 'Untitled idea', value: r.id }))"
        class="w-80"
        @update:model-value="selected = $event as string"
      />
      <div v-if="record" class="grid gap-6 lg:grid-cols-2">
        <section class="space-y-2">
          <div class="flex items-center justify-between">
            <h2 class="font-semibold">
              Story idea (JSON)
            </h2>
            <div class="flex gap-2">
              <UButton
                size="xs"
                variant="outline"
                label="Copy"
                @click="copy(json, 'JSON copied')"
              />
              <UButton
                size="xs"
                variant="outline"
                label="Download"
                @click="download(json, promptFileName(record.idea, 'json'), 'application/json')"
              />
            </div>
          </div>
          <UTextarea
            :model-value="json"
            readonly
            :rows="24"
            class="w-full font-mono"
          />
        </section>
        <section class="space-y-2">
          <div class="flex items-center justify-between">
            <h2 class="font-semibold">
              Prompt for a chat AI
            </h2>
            <div class="flex gap-2">
              <UButton
                size="xs"
                variant="outline"
                label="Copy"
                @click="copy(prompt, 'Prompt copied')"
              />
              <UButton
                size="xs"
                variant="outline"
                label="Download"
                @click="download(prompt, promptFileName(record.idea), 'text/markdown')"
              />
            </div>
          </div>
          <UTextarea
            :model-value="prompt"
            readonly
            :rows="24"
            class="w-full font-mono"
          />
        </section>
      </div>
    </template>
  </div>
</template>
