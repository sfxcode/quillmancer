<script setup lang="ts">
import type { Locale, StoryIdea } from '@sfxcode/quillmancer-story-format'
import { blankIdea } from '@sfxcode/quillmancer-workshop-ui/editor'
import type { IdeaRecord } from '@sfxcode/quillmancer-workshop-ui/storage'

const { rulesets } = useWorkshop()
const { save } = useIdeaMutations()
const locale = ref<Locale>('en')
const chosen = ref<string[]>(['neutral'])
const editing = ref<{ id?: string, idea: StoryIdea, record?: IdeaRecord }>()
const tab = ref<'idea' | 'prompt' | 'snapshots'>('idea')
// What the editor reports through `dirty`; shown so the browser test can read it
const dirty = ref(false)
// A small story for the story viewer, so the browser test can check that Markdown texts render
const sample = {
  entries: [{ ref: 'place:kestrel', type: 'place', name: 'Kestrel Waystation', description: 'A **windy** waystation.\n\n- one lantern\n- one door' }],
  encounters: [],
  sessions: []
} as never

function create() {
  dirty.value = false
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
  dirty.value = false
  editing.value = undefined
  tab.value = 'idea'
}
</script>

<template>
  <UApp>
    <UContainer class="space-y-6 py-8">
      <div class="flex items-center justify-between gap-4">
        <h1 class="text-2xl font-semibold">
          Quillmancer workshop playground
        </h1>
        <USelect v-model="locale" :items="['en', 'de']" class="w-24" />
      </div>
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
          @dirty="dirty = $event"
        />
        <p v-if="tab === 'idea'" data-testid="dirty" class="text-sm text-muted">
          {{ dirty ? 'unsaved changes' : 'no changes' }}
        </p>
      </template>
      <WorkshopIdeaList
        v-else
        :locale="locale"
        @create="create"
        @open="open"
      />
      <WorkshopStoryViewer v-if="!editing" :draft="sample" />
    </UContainer>
  </UApp>
</template>
