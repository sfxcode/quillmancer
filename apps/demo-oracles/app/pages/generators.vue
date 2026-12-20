<script setup lang="ts">
import { runGenerator } from '@sfxcode/quillmancer-generators'
import type { Generator } from '@sfxcode/quillmancer-generators'
import { askGenerator, characterOracleGenerator, createOraclesRuleset, ORACLE_GENERATORS, placeOracleGenerator, settlementOracleGenerator, sparkGenerator } from '@sfxcode/quillmancer-ruleset-oracles'

// Run an oracle generator with a seed: the same seed gives the same result, and every result lists its steps
const ruleset = createOraclesRuleset()
const choices = [
  { label: 'Spark (action and theme)', value: sparkGenerator.id },
  { label: 'Settlement', value: settlementOracleGenerator.id },
  { label: 'Character', value: characterOracleGenerator.id },
  { label: 'Place', value: placeOracleGenerator.id },
  { label: 'Ask (fifty-fifty)', value: askGenerator.id }
]
const chosen = ref<string>(sparkGenerator.id)
const seed = ref('ironhold')
const result = shallowRef<{ steps?: { title: string, dice: string, result: number, text: string }[] } & Record<string, unknown>>()

function roll() {
  const generator = ORACLE_GENERATORS.find(g => g.id === chosen.value) as Generator<Record<string, unknown>, Record<string, unknown>>
  const input = chosen.value === askGenerator.id ? { odds: 'fifty-fifty' } : {}
  result.value = runGenerator(generator, input, { ruleset, seed: seed.value }) as typeof result.value
}
function reseed() {
  seed.value = Math.random().toString(36).slice(2, 8)
  roll()
}
const summary = computed(() => {
  const { steps: _steps, ...rest } = result.value ?? {}
  return JSON.stringify(rest, null, 2)
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-end gap-3">
      <USelect v-model="chosen" :items="choices" class="w-64" />
      <UInput v-model="seed" placeholder="Seed" class="w-40" />
      <UButton label="Roll" @click="roll" />
      <UButton label="New seed" variant="outline" @click="reseed" />
    </div>
    <template v-if="result">
      <section class="space-y-2">
        <h2 class="font-semibold">
          Result
        </h2>
        <pre class="overflow-auto rounded-md bg-elevated p-3 text-sm">{{ summary }}</pre>
      </section>
      <section v-if="result.steps?.length" class="space-y-2">
        <h2 class="font-semibold">
          Steps
        </h2>
        <UTable :data="result.steps" :columns="[{ accessorKey: 'title', header: 'Table' }, { accessorKey: 'dice', header: 'Dice' }, { accessorKey: 'result', header: 'Roll' }, { accessorKey: 'text', header: 'Result' }]" />
      </section>
    </template>
    <p v-else class="text-sm text-muted">
      Choose a generator and roll.
    </p>
  </div>
</template>
