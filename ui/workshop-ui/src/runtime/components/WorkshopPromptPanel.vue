<script setup lang="ts">
import { promptSize } from '@sfxcode/quillmancer-prompt-kit'
import type { Locale, StoryDraft, StoryIdea, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { useToast, useWorkshopDraft } from '#imports'
import { computed, onBeforeUnmount, ref } from 'vue'
import { readWorkshopAnswer } from '../../answer'
import type { WorkshopAnswer } from '../../answer'
import { workshopText } from '../../locales'
import type { WorkshopTextKey } from '../../locales'
import { buildPrompt, promptFileName } from '../../prompt'
import type { PromptRunner } from '../../prompt'
import { runPrompt } from '../../runPrompt'
import type { RunRound } from '../../runPrompt'
import { useWorkshop } from '../composables/useWorkshop'
import WorkshopStreamMarkdown from './WorkshopStreamMarkdown.vue'

// The prompt for a chat AI built from the idea and the chosen rulesets, with copy and download, and the way back: the
// pasted answer is read and checked, errors become a correction request for the AI. With a `runner` the panel asks
// the AI itself; without one the user copies and pastes.
const props = withDefaults(defineProps<{
  idea: StoryIdea
  // Ids of the systems the idea uses; default: all registered
  rulesetIds?: string[]
  locale?: Locale
  runner?: PromptRunner
  // The saved idea the prompt belongs to; a checked story is kept for it (see `WorkshopDraftPanel`)
  ideaId?: string
  // The most AI calls of one Run, default 3: a wrong answer is sent back with its findings (every round is one call)
  maxRounds?: number
}>(), { rulesetIds: undefined, locale: 'en', runner: undefined, ideaId: undefined, maxRounds: undefined })
// `checked` follows every check, valid or not; `draft` is the button that takes a valid story on
const emit = defineEmits<{ draft: [draft: StoryDraft], checked: [answer: WorkshopAnswer] }>()

const { rulesets: registered } = useWorkshop()
const toast = useToast()
const shared = useWorkshopDraft()
const rulesets = computed<readonly WorkshopRuleset[]>(() => props.rulesetIds ? registered.value.filter(r => props.rulesetIds!.includes(r.id)) : registered.value)
const t = (key: WorkshopTextKey, params?: Record<string, string | number>) => workshopText(key, props.locale, params)

const prompt = computed(() => buildPrompt(props.idea, rulesets.value, { locale: props.locale }))
const size = computed(() => promptSize(prompt.value))
const answerText = ref('')
const result = ref<WorkshopAnswer>()
const running = ref(false)
// The rounds of the running or last run, and how it ended (empty while running or when it was valid)
const rounds = ref<RunRound[]>([])
const runNote = ref('')
// The answer text of the running round while it streams; updates are batched to one per animation frame
const partial = ref('')
const partialRound = ref(0)
let pending: string | undefined
let pendingRound = 0
let frame: number | undefined
let frameKind: 'raf' | 'timeout' | undefined
let controller: AbortController | undefined
let unmounted = false

function showPartial(text: string, round: number) {
  // A new round starts with an empty box: the text of the round before must not stay on screen
  if (round !== pendingRound && round !== partialRound.value) {
    partial.value = ''
  }
  pending = text
  pendingRound = round
  if (frame !== undefined) return
  const flush = () => {
    frame = undefined
    frameKind = undefined
    if (pending !== undefined && !unmounted) {
      partial.value = pending
      partialRound.value = pendingRound
    }
    pending = undefined
  }
  if (typeof requestAnimationFrame === 'function') {
    frameKind = 'raf'
    frame = requestAnimationFrame(flush)
  } else {
    frameKind = 'timeout'
    frame = setTimeout(flush, 16) as unknown as number
  }
}

function dropPartial() {
  if (frame !== undefined) {
    // cancel with the scheduler that made the id: the two id spaces are not the same
    if (frameKind === 'raf') cancelAnimationFrame(frame)
    else clearTimeout(frame)
  }
  frame = undefined
  frameKind = undefined
  pending = undefined
  pendingRound = 0
  partial.value = ''
  partialRound.value = 0
}

onBeforeUnmount(() => {
  unmounted = true
  dropPartial()
  controller?.abort()
})

async function copy(text: string, message: string) {
  await navigator.clipboard.writeText(text)
  toast.add({ title: message, color: 'success', icon: 'i-lucide-check' })
}

function download(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  URL.revokeObjectURL(url)
}

function check() {
  result.value = readWorkshopAnswer(answerText.value, rulesets.value, props.locale)
  // The panel hands a valid story on by itself, so the draft panel works wherever the application puts it
  if (result.value.draft) shared.value = { draft: result.value.draft, hints: result.value.hints, ideaId: props.ideaId }
  emit('checked', result.value)
}

function roundState(round: RunRound) {
  if (round.ok) return t('panel.round.valid')
  if (round.truncated) return t('panel.round.truncated')
  return t('panel.round.findings', { count: round.findings.length })
}

async function run() {
  if (!props.runner || running.value) return
  running.value = true
  rounds.value = []
  runNote.value = ''
  dropPartial()
  controller = new AbortController()
  try {
    const outcome = await runPrompt({
      prompt: prompt.value,
      runner: props.runner,
      rulesets: rulesets.value,
      locale: props.locale,
      maxRounds: props.maxRounds,
      signal: controller.signal,
      onPartial: (text, info) => {
        if (!unmounted) showPartial(text, info.round)
      },
      onRound: (round) => {
        if (unmounted) return
        rounds.value.push(round)
        // The round is checked: its text is stale while the next round is pending
        dropPartial()
      }
    })
    dropPartial()
    if (unmounted) return
    // The answer goes the same way as a pasted one, valid or not
    if (outcome.answer) {
      answerText.value = outcome.answer
      check()
    }
    if (outcome.reason === 'maxRounds') runNote.value = t('panel.run.maxRounds', { count: outcome.rounds.length })
    else if (outcome.reason === 'aborted') runNote.value = t('panel.run.aborted')
    else if (outcome.reason === 'error') runNote.value = t('panel.run.error', { message: outcome.error instanceof Error ? outcome.error.message : String(outcome.error) })
  } finally {
    dropPartial()
    if (!unmounted) running.value = false
    controller = undefined
  }
}

function cancel() {
  controller?.abort()
}
</script>

<template>
  <section class="space-y-6">
    <div class="space-y-1">
      <h2 class="text-xl font-semibold">
        {{ t('panel.title') }}
      </h2>
      <p class="text-sm text-muted">
        {{ t('panel.hint') }}
      </p>
    </div>

    <div class="space-y-2">
      <UTextarea
        :model-value="prompt"
        readonly
        :rows="12"
        autoresize
        :maxrows="24"
        class="w-full font-mono text-xs"
      />
      <div class="flex flex-wrap items-center gap-2">
        <UBadge color="neutral" variant="subtle" :label="t('panel.size', { words: size.words, characters: size.characters })" />
        <UButton icon="i-lucide-copy" :label="t('panel.copy')" @click="copy(prompt, t('panel.copied'))" />
        <UButton
          icon="i-lucide-download"
          variant="soft"
          color="neutral"
          :label="t('panel.download')"
          @click="download(prompt, promptFileName(idea), 'text/markdown')"
        />
        <UButton
          v-if="runner"
          icon="i-lucide-sparkles"
          variant="soft"
          :loading="running"
          :label="running ? t('panel.running') : t('panel.run')"
          @click="run"
        />
        <UButton
          v-if="runner && running"
          icon="i-lucide-x"
          variant="soft"
          color="neutral"
          :label="t('panel.cancel')"
          @click="cancel"
        />
        <slot name="actions" />
      </div>
      <div aria-live="polite" class="space-y-1 text-sm">
        <ol v-if="rounds.length" :aria-label="t('panel.rounds')" class="list-inside list-decimal space-y-0.5 text-muted">
          <li v-for="round in rounds" :key="round.round">
            {{ t('panel.round', { round: round.round, state: roundState(round) }) }}
          </li>
        </ol>
        <p v-if="runNote" role="status" class="text-warning">
          {{ runNote }}
        </p>
      </div>
    </div>

    <div
      v-if="running && partial"
      role="region"
      aria-busy="true"
      :aria-label="t('panel.partial', { round: partialRound })"
      class="max-h-96 overflow-auto rounded-md border border-default p-3 text-sm"
      data-testid="partial-answer"
    >
      <p class="mb-2 text-xs text-muted" data-testid="partial-label">
        {{ t('panel.partial', { round: partialRound }) }}
      </p>
      <WorkshopStreamMarkdown :text="partial" />
    </div>

    <div class="space-y-2">
      <UFormField :label="t('panel.answer')" :hint="t('panel.answerHint')">
        <UTextarea v-model="answerText" :rows="8" class="w-full font-mono text-xs" />
      </UFormField>
      <UButton
        icon="i-lucide-list-checks"
        :disabled="!answerText.trim()"
        :label="t('panel.check')"
        @click="check"
      />
    </div>

    <div v-if="result" class="space-y-4">
      <UAlert
        v-if="result.draft"
        color="success"
        variant="subtle"
        icon="i-lucide-circle-check"
        :title="t('panel.ok', { entries: result.draft.entries.length, encounters: result.draft.encounters.length, sessions: result.draft.sessions.length })"
      >
        <template #actions>
          <UButton :label="t('panel.useDraft')" icon="i-lucide-arrow-right" @click="emit('draft', result.draft!)" />
          <UButton
            variant="soft"
            color="neutral"
            icon="i-lucide-download"
            :label="t('panel.downloadJson')"
            @click="download(JSON.stringify(result.draft, null, 2), promptFileName(idea, 'json'), 'application/json')"
          />
        </template>
      </UAlert>
      <UAlert
        v-else-if="result.truncated"
        color="warning"
        variant="subtle"
        icon="i-lucide-scissors"
        :title="t('panel.truncated')"
      />
      <UAlert
        v-else
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :title="t('panel.errors', { count: result.errors })"
      />

      <ul v-if="result.lines.length || result.names.length" class="space-y-1 text-sm">
        <li v-for="(line, index) in result.lines" :key="index" :class="line.level === 'error' ? 'text-error' : 'text-muted'">
          {{ line.path ? `${line.path}: ${line.text}` : line.text }}
        </li>
        <li v-for="name in result.names" :key="name.path + name.input" class="text-error">
          {{ name.path }}: {{ name.input }} ({{ name.label }}){{ name.candidates.length ? ` – ${name.candidates.slice(0, 3).join(', ')}` : '' }}
        </li>
      </ul>
      <p v-if="result.draft && result.hints" class="text-sm text-muted">
        {{ t('panel.hints', { count: result.hints }) }}
      </p>

      <div v-if="result.correction" class="space-y-2">
        <UFormField :label="t('panel.correction')">
          <UTextarea
            :model-value="result.correction"
            readonly
            :rows="6"
            autoresize
            class="w-full font-mono text-xs"
          />
        </UFormField>
        <UButton
          icon="i-lucide-copy"
          variant="soft"
          :label="t('panel.copyCorrection')"
          @click="copy(result.correction, t('panel.copied'))"
        />
      </div>
    </div>
  </section>
</template>
