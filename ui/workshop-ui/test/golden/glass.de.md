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
One JSON object: `{ "format": "rpg-ai/story", "version": 1, "extensions": ["glass"], "campaign": {...}, "entries": [...], "encounters": [...], "sessions": [...] }`.

### campaign
- `name` (required), `description` (for the game master only), `playerDescription` (spoiler-free, for the players)

### entries
Every entry: `ref` (required, `type:key`, key in lower-case letters, digits and dashes, unique), `type` (required), `name` (required), optional `parent` (ref of an entry of the same type, e.g. a tavern inside a village), `tags` (list of words), `fields` (see below), `links`, `description` (for the game master), `playerInfo` (what the players may learn).

Types and their fields:
- `adventure`
- `place`. Fields: `tide`: one of: low, high
- `npc`
- `faction`
- `quest`
- `secret`
- `item`
- `clock`
- `event`
- `note`
- `table`

Extra keys: places may have `rumors` (`[{ "text", "truth", "source", "carrier" }]`, `truth` one of true, half, false, `source` the ref of what the rumor is about, `carrier` the ref of who spreads it) and `rooms` (key rooms only: `[{ "key", "name", "readAloud", "notes" }]`); npcs may have `conversations` (`[{ "title", "session" (number), "place" (ref), "quest" (ref), "occasion", "goal", "opening", "topics": [{ "topic", "answer", "withholds" }], "ending", "playerText" }]`). Core fields (inside `fields`): `clock` fields `segments` (whole number from 1) and `filled` (0 up to segments); `event` field `when` (free text); `table` field `die` (text such as "d6") and the key `rows` (`[{ "roll", "text" }]`, `text` required).

### links
`links: [{ "target": "type:key", "role": "..." }]` – one direction is enough. Roles: lives, works, member, leader, host, owner, hook, clue, seat, enemy, ally, at, target, patron; other roles are kept as free text.
Targets may also be: `creature:Name` (a creature of the catalogue, exact name).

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