# Venue kits (roadmap step 5): instructions for Codex

**Status: staged for later. Do not start the venue work until there is a brief for it or Mack asks.**

## Purpose
Dress every venue in the Godot game with reusable **style kits**. Track shape and venue style stay separate: a track is data (centerline, width, grade, bank), a venue kit is a style that is placed by rule along that centerline. Any track can wear any kit. About 30 kits carry the whole game (8 nations x wild / rural / urban, plus Ironhold caverns and Sundaran prestige as full separate sets). The 46 named venues are intermediate "prestige" locations built as small additions on top of those kits, and their named tracks come later.

## Style
Bold SMC. See `BOLD_SMC_ART_BIBLE.md` in this folder.

## How to build
- Start every kit with **temporary simple placeholders**, so all venues are raceable early. Replace each one as the real asset arrives. Keep placeholders easy to swap (one asset ID, one scene).
- Use the assets that already exist now, including the code-built set (about 251 variants, can be exported to glTF) and the GLBs already on disk.
- Mack makes new models with Hunyuan 3.5 from 2D turnarounds; the GLBs land in the asset folders.
- Greenvale fae and Sundaran overseas quarters wait for polish. Animated wildlife is a later priority. Dust/sandstorm and ice hazards are future game mechanics, not part of this pass. Arenas reuse the regional kits.

## Next asset batch
1. Modular timber entry gate (`nr_gate`)
2. Verge and corner markers (`ts_vergepost`)
3. Raised Greywood timber hall (`nr_stilt`)

## Reading the files
`venue-asset-inventory.md` is the summary. `venue-asset-inventory-assets.csv` has one row per asset: `id`, `category`, `name`, `reuse_tier` (U = universal, used by every venue; the other tiers are shared by biome or region, one nation's kit, or unique to one venue; build in that order for the most coverage soonest), `used_by`, `variants` (distinct models or material sets to make), `status_in_code_set` (what the old code-built game has: exists, partial or new), `code_reference`, `notes`, and the production columns `turnaround` (none / packaged / approved), `glb_on_disk` (yes / no / partial), `godot_integrated` (unverified / yes) and `production_notes`. `venue-asset-inventory-venues.csv` has one row per venue: `id`, `nation`, `base_setting`, `kind`, `biome`, `format`, `source`, `notes`. `godot-roadmap.md` shows where this step sits.

These are copies made 2026-12-10. The working rules in `..\..\AGENTS.md` still apply.
