<script setup lang="ts">
import { SRD_DATA, SRD_VERSION, srdName } from '@sfxcode/quillmancer-ruleset-srd'
import type { SrdKind } from '@sfxcode/quillmancer-ruleset-srd'

// A read-only browser for the imported SRD data: one table per kind, names in the chosen language
const locale = useAppLocale()
const kinds: { kind: SrdKind, label: string }[] = [
  { kind: 'creatures', label: 'Creatures' },
  { kind: 'weapons', label: 'Weapons' },
  { kind: 'armor', label: 'Armor' },
  { kind: 'magicItems', label: 'Magic items' },
  { kind: 'gear', label: 'Gear' }
]
const kind = ref<SrdKind>('creatures')
const search = ref('')

type Row = Record<string, string | number | boolean | null | undefined>
const columns: Record<string, { accessorKey: string, header: string }[]> = {
  creatures: [['type', 'Type'], ['cr', 'CR'], ['ac', 'AC'], ['hp', 'HP'], ['xp', 'XP']].map(([accessorKey, header]) => ({ accessorKey: accessorKey!, header: header! })),
  weapons: [['category', 'Category'], ['dice', 'Damage'], ['damageType', 'Type'], ['mastery', 'Mastery'], ['priceCp', 'Price (cp)']].map(([accessorKey, header]) => ({ accessorKey: accessorKey!, header: header! })),
  armor: [['category', 'Category'], ['ac', 'AC'], ['strength', 'Strength'], ['weightKg', 'Weight (kg)'], ['priceCp', 'Price (cp)']].map(([accessorKey, header]) => ({ accessorKey: accessorKey!, header: header! })),
  magicItems: [['kind', 'Kind'], ['rarity', 'Rarity'], ['attunement', 'Attunement']].map(([accessorKey, header]) => ({ accessorKey: accessorKey!, header: header! })),
  gear: [['kind', 'Kind'], ['weightKg', 'Weight (kg)'], ['priceCp', 'Price (cp)']].map(([accessorKey, header]) => ({ accessorKey: accessorKey!, header: header! }))
}

const rows = computed<Row[]>(() => {
  const needle = search.value.trim().toLowerCase()
  const list = SRD_DATA[kind.value] as unknown as Row[]
  return list
    .map(entry => ({
      ...entry,
      name: srdName(kind.value, String(entry.id), locale.value),
      rarity: Array.isArray(entry.rarities) ? entry.rarities.join(', ') : undefined,
      attunement: typeof entry.attunement === 'boolean' ? (entry.attunement ? 'yes' : 'no') : undefined
    }))
    .filter(row => !needle || String(row.name).toLowerCase().includes(needle))
})
const tableColumns = computed(() => [{ accessorKey: 'name', header: 'Name' }, ...(columns[kind.value] ?? [])])
</script>

<template>
  <div class="space-y-4">
    <p class="text-sm text-muted">
      System Reference Document {{ SRD_VERSION }}, {{ rows.length }} entries.
    </p>
    <div class="flex flex-wrap items-center gap-3">
      <UTabs
        :items="kinds.map(k => ({ label: k.label, value: k.kind }))"
        :model-value="kind"
        :content="false"
        @update:model-value="kind = $event as SrdKind"
      />
      <UInput
        v-model="search"
        placeholder="Search by name"
        icon="i-lucide-search"
        class="w-64"
      />
    </div>
    <UTable
      :data="rows"
      :columns="tableColumns"
      class="max-h-[70vh]"
      sticky
    />
  </div>
</template>
