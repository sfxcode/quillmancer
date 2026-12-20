<script setup lang="ts">
import type { Locale, Loose, StoryDraft } from '@sfxcode/quillmancer-story-format'
import { useWorkshopDraft } from '#imports'
import { computed, ref } from 'vue'
import { workshopText } from '../../locales'
import type { WorkshopTextKey } from '../../locales'
// Every item of a story at a glance: entries by type, encounters and sessions in a list with search, and for the chosen
// item its texts, fields, rumours, rooms, conversations and the items it links to and is linked from (click a link to
// jump). It shows the story `WorkshopPromptPanel` kept (or the `draft` prop), so it can sit on any page.
const props = withDefaults(defineProps<{ locale?: Locale, draft?: StoryDraft }>(), { locale: 'en', draft: undefined })
const shared = useWorkshopDraft()
const story = computed(() => props.draft ?? shared.value?.draft)
const t = (key: string, params?: Record<string, string | number>) => workshopText(key as WorkshopTextKey, props.locale, params)

interface Item { ref: string, kind: string, name: string, raw: Loose }
const ICONS: Record<string, string> = {
  adventure: 'i-lucide-map', place: 'i-lucide-map-pin', npc: 'i-lucide-user', faction: 'i-lucide-users', quest: 'i-lucide-flag',
  secret: 'i-lucide-eye-off', item: 'i-lucide-gem', clock: 'i-lucide-timer', event: 'i-lucide-calendar-clock', note: 'i-lucide-sticky-note',
  table: 'i-lucide-table', enc: 'i-lucide-swords', session: 'i-lucide-book-open'
}
const COLORS: Record<string, 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'> = {
  adventure: 'primary', place: 'info', npc: 'success', faction: 'secondary', quest: 'warning', secret: 'error', item: 'warning',
  clock: 'neutral', event: 'secondary', note: 'neutral', table: 'neutral', enc: 'error', session: 'primary'
}
const ORDER = ['adventure', 'session', 'place', 'npc', 'faction', 'quest', 'secret', 'item', 'clock', 'event', 'table', 'note', 'enc']
const DIFFICULTY: Record<string, 'success' | 'warning' | 'error'> = { easy: 'success', medium: 'warning', hard: 'error', deadly: 'error' }
const kindLabel = (kind: string) => {
  try {
    return t(`viewer.type.${kind}`)
  } catch {
    return kind
  }
}

const items = computed<Item[]>(() => {
  const s = story.value
  if (!s) return []
  return [
    ...(s.entries ?? []).map(e => ({ ref: String(e.ref), kind: String(e.type), name: String(e.name ?? e.ref), raw: e })),
    ...(s.encounters ?? []).map(e => ({ ref: String(e.ref), kind: 'enc', name: String(e.name ?? e.ref), raw: e })),
    ...(s.sessions ?? []).map(e => ({ ref: `session:${e.number}`, kind: 'session', name: `${e.number}. ${e.title ?? ''}`, raw: e }))
  ]
})
const byRef = computed(() => new Map(items.value.map(i => [i.ref, i])))
const name = (ref: string) => byRef.value.get(ref)?.name ?? ref.replace(/^creature:/, '')
const known = (ref: string) => byRef.value.has(ref)
// Text with `@[type:key]` mentions replaced by the item's name
const plain = (text: unknown) => String(text ?? '').replace(/@\[([^\]]+)\]/g, (_, ref) => name(ref))

// Light Markdown of the story texts (**bold**, *italic*). The text is HTML-escaped first, so only these two tags can appear.
const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
function md(text: unknown) {
  return escapeHtml(plain(text))
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![*\w])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![*\w])/g, '<em>$1</em>')
}

const query = ref('')
const kind = ref<string>()
const selected = ref<string>()
const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return items.value.filter(i => (!kind.value || i.kind === kind.value) && (!q || i.name.toLowerCase().includes(q) || JSON.stringify(i.raw).toLowerCase().includes(q)))
})
const groups = computed(() => ORDER
  .map(k => ({ kind: k, items: shown.value.filter(i => i.kind === k) }))
  .filter(g => g.items.length))
