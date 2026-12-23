---
layout: home

hero:
  name: Quillmancer
  image:
    src: /logo.svg
    alt: Quillmancer logo
  text: Write tabletop RPG campaigns with any chat AI
  tagline: A story format, generators and prompt building blocks that work with any game system, plus free rulesets and a Nuxt workshop UI. Open source, plain TypeScript.
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: What is Quillmancer?
      link: /guide/
    - theme: alt
      text: Demo - SRD 5.2.1
      link: https://sfxcode.github.io/quillmancer/demo-srd/
    - theme: alt
      text: Demo - oracles
      link: https://sfxcode.github.io/quillmancer/demo-oracles/
    - theme: alt
      text: Demo - fantasy book
      link: https://sfxcode.github.io/quillmancer/demo-fantasy/
    - theme: alt
      text: GitHub
      link: https://github.com/sfxcode/quillmancer

features:
  - title: Story format
    details: One tolerant JSON format for campaigns that a chat AI writes. It repairs small slips, checks references and reports findings with their JSON path.
    link: /packages/story-format/
    linkText: story-format
  - title: Generators
    details: Seeded randomness, dice, tables and generators for villages, people and encounters. The game system only supplies names, catalogues and chances.
    link: /packages/generators/
    linkText: generators
  - title: Prompt kit
    details: Build prompts from blocks, show their size, clean the pasted answer and build the correction prompt when the check finds errors.
    link: /packages/prompt-kit/
    linkText: prompt-kit
  - title: Rulesets
    details: Free rulesets built from open sources, an SRD 5.2.1 reference set and Ironsworn's oracle tables, each with its own version and licence.
    link: /packages/ruleset-srd/
    linkText: ruleset-srd
  - title: Workshop UI
    details: A Nuxt UI module for the campaign workshop - collect an idea, keep versions and build the prompt from the installed rulesets.
    link: /packages/workshop-ui/
    linkText: workshop-ui
  - title: No AI service inside
    details: The application builds the prompt, the user pastes it into any chat AI and pastes the answer back. Nothing in the libraries calls a model; the demo apps can, optionally, through their own server.
    link: /guide/
    linkText: How it works
---

## See it work

Quillmancer turns the answer of a chat AI into a checked, importable RPG campaign. The workshop builds the prompt, you
paste it into any chat AI and paste the answer back; the story format reads, repairs and checks it.

![The story viewer of the workshop: the adventure The Drowned Bell of Saltmere with sessions, places, people, secrets and encounters](/screenshots/workshop-story.png)

![The prompt builder: a ready prompt with the idea, the wanted creatures and the format description](/screenshots/workshop-prompt.png)

![Seeded generators of the Ironsworn oracles demo with the dice steps of every roll](/screenshots/oracles-generators.png)

Screenshots of the [demo apps](/guide/demos). The Drowned Bell uses SRD 5.2.1 content (CC BY 4.0, Wizards of the Coast); the
oracle tables are from Ironsworn (CC BY 4.0, Shawn Tomkin).
