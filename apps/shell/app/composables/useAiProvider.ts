import { createRunnerFromSettings, emptySettings, parseEnvDefaults, readPublicSettings } from '../utils/aiProvider'
import type { ProviderSettings } from '../utils/aiProvider'

const STORAGE_KEY = 'quillmancer-ai-provider'
const STORY_SYSTEM = 'You write story drafts as JSON, exactly in the format the prompt asks for.'
const REVISE_SYSTEM = 'You revise a story draft with a small JSON patch, exactly in the format the prompt asks for.'

// The optional AI provider: settings (the key in memory only), and one runner per flow. "None" gives no runner at all.
export function useAiProvider() {
  const settings = useState<ProviderSettings>('ai-provider', emptySettings)
  const generation = useState('ai-provider-generation', () => 0)
  const defaults = parseEnvDefaults(import.meta.env)

  // The non-secret part comes back from localStorage (else the build-time defaults); the key never does
  const loaded = useState('ai-provider-loaded', () => false)
  if (import.meta.client && !loaded.value) {
    loaded.value = true
    Object.assign(settings.value, readPublicSettings(localStorage.getItem(STORAGE_KEY), defaults))
    watch(() => [settings.value.provider, settings.value.model, JSON.stringify(settings.value.baseUrls)], () => {
      const { provider, model, baseUrls } = settings.value
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ provider, model, baseUrls }))
    })
  }

  // Changed settings or a new conversation give fresh runners, each with its own history
  const built = computed(() => {
    void generation.value
    const s = { ...settings.value }
    const story = createRunnerFromSettings(s, { system: STORY_SYSTEM })
    return { story, revise: createRunnerFromSettings(s, { system: REVISE_SYSTEM }) }
  })
  return {
    settings,
    storyRunner: computed(() => built.value.story.runner),
    reviseRunner: computed(() => built.value.revise.runner),
    problem: computed(() => built.value.story.problem),
    /** Starts both conversations over (a new idea, or the button) */
    reset: () => { generation.value++ }
  }
}