const counts = computed(() => ORDER.map(k => ({ kind: k, count: items.value.filter(i => i.kind === k).length })).filter(c => c.count))
const current = computed(() => (selected.value && byRef.value.get(selected.value)) || shown.value[0] || items.value[0])

function linksOf(item: Item): { target: string, role?: string }[] {
  const raw = item.raw
  if (item.kind === 'enc') {
    return [
      ...(raw.place ? [{ target: raw.place, role: 'place' }] : []),
      ...(raw.participants ?? []).map((p: Loose) => ({ target: p.target, role: p.count ? `${p.count}×` : undefined }))
    ]
  }
  if (item.kind === 'session') {
    return (Object.values(raw.sections ?? {}) as Loose[]).flatMap(s => (s.links ?? []).map((target: string) => ({ target })))
  }
  return [...(raw.parent ? [{ target: raw.parent, role: 'parent' }] : []), ...(raw.links ?? [])]
}
const outgoing = computed(() => {
  const seen = new Set<string>()
  return current.value ? linksOf(current.value).filter(l => !seen.has(l.target + l.role) && seen.add(l.target + l.role)) : []
})
const incoming = computed(() => {
  const ref = current.value?.ref
  if (!ref) return []
  return items.value.filter(i => i.ref !== ref && linksOf(i).some(l => l.target === ref))
})
const fields = computed(() => Object.entries(current.value?.raw.fields ?? {}).filter(([k, v]) => k !== 'rows' && v !== '' && v != null) as [string, unknown][])
const clock = computed(() => current.value?.kind === 'clock' ? { segments: Number(current.value.raw.fields?.segments ?? 0), filled: Number(current.value.raw.fields?.filled ?? 0) } : undefined)
const rows = computed<{ roll?: string, text: string }[]>(() => current.value?.raw.fields?.rows ?? [])
const sections = computed(() => Object.entries(current.value?.raw.sections ?? {}) as [string, { text: string, links?: string[] }][])
function pick(ref: string) {
  if (known(ref)) selected.value = ref
}
</script>

