import { CLEARED_NOTICE_MS } from '../utils/aiPage'

// The "New conversation" button: clears both conversations and shows a short confirmation. One instance per button.
export function useConversationReset() {
  const { reset, hasHistory } = useAiProvider()
  const cleared = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  function clear() {
    reset()
    clearTimeout(timer)
    cleared.value = true
    timer = setTimeout(() => {
      cleared.value = false
    }, CLEARED_NOTICE_MS)
  }
  onBeforeUnmount(() => clearTimeout(timer))
  return { cleared, canClear: hasHistory, clear }
}
