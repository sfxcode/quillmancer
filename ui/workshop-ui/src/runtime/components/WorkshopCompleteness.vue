<script setup lang="ts">
import type { Locale, StoryIdea, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { COMPLETENESS_LEVELS, localized, workshopBlocks, workshopCompleteness } from '@sfxcode/quillmancer-story-format'
import { computed, ref } from 'vue'
import { workshopText } from '../../locales'
import type { WorkshopTextKey } from '../../locales'
// How complete an idea is: three steps (minimum, medium, optimum) as a bar with the reached step named. With `detail`
// the bar also says what is missing for the next step.
const props = withDefaults(defineProps<{
  idea: StoryIdea
  rulesets: readonly WorkshopRuleset[]
  locale?: Locale
  // Adds a toggle that shows the counts of each step and what is missing
  expandable?: boolean
}>(), { locale: 'en', expandable: false })
// A part of the idea in a step was picked (to jump to it): a block key, or `title` / `premise`
const emit = defineEmits<{ select: [key: string] }>()
const t = (key: WorkshopTextKey, params?: Record<string, string | number>) => workshopText(key, props.locale, params)
const result = computed(() => workshopCompleteness(props.idea, props.rulesets))
const open = ref(false)
const reached = computed(() => COMPLETENESS_LEVELS.indexOf(result.value.level))
const steps = ['minimum', 'medium', 'optimum'] as const
const COLORS = ['bg-neutral-300 dark:bg-neutral-700', 'bg-warning', 'bg-info', 'bg-success']
const names = computed(() => {
  const blocks = new Map(workshopBlocks(props.rulesets).map(b => [b.key, localized(b.title, props.locale)]))
  blocks.set('title', t('editor.title'))
  blocks.set('premise', t('editor.premise'))
  return blocks
})
const titles = computed(() => (keys: string[]) => keys.map(k => names.value.get(k) ?? k).join(', '))
// Every step with the parts that belong to it, each marked filled or not, so the counts can be checked by eye
const tiers = computed(() => steps.map((step) => {
  const tier = result.value.tiers[step]
  const missing = new Set(tier.missing)
  return {
    step,
    filled: tier.filled,
    total: tier.keys.length,
    needed: tier.needed,
    done: tier.filled >= tier.needed,
    items: tier.keys.map(key => ({ key, title: names.value.get(key) ?? key, filled: !missing.has(key) }))
  }
}).filter(tier => tier.total > 0))
const hint = computed(() => {
  const next = result.value.next
  if (!next) return t('complete.top')
  const tier = result.value.tiers[next.level]
  const left = Math.max(tier.needed - tier.filled, 0)
  const level = t(`complete.${next.level}` as WorkshopTextKey)
  return left >= tier.missing.length
    ? t('complete.nextAll', { level, titles: titles.value(next.missing) })
    : t('complete.nextSome', { level, count: left, titles: titles.value(next.missing) })
})
</script>

<template>
  <div
    class="space-y-1.5"
    :title="expandable ? undefined : hint"
    data-completeness
    :data-level="result.level"
  >
    <div class="flex flex-wrap items-center justify-between gap-x-2 text-xs">
      <span class="text-muted">{{ t('complete.title') }}</span>
      <span class="flex items-center gap-2">
        <span class="font-semibold">{{ t(`complete.${result.level}` as WorkshopTextKey) }}</span>
        <button
          v-if="expandable"
          type="button"
          class="text-muted hover:underline"
          :aria-expanded="open"
          @click="open = !open"
        >
          {{ open ? t('complete.less') : t('complete.more') }}
        </button>
      </span>
    </div>
    <div class="flex gap-1" role="img" :aria-label="`${t('complete.title')}: ${t(`complete.${result.level}` as WorkshopTextKey)}`">
      <span
        v-for="(step, i) in steps"
        :key="step"
        class="h-1.5 flex-1 rounded-full"
        :class="i < reached ? COLORS[reached] : 'bg-neutral-200 dark:bg-neutral-800'"
      />
    </div>
    <div v-if="expandable" class="flex gap-1 text-xs" :class="open ? 'text-default' : 'text-muted'">
      <span
        v-for="(tier, i) in tiers"
        :key="tier.step"
        class="flex-1"
        :class="{ 'font-semibold': i < reached }"
      >
        {{ t(`complete.${tier.step}` as WorkshopTextKey) }}
      </span>
    </div>
    <div v-if="expandable && open" class="space-y-3 pt-2 text-xs">
      <section
        v-for="tier in tiers"
        :key="tier.step"
        class="space-y-1.5"
        :class="{
          'rounded-md border border-primary/40 bg-primary/5 p-2.5': tier.step === 'minimum',
          'rounded-md border border-default p-2.5': tier.step === 'medium',
          'px-0.5 text-muted': tier.step === 'optimum'
        }"
      >
        <p>
          <span :class="tier.step === 'minimum' ? 'text-sm font-bold' : tier.step === 'medium' ? 'font-semibold' : 'font-medium'">{{ t(`complete.${tier.step}` as WorkshopTextKey) }}</span>
          <span class="text-muted">
            · {{ t(`complete.${tier.step}Hint` as WorkshopTextKey) }} ·
            {{ tier.needed < tier.total ? t('complete.tierCount', { filled: tier.filled, total: tier.total, needed: tier.needed }) : t('complete.tierAll', { filled: tier.filled, total: tier.total }) }}
          </span>
          <UIcon v-if="tier.done" name="i-lucide-check" class="ml-1 size-3.5 align-text-bottom text-success" />
        </p>
        <ul class="flex flex-wrap gap-1">
          <li v-for="item in tier.items" :key="item.key">
            <button
              type="button"
              class="flex items-center gap-1 rounded-full border px-2 py-0.5 hover:bg-elevated"
              :class="[
                tier.step === 'minimum' ? 'font-medium' : '',
                item.filled ? 'border-success/50 text-default' : tier.step === 'minimum' ? 'border-primary border-dashed text-default' : 'border-default text-muted'
              ]"
              @click="emit('select', item.key)"
            >
              <UIcon :name="item.filled ? 'i-lucide-circle-check' : 'i-lucide-circle'" class="size-3" />
              {{ item.title }}
            </button>
          </li>
        </ul>
      </section>
      <p class="text-muted">
        {{ t('complete.rule') }}
      </p>
    </div>
  </div>
</template>
