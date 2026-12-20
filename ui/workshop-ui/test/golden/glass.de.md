Du schreibst eine Kampagne für ein Tischrollenspiel als **ein JSON-Objekt** im unten beschriebenen Format. Ein Programm liest deine Antwort; alles, was Regeln folgt oder ausgewürfelt wird (Spielwerte, Läden, Beute), ergänzt es selbst. Du schreibst nur die **Geschichte**.

Schreibe alle Texte der Geschichte auf Deutsch. Schlüssel und Auswahlwerte bleiben genau wie beschrieben.

## Die Idee
- Titel: **The Reed Wraith** (genau so übernehmen)
- Prämisse: Something old walks the reeds at night.
- Schauplatz: A marsh village
- Ton: eerie, grounded
- Stufe der Figuren: 1 bis 3
- Gruppe von 4 Spielern
- 3 Sitzungen zu je 4–6 Stunden
- Detailgrad: ausführlich (lieber mehr Inhalt als weniger)
- Tödlichkeit: hart (Leichtsinn kann tödlich sein)
- Belohnungen: großzügig

## Gewünschte Wesen (genau diese Namen)
- Reed Wraith, main opponent, 1×

## Namen, die genau so bleiben
- Saltmere

## Bausteine
### Plot
The group follows the lights to the old causeway.

## Hintergrund für die Spielleiter:in (nicht in Spielertexte übernehmen)
### Background
The wraith is the village founder.

## Region (de)
- marsh

## Format
Ein JSON-Objekt: `{ "format": "quillmancer/story", "version": 1, "extensions": ["glass"], "campaign": {...}, "entries": [...], "encounters": [...], "sessions": [...] }`.

### campaign
- `name` (Pflicht), `description` (nur für die Spielleiter:in), `playerDescription` (ohne Spoiler, für die Spieler:innen)

### entries
Jeder Eintrag: `ref` (Pflicht, `type:key`, Schlüssel aus Kleinbuchstaben, Ziffern und Bindestrichen, eindeutig), `type` (Pflicht), `name` (Pflicht), optional `parent` (Ref eines Eintrags desselben Typs, z. B. ein Gasthaus in einem Dorf), `tags` (Liste von Wörtern), `fields` (siehe unten), `links`, `description` (für die Spielleiter:in), `playerInfo` (was die Spieler:innen erfahren dürfen).

Typen und ihre Felder:
- `adventure`
- `place`. Felder: `tide`: one of: low, high
- `npc`
- `faction`
- `quest`
- `secret`
- `item`
- `clock`
- `event`
- `note`
- `table`

Zusätzliche Schlüssel: Orte können `rumors` haben (`[{ "text", "truth", "source", "carrier" }]`, `truth` eines von true, half, false, `source` der Ref dessen, worum es im Gerücht geht, `carrier` der Ref dessen, der es verbreitet) und `rooms` (nur Schlüsselräume: `[{ "key", "name", "readAloud", "notes" }]`); NSCs können `conversations` haben (`[{ "title", "session" (Zahl), "place" (Ref), "quest" (Ref), "occasion", "goal", "opening", "topics": [{ "topic", "answer", "withholds" }], "ending", "playerText" }]`). Basisfelder (innerhalb von `fields`): `clock`: Felder `segments` (ganze Zahl ab 1) und `filled` (0 bis segments); `event`: Feld `when` (freier Text); `table`: Feld `die` (Text wie "d6") und der Schlüssel `rows` (`[{ "roll", "text" }]`, `text` ist Pflicht).

### links
`links: [{ "target": "type:key", "role": "..." }]` – eine Richtung genügt. Rollen: lives, works, member, leader, host, owner, hook, clue, seat, enemy, ally, at, target, patron; andere Rollen bleiben als freier Text erhalten.
Ziele können auch sein: `creature:Name` (a creature of the catalogue, exact name).

### encounters
`{ "ref": "enc:key", "name", "place" (ref), "participants": [...], "difficulty" (easy, medium, hard or deadly), "notes" }`; ein Teilnehmer ist `{ "target": "npc:key" }` oder `{ "target": "creature:Name", "count": 3, "name": "optional label" }`.

### sessions
`{ "number": 1, "title", "adventure" (ref), "sections": { ... } }`; Abschnitte: `characters`, `opening`, `scenes`, `secrets`, `places`, `npcs`, `encounters`, `rewards` (andere Namen sind erlaubt), jeder `{ "text", "links": ["type:key", ...] }` (`encounters` verlinkt Refs mit `enc:`).

### Regeln
- Nur das JSON: kein Text davor oder danach, keine Kommentare, keine überzähligen Kommas am Ende.
- Jeder Ref, den du verwendest, muss im Entwurf existieren (außer `creature:`); `parent` nur innerhalb desselben Typs.
- Jedes Geheimnis hat mindestens 3 Hinweise: Links mit der Rolle `clue`, die auf das Geheimnis zeigen, oder Gerüchte mit dem Geheimnis als `source`.
- In Texten verweist `@[type:key]` über seinen Ref auf einen Eintrag.
- Texte sind einfacher Text oder leichtes Markdown (Absätze, Listen, **fett**, *kursiv*); kein HTML.
- Lass lieber weg, wessen du dir nicht sicher bist, statt Schlüssel oder Werte zu erfinden.

## Das Gerüst zum Ausfüllen
Geh von diesem Gerüst aus: Umschlag behalten, Kampagne, Einträge, Begegnungen und Sitzungen ausfüllen.
```json
{
 "format": "quillmancer/story",
 "version": 1,
 "extensions": [
  "glass"
 ],
 "idea": "idea-1",
 "campaign": {
  "name": "The Reed Wraith",
  "description": "",
  "playerDescription": ""
 },
 "entries": [
  {
   "ref": "adventure:main",
   "type": "adventure",
   "name": "The Reed Wraith",
   "fields": {},
   "description": ""
  }
 ],
 "encounters": [],
 "sessions": [
  {
   "number": 1,
   "title": "",
   "adventure": "adventure:main",
   "sections": {}
  },
  {
   "number": 2,
   "title": "",
   "adventure": "adventure:main",
   "sections": {}
  },
  {
   "number": 3,
   "title": "",
   "adventure": "adventure:main",
   "sections": {}
  }
 ]
}
```

Gib nur das JSON aus. Wenn deine Antwort zu lang wird, hör einfach auf: Ich schreibe dann „weiter“, und du machst genau an der Stelle weiter.