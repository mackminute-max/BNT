# Godot roadmap (draft, 2026-12-09)

Architecture: Godot = desktop app + 3D race + race UI. JS Arcade engine (Node companion) = race authority. Management screens = existing HTML in a WebView. Target = FULL game. HTML build stays as reference until parity.
Models: Opus = rules/authority/protocol; Sonnet = integration, UI, builds; Haiku = data entry/text; Codex = Godot-side art, rigs, scene and export work (see below).

## Division of labor
- Claude threads own: JS engine extraction, protocol, career/management, tests, parity harness.
- Codex owns (Godot project, in Claude Work folder or its own repo folder): rigs and gaits, venue kits, terrain fitting, prop placement tools, race HUD scenes, VFX, audio hookup, Windows export.
- Contract between them: docs/godot-protocol.md (versioned), fixtures, and the parity harness. Neither side edits the other's code; changes go through the contract file.
- Codex-as-agent mechanism is unverified. Options to check in step 0: (a) a Claude remote-control thread runs the Codex CLI on Mack's PC (codex exec with a brief file); (b) Mack pastes a brief into Codex; (c) Codex reads briefs from Claude Work/briefs and writes reports to Claude Work/reports. Start with (c)+(b), try (a).

## Steps
0. Codex agent setup (Sonnet thread, small): test whether the Codex CLI can be driven from a thread; define Claude Work/briefs and reports layout; AGENTS.md for Codex with project rules (terminology, UI rules, no light text on ledgers, no pop-ups). 
1. Headless race extraction + protocol v1 (Opus). RUNNING. Output: godot-protocol.md, parity fixtures, PR on main.
2. Protocol client in Godot (Codex): replace bridge.mjs patch path with the source-level companion; handshake, snapshots, input, events, result. Acceptance: parity fixtures replay in Godot. Claude reviews contract conformance (Sonnet).
3. Shell + seam hardening (Sonnet): launcher, companion lifecycle and crash handling, WebView2 bundling, management-to-race round trip with duplicate-safe results, Wrap-Up after return, save location (real files), controller focus handoff. 
4. Track snapshot to Godot track builder (Codex): ribbon mesh from centerline/width/grade/bank, edge terrain fitting rules (blend, falloff, skirts) that work for any track. Acceptance: all 15+ tracks build without hand fitting.
5. Venue kits (Codex, art direction by Mack): per-nation style kit (terrain materials, sky/lighting, prop set, dressing rules along centerline); hand-authored overrides for hero tracks via the scenery editor. Haiku/Sonnet: venue data tables.
6. Horse + beast rigs and gaits (Codex): pending item 18; re-rig, walk/trot/canter/gallop, species styles, then drivers, chariots with swappable gear.
7. Race HUD, pause, intro, results in Godot (Codex), matching management look; sound events wired to Sonniss/CC0 sources (Sonnet maps events).
8. Full-game build 1 (Sonnet): everything in one Windows package, clean-machine test, offline, controller, 2 consecutive races, restart. Test guide for Mack.
9. Balance audit of Staff/Facilities/Fittings with a working race (Opus rules, Sonnet runs paired-race batches headless in Node, no rendering needed).
10. Polish and release: shutdown/shader messages, attribution files, installer, optional Steam prep, then retire HTML as a delivery format.

## Parallelism
Steps 1 and 0 now. After 1: step 2 (Codex) and 3 (Sonnet) in parallel. After 2: 4, 6, 7 in parallel (Codex, separate scenes). 5 follows 4. 8 after 3,5,6,7. 9 can start as soon as headless races run (after step 1), without waiting for Godot visuals.

## Cost notes
Codex work does not use the Claude plan. Keep Claude threads short, one per step; Opus only for 1, 9 rules. Browser/Godot play-throughs saved as scripts.

## Horse rig (step 6) direction from Mack, 2026-12-10
CORRECTED (Mack 2026-12-10): Codex tries FIRST with this brief; if the result is not good, bring it back to a Claude thread. Brief: start from scratch, do NOT try to repair the existing rig. First research and find existing solutions/animations (free rigged quadruped horse models, gait animation sets, procedural quadruped gait/IK approaches for Godot), then build the rig and gaits (walk, trot, canter, gallop) around the chosen solution. Reference suggested by Mack: https://github.com/MaimoonHossain/3D-Horse-Animation . Check licenses; CC0 first. Held until after step 1.

## Updates 2026-12-10 1:13 AM PT (Mack, AFK)
- Step 5 does not wait for assets: venue kits start with simple temporary placeholders, filled in as assets are built; use currently available assets (251 existing in code-built set, export to glTF). Inventory: plans/venue-asset-inventory.md (756 assets, 30 style kits).
- NEW step 6.5: revisit driver rigs and animations so they work with all in-game actions (steering, whip, weapons, abilities, items, reactions, celebrations, damage/fear, gestures). Run after step 6 (horse) and the Godot HUD/events exist; Codex first.
- Authorization: coordinator manages the build through step 8 (first full-game Windows build and test guide, Sonnet) while Mack is AFK; keeps Claude threads and Codex moving; defaults used for open questions (30 kits, named venues as variants).

## Venue decisions (Mack 2026-12-10 1:29 AM PT)
1. The 46 named venues are real but act as intermediate "prestige" locations supplementing procedural regional events (named tracks come later).
2. Greenvale fae and Sundaran overseas quarters: polish phase, not first pass.
3. Ironhold caverns and Sundaran prestige: keep as full separate sets (caverns = looks great; Sundaran prestige = endgame races).
4. Art style: Bold SMC (evolution of Dark Deco). Bible: design-refs/Blood_and_Thunder_Bold_SMC_Art_Bible_v1.0.md. Existing assets port with that in mind.
5. Authoring: a mix by importance. Hero assets get the most attention; simple background assets = code plus Codex meshes. Mack generates models with Hunyuan 3.5 from 2D turnarounds (drivers, horses, chariots, existing Godot set dressing except barn and gate).
6. Wildlife/livestock animated in background: yes, later priority.
7. Dust/sandstorm weather and ice hazards = NEW MECHANICS, introduced in a later management/race events update, not visuals-only now.
8. Arena dressing uses the regional venue kits; arena events come with the later event update.
