# What is Quillmancer?

Quillmancer is a set of small TypeScript packages for tools that let a chat AI write a roleplaying campaign and then
check what it wrote. Nothing in it calls an AI service: the application builds a prompt, the game master pastes it
into the chat of their choice and pastes the answer back.

## The loop

1. **Idea.** The game master fills in a form (title, premise, tone, levels, wanted creatures). The
   [story format](/packages/story-format/) reads it tolerantly and checks it.
2. **Facts.** The [generators](/packages/generators/) roll a village, people or an encounter for a given seed, with
   the names, catalogues and chances of a [ruleset](/packages/). The facts keep the AI inside the rules and make the
   story concrete.
3. **Prompt.** The [prompt kit](/packages/prompt-kit/) assembles the idea, the facts and the format description into
   one prompt and shows its size before it is copied.
4. **Answer.** The pasted answer goes through the story format's reader, which repairs small slips (text around the
   JSON, comments, trailing commas) and reports them as hints.
5. **Check.** References, names and ruleset rules are checked; every finding has a JSON path.
6. **Correction.** If there are errors, the prompt kit builds a correction prompt for the same chat, and the loop
   repeats until the draft is clean.

The whole path, with a ruleset, is walked through in [From idea to checked campaign](/packages/ruleset-srd/walkthrough).

## Parts

| Part | Packages | What it is |
| --- | --- | --- |
| Core | `story-format`, `generators`, `prompt-kit` | System-neutral libraries. They depend on nothing and share one version. |
| Rulesets | `ruleset-srd`, `ruleset-oracles` | Data and rules of a game system for the engine and the format. Free sources only. |
| UI | `workshop-ui` | A Nuxt UI module for the campaign workshop. |
| Proofs of concept | `foundry`, `manuscript` | Small experiments (a converter, a book renderer). Private, no stable API. |

See [How the packages fit](/guide/packages) for the dependency rules and the versioning.
