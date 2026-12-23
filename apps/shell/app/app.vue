<script setup lang="ts">
import { de } from './locales/de'
import { en } from './locales/en'

const locale = useAppLocale()
const { shell } = useAppConfig()
const view = useWorkshopView()
const strings = computed(() => locale.value === 'de' ? de : en)
const items = computed(() => [
  // The Workshop link always shows the list: it closes the open idea, also when the page is already the workshop
  { label: 'Workshop', to: '/', icon: 'i-lucide-notebook-pen', onSelect: () => view.close() },
  { label: strings.value.nav, to: '/ai', icon: 'i-lucide-sparkles' },
  ...shell.navigation
])
</script>

<template>
  <UApp>
    <UContainer class="space-y-6 py-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <h1 class="text-2xl font-semibold">
          {{ shell.title }}
        </h1>
        <div class="flex items-center gap-3">
          <UNavigationMenu :items="items" />
          <USelect v-model="locale" :items="['en', 'de']" class="w-24" />
        </div>
      </header>
      <NuxtPage />
      <footer v-if="shell.attribution" class="border-t border-default pt-4 text-xs text-muted">
        {{ shell.attribution }}
      </footer>
    </UContainer>
  </UApp>
</template>
