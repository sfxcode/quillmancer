// Strings of the AI provider settings (the rest of the shell is English only)
export const en = {
  title: 'AI provider (optional)',
  none: 'None',
  provider: 'Provider',
  model: 'Model',
  baseUrl: 'Base URL (optional)',
  apiKey: 'API key',
  keyWarning: 'A key typed into a browser page is exposed to that page and to every script on it. For more than a private experiment, point the base URL at a proxy that holds the key. The key is kept in memory only and is gone when you reload.',
  ollamaHint: 'Ollama needs no key. Start it with OLLAMA_ORIGINS set to this page\'s origin, or the browser blocks the call.',
  newConversation: 'New conversation',
  proofOfConcept: 'Proof of concept: the AI runs from this browser.',
  active: 'Active',
  incomplete: 'Incomplete',
  problem: { model: 'Enter a model.', apiKey: 'Enter an API key.', baseUrl: 'The base URL must be an http:// or https:// address without credentials, query or fragment.', baseUrlInsecure: 'With an API key, use https or a local proxy.' }
}
export type AiStrings = typeof en
