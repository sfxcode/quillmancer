import type { AiStrings } from './en'

export const de: AiStrings = {
  nav: 'KI',
  chipOn: 'KI: {provider} · {model}',
  chipOff: 'KI aus',
  title: 'KI-Anbieter',
  intro: 'Lass die Werkstatt den Prompt selbst ausführen und die Geschichte überarbeiten. Das ist optional: Mit „Aus“ kopierst du den Prompt und fügst die Antwort wie bisher ein.',
  serverOn: 'Ein KI-Server ist verfügbar.',
  serverOff: 'Es ist kein KI-Server verfügbar.',
  serverOffHint: 'Ein statischer Build hat keinen Server und kann daher keine KI aufrufen. Zum Aktivieren starte die App mit einem Server (nuxt dev oder ein Node-Build) und setze diese Umgebungsvariablen. Lies dann den Abschnitt „Using an AI provider in the demos“ in der README der Shell.',
  checking: 'Der Server wird geprüft ...',
  provider: 'Anbieter',
  off: 'Aus',
  notConfigured: 'auf dem Server nicht eingerichtet',
  model: 'Modell',
  newConversation: 'Neues Gespräch',
  testConnection: 'Verbindung testen',
  testing: 'Teste ...',
  conversationCleared: 'Gespräch zurückgesetzt.',
  testOk: 'Die Verbindung funktioniert.',
  keysNote: 'Die API-Schlüssel liegen nur auf dem Server. Diese Seite und der Browser sehen oder speichern nie einen Schlüssel; nur deine Wahl von Anbieter und Modell bleibt in diesem Browser.',
  envNames: 'Umgebungsvariablen',
  error: {
    'auth': 'Der Schlüssel des Servers wurde abgelehnt.',
    'credit': 'Das Konto hinter dem Schlüssel des Servers hat kein Guthaben mehr.',
    'rate': 'Der Anbieter begrenzt die Anfragen. Versuche es gleich noch einmal.',
    'server': 'Der Anbieter hatte ein Problem. Versuche es später noch einmal.',
    'other': 'Die Anfrage ist fehlgeschlagen.',
    'bad-request': 'Der Server hat die Anfrage nicht angenommen.',
    'too-large': 'Der Prompt ist für den Server zu groß.',
    'unconfigured': 'Dieser Anbieter ist auf dem Server nicht eingerichtet.',
    'unreachable': 'Der KI-Server ist nicht erreichbar.'
  }
}
