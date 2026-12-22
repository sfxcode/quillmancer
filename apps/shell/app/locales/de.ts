import type { AiStrings } from './en'

export const de: AiStrings = {
  title: 'KI-Anbieter (optional)',
  none: 'Keiner',
  provider: 'Anbieter',
  model: 'Modell',
  baseUrl: 'Basis-URL (optional)',
  apiKey: 'API-Schlüssel',
  keyWarning: 'Ein Schlüssel, den du in eine Browserseite tippst, ist für diese Seite und jedes Skript darauf sichtbar. Für mehr als ein privates Experiment zeige die Basis-URL auf einen Proxy, der den Schlüssel hält. Der Schlüssel bleibt nur im Speicher und ist nach dem Neuladen weg.',
  ollamaHint: 'Ollama braucht keinen Schlüssel. Starte es mit OLLAMA_ORIGINS auf den Ursprung dieser Seite, sonst blockiert der Browser den Aufruf.',
  newConversation: 'Neues Gespräch',
  proofOfConcept: 'Machbarkeitsstudie: Die KI wird aus diesem Browser aufgerufen.',
  active: 'Aktiv',
  incomplete: 'Unvollständig',
  problem: { model: 'Gib ein Modell an.', apiKey: 'Gib einen API-Schlüssel an.', baseUrl: 'Die Basis-URL muss eine http://- oder https://-Adresse ohne Zugangsdaten, Query oder Fragment sein.', baseUrlInsecure: 'Mit API-Schlüssel muss die Basis-URL https verwenden (oder ein lokaler Proxy).' }
}