<template>
  <!-- eslint-disable vue/no-v-html -- md() escapes the text first; only <strong> and <em> are added -->
  <section v-if="story" class="space-y-6">
    <div class="space-y-2">
      <h2 class="text-2xl font-semibold">
        {{ story.campaign?.name }}
      </h2>
      <p v-if="story.campaign?.playerDescription" class="max-w-3xl text-sm text-muted">
        {{ story.campaign.playerDescription }}
      </p>
      <div class="flex flex-wrap gap-2">
        <UBadge
          color="neutral"
          :variant="kind ? 'outline' : 'solid'"
          :label="`${t('viewer.all')} ${items.length}`"
          class="cursor-pointer"
          @click="kind = undefined"
        />
        <UBadge
          v-for="c in counts"
          :key="c.kind"
          :color="COLORS[c.kind]"
          :variant="kind === c.kind ? 'solid' : 'subtle'"
          :icon="ICONS[c.kind]"
          :label="`${kindLabel(c.kind)} ${c.count}`"
          class="cursor-pointer"
          @click="kind = kind === c.kind ? undefined : c.kind"
        />
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <aside class="space-y-3">
        <UInput
          v-model="query"
          icon="i-lucide-search"
          :placeholder="t('viewer.search')"
          class="w-full"
        />
        <nav class="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
          <div v-for="g in groups" :key="g.kind" class="space-y-1">
            <p class="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
              <UIcon :name="ICONS[g.kind]!" class="size-3.5" />{{ kindLabel(g.kind) }}
            </p>
            <button
              v-for="i in g.items"
              :key="i.ref"
              type="button"
              class="block w-full truncate rounded-md px-2 py-1 text-left text-sm hover:bg-elevated"
              :class="current?.ref === i.ref ? 'bg-elevated font-medium' : ''"
              @click="selected = i.ref"
            >
              {{ i.name }}
            </button>
          </div>
          <p v-if="!groups.length" class="text-sm text-muted">
            {{ t('viewer.none') }}
          </p>
        </nav>
      </aside>

      <article v-if="current" class="space-y-5">
        <header class="space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <UBadge
              :color="COLORS[current.kind]"
              variant="subtle"
              :icon="ICONS[current.kind]"
              :label="kindLabel(current.kind)"
            />
            <UBadge
              v-if="current.kind === 'enc' && current.raw.difficulty"
              :color="DIFFICULTY[current.raw.difficulty] ?? 'neutral'"
              variant="solid"
              :label="current.raw.difficulty"
            />
            <UBadge
              v-for="tag in current.raw.tags ?? []"
              :key="tag"
              color="neutral"
              variant="outline"
              :label="tag"
            />
            <code class="text-xs text-muted">{{ current.ref }}</code>
          </div>
          <h3 class="text-xl font-semibold">
            {{ current.name }}
          </h3>
        </header>

        <div v-if="fields.length" class="flex flex-wrap gap-2 text-sm">
          <UBadge
            v-for="[k, v] in fields"
            :key="k"
            color="neutral"
            variant="subtle"
            :label="`${k}: ${typeof v === 'string' ? v.replace('creature:', '') : v}`"
          />
        </div>
        <div
          v-if="clock"
          class="flex gap-1"
          role="img"
          :aria-label="`${clock.filled}/${clock.segments}`"
        >
          <span
            v-for="n in clock.segments"
            :key="n"
            class="h-3 w-8 rounded"
            :class="n <= clock.filled ? 'bg-primary' : 'bg-neutral-200 dark:bg-neutral-800'"
          />
        </div>

        <UCard v-if="current.raw.playerInfo">
          <template #header>
            <span class="text-sm font-semibold">{{ t('viewer.playerInfo') }}</span>
          </template>
          <p class="whitespace-pre-line text-sm" v-html="md(current.raw.playerInfo)" />
        </UCard>
        <div v-for="key in ['description', 'notes']" :key="key">
          <template v-if="current.raw[key]">
            <h4 class="mb-1 text-sm font-semibold">
              {{ t(key === 'notes' ? 'viewer.notes' : 'viewer.description') }}
            </h4>
            <p class="whitespace-pre-line text-sm text-muted" v-html="md(current.raw[key])" />
          </template>
        </div>

        <div v-if="rows.length" class="space-y-1">
          <h4 class="text-sm font-semibold">
            {{ current.raw.fields?.die }}
          </h4>
          <ol class="space-y-1 text-sm">
            <li v-for="(r, n) in rows" :key="n" class="flex gap-3 border-b border-default py-1">
              <span class="w-8 shrink-0 font-mono text-muted">{{ r.roll }}</span><span>{{ r.text }}</span>
            </li>
          </ol>
        </div>

        <div v-if="current.raw.rooms?.length" class="space-y-2">
          <h4 class="text-sm font-semibold">
            {{ t('viewer.rooms') }}
          </h4>
          <UCard v-for="room in current.raw.rooms" :key="room.key">
            <p class="font-medium">
              {{ room.name }}
            </p>
            <p v-if="room.readAloud" class="mt-1 whitespace-pre-line border-l-2 border-primary pl-3 text-sm italic">
              {{ room.readAloud }}
            </p>
            <p v-if="room.notes" class="mt-2 whitespace-pre-line text-sm text-muted" v-html="md(room.notes)" />
          </UCard>
        </div>

        <div v-if="current.raw.rumors?.length" class="space-y-2">
          <h4 class="text-sm font-semibold">
            {{ t('viewer.rumors') }}
          </h4>
          <ul class="space-y-1 text-sm">
            <li v-for="(r, n) in current.raw.rumors" :key="n" class="flex flex-wrap items-center gap-2">
              <UBadge
                :color="r.truth === 'true' ? 'success' : r.truth === 'false' ? 'error' : 'warning'"
                variant="subtle"
                :label="r.truth"
              />
              <span>{{ r.text }}</span>
              <button
                v-if="r.carrier && known(r.carrier)"
                type="button"
                class="text-xs text-primary hover:underline"
                @click="pick(r.carrier)"
              >
                {{ name(r.carrier) }}
              </button>
            </li>
          </ul>
        </div>

        <div v-if="current.raw.conversations?.length" class="space-y-2">
          <h4 class="text-sm font-semibold">
            {{ t('viewer.conversations') }}
          </h4>
          <UCard v-for="(c, n) in current.raw.conversations" :key="n">
            <p class="font-medium">
              {{ c.title }}
            </p>
            <p v-if="c.occasion" class="text-xs text-muted">
              {{ c.occasion }}
            </p>
            <p v-if="c.goal" class="mt-1 text-sm">
              <strong>{{ t('viewer.goal') }}:</strong> {{ c.goal }}
            </p>
            <blockquote v-if="c.opening" class="mt-2 border-l-2 border-primary pl-3 text-sm italic">
              {{ c.opening }}
            </blockquote>
            <ul class="mt-2 space-y-1 text-sm">
              <li v-for="(tp, m) in c.topics ?? []" :key="m">
                <strong>{{ tp.topic }}:</strong> {{ tp.answer }}
                <span v-if="tp.withholds" class="text-muted"> ({{ t('viewer.withholds') }}: {{ tp.withholds }})</span>
              </li>
            </ul>
            <p v-if="c.ending" class="mt-2 text-xs text-muted">
              {{ c.ending }}
            </p>
          </UCard>
        </div>

        <div v-if="current.kind === 'enc' && current.raw.participants?.length" class="space-y-1">
          <h4 class="text-sm font-semibold">
            {{ t('viewer.participants') }}
          </h4>
          <ul class="text-sm">
            <li v-for="(p, n) in current.raw.participants" :key="n">
              {{ p.count ? `${p.count}× ` : '' }}{{ name(p.target) }}<span v-if="p.name" class="text-muted"> ({{ p.name }})</span>
            </li>
          </ul>
        </div>

        <div v-if="sections.length" class="space-y-3">
          <UCard v-for="[key, section] in sections" :key="key">
            <template #header>
              <span class="text-sm font-semibold capitalize">{{ key }}</span>
            </template>
            <p class="whitespace-pre-line text-sm" v-html="md(section.text)" />
          </UCard>
        </div>

        <div v-if="outgoing.length" class="space-y-2">
          <h4 class="text-sm font-semibold">
            {{ t('viewer.links') }}
          </h4>
          <div class="flex flex-wrap gap-2">
            <UBadge
              v-for="(l, n) in outgoing"
              :key="n"
              :color="known(l.target) ? (COLORS[byRef.get(l.target)!.kind] ?? 'neutral') : 'neutral'"
              :variant="known(l.target) ? 'subtle' : 'outline'"
              :class="known(l.target) ? 'cursor-pointer' : ''"
              :label="l.role ? `${l.role} · ${name(l.target)}` : name(l.target)"
              @click="pick(l.target)"
            />
          </div>
        </div>
        <div v-if="incoming.length" class="space-y-2">
          <h4 class="text-sm font-semibold">
            {{ t('viewer.linkedFrom') }}
          </h4>
          <div class="flex flex-wrap gap-2">
            <UBadge
              v-for="i in incoming"
              :key="i.ref"
              :color="COLORS[i.kind] ?? 'neutral'"
              variant="subtle"
              class="cursor-pointer"
              :label="i.name"
              @click="selected = i.ref"
            />
          </div>
        </div>
      </article>
    </div>
  </section>
  <slot v-else name="empty">
    <UAlert
      icon="i-lucide-info"
      color="neutral"
      variant="subtle"
      :title="t('draft.empty')"
      :description="t('draft.emptyHint')"
    />
  </slot>
</template>
