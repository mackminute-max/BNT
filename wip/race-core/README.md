# Work in progress: headless race core (paused 2026-12-10)

Not built or imported. Drafts for src/arcade/race-core.js:
- core-head.js: header (imports, seeded RNG, emit/banner/gesture helpers).
- core-body.js: rules extracted from race.js (racers, AI, damage, combat, arena, outcome), view calls turned into events.
- xf.py / core-draft.js: the extraction script and its raw input (race.js line ranges at commit 89d438e).

Still to do: footer (pose(), buildPools, step(), pause/withdraw, finish/results, simulate, API),
race.js rewritten as the view over the core, career-options.js, headless.js + protocol + Node
companion, Chrome-vs-Node parity harness and fixtures, tests.
