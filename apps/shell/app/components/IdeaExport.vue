<script setup lang="ts">
import type { StoryIdea } from '@sfxcode/quillmancer-story-format'
import { buildPrompt, promptFileName } from '@sfxcode/quillmancer-workshop-ui/editor'
// One idea as the story input (JSON) and as the prompt for a chat AI (text)
const props = defineProps<{ idea: StoryIdea }>()
const locale = useAppLocale()
const { rulesets } = useWorkshop()
const toast = useToast()
const json = computed(() => JSON.stringify(props.idea, null, 2))
const prompt = computed(() => buildPrompt(props.idea, rulesets.value, { locale: locale.value }))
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
  <div class="grid gap-6 lg:grid-cols-2">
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
            @click="download(json, promptFileName(idea, 'json'), 'application/json')"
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
            @click="download(prompt, promptFileName(idea), 'text/markdown')"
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
