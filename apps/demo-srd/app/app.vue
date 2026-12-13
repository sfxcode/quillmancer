<script setup lang="ts">
import { SRD_ATTRIBUTION } from '@sfxcode/rpg-ai-ruleset-srd'

const locale = useAppLocale()
const items = [
  { label: 'Workshop', to: '/', icon: 'i-lucide-notebook-pen' },
  { label: 'SRD reference', to: '/reference', icon: 'i-lucide-book-open' },
  { label: 'Export', to: '/export', icon: 'i-lucide-download' }
]
</script>

<template>
  <UApp>
    <UContainer class="space-y-6 py-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <h1 class="text-2xl font-semibold">
          rpg-ai demo: SRD 5.2.1
        </h1>
        <div class="flex items-center gap-3">
          <UNavigationMenu :items="items" />
          <USelect v-model="locale" :items="['en', 'de']" class="w-24" />
        </div>
      </header>
      <NuxtPage />
      <footer class="border-t border-default pt-4 text-xs text-muted">
        {{ SRD_ATTRIBUTION }}
      </footer>
    </UContainer>
  </UApp>
</template>
