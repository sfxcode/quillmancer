import type { FormatTexts } from '../spec'
import type { MessageParams } from './index'

/** German texts of all findings (the only place in the package where German is allowed). */
export const de = {
  noJsonObject: () => 'Kein JSON-Objekt gefunden: Die Antwort enthält keine öffnende geschweifte Klammer „{“.',
  textBeforeJson: (p: MessageParams) => `Text vor dem JSON übergangen: „${p.excerpt}“`,
  severalObjects: (p: MessageParams) => `Die Antwort enthält ${p.count} weitere(s) Story-Objekt(e); gelesen wurde nur das erste.`,
  textAfterJson: (p: MessageParams) => `Text nach dem JSON übergangen: „${p.excerpt}“`,
  truncated: () => 'Antwort abgeschnitten: Das JSON endet mitten im Objekt. Schreib der KI „weiter“ und füge die Fortsetzung direkt an die Antwort an.',
  trailingCommasRemoved: (p: MessageParams) => `${p.count} Komma${p.count === 1 ? '' : 's'} vor einer schließenden Klammer entfernt.`,
  commentsRemoved: (p: MessageParams) => `${p.count} Kommentar${p.count === 1 ? '' : 'e'} entfernt.`,
  invalidJson: (p: MessageParams) => `Kein gültiges JSON${p.line ? ` (Zeile ${p.line}, Spalte ${p.column} des JSON)` : ''}: ${p.detail}`,
  notAnObject: () => 'Das JSON ist kein Objekt mit „campaign“, „entries“, „encounters“ und „sessions“.',
  unknownFormat: (p: MessageParams) => `Unbekanntes Format „${p.value}“; als Story-Format gelesen.`,
  newerVersion: (p: MessageParams) => `Formatversion ${p.value} ist neuer als die unterstützte Version ${p.supported}.`,
  unsupportedVersion: (p: MessageParams) => `Formatversion ${p.value} kann nicht mehr gelesen werden (unterstützt: ${p.supported}).`,
  migrated: (p: MessageParams) => `Als Formatversion ${p.to} gelesen (die Antwort hat Version ${p.from}).`,
  partsJoined: (p: MessageParams) => `${p.count} Stücke einer abgeschnittenen Antwort zusammengefügt.`,
  partsMerged: (p: MessageParams) => `${p.count} Teile der Antwort zusammengeführt.`,
  missingParts: (p: MessageParams) => `Teile fehlen: ${p.missing} (von ${p.total}). Füge alle Teile untereinander ein.`,
  missingCampaign: () => 'Das Objekt „campaign“ fehlt.',
  missingName: () => 'Name oder Titel fehlt.',
  missingText: () => 'Text fehlt.',
  unknownTruth: (p: MessageParams) => `Unbekannte Wahrheit „${p.value}“ (erlaubt: ${p.allowed}).`,
  notAList: () => 'Hier wird eine Liste erwartet.',
  unknownType: (p: MessageParams) => `Unbekannte Art „${p.value}“.`,
  invalidRef: (p: MessageParams) => `Ungültiger Verweis „${p.value}“: art:schlüssel mit Kleinbuchstaben, Ziffern und Bindestrichen.`,
  invalidEncounterRef: (p: MessageParams) => `Ungültiger Begegnungs-Verweis „${p.value}“: enc:schlüssel schreiben.`,
  refTypeMismatch: (p: MessageParams) => `Verweis „${p.ref}“ beginnt nicht mit seiner Art „${p.type}“.`,
  duplicateRef: (p: MessageParams) => `Verweis „${p.ref}“ kommt doppelt vor.`,
  unknownRef: (p: MessageParams) => `Unbekannter Verweis „${p.ref}“.${p.nearest ? ` Meinst du „${p.nearest}“?` : ''}`,
  unknownMention: (p: MessageParams) => `Erwähnung @[${p.ref}] zeigt auf nichts im Entwurf.${p.nearest ? ` Meinst du @[${p.nearest}]?` : ''}`,
  unknownRole: (p: MessageParams) => `Unbekannte Rolle „${p.value}“; als freier Text übernommen.`,
  parentTypeMismatch: (p: MessageParams) => `Übergeordneter Eintrag „${p.ref}“ hat eine andere Art.`,
  parentSelf: () => 'Ein Eintrag kann nicht sein eigener übergeordneter Eintrag sein.',
  parentCycle: (p: MessageParams) => `Ein Eintrag kann nicht sein eigener Vorfahre sein: die Kette der übergeordneten Einträge führt zurück zu "${p.ref}".`,
  fewClues: (p: MessageParams) => `Nur ${p.count} Hinweis${p.count === 1 ? '' : 'e'} (Links mit Rolle „clue“, Gerüchte mit dieser Quelle); ein Geheimnis braucht mindestens ${p.min}.`,
  invalidNumber: (p: MessageParams) => `"${p.key}" muss eine ganze Zahl von ${p.min}${p.max === undefined ? '' : ` bis ${p.max}`} sein, nicht "${p.value}".`,
  invalidSessionNumber: (p: MessageParams) => `Sitzungsnummer „${p.value}“ ist keine ganze Zahl ab 1.`,
  duplicateSessionNumber: (p: MessageParams) => `Sitzungsnummer ${p.value} kommt doppelt vor.`,
  missingKey: (p: MessageParams) => `„${p.key}“ fehlt.`,
  invalidConversationSession: (p: MessageParams) => `Sitzung „${p.value}“ des Gesprächs ist keine ganze Zahl ab 1.`,
  unknownDifficulty: (p: MessageParams) => `Unbekannter Schwierigkeitsgrad „${p.value}“ (erlaubt: ${p.allowed}).`,
  invalidParticipantCount: (p: MessageParams) => `Anzahl „${p.value}“ des Teilnehmers ist keine ganze Zahl ab 1.`,
  ideaNotAnObject: () => 'Die Idee ist kein Objekt.',
  ideaWrongFormat: (p: MessageParams) => `Unerwartetes Format „${p.value}“; trotzdem als Idee gelesen.`,
  ideaLevelAdjusted: (p: MessageParams) => `Grad „${p.value}“ ist nicht verwendbar; stattdessen ${p.level}.`,
  ideaNoTitle: () => 'Die Idee hat keinen Titel; die KI schlägt einen vor.',
  ideaNoContent: () => 'Die Idee hat weder Grundidee noch Bausteine; die KI erfindet die Geschichte.',
  ideaUnknownExtension: (p: MessageParams) => `Unbekannte Erweiterung „${p.name}“; behalten, aber nicht verwendet.`,
  nameFixed: (p: MessageParams) => `Fester Name: „${p.name}“ als „${p.to}“ geschrieben (${p.count}×).`,
  ideaUnknownCreature: (p: MessageParams) => `„${p.name}“ steht nicht im Wesen-Katalog; die KI bekommt es als Wunsch, beim Import ist vielleicht eine Zuordnung nötig.`
} satisfies Record<keyof typeof import('./en').en, (p: MessageParams) => string>

/** German texts of the neutral workshop (workshop.ts): the block catalogue and the label */
export const NEUTRAL_WORKSHOP_DE = {
  label: 'Neutral',
  plot: { title: 'Handlung', hint: 'Die Hauptlinie der Geschichte in wenigen Schritten.' },
  background: { title: 'Hintergrund', hint: 'Was geschah, bevor die Gruppe eintrifft.' },
  opponents: { title: 'Gegner', hint: 'Wer im Weg steht und warum.' },
  places: { title: 'Wichtige Orte' },
  twists: { title: 'Wendungen' },
  timeline: { title: 'Zeitlicher Ablauf' },
  season: { title: 'Jahreszeit', hint: 'Die Zeit des Jahres und was sie für die Geschichte bedeutet: Wetter, Ernte, Feste, Reisen.' },
  goal: { title: 'Ziel', hint: 'Woran die Gruppe erkennt, dass sie es geschafft hat.' },
  people: { title: 'Wichtige Personen', hint: 'Wer der Gruppe begegnet und was die Person will.' },
  secrets: { title: 'Geheimnisse', hint: 'Was die Gruppe herausfinden kann, am besten auf mehreren Wegen.' },
  rewards: { title: 'Belohnung', hint: 'Was die Gruppe gewinnen kann, nicht nur Geld.' },
  playerKnowledge: { title: 'Was die Gruppe weiß', hint: 'Das Wissen, mit dem die Gruppe startet.' }
} as const

// The explanations of the format description for an AI (`describeFormat`); keys, values and shapes stay English
const code = (s: string) => `\`${s}\``

/** The German texts of the format description. */
export const FORMAT_DE: FormatTexts = {
  except: 'außer',
  oneObject: 'Ein JSON-Objekt',
  campaignName: '(Pflicht)',
  campaignDescription: '(nur für die Spielleiter:in)',
  campaignPlayerDescription: '(ohne Spoiler, für die Spieler:innen)',
  entryIntro: c => `Jeder Eintrag: ${c('ref')} (Pflicht, ${c('type:key')}, Schlüssel aus Kleinbuchstaben, Ziffern und Bindestrichen, eindeutig), ${c('type')} (Pflicht), ${c('name')} (Pflicht), optional ${c('parent')} (Ref eines Eintrags desselben Typs, z. B. ein Gasthaus in einem Dorf), ${c('tags')} (Liste von Wörtern), ${c('fields')} (siehe unten), ${c('links')}, ${c('description')} (für die Spielleiter:in), ${c('playerInfo')} (was die Spieler:innen erfahren dürfen).`,
  typesAndFields: 'Typen und ihre Felder:',
  fieldsLabel: 'Felder',
  required: 'Pflicht',
  extraKeys: (truths, core) => `Zusätzliche Schlüssel: Orte können ${code('rumors')} haben (${code('[{ "text", "truth", "source", "carrier" }]')}, ${code('truth')} eines von ${truths}, ${code('source')} der Ref dessen, worum es im Gerücht geht, ${code('carrier')} der Ref dessen, der es verbreitet) und ${code('rooms')} (nur Schlüsselräume: ${code('[{ "key", "name", "readAloud", "notes" }]')}); NSCs können ${code('conversations')} haben (${code('[{ "title", "session" (Zahl), "place" (Ref), "quest" (Ref), "occasion", "goal", "opening", "topics": [{ "topic", "answer", "withholds" }], "ending", "playerText" }]')}).${core}`,
  coreFields: parts => ` Basisfelder (innerhalb von ${code('fields')}): ${parts.join('; ')}.`,
  coreClock: `${code('clock')}: Felder ${code('segments')} (ganze Zahl ab 1) und ${code('filled')} (0 bis segments)`,
  coreEvent: `${code('event')}: Feld ${code('when')} (freier Text)`,
  coreTable: `${code('table')}: Feld ${code('die')} (Text wie "d6") und der Schlüssel ${code('rows')} (${code('[{ "roll", "text" }]')}, ${code('text')} ist Pflicht)`,
  linksText: roles => ` – eine Richtung genügt. Rollen: ${roles}; andere Rollen bleiben als freier Text erhalten.`,
  targetsMay: 'Ziele können auch sein',
  encounters: external => `; ein Teilnehmer ist ${code('{ "target": "npc:key" }')}${external ? ' oder ' : ''}`,
  sessions: (sections, prefix) => `; Abschnitte: ${sections} (andere Namen sind erlaubt), jeder ${code('{ "text", "links": ["type:key", ...] }')} (${code('encounters')} verlinkt Refs mit ${code(`${prefix}:`)}).`,
  rules: 'Regeln',
  onlyJson: 'Nur das JSON: kein Text davor oder danach, keine Kommentare, keine überzähligen Kommas am Ende.',
  refsExist: except => `Jeder Ref, den du verwendest, muss im Entwurf existieren${except}; ${code('parent')} nur innerhalb desselben Typs.`,
  clues: min => `Jedes Geheimnis hat mindestens ${min} Hinweise: Links mit der Rolle ${code('clue')}, die auf das Geheimnis zeigen, oder Gerüchte mit dem Geheimnis als ${code('source')}.`,
  mentions: `In Texten verweist ${code('@[type:key]')} über seinen Ref auf einen Eintrag.`,
  plainText: 'Texte sind einfacher Text oder leichtes Markdown (Absätze, Listen, **fett**, *kursiv*); kein HTML.',
  leaveOut: 'Lass lieber weg, wessen du dir nicht sicher bist, statt Schlüssel oder Werte zu erfinden.'
}
