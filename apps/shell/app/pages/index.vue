<script setup lang="ts">
import type { StoryDraft, StoryIdea } from '@sfxcode/quillmancer-story-format'
import { blankIdea } from '@sfxcode/quillmancer-workshop-ui/editor'
import type { IdeaRecord } from '@sfxcode/quillmancer-workshop-ui/storage'
import { de } from '../locales/de'
import { en } from '../locales/en'
import { chipText } from '../utils/aiPage'
import { commitIdeaOnLeave } from '../utils/ideaTabs'

// The workshop: collect an idea, keep versions, build the prompt (the module's components)
const locale = useAppLocale()
const { rulesets } = useWorkshop()
const { save } = useIdeaMutations()
const chosen = ref<string[]>([...useAppConfig().shell.rulesetIds])
const { editing, tab, close } = useWorkshopView()
const { data: records } = useIdeas()
const shared = useWorkshopDraft()
const { selection, storyRunner, reviseRunner, reset: resetConversations } = useAiProvider()
const chip = computed(() => chipText(selection.value, locale.value === 'de' ? de : en))
// A new or another idea starts new conversations (open, create and save replace the editing object)
watch(() => editing.value, resetConversations)
// Leaving the Idea tab keeps its unsaved edits, so the other tabs show them and the editor shows them again
const editor = ref<{ current: () => StoryIdea } | null>(null)
watch(tab, (to, from) => commitIdeaOnLeave(editing.value, editor.value, from, to), { flush: 'sync' })
// The checked story of the open idea: the one just checked, else the one saved with the idea
const ideaDraft = computed(() => {
  const id = editing.value?.id
  if (shared.value && shared.value.ideaId === id) return shared.value
  const saved = records.value?.find(r => r.id === id)?.meta?.draft as StoryDraft | undefined
  return saved ? { draft: saved, hints: 0, ideaId: id } : undefined
})
const tabs = computed(() => [
  { label: 'Idea', value: 'idea' },
  { label: 'Prompt', value: 'prompt' },
  ...(ideaDraft.value ? [{ label: 'Draft', value: 'draft' }, { label: 'Story', value: 'story' }] : []),
  { label: 'Export', value: 'export' },
  ...(editing.value?.record ? [{ label: 'Snapshots', value: 'snapshots' }] : [])
])

const shell = useAppConfig().shell
const demos = [shell.demoIdea, ...shell.demoIdeas].filter(d => !!d)
async function saveDemo(demo: (typeof demos)[number]) {
  const idea = blankIdea(rulesets.value.filter(r => chosen.value.includes(r.id)), locale.value)
  Object.assign(idea, demo.patch)
  for (const block of demo.blocks) {
    const known = idea.blocks.find(b => b.key === block.key)
    if (known) Object.assign(known, block)
    else idea.blocks.push({ ...block })
  }
  const story = await demo.story?.()
  await save.mutateAsync({ idea, ...(story ? { meta: { draft: story } } : {}) })
}
async function restoreDemos() {
  for (const demo of demos) await saveDemo(demo)
}
// The first visit of an application saves its demo ideas, each once; deleting one later does not bring it back (the button does)
onMounted(async () => {
  for (const demo of demos) {
    const flag = `quillmancer-demo-seeded:${demo.id}`
    if (localStorage.getItem(flag)) continue
    localStorage.setItem(flag, '1')
    await saveDemo(demo)
  }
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
// The story saved with an idea opens its idea on the Story tab
function openStory(record: IdeaRecord) {
  open(record)
  tab.value = 'story'
}
</script>

<template>
  <div class="space-y-6">
    <WorkshopRulesetPicker v-model="chosen" :locale="locale" />
    <div class="flex justify-end">
      <NuxtLink
        to="/ai"
        class="text-xs text-muted hover:text-default"
        data-testid="ai-chip"
      >
        <UBadge
          :label="chip"
          :color="selection ? 'success' : 'neutral'"
          variant="subtle"
          icon="i-lucide-sparkles"
        />
      </NuxtLink>
    </div>
    <template v-if="editing">
      <UTabs
        :items="tabs"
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
        :idea-id="editing.id"
        :runner="storyRunner"
        @checked="(answer: { draft?: StoryDraft }) => answer.draft && (tab = 'draft')"
        @draft="tab = 'draft'"
      >
        <template v-if="storyRunner" #actions>
          <ConversationReset />
        </template>
      </WorkshopPromptPanel>
      <WorkshopDraftPanel
        v-else-if="tab === 'draft' && ideaDraft"
        :checked="ideaDraft"
        :locale="locale"
      >
        <template #actions>
          <UButton
            variant="soft"
            icon="i-lucide-book-open-text"
            label="View story"
            @click="tab = 'story'"
          />
          <ConversationReset v-if="reviseRunner" />
          <WorkshopReviseDialog
            v-if="reviseRunner"
            :runner="reviseRunner"
            :draft="ideaDraft.draft"
            :ruleset-ids="chosen"
            :locale="locale"
          />
        </template>
      </WorkshopDraftPanel>
      <WorkshopStoryViewer
        v-else-if="tab === 'story' && ideaDraft"
        :draft="ideaDraft.draft"
        :locale="locale"
      />
      <IdeaExport v-else-if="tab === 'export'" :idea="editing.idea" />
      <WorkshopIdeaEditor
        v-else
        ref="editor"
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
      <div v-if="demos.length" class="flex justify-end">
        <UButton
          icon="i-lucide-rotate-ccw"
          color="neutral"
          variant="outline"
          size="sm"
          :loading="save.isLoading.value"
          @click="restoreDemos"
        >
          Restore demo ideas
        </UButton>
      </div>
      <WorkshopIdeaList
        :locale="locale"
        @create="create"
        @draft="openStory"
        @open="open"
      />
    </template>
  </div>
</template>
