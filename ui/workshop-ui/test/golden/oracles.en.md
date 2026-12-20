You write a campaign for a tabletop roleplaying game as **one JSON object** in the format described below. A program reads your answer; everything that follows rules or is rolled (stat blocks, shops, loot) it adds itself. You write only the **story**.

Write all story texts in English. Keys and choice values stay exactly as described.

## The idea
- Title: **The Silent Mill** (use exactly this name)
- Premise: The mill of a marsh village has stopped; a cult hides in its cellar.
- Setting: A marsh village
- Tone: eerie, hopeful
- Level of the characters: 2 to 3
- Group of 4 players
- 2 sessions of 4 hours each
- Level of detail: normal
- Lethality: normal
- Rewards: normal

## Wanted creatures (use exactly these names)
- Aboleth, guardian

## Names to keep exactly
- Saltmere

## Building blocks
### Plot
The group follows the missing miller.

## Name styles (Ironsworn oracles)
Give people of these peoples names in the style of the examples; invent new names in the same style.
- Ironlanders: Verena, Valeri, Vigo, Setara, Parcell, Kormak
- Elves: Kendalanu, Dorosi, Anatu, Cybela, Nessana, Vidarna

## Format
One JSON object: `{ "format": "quillmancer/story", "version": 1, "extensions": ["ironsworn-oracles"], "campaign": {...}, "entries": [...], "encounters": [...], "sessions": [...] }`.

### campaign
- `name` (required), `description` (for the game master only), `playerDescription` (spoiler-free, for the players)

### entries
Every entry: `ref` (required, `type:key`, key in lower-case letters, digits and dashes, unique), `type` (required), `name` (required), optional `parent` (ref of an entry of the same type, e.g. a tavern inside a village), `tags` (list of words), `fields` (see below), `links`, `description` (for the game master), `playerInfo` (what the players may learn).

Types and their fields:
- `adventure`
- `place`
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

### encounters
`{ "ref": "enc:key", "name", "place" (ref), "participants": [...], "difficulty" (easy, medium, hard or deadly), "notes" }`; a participant is `{ "target": "npc:key" }`.

### sessions
`{ "number": 1, "title", "adventure" (ref), "sections": { ... } }`; sections: `characters`, `opening`, `scenes`, `secrets`, `places`, `npcs`, `encounters`, `rewards` (other names are allowed), each `{ "text", "links": ["type:key", ...] }` (`encounters` links `enc:` refs).

### Rules
- Only the JSON: no text before or after it, no comments, no trailing commas.
- Every ref you use must exist in the draft; `parent` only within the same type.
- Every secret has at least 3 clues: links with role `clue` pointing to the secret, or rumors with the secret as `source`.
- In texts, `@[type:key]` mentions an entry by its ref.
- Texts are plain text or light Markdown (paragraphs, lists, **bold**, *italics*); no HTML.
- Leave out what you are unsure about rather than inventing keys or values.

## The frame to fill
Start from this frame: keep the envelope, fill in the campaign, the entries, the encounters and the sessions.
```json
{
 "format": "quillmancer/story",
 "version": 1,
 "extensions": [
  "ironsworn-oracles"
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

Output only the JSON. If your answer gets too long, just stop: I will write "continue" and you carry on exactly where you stopped.