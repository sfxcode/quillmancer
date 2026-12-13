import type { CorrectionTexts } from './index'

export const de: CorrectionTexts = {
  truncated: 'Deine Antwort wurde abgeschnitten. Schreib genau an der Stelle weiter, an der sie endet – ohne etwas zu wiederholen und ohne Einleitung.',
  intro: 'Deine JSON-Antwort für den Kampagnen-Import hat Fehler. Korrigiere nur diese Stellen und gib danach das vollständige JSON noch einmal aus – nur das JSON, ohne Erklärung.',
  names: 'Diese Namen gibt es im Katalog nicht. Nimm genau einen der genannten Namen oder lass die Stelle weg:',
  possible: 'möglich',
  quote: text => `„${text}“`
}
