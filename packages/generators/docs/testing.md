# Testing

Generators are only useful when they are reproducible: a game master shares a seed, a preview must equal what is
saved, and a refactoring must not change a single result. Three kinds of tests keep it that way.

## 1. Unit tests of the package

`test/` holds tests per module, run with Vitest (`pnpm vitest run packages/generators`). They use
`createRng(seed)` or a fixed sequence (`() => 0.3`) for exact expectations, and many seeds for statistical ones
("heavy values win in more than 90 % of 200 seeds").

## 2. Conformance

Every ruleset – the neutral one in this package, and each host's own – runs `checkConformance` with sample inputs
(see [rulesets.md](rulesets.md#conformance)). It catches empty lists, broken templates, values out of range, a
generator that throws, results that differ for the same seed, and draws or ids from `Math.random`.

To prove the check works, break it once on purpose (for example, make an id source random) and see it report
`notDeterministic` and `unseededRandom`.

## 3. Golden snapshots in the host

Before any generator code moves or changes shape, the host records its current output as snapshots:

1. Write cases that reach every branch (options, edge inputs, rerolls) with fixed seeds and a fixed clock.
2. Record them against the **unchanged** code and commit them on their own.
3. Move or refactor the code.
4. All snapshots must stay unchanged. A changed snapshot means the draws changed: find out why before going on.

Large outputs are stored as a hash of sorted JSON plus the character count, so the snapshot file stays small. Ids
are left out where they are random.

## Rules that keep results stable

- Every draw comes from the rng passed in, in a fixed order. Never call `Math.random` in a generator.
- Draw even when a choice decides the result, if later draws would otherwise shift (`rollFeatures` with
  `drawAlways`).
- Ids come from the context (`ids`) or `nextId()`, on their own stream, never from the result's rng.
- A composite passes its own rng to the generators it calls, so calling them by name gives the same results as
  calling them directly.
- When results for a seed change on purpose (new data, a fixed rule), raise the ruleset's `version`.
