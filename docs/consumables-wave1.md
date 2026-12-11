# Race supplies, wave 1 (pre-balance C1): schema and hand-off for X5

Rules: `src/arcade/consumables.js` (catalog, Dev Tools numbers, AI use), hooks in `src/arcade/race-core.js`
and `src/arcade/incidents.js`. Protocol fields: `docs/godot-race-protocol.md`, section 1.3.
Tests: `tests/consumables.test.js`. Parity fixture: `supplies` in `scripts/godot/fixtures.js`.

## The rule set (unchanged from the four original supplies)
- One supply slot. One activation per race (D-pad Right / H). Bought and equipped between Series only.
- One unit is spent per official Series race, used or not (`spendRaceItem`). Out of stock = later races carry none.
- Stock max 99 per item. No resale. Practice races spend nothing.
- New for wave 1: a press that can do nothing (horn with nothing ahead, salts/draught with no meter spent and
  nothing to cure) is refused and keeps the activation.

## Catalog (ids are final; numbers are Dev Tools defaults)
| id | name | tier | Gold | answers | otherwise |
|---|---|---|---|---|---|
| calming | Calming Draught | Standard | 70 | bolt | no bolting 25 s |
| grease | Axle Grease | Budget | 55 | wheel wobble (no wheel loss) | 15 Wear back, Wear gain x0.5, no wobble 20 s |
| salts | Smelling Salts | Budget | 50 | dropped reins (fumble) | 30 Nerve back |
| draught | Endurance Draught | Standard | 65 | stumble | 25 Endurance back |
| harness | Harness Oil | Budget | 45 | tangled traces | full whip stamina, no tangle 20 s |
| horn | Warding Horn | Standard | 75 | animal / spectator on track (100 m ahead) | refused if none |
| straps | Bracing Straps | Standard | 80 | debris, rubble, falling loads, cave collapse | 8 s: x0.3 damage, half the speed loss |
| charm | Ward Charm | Premium | 120 | any incident at its warning | next incident within 40 s fizzles |

Data for screens, all from `src/career/gear.js`:
- `GEAR[id] = {kind: 'consumable', name, text, answers, tier, wave: 1}` (the four originals have no `answers`/`tier`).
- `GEAR_PRICE[id]` (Gold, Dev Tools > Economy > Market gear prices).
- Art key: `BNT_ART_Consumable_<Name_With_Underscores>` (e.g. `BNT_ART_Consumable_Axle_Grease`); glyph fallback
  `SUPPLY_ICON[id]` in `src/management/stable/parts.js` until Mack's art lands.

Career state (unchanged shape, `s.m6.gear`, `src/career/m6/gear-state.js`):
`{version: 1, weapons: [], items: {id: count}, equipped: {weapon, item}}`. Commands: `m6.gearBuy {gearId}`,
`m6.gearEquip {kind: 'item', gearId|null}`. New helper for the preview: `supplyPlan(s, races)` returns
`{item, name, answers, stock, races, spend, left, short}`; `short > 0` = races that will run without a supply.

## X5 screens (Codex)
1. Market, Race supplies tab: already lists every consumable from `GEAR` (`src/management/town/market.js`). Add a
   column or line for `answers` and the tier; group "Heals" (4 originals) and "Incident answers" (`wave: 1`).
2. Stable gear / loadout: show the equipped supply's `answers` line so the player sees what it is for.
3. Race Day prep / Series entry: show `supplyPlan(s, seriesRaces)`; a plain warning line when `short > 0`
   ("2 races will run without a supply"). No pop-up, no new entry gate.
4. Godot race HUD: item pip shows `frame.racers[P].supply.left` while a ward runs; toast on `item.refused`;
   play `use` animation; horn sound on `horn`; end the incident visual at once when `item.cured` is set.
Do not edit `race-core.js`, `consumables.js`, protocol fixtures or the save format.

## Rivals
From Ironwheel up (Dev Tools `racing.shadow-supply.fromTier`, default 2) a rival's hidden shadow package
(`x.m6.shadow[id].item`) carries its program's supply: Speed harness, Handling salts, Combat straps,
Endurance grease; signature teams at Crownfire and above carry a Ward Charm. Rivals use them by plain
thresholds (`aiWants` in consumables.js): the answer when its incident shows, else the fallback when clearly worth it.

## Not in wave 1 (left for later)
Apothecary / Alchemist production and the Alchemy Lab; the other handoff items CON-005 to CON-026; Market
rarity for Premium items; supply-related telemetry metrics for quests.
