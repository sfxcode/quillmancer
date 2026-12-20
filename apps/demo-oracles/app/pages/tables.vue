<script setup lang="ts">
import { ORACLE_DATA, ORACLE_TABLES } from '@sfxcode/quillmancer-ruleset-oracles'

// The imported oracle tables: pick one, read its rows (a row may name a follow-up table or say "roll twice")
const keys = Object.keys(ORACLE_TABLES).sort()
const selected = ref(keys[0]!)
const search = ref('')
const table = computed(() => ORACLE_TABLES[selected.value]!)
const rows = computed(() => {
  const needle = search.value.trim().toLowerCase()
  return table.value.rows
    .filter(row => !needle || row.text.toLowerCase().includes(needle))
    .map(row => ({ roll: row.from === row.to ? String(row.from) : `${row.from}–${row.to}`, text: row.text, next: row.table ?? (row.twice ? 'roll twice' : '') }))
})
const columns = [{ accessorKey: 'roll', header: 'Roll' }, { accessorKey: 'text', header: 'Result' }, { accessorKey: 'next', header: 'Then' }]
</script>

<template>
  <div class="space-y-4">
    <p class="text-sm text-muted">
      {{ ORACLE_DATA.source.name }} oracle tables, {{ keys.length }} tables.
    </p>
    <div class="flex flex-wrap items-center gap-3">
      <USelectMenu v-model="selected" :items="keys" class="w-80" />
      <UInput
        v-model="search"
        placeholder="Search the rows"
        icon="i-lucide-search"
        class="w-64"
      />
    </div>
    <p class="text-sm">
      <strong>{{ table.title }}</strong> ({{ table.group }}, {{ table.dice }}<template v-if="table.page">
        , rulebook page {{ table.page }}
      </template>)
    </p>
    <UTable
      :data="rows"
      :columns="columns"
      class="max-h-[65vh]"
      sticky
    />
  </div>
</template>
