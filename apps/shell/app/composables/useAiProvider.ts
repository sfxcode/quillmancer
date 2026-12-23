import { createChatRunner, parseAiStatus, readSelection, serializeSelection, validateSelection } from '../utils/aiProvider'
import { hasHistory as hasHistoryOf } from '../utils/aiPage'
import type { AiProviderId, AiRunner, AiSelection, AiStatus } from '../utils/aiProvider'

const STORAGE_KEY = 'quillmancer-ai-selection'

// The optional AI: the server tells what is configured, the browser keeps only the choice (provider id and model).
// One runner per flow (the prompt panel and the revise dialog), each with its own conversation. No runner without a choice.
export function useAiProvider() {
  const status = useState<AiStatus | null>('ai-status', () => null)
  const loaded = useState('ai-status-loaded', () => false)
  const checked = useState('ai-status-checked', () => false)
  const selection = useState<AiSelection | null>('ai-selection', () => null)
  const runners = useState<{ story: AiRunner, revise: AiRunner } | null>('ai-runners', () => null)
  const historyVersion = useState('ai-history-version', () => 0)
  const baseURL = useRuntimeConfig().app.baseURL.replace(/\/?$/, '/')

  if (!runners.value) {
    // The history is plain data inside the runner: every turn and reset bumps a counter so that the page can react to it
    const make = (): AiRunner => {
      const inner = createChatRunner({ selection: () => selection.value, endpoint: `${baseURL}api/ai/chat` })
      const run = (async (...args: Parameters<AiRunner>) => {
        try {
          return await inner(...args)
        } finally {
          historyVersion.value++
        }
      }) as AiRunner
      run.history = inner.history
      run.reset = () => {
        inner.reset()
        historyVersion.value++
      }
      return run
    }
    runners.value = { story: make(), revise: make() }
  }

  // Once per session: ask the server; anything but the expected JSON means there is no AI server
  if (import.meta.client && !loaded.value) {
    loaded.value = true
    const stored = localStorage.getItem(STORAGE_KEY)
    $fetch(`${baseURL}api/ai/status`, { responseType: 'json' })
      .then(parseAiStatus, () => null)
      .catch(() => null)
      .then((result) => {
        status.value = result
        checked.value = true
        selection.value = readSelection(stored, result)
        watch(selection, (value) => {
          localStorage.setItem(STORAGE_KEY, serializeSelection(value))
          runners.value?.story.reset()
          runners.value?.revise.reset()
        })
      })
  }

  function select(provider: AiProviderId | 'off', model?: string) {
    selection.value = provider === 'off' ? null : validateSelection({ provider, model }, status.value)
  }

  return {
    status,
    /** False until the status request has finished */
    checked,
    /** True when the server answered with the status shape */
    available: computed(() => !!status.value),
    providers: computed(() => status.value?.providers ?? []),
    selection,
    select,
    storyRunner: computed(() => selection.value ? runners.value?.story : undefined),
    reviseRunner: computed(() => selection.value ? runners.value?.revise : undefined),
    /** True when either conversation holds messages (reactive) */
    hasHistory: computed(() => historyVersion.value >= 0 && !!runners.value && hasHistoryOf(runners.value.story.history(), runners.value.revise.history())),
    /** Starts both conversations over (a new idea, or the button) */
    reset: () => {
      runners.value?.story.reset()
      runners.value?.revise.reset()
    }
  }
}
