<script setup lang="ts">
import type { Locale, StoryDraft, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { useToast, useWorkshopDraft } from '#imports'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import type { PatchChange } from '../../describePatch'
import { workshopText } from '../../locales'
import type { WorkshopTextKey } from '../../locales'
import type { PromptRunner } from '../../prompt'
import { runRevision } from '../../runRevision'
import type { RevisionFinding, RevisionRound, RunRevisionResult } from '../../runRevision'
import { useWorkshop } from '../composables/useWorkshop'

// Revise the checked story by patch: say what should change, the AI answers with a small patch, the changes are listed
// for review, and only Accept puts the patched story in place of the checked one (the same way `WorkshopPromptPanel` hands
// a valid story on). Without a `runner`, or without a story, nothing is shown. `draft` defaults to the story the prompt
// panel left behind.
const props = withDefaults(defineProps<{
  runner?: PromptRunner
  draft?: StoryDraft
  rulesetIds?: string[]
  locale?: Locale
  // The most AI calls of one revision, default 3 (every round is one call)
  maxRounds?: number
}>(), { runner: undefined, draft: undefined, rulesetIds: undefined, locale: 'en', maxRounds: undefined })
const emit = defineEmits<{ draft: [draft: StoryDraft] }>()

const { rulesets: registered } = useWorkshop()
const toast = useToast()
const shared = useWorkshopDraft()
const rulesets = computed<readonly WorkshopRuleset[]>(() => props.rulesetIds ? registered.value.filter(r => props.rulesetIds!.includes(r.id)) : registered.value)
const t = (key: WorkshopTextKey, params?: Record<string, string | number>) => workshopText(key, props.locale, params)

const current = computed(() => props.draft ?? shared.value?.draft)
const request = ref('')
const focus = ref<string[]>([])
const running = ref(false)
const rounds = ref<RevisionRound[]>([])
const outcome = ref<RunRevisionResult>()
const note = ref('')
// The story changed while the patch was prepared: the patch is not applied
const stale = ref(false)
const resultHeading = ref<HTMLElement>()
let controller: AbortController | undefined
let unmounted = false
// The story the running patch is built on
let base: { draft: StoryDraft, signature: string } | undefined

onBeforeUnmount(() => {
  unmounted = true
  controller?.abort()
})

const options = computed(() => {
  const draft = current.value
  if (!draft) return []
  return [
    ...draft.entries.map(e => ({ label: `${String(e.name ?? e.ref)} (${String(e.type)})`, value: String(e.ref) })),
    ...draft.encounters.map(e => ({ label: `${String(e.name ?? e.title ?? e.ref)} (enc)`, value: String(e.ref) })),
    ...draft.sessions.map(s => ({ label: `${String(s.title ?? '')} (session ${String(s.number)})`.trim(), value: `session:${String(s.number)}` }))
  ]
})
const kindLabel = (change: PatchChange) => t(`revise.${change.kind}` as WorkshopTextKey)
const where = (change: PatchChange) => [change.ref, ...change.path].join(' › ')
const lineOf = (f: RevisionFinding) => `${f.path ? `${f.path}: ${f.text}` : f.text}${f.preexisting ? ` ${t('revise.preexisting')}` : ''}`

function roundState(round: RevisionRound) {
  if (round.ok) return t('revise.round.valid')
  if (round.truncated) return t('revise.round.truncated')
  return t('revise.round.findings', { count: round.findings.length })
}

async function run() {
  const draft = current.value
  if (!props.runner || !draft || running.value || !request.value.trim()) return
  running.value = true
  rounds.value = []
  outcome.value = undefined
  note.value = ''
  stale.value = false
  base = { draft, signature: JSON.stringify(draft) }
  controller = new AbortController()
  try {
    const result = await runRevision({
      draft,
      request: request.value,
      focus: focus.value,
      runner: props.runner,
      rulesets: rulesets.value,
      locale: props.locale,
      maxRounds: props.maxRounds,
      signal: controller.signal,
      onRound: (round) => {
        if (!unmounted) rounds.value.push(round)
      }
    })
    if (unmounted) return
    outcome.value = result
    if (result.reason === 'maxRounds') note.value = t('revise.maxRounds', { count: result.rounds.length })
    else if (result.reason === 'aborted') note.value = t('revise.aborted')
    else if (result.reason === 'error') note.value = t('revise.error', { message: result.error instanceof Error ? result.error.message : String(result.error) })
    await nextTick()
    resultHeading.value?.focus()
  } finally {
    if (!unmounted) running.value = false
    controller = undefined
  }
}

function cancel() {
  controller?.abort()
}

function accept() {
  const patched = outcome.value?.draft
  if (!patched) return
  // A story that was replaced meanwhile (e.g. by the prompt panel) is never overwritten by the older patched one
  const now = current.value
  if (base && now !== base.draft && JSON.stringify(now) !== base.signature) {
    stale.value = true
    return
  }
  const hints = (outcome.value?.findings ?? []).filter(f => f.level === 'hint').length
  shared.value = { draft: patched, hints, ideaId: shared.value?.ideaId }
  emit('draft', patched)
  toast.add({ title: t('revise.accepted'), color: 'success', icon: 'i-lucide-check' })
  outcome.value = undefined
  rounds.value = []
  note.value = ''
  request.value = ''
}

function discard() {
  stale.value = false
  outcome.value = undefined
  rounds.value = []
  note.value = ''
}
</script>

<template>
  <section v-if="runner && current" class="space-y-4" data-testid="revise">
    <div class="space-y-1">
      <h2 class="text-xl font-semibold">
        {{ t('revise.title') }}
      </h2>
      <p class="text-sm text-muted">
        {{ t('revise.hint') }}
      </p>
    </div>

    <UFormField :label="t('revise.request')">
      <UTextarea v-model="request" :rows="3" class="w-full" />
    </UFormField>
    <UFormField :label="t('revise.focus')" :hint="t('revise.focusHint')">
      <USelectMenu
        v-model="focus"
        :items="options"
        value-key="value"
        multiple
        class="w-full"
      />
    </UFormField>

    <div class="flex flex-wrap items-center gap-2">
      <UButton
        icon="i-lucide-wand-sparkles"
        :loading="running"
        :disabled="!request.trim()"
        :label="running ? t('revise.running') : t('revise.run')"
        @click="run"
      />
      <UButton
        v-if="running"
        icon="i-lucide-x"
        variant="soft"
        color="neutral"
        :label="t('revise.cancel')"
        @click="cancel"
      />
    </div>

    <div aria-live="polite" class="space-y-1 text-sm">
      <ol v-if="rounds.length" :aria-label="t('revise.rounds')" class="list-inside list-decimal space-y-0.5 text-muted">
        <li v-for="round in rounds" :key="round.round">
          {{ t('revise.round', { round: round.round, state: roundState(round) }) }}
        </li>
      </ol>
      <p v-if="note" role="status" class="text-warning">
        {{ note }}
      </p>
    </div>

    <div v-if="outcome" class="space-y-3">
      <h3 ref="resultHeading" tabindex="-1" class="font-semibold">
        {{ t('revise.result') }}
      </h3>
      <template v-if="outcome.ok && outcome.diff">
        <UAlert
          color="success"
          variant="subtle"
          icon="i-lucide-circle-check"
          role="status"
          :title="t('revise.ok', { count: outcome.diff.length })"
        />
        <ul :aria-label="t('revise.diff')" class="space-y-1 text-sm">
          <li v-for="(change, index) in outcome.diff" :key="index">
            <span class="mr-1.5 font-medium">{{ kindLabel(change) }}</span>
            <span class="font-mono">{{ where(change) }}</span>
            <template v-if="change.before !== undefined || change.after !== undefined">
              <span v-if="change.before !== undefined" class="text-error"> − {{ change.before }}</span>
              <span v-if="change.after !== undefined" class="text-success"> + {{ change.after }}</span>
            </template>
          </li>
        </ul>
      </template>
      <ul v-if="outcome.findings.length" :aria-label="t('revise.findings')" class="space-y-1 text-sm">
        <li v-for="(f, index) in outcome.findings" :key="index" :class="f.level === 'error' ? 'text-error' : 'text-muted'">
          {{ lineOf(f) }}
        </li>
      </ul>
      <p v-if="stale" role="alert" class="text-sm text-warning">
        {{ t('revise.stale') }}
      </p>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-if="outcome.ok && !stale"
          icon="i-lucide-check"
          :label="t('revise.accept')"
          @click="accept"
        />
        <UButton
          variant="soft"
          color="neutral"
          icon="i-lucide-trash-2"
          :label="t('revise.discard')"
          @click="discard"
        />
      </div>
    </div>
  </section>
</template>
