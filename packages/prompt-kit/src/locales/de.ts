import type { CorrectionTexts } from './index'

const NUMBERS = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn']

export const de: CorrectionTexts = {
  truncated: 'Deine Antwort wurde abgeschnitten. Schreib genau an der Stelle weiter, an der sie endet – ohne etwas zu wiederholen und ohne Einleitung.',
  intro: 'Deine JSON-Antwort für den Kampagnen-Import hat Fehler. Korrigiere nur diese Stellen und gib danach das vollständige JSON noch einmal aus – nur das JSON, ohne Erklärung.',
  names: 'Diese Namen gibt es im Katalog nicht. Nimm genau einen der genannten Namen oder lass die Stelle weg:',
  possible: 'möglich',
  quote: text => `„${text}“`,
  clues: count => count === 1
    ? 'Ein Geheimnis braucht mindestens einen Hinweis, der in anderen Einträgen vorkommt.'
    : `Ein Geheimnis braucht mindestens ${NUMBERS[count] ?? count} Hinweise, die in anderen Einträgen vorkommen.`,
  patch: {
    intro: 'Dein Patch hat Probleme. Korrigiere nur diese Stellen und antworte noch einmal mit dem korrigierten PATCH als EIN JSON-Objekt – nicht mit dem ganzen Entwurf, ohne Erklärung.',
    truncated: 'Dein Patch wurde abgeschnitten. Schreib dasselbe JSON-Objekt genau an der Stelle weiter, an der es endet – ohne etwas zu wiederholen und ohne Einleitung.',
    language: 'Schreibe alle neuen Texte auf Deutsch.'
  }
}
