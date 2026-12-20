<script setup lang="ts">
import { createRng, npcGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import { joinBlocks, section, storyOnlySection } from '@sfxcode/quillmancer-prompt-kit'
import { attachCredits, checkStoryOnlyDraft, describeStoryOnly, readDraft } from '@sfxcode/quillmancer-story-format'
import { createOraclesRuleset, ORACLES_CREDIT, placeOracleGenerator, settlementOracleGenerator, sparkGenerator } from '@sfxcode/quillmancer-ruleset-oracles'

// The story-only profile: facts rolled on the oracles, a prompt a chat AI answers with a campaign that uses only the
// core story format, and the check of the pasted answer (what lies outside the profile, the findings, the credits)
const ruleset = createOraclesRuleset()
const toast = useToast()
const seed = ref('ford')
const answer = ref('')

const facts = computed(() => {
  const rng = createRng(seed.value)
  const settlement = runGenerator(settlementOracleGenerator, { naming: 'quick' }, { ruleset, rng })
  const place = runGenerator(placeOracleGenerator, {}, { ruleset, rng })
  const people = Array.from({ length: 3 }, () => runGenerator(npcGenerator, { people: 'ironlander', traitCount: 2 }, { ruleset, rng }))
  const spark = runGenerator(sparkGenerator, {}, { ruleset, rng })
  return [
    `Settlement: ${settlement.name}; trouble: ${settlement.troubles.join('; ')}`,
    `Nearby place: ${place.location}`,
    ...people.map(p => `Person (use this name): ${p.name}, ${p.role.text.toLowerCase()}`),
    `Turning point: ${spark.action} / ${spark.theme}`
  ]
})
const prompt = computed(() => joinBlocks([
  section('Task', 'Write a short story-only campaign for one session.'),
  section('Use these facts', facts.value.map(f => `- ${f}`).join('\n')),
  storyOnlySection(),
  describeStoryOnly(),
  'Answer with the JSON object only.'
]))

const checked = computed(() => {
  if (!answer.value.trim()) return undefined
  const read = readDraft(answer.value)
  if (!read.data) return { findings: read.findings, outside: [], credited: undefined }
  const result = checkStoryOnlyDraft(read.data)
  return {
    findings: [...read.findings, ...result.findings],
    outside: result.outside,
    credited: result.draft ? JSON.stringify(attachCredits(result.draft, [ORACLES_CREDIT]), null, 2) : undefined
  }
})

async function copy(text: string, title: string) {
  await navigator.clipboard.writeText(text)
  toast.add({ title, color: 'success', icon: 'i-lucide-check' })
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center gap-3">
      <UInput v-model="seed" placeholder="Seed" class="w-48" />
      <UButton label="Copy prompt" @click="copy(prompt, 'Prompt copied')" />
    </div>
    <div class="grid gap-6 lg:grid-cols-2">
      <section class="space-y-2">
        <h2 class="font-semibold">
          Prompt for a chat AI
        </h2>
        <UTextarea
          :model-value="prompt"
          readonly
          :rows="22"
          class="w-full font-mono"
        />
      </section>
      <section class="space-y-2">
        <h2 class="font-semibold">
          Answer of the AI (paste the JSON)
        </h2>
        <UTextarea
          v-model="answer"
          :rows="22"
          class="w-full font-mono"
          placeholder="Paste the answer here to check it against the story-only profile"
        />
      </section>
    </div>
    <section v-if="checked" class="space-y-3">
      <h2 class="font-semibold">
        Check
      </h2>
      <p v-if="!checked.findings.length && !checked.outside.length" class="text-sm text-success">
        The answer passes the check and stays inside the profile.
      </p>
      <ul v-if="checked.findings.length" class="list-disc pl-5 text-sm">
        <li v-for="(finding, i) in checked.findings" :key="i">
          {{ finding.level }}: {{ finding.message }}
        </li>
      </ul>
      <ul v-if="checked.outside.length" class="list-disc pl-5 text-sm">
        <li v-for="(item, i) in checked.outside" :key="i">
          outside the profile: {{ item.what }} at {{ item.path }}
        </li>
      </ul>
      <template v-if="checked.credited">
        <div class="flex items-center justify-between">
          <h3 class="font-semibold">
            Draft with credits
          </h3>
          <UButton
            size="xs"
            variant="outline"
            label="Copy"
            @click="copy(checked.credited!, 'Draft copied')"
          />
        </div>
        <UTextarea
          :model-value="checked.credited"
          readonly
          :rows="14"
          class="w-full font-mono"
        />
      </template>
    </section>
  </div>
</template>
