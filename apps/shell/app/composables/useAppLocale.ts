import type { Locale } from '@sfxcode/quillmancer-story-format'

// The language of the workshop and the reference browser, shared by every page
export function useAppLocale() {
  return useState<Locale>('app-locale', () => 'en')
}
