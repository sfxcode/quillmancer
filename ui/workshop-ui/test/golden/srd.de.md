Du schreibst eine Kampagne für ein Tischrollenspiel als **ein JSON-Objekt** im unten beschriebenen Format. Ein Programm liest deine Antwort; alles, was Regeln folgt oder ausgewürfelt wird (Spielwerte, Läden, Beute), ergänzt es selbst. Du schreibst nur die **Geschichte**.

Schreibe alle Texte der Geschichte auf Deutsch. Schlüssel und Auswahlwerte bleiben genau wie beschrieben.

## Die Idee
- Titel: **The Silent Mill** (genau so übernehmen)
- Prämisse: The mill of a marsh village has stopped; a cult hides in its cellar.
- Schauplatz: A marsh village
- Ton: eerie, hopeful
- Stufe der Figuren: 2 bis 3
- Gruppe von 4 Spielern
- 2 Sitzungen zu je 4 Stunden
- Detailgrad: normal
- Tödlichkeit: normal
- Belohnungen: normal

## Gewünschte Wesen (genau diese Namen)
- Aboleth, guardian

## Namen, die genau so bleiben
- Saltmere

## Bausteine
### Plot
The group follows the missing miller.

## Regelfakten (SRD 5.2.1)
- Die Figuren haben Stufe 2 bis 3; nutze die Regeln und die Kreaturen der SRD 5.2.1.
- Hauptsiedlung: Dorf.
- Begegnungsbudget (Gefahr: mittel), Stufe 2: 150 EP pro Figur, 600 EP für 4 Figuren.
- Begegnungsbudget (Gefahr: mittel), Stufe 3: 225 EP pro Figur, 900 EP für 4 Figuren.
- Schreibe Kreaturen als creature:Name mit dem genauen SRD-Namen (englisch oder deutsch) und wähle Kreaturen, deren EP-Werte zum Budget passen.
- Magische Gegenstände dürfen als Belohnung vorkommen; gib jedem eine Seltenheit (common, uncommon, rare, very-rare, legendary, artifact).

## Format
One JSON object: `{ "format": "rpg-ai/story", "version": 1, "extensions": ["srd-5.2.1"], "campaign": {...}, "entries": [...], "encounters": [...], "sessions": [...] }`.

### campaign
- `name` (required), `description` (for the game master only), `playerDescription` (spoiler-free, for the players)

### entries
Every entry: `ref` (required, `type:key`, key in lower-case letters, digits and dashes, unique), `type` (required), `name` (required), optional `parent` (ref of an entry of the same type, e.g. a tavern inside a village), `tags` (list of words), `fields` (see below), `links`, `description` (for the game master), `playerInfo` (what the players may learn).

Types and their fields:
- `adventure`
- `place`. Fields: `size`: one of: hamlet, village, town, city (for settlements)
- `npc`. Fields: `statBlock`: the SRD creature whose stat block the npc uses, written like a link target: creature:Name
- `faction`
- `quest`
- `secret`
- `item`. Fields: `rarity`: one of: common, uncommon, rare, very-rare, legendary, artifact (for magic items)
- `clock`
- `event`
- `note`
- `table`

Extra keys: places may have `rumors` (`[{ "text", "truth", "source", "carrier" }]`, `truth` one of true, half, false, `source` the ref of what the rumor is about, `carrier` the ref of who spreads it) and `rooms` (key rooms only: `[{ "key", "name", "readAloud", "notes" }]`); npcs may have `conversations` (`[{ "title", "session" (number), "place" (ref), "quest" (ref), "occasion", "goal", "opening", "topics": [{ "topic", "answer", "withholds" }], "ending", "playerText" }]`). Core fields (inside `fields`): `clock` fields `segments` (whole number from 1) and `filled` (0 up to segments); `event` field `when` (free text); `table` field `die` (text such as "d6") and the key `rows` (`[{ "roll", "text" }]`, `text` required).

### links
`links: [{ "target": "type:key", "role": "..." }]` – one direction is enough. Roles: lives, works, member, leader, host, owner, hook, clue, seat, enemy, ally, at, target, patron; other roles are kept as free text.
Targets may also be: `creature:Name` (a creature of the SRD 5.2.1, by its English or German name (creature:Goblin Warrior)).

### encounters
`{ "ref": "enc:key", "name", "place" (ref), "participants": [...], "difficulty" (easy, medium, hard or deadly), "notes" }`; a participant is `{ "target": "npc:key" }` or `{ "target": "creature:Name", "count": 3, "name": "optional label" }`.

### sessions
`{ "number": 1, "title", "adventure" (ref), "sections": { ... } }`; sections: `characters`, `opening`, `scenes`, `secrets`, `places`, `npcs`, `encounters`, `rewards` (other names are allowed), each `{ "text", "links": ["type:key", ...] }` (`encounters` links `enc:` refs).

### Rules
- Only the JSON: no text before or after it, no comments, no trailing commas.
- Every ref you use must exist in the draft (except `creature:`); `parent` only within the same type.
- Every secret has at least 3 clues: links with role `clue` pointing to the secret, or rumors with the secret as `source`.
- In texts, `@[type:key]` mentions an entry by its ref.
- Texts are plain text or light Markdown (paragraphs, lists, **bold**, *italics*); no HTML.
- Leave out what you are unsure about rather than inventing keys or values.

## Das Gerüst zum Ausfüllen
Geh von diesem Gerüst aus: Umschlag behalten, Kampagne, Einträge, Begegnungen und Sitzungen ausfüllen.
```json
{
 "format": "rpg-ai/story",
 "version": 1,
 "extensions": [
  "srd-5.2.1"
 ],
 "idea": "idea-1",
 "campaign": {
  "name": "The Silent Mill",
  "description": "",
  "playerDescription": ""
 },
 "entries": [
  {
   "ref": "adventure:main",
   "type": "adventure",
   "name": "The Silent Mill",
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
  }
 ]
}
```

Gib nur das JSON aus. Wenn deine Antwort zu lang wird, hör einfach auf: Ich schreibe dann „weiter“, und du machst genau an der Stelle weiter.