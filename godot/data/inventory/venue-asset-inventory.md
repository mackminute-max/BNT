# Venue Asset Inventory for the Godot build

Sources: Vaern Eight Nations canon (sections 2, 7, 15, 18 per nation), Ancestry and Beast bibles, `refs/venues` and `refs/arenas` panels, `new-tracks-for-management.md`, and `src/arcade/venues.js`, `venues-hd*.js`, `nature-hd.js`, `tracks.js`, `arenas.js` on main.
Complete data: [assets CSV](/mnt/project-files/plans/venue-asset-inventory-assets.csv) (278 rows) and [venues CSV](/mnt/project-files/plans/venue-asset-inventory-venues.csv) (100 rows).
Rule kept: **track = data, venue = style kit** dressed by rule along the centerline. Nothing here is track-specific except the "venue-unique" tier.

## Suggested next batch (next turnarounds)

1. Modular timber entry gate (extends nr_gate; pairs with the fence and banner stand).
2. Verge and corner markers (ts_vergepost; completes the trackside kit with fence and banner).
3. Raised Greywood timber hall (nr_stilt): fills the Greywood landmark gap.

## 1. Venue list

| Group | Count | What |
|---|---|---|
| Base venues | 24 | 8 nations x wild / rural / urban (all exist as code sets) |
| Special sets | 6 | Ironhold caverns (wild/rural/urban), Sundaran prestige (wild/rural/urban) |
| Lore locales | 46 | Named lore venues. Each is a base setting plus a small "delta" of unique landmarks: N1 six territories, N2 five, N3 five, N4 five, N5 ten venues in five cities, N6 five hordes, N7 five provinces, N8 five domains |
| Arenas | 8 | Ring, Ring of Walls, Yard, Yard of Blocks, Crossing, Crossing of Pillars, Twin Rings, connected districts (wear any nation kit) |
| Jousting lists | 1 | |
| Short tracks | 15 | Shape only, take any venue kit |

So **30 style kits** carry the whole game; the 46 locales are cheap variants on top. The canon says its venue names are provisional, so locale deltas are the safest place to defer art.

## 2. Per-nation dressing the lore supports

| Nation | Architecture | Terrain / biome | Vegetation | Landmarks and cultural props |
|---|---|---|---|---|
| N1 Northreach | heavy timber frames on stone, steep roofs, fortified halls, courtyards; strongly regional (Stonepeak massive stone, Ironmarch fortifications, Eastford warehouses, Redgrass ranch compounds, Greywood tree-adapted timber) | cold highland, grazing, forested valleys, thaw mud | pine, birch, heather, grass | standing stones, territory banners, High Moot, sheep, stumps/logs |
| N2 Frosthall | unified dressed stone, timber, slate, plaster; paired towers, twin arches, heraldic galleries, walled manors | rolling farm hills, lakes, snowy north (not a frozen waste) | snow pine, bare orchard | royal gatehouse, harbor quay (Keldhaven), foundry row (Bronzegate), lakeside pier, pass fortress |
| N3 Greenvale | colourful organic: tiled/thatched cottages, merchant houses, stone bridges, quays, treetop walkways; selective fae curves | Heartlands, Riverlands, Great Woodlands | oak, willow, orchards, vineyards, flowers, mushrooms | watermills, windmills, hill houses (halfling), sacred groves, festival bunting, Assembly hall |
| N4 Ironhold | monumental engineered stone: arches, terraces, viaducts, tunnels, foundries, guild houses with emblems | mountain terraces, forge valleys, lower marches; caverns with lava | sparse pine, cavern fungus | guild houses, waterwheels, terraces, ram pens, Iron Crown arena, lava, crystals |
| N5 Sundaran | classical colonnades, plazas, baths, fountains, harbor infrastructure, spectacular arenas | coast, sunfields, harbors | olive, palm, cypress, vines | docks, ships, lighthouse, Hippodrome, Sunspire, overseas quarter (Tortle, Sea Elf), prestige palace |
| N6 Karthen | stone-and-timber towns beside yurts and wagons; painted carved symbols, not crude | grassland, red uplands, river marches, badlands | shrub, acacia, dry grass | horde banners, totems, Great Horn Arena, red mesas, caravan, Grun'Jho pens |
| N7 Velmora | monumental geometric stone, forums, bronze fittings, barracks, dragon imagery | plains, highland marches, coast, frontier | cypress, vines | aqueducts, ziggurat, dragon monuments, road walls, frontier fort, drake stables |
| N8 Zarashi | shade: colonnades, covered walks, carved screens, slender towers, reflecting pools, underground water channels; sandstone/ivory/turquoise/gold/dusk violet | dunes, oasis basins, plateaus, canyons | palm, date palm, cactus | oasis, observatory, ancient stone roads, canyon cliff homes, dunes, rugs |

## 3. Master asset list (summary; every row is in the CSV)

Counting rule: **variants** = distinct models/material sets to author. 278 asset rows, **756 variants**.

| Category | Rows | Variants |
|---|---|---|
| building | 139 | 249 |
| crowd/banner | 6 | 99 |
| trackside structure | 17 | 81 |
| prop | 22 | 65 |
| vegetation | 21 | 61 |
| sky/lighting | 19 | 58 |
| terrain material | 22 | 54 |
| rock/terrain feature | 11 | 53 |
| hazard | 8 | 23 |
| effect | 13 | 13 |

## 4. Totals by reuse tier

| Tier | Variants | Meaning |
|---|---|---|
| Universal | 135 | used by every venue (roads, barriers, stands frames, crowd, weather, hazards) |
| Shared by biome/region | 267 | used by several nations (ground, sky, trees, rocks, cliffs, dunes) |
| Nation kit | 300 | all venues of one nation (buildings, stands skin, flags, gantry) |
| Venue-unique | 54 | one locale only (flags, guild emblems, set pieces) |

Reusable (universal + shared + nation) = **702 (93%)**; venue-unique = **54 (7%)**.
Of the 756: **251 exist** in the code-built set, **231 partly exist** (colour/mesh in code, needs a real texture or rebuild), **274 are new** from the lore.

### Suggested build order (cheapest coverage first)

| Phase | Variants | Gives you |
|---|---|---|
| 1. Universal core + biome ground, sky, trees, rocks, effects | 282 | all 30 base kits raceable with generic dressing in Godot |
| 2. Port existing nation building kits + stands/gantry skins | 167 | each nation looks like itself (what Mack sees today) |
| 3. Remaining biome-shared new pieces (badlands, canyon, mesa, marsh, cliffs, dunes, waterfalls, ice) | 120 | Karthen/Zarashi/Velmora frontier and Northreach regions complete |
| 4. New nation landmarks from lore (gatehouse, guild houses, hippodromes, observatory...) | 133 | all 46 locales distinct enough to name |
| 5. Venue-unique flags, emblems, set pieces | 54 | polish; safe to defer |

Phase 1+2 (449 variants, 59%) already yields 30 distinct kits.

## 5. What already exists in the code-built set

- About **251 variants exist** and are mostly procedural geometry (primitives, lathe, painted vertex colours): all 9 biomes (ground/sky/hills colour), 4 times of day, 5 weather states, 7 tree kinds, rocks, ~110 building/landmark models across 8 nations plus Ironhold caverns and Sundaran prestige, 26 crowd/driver bodies (people-hd), grandstand and gantry detail, arena obstacles.
- Practical porting route: export the Three.js meshes to glTF with a script (GLTFExporter in Node), then re-material in Godot. Cost is conversion, not authoring. Procedural ones can be regenerated at build time.
- Still old-style in code and likely to be replaced rather than ported: tent, longhouse, cairn, icelake, haybales, generic rocks, stands/crowd/start gantry, field/paddock (listed open in the detail-upgrade notes), plus tracks with logged clipping issues.
- Colour-only items (ground, sky, hills) need real Godot materials/meshes: counted as "partial".

## 6. Decisions (Mack 2026-12-10; open questions closed)

1. **Style:** Bold SMC (design-refs/Blood_and_Thunder_Bold_SMC_Art_Bible_v1.0.md). Existing code-built assets port with that in mind.
2. **46 locales:** real named prestige venues on top of procedural regional events (named tracks come later).
3. **Fae (Greenvale) and Sundaran overseas quarters:** polish phase, not first pass.
4. **Ironhold caverns and Sundaran prestige:** both stay full separate sets.
5. **Authoring:** mixed by importance. Hero assets get most attention; simple background assets = code plus Codex meshes. Mack makes models in Hunyuan 3.5 from 2D turnarounds (drivers, horses, chariots, Godot set dressing except barn and gate).
6. **Wildlife/livestock animation:** yes, later priority.
7. **Dust/sandstorm and ice:** new mechanics in a later management/race events update, not visuals-only now.
8. **Arenas:** use regional venue kits; arena events come with the later event update.

## 7. Production status (separate from legacy code-built coverage)

`status_in_code_set` (251 exists / 231 partial) describes the code-built set only. The assets CSV now has `turnaround` (none/packaged/approved), `glb_on_disk` (yes/no/partial) and `godot_integrated` (unverified/yes). Filled from the GPT review (files verified on disk; nothing confirmed in Godot; none marked "approved" yet):

| Asset ID | Turnaround | GLB | Note |
|---|---|---|---|
| nr_cottage, barn, stable | packaged | no | barn and closed-door stable are shared rows; other nations need skins |
| ts_barrier (fence-run) | packaged | no | visual match only; collision/placement unverified |
| ts_banner_pole | packaged | yes | Northreach only |
| vg_tree_pine | packaged | no | two pines |
| rk_standing | packaged | no | two cairns |
| rk_rocks | packaged | partial | 4 shapes dry+snowy; GLBs for dry split block and dry leaning monolith |
| tm_road_dirt, tm_road_gravel, tm_ground_highland, tm_ground_frost (+ snow-packed road, closest) | packaged | no | terrain starter pack (packed dirt, loose gravel, cold grass and soil, thin snow) |

Added as new rows (from the GPT turnaround packages): nr_hut, nr_lodge, nr_forge_shelter, nr_small_building (GLB on disk; confirm what it depicts, may duplicate another row). All packaged, Godot unverified. CSV now 282 rows (+4 variants, 760).

## 8. Dependencies by asset ID (replacing shorthand in locale notes)

- **Festival** dressing = cb_festival (bunting, ribbons, maypole, lanterns, confetti) plus pr_lantern; used by Goldmeadow/Bramblewick (N3), Maravento (N5, with sd_festival_spire), Wintermere (N2).
- **Dune** = rk_dune + tm_ground_desert (+ zs_navmark, vg_tree_dead); Singing Dunes (N8), steppe edge (N6).
- **Canyon** = rk_cliff (canyon variants) + tm_ground_canyon + zs_cliff_homes; Vaelisar/Aeltharis (N8), Dustbreak (N6, with tm_ground_badlands, rk_mesa).
- Raise any further shorthand to IDs when a locale is scheduled.

## 9. Crowd row (cb_crowd)

"26" = 13 ancestries x 2 sexes = 26 **bodies**. "3 poses" (idle, cheer, wave) are **not** 78 separate models. Recommendation: one shared skeleton/rig and three shared animation clips retargeted to all 26 bodies (cb_crowd_cloth supplies the colour swaps). Estimate as 26 meshes + 3 clips, not 78 deliverables, unless the bodies differ so much that retargeting fails.

