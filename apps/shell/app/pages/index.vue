<script setup lang="ts">
import type { StoryIdea } from '@sfxcode/rpg-ai-story-format'
import { blankIdea } from '@sfxcode/rpg-ai-workshop-ui/editor'
import type { IdeaRecord } from '@sfxcode/rpg-ai-workshop-ui/storage'

// The workshop: collect an idea, keep versions, build the prompt (the module's components)
const locale = useAppLocale()
const { rulesets } = useWorkshop()
const { save } = useIdeaMutations()
const chosen = ref<string[]>([...useAppConfig().shell.rulesetIds])
const editing = ref<{ id?: string, idea: StoryIdea, record?: IdeaRecord }>()
const tab = ref<'idea' | 'prompt' | 'snapshots'>('idea')

const demo = useAppConfig().shell.demoIdea

async function saveDemo() {
  if (!demo) return
  const idea = blankIdea(rulesets.value.filter(r => chosen.value.includes(r.id)), locale.value)
  Object.assign(idea, demo.patch)
  for (const block of demo.blocks) {
    const known = idea.blocks.find(b => b.key === block.key)
    if (known) Object.assign(known, block)
    else idea.blocks.push({ ...block })
  }
  await save.mutateAsync({ idea })
}

// The first visit of an application saves its demo idea; deleting it later does not bring it back (the button does)
onMounted(async () => {
  const flag = `rpg-ai-demo-seeded:${demo?.id}`
  if (!demo || localStorage.getItem(flag)) return
  localStorage.setItem(flag, '1')
  await saveDemo()
})

function create() {
  editing.value = { idea: blankIdea(rulesets.value.filter(r => chosen.value.includes(r.id)), locale.value) }
}
function open(record: IdeaRecord) {
  editing.value = { id: record.id, idea: record.idea, record }
}
async function store(idea: StoryIdea) {
  await save.mutateAsync({ idea, id: editing.value?.id })
  editing.value = undefined
}
function close() {
  editing.value = undefined
  tab.value = 'idea'
}
</script>

<template>
  <div class="space-y-6">
    <WorkshopRulesetPicker v-model="chosen" :locale="locale" />
    <template v-if="editing">
      <UTabs
        :items="[{ label: 'Idea', value: 'idea' }, { label: 'Prompt', value: 'prompt' }, ...(editing.record ? [{ label: 'Snapshots', value: 'snapshots' }] : [])]"
        :model-value="tab"
        :content="false"
        @update:model-value="tab = $event as typeof tab"
      />
      <WorkshopSnapshotPanel
        v-if="tab === 'snapshots' && editing.record"
        :record="editing.record"
        :locale="locale"
        @restored="(idea: StoryIdea) => { editing!.idea = idea; tab = 'idea' }"
      />
      <WorkshopPromptPanel
        v-else-if="tab === 'prompt'"
        :idea="editing.idea"
        :ruleset-ids="chosen"
        :locale="locale"
      />
      <WorkshopIdeaEditor
        v-else
        :idea="editing.idea"
        :ruleset-ids="chosen"
        :locale="locale"
        @save="store"
        @cancel="close"
      />
    </template>
    <template v-else>
      <UAlert
        icon="i-lucide-info"
        color="neutral"
        variant="subtle"
        title="Your ideas stay in this browser"
        description="The demo idea and everything you save are stored per user in this browser (IndexedDB). Nothing is stored on a server or shared centrally."
      />
      <div v-if="demo" class="flex justify-end">
        <UButton
          icon="i-lucide-rotate-ccw"
          color="neutral"
          variant="outline"
          size="sm"
          :loading="save.isLoading.value"
          @click="saveDemo"
        >
          Restore demo idea
        </UButton>
      </div>
      <WorkshopIdeaList
        :locale="locale"
        @create="create"
        @open="open"
      />
    </template>
  </div>
</template>
