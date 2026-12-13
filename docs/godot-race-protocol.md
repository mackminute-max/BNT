# Godot race protocol (bnt-race, version 1.4)

The arcade race rules run in Node: `src/arcade/race-core.js` behind the companion
`scripts/godot/race-companion.mjs`. Godot draws the race and reads the controller. Node is the race
authority, and Godot never decides an outcome. The browser build runs the same core under
`src/arcade/race.js`, which is now only the view, and stays the reference.

```
Godot (client)  <-- newline-delimited JSON -->  race-companion.mjs (Node)  -->  race-core.js
                                                     |
                                                     +-- result ledger (duplicate-safe) --> career
```

## Transport

- One JSON object per line (UTF-8, `\n`). Every message has a type `t`. A line longer than 65,536
  bytes is refused. Only the companion sends large lines (track snapshots, about 30-40 KB).
- **stdio** (default): Godot starts `node scripts/godot/race-companion.mjs` as a child process.
- **TCP**: `--port 47800` listens on 127.0.0.1 only, one client at a time. A second client gets
  `error busy`.
- `--results <dir>` keeps each accepted result as `<dir>/<raceId>.json`, so a result sent again
  after a restart is still recognised.
- Replies come in the order the messages were sent. Each message gets zero or more replies.

## Clock: lockstep

The rules run in fixed steps of 1/120 s (`stepHz: 120`). Godot owns the clock. Each `input`
message says how many steps to run (`steps`, from 0 to 120) with those controls, and gets back one
`frame`. At 60 fps, send `steps: 2` per frame, or carry the remainder of an accumulator the way
race.js does. Nothing runs between messages. A stalled client therefore pauses the race, and a
replay is just the list of input messages.

Determinism: with the same seed, config and input messages, a race is identical bit for bit in any
JS engine. The rules use `src/arcade/dmath.js` for sin, cos, atan2, exp and hypot, and seeded RNGs
(`src/arcade/rng.js`). Cosmetic randomness stays in the view. `scripts/godot/parity.mjs` checks
Chrome against Node.

## Version 1.1 (additive)

Version 1.1 only adds fields, so a version 1 client keeps working and ignores them. The handshake
still negotiates `version: 1`, and `welcome.minor: 1` says the companion sends the 1.1 fields.

| where | field | meaning |
|---|---|---|
| `raceReady.timing` | `swing` | seconds a weapon swing (or throw) lasts |
| | `strikeAt` | where in the swing the strike lands, as a fraction (0.5) |
| | `lanceCouch` | seconds a fully lowered lance stays couched; held longer, the tip sags |
| `frame.racers[]` | `brake`, `throttle` | the pedals (0..1) the rules used in the last step, for the AI too |
| | `braking` | `brake > 0.05` |
| | `swingPhase` | `null` when not swinging; otherwise 0 (drawn back) to 1 (done), and the strike lands at `timing.strikeAt` |
| | `swingLeft`, `swingCooldown` | seconds left in the swing, and until the next one is allowed |
| | `lanceHeld` | seconds the lance has been fully lowered: the joust lance in a joust, the Combat lance otherwise |
| | `couched` | fully lowered and held for less than `timing.lanceCouch` |
| `frame` | `finishOrder` | ids of the turnouts that have finished, in order |
| `result` | `order` | the full official order: `[{id, place, finished, wrecked, time}]`, finishers first and then the wrecked (in practice, the player alone) |

The existing `swing` (side, -1/0/1), `lance` (how far it is lowered, 0..1) and `lanceSide`
fields are unchanged. The `finish` event (with `place`) still fires as each turnout crosses the line.

## Version 1.2 (additive): incidents, hazards, set pieces, opportunities, grudge rivals

Still `version: 1` in the handshake; `welcome.minor: 2` says the companion sends the 1.2 fields. A 1.0 or
1.1 client keeps working and simply does not draw them. Rules: `src/arcade/incidents.js` (R1),
`src/arcade/setpieces.js` and `src/arcade/opportunities.js` (R2), all inside `race-core.js`, all on their
own seeded streams (so with none of them fired a race is unchanged), all checked Chrome against Node.

**Input change (F3).** The player no longer moves the Strategy ladder in a race. `presses.stratUp` and
`presses.stratDown` are still accepted and ignored. Godot should drop the strategy HUD and leave
D-pad up/down unbound in a race. The player's own driver now calls Strategies by temperament (the same
coach as the rivals), so `frame.racers[].strategy` still changes for the player.

### Turnout incidents

Each is warned before it bites (`incident.warn`, then `incident.start` when the tell is over), lasts
`dur` seconds, and ends with `incident.end {outcome}`. A turnout meets at most 2 a race, 20 s apart
(an animal strike can set off a bolt sooner, inside the same budget). The answer is the same for all:
lift off or rein in (`throttle < 0.5` or `brake > 0.2`); for a tangle, don't whip; a wobble settles
after 1 s below 80% pace.

| kind | tell (warn) | what to draw while active | failed answer |
|---|---|---|---|
| `bolt` | 1.0 s: ears back, heads tossing | the pair surging and dragging to `side` (+1 left, -1 right) | pulled into the wall |
| `stumble` | 0.6 s: a beast drops its head | the beast on `side` stumbles; turnout slows | more beast damage, driver jolted in a slide |
| `tangle` | 0.8 s: the pair fall out of step | the pair crossing in the traces, slow | beast damage if whipped |
| `wobble` | 0.8 s: the wheel shimmies | the `side` wheel wobbling, chariot shaking | `incident.wheelOff` when Wear < 45, else a bent rim |
| `fumble` | 0.5 s: the driver grabs at the reins | driver flailing, reins slack | steering lost for 1.8 s |

`incident.wheelOff {side, piece}`: the wheel comes away as a rolling debris piece (`piece` is its debris
id, `kind: "wheel"`); from then on `frame.racers[].limp` is the side of the lost wheel (draw the chariot
dragging on its axle). `incident.crashAhead {r, wreck, dist}` is a yellow flag for each turnout behind a
fresh wreck (never counted).

### Track hazards

`frame.hazards[]`: `{id, kind, variant, phase, s, d, x, y, z, r, vd, side, left, target}`.

| kind | variant (by venue) | phases |
|---|---|---|
| `animal` | dog, goat, elk, deer, jackal, boar, cave goat | `warn` standing at the rail (1.6 s), `live` running across at `vd` m/s, gone when across or struck |
| `spectator` | spectator | `warn` climbing the rail (1.4 s), `live` running across, `down` (a body on the track for 25 s) once struck |
| `load` | barrels, hay cart, fallen log, ore cart | `warn` tottering at the `side` edge (1.5 s), then `hazard.fall` and it becomes debris (`kind: "load"`) |

Events: `hazard.warn {hazard, r}` (r = the turnout it was set ahead of), `hazard.live`, `hazard.hit {r, hazard}`,
`hazard.down`, `hazard.fall {hazard, debris[]}`, `hazard.clear`. A load covers at most 45% of the width from its
own wall.

### Track set pieces (cave collapse)

`frame.setpieces[]` (only once triggered): `{id, kind, name, phase, forced, s0, s1, band, lane, side, x, z, warn, left, vfx}`.
`phase` is `warn` (rumble and dust for `warn` seconds, `left` counting down) then `down` (rubble lies in
`s0..s1` across `band` [d from, d to]; `lane` is the clear lane). `vfx` lists what to show in the phase:
warn `rumble, dust, cracks, shake`; fall `rocks, dust, shake`. `x, z` is the middle of the fall.

Events: `setpiece.warn {setpiece}`, `setpiece.fall {setpiece, rubble[]}` (debris ids), `setpiece.hit {r, setpiece}`
(a rock landed on a turnout). The rubble is in `frame.debris[]` with `kind: "rubble"`, `heavy: true` and `r`
(radius): spawn a rock mesh of that size at each; heavy pieces barely move. Ironhold cavern settings only
(`cwild`, `crural`, `curban`), 40% of races, certain in the Ironhold prestige race. One set piece a race at most.

### Opportunities and grudge rivals

`opportunity {r, kind, name, top, time, nerve}`: `crowdRoar`, `lastLapRally`, `rivalMistake`, `perfectRecovery`,
`divineFavor`; one per turnout a race. `frame.racers[].opportunity` is `{kind, left}` while a speed boost runs.
`rival.profile {r, profile, grudge}`: `grudgeMatch`, `aggressor`, `reconciled` at the start, `desperate` when a rival
in the back half turns desperate in the last fifth. `frame.racers[].grudge` and `desperate` carry the same.
Combat and jousts only.

### Other 1.2 fields

| where | field | meaning |
|---|---|---|
| `raceReady.rules` | `incidents`, `setPieces`, `grudges[]` | whether this race runs them; grudge rivals `{id, grudge, profile}` |
| `frame.racers[]` | `incident` | `{id, kind, phase: warn/active, left, side, eased}` or null; `eased` = the answer is being given |
| | `limp` | 0, or the side (+1/-1) of a lost wheel |
| `frame.debris[]` | `kind`, `wheel`, `variant`, `heavy`, `r` | `wreck` (planks), `wheel`, `load` (with variant) or `rubble` (heavy, radius r) |
| `result` | `incidents[]` | `{t, id, kind, outcome}`: every incident and hazard strike (`recovered`, `failed`, `wheelOff`, `wrecked`, `finished`, `hit`, `fell`) |
| | `opportunities[]`, `setpieces[]` | `{t, id, kind}`; `{id, kind, forced, rubble}` |

None of these are part of `outcome` or the result digest, so the career sees the same outcome shape as before.
Fixture configs (`kind: "fixture"`) leave incidents and set pieces off unless `opts.incidents` / `opts.setPieces`
are true; `opts.meters {wear, strain, fatigue}`, `opts.grudge` and `opts.prestige` set up a test race.

## Version 1.3 (additive): race supplies, wave 1

Still `version: 1`; `welcome.minor: 3`. Rules: `src/arcade/consumables.js` (pre-balance C1), called from
`race-core.js`. No random numbers, so a race where nobody carries a wave-1 supply is unchanged.

The item slot is unchanged: one item per turnout, one activation per race on `presses.item`
(D-pad Right / H). Eight new item ids join `potion`, `salve`, `stimulant`, `repair` in `field[].item`:

| id | name | answers (cures) | otherwise | `use` anim |
|---|---|---|---|---|
| `calming` | Calming Draught | `bolt` | no bolting for 25 s (ward) | throw |
| `grease` | Axle Grease | `wobble` | 15 Wear back, Wear gain x0.5 and no wobble for 20 s | hammer |
| `salts` | Smelling Salts | `fumble` | 30 Nerve back | drink |
| `draught` | Endurance Draught | `stumble` | 25 Endurance back | throw |
| `harness` | Harness Oil | `tangle` | full stamina and full Surge (1.4), no tangle for 20 s | hammer |
| `horn` | Warding Horn | animals and spectators up to 100 m ahead | refused when there are none | drink (raise a horn) |
| `straps` | Bracing Straps | debris, rubble, hazards | 8 s: x0.3 damage and half the speed loss from them | hammer |
| `charm` | Ward Charm | any incident still in its warning | 40 s: the next incident fizzles at the tell | drink (raise the charm) |

Restores give back only what this race spent (never above the starting meter). Fittings `itemStr`/`itemDur`
scale strength and length by at most +25%. Numbers above are defaults; Dev Tools > Combat > "Race supplies".

| where | field | meaning |
|---|---|---|
| `frame.racers[]` | `supply` | `{kind, left}` while a ward or brace runs (`calming`, `grease`, `harness`, `horn`, `straps`, `charm`), else null |
| | `itemUsed` | the race's one activation is spent (`item` already goes null then) |
| events | `item` | as before, plus `cured` (incident kind or null), `restored` (points), `scattered` (count), `ward` (kind or null), `wardFor` (s) |
| | `item.refused {r, item}` | the press could do nothing; the activation is kept (toast "nothing to answer yet") |
| | `item.end {r, kind}` | a ward or brace ran out |
| | `incident.warded {r, kind}` | a Ward Charm took an incident at the tell (no `incident.warn` follows) |
| | `hazard.scatter {r, hazard}` | the horn sent an animal or spectator off the track; `hazard.clear` follows |
| | `incident.end` | new outcome `cured` (ended by its answer) |
| `result` | `supplies[]` | `{t, id, item, cured, scattered}` per activation; `incidents[]` gains outcomes `cured`, `warded`, `scattered` |

Godot: play the existing drink/throw/hammer animation by `use`; a horn blast sound for `horn`; a short
glow on the turnout for each `supply.kind` while it runs (blue calm, amber grease, violet charm, grey
straps); when `cured` is set, end the incident visual at once. Fixture `supplies` (scripts/godot/fixtures.js)
exercises them; fixture option `supply` (an id, or a list that goes round the field) arms every turnout.

## Version 1.4 (additive): Surge, the one-press whip

Still `version: 1`; `welcome.minor: 4`. Rules: `src/arcade/race-core.js` (pending item 22c, Mack
2026-12-13); numbers in `SURGE` in `src/arcade/race-rules.js` (Dev Tools > Racing > "Surge (whip presses)").

- The whip is no longer held. The `input.whip` field is unchanged (send the button as held, as before):
  the rules fire on its **rising edge** only. One press spends one Surge for 2 s of whip speed (the
  same top-speed and acceleration boost and Endurance cost per second as the old held whip). A press
  while one runs, or with no Surge in hand, does nothing; holding the button gives one Surge, not more.
- A running Surge drains `stamina` exactly as the held whip did (same per second, no stamina back while
  it runs), so tired beasts slow as before. Only the use changes: bursts instead of continuous.
  A press needs some stamina, and an empty stamina bar ends the Surge early (the Surge is still spent).
- Surges come back one at a time at the pace stamina regains (beast Endurance rating, fatigue, weather,
  strategy and Second Wind as before): one for every whip-press worth of stamina (STAMINA.whipDrain x 2 s,
  about 6 s for an average turnout). No refill while a Surge runs or the lance is held.
- A turnout starts with Surge in proportion to its starting stamina (tired beasts start short; at
  least one). Harness Oil refills Surge to full. An arena respawn refills it.
- Rivals keep a reserve set by temperament and difficulty and spend freely on the last lap.

| where | field | meaning |
|---|---|---|
| `frame.racers[]` | `surge` | Surges in hand now (whole number, 0..surgeMax) |
| | `surgeMax` | the most this turnout can hold (by beast species, table below) |
| | `boostLeft` | seconds left on the Surge running now; 0 when none (`whip` is true while it runs) |
| | `surgeRefill` | progress to the next Surge, 0..1 (0 when full or while one runs) |
| events | `surge {r, left, max, time}` (the accepted-whip event) | a press took: play **one** whip crack and the whip animation; `left` = Surges after it, `time` = boost seconds |

Surges by species (`surgeMax`), the reverse of staying power, with the horse as the median:

| species | Surges | why |
|---|---|---|
| B05 Racing Ram | 6 | short explosive strides |
| B08 Wingless Drake | 6 | cold-blooded bounder: explosive, quick to tire |
| B03 Crown Boar | 5 | rapid forceful strides |
| B04 Meadowstrider | 5 | light elastic sprinter |
| B01 Horse | 4 | balanced median |
| B06 Grun'Jho | 4 | sudden acceleration, heavy frame to carry |
| B02 Storm Elk | 3 | long bounding stride, built for distance |
| B07 Dire Wolf | 3 | pack distance runner |
| B09 Sunhorn | 2 | long efficient desert stride, the endurance beast |

HUD: draw `surgeMax` ticks, `surge` of them lit, the next one filling by `surgeRefill`, and the
running one draining by `boostLeft / 2`. Player text says Surge.

## Messages: client to companion

| t | fields | reply |
|---|---|---|
| `hello` | `protocol: "bnt-race"`, `versions: [1]` | `welcome {version, core, stepHz}`, or `error version` |
| `race` | `raceId`, `seed` (uint32, 0 = fresh), `config` (below) | `raceReady`, or `error race-config` |
| `snapshot` | (none) | `snapshot {track, venue}` (the same as in raceReady) |
| `start` | `raceId` | `frame` (countdown begins) |
| `input` | `raceId`, `seq` (rising integer), `steps`, `steer` (-1..1), `throttle` (0..1), `brake` (0..1), `whip`, `holdL`, `holdR`, `presses {ramL, ramR, wpnL, wpnR, ability, item, abCycle, stratUp, stratDown}` (stratUp and stratDown ignored since 1.2) | `frame` (+ `result` when the race ends) |
| `pause` | `raceId`, `paused: true/false` | `pauseAck {paused, changed, step, time, state}` |
| `withdraw` | `raceId` | `frame` + `result {status: "withdrawn", outcome: null}` |
| `endPractice` | `raceId` (Practice Track only) | `frame` + `result` |
| `submit` | `raceId` | `resultAck` |
| `bye` | (none) | (none; the race is dropped) |

- **Presses are running counts** per button since the race began. A press fires when its count
  rises, on the first step of that message. A lost, repeated or reordered packet never loses or
  doubles a press.
- **seq**: an input whose seq is not above the last one runs nothing. It is answered with a frame
  marked `stale`.
- While paused, `input` runs no steps. The frame shows the unchanged step.

### Race config

- `{kind: "career", packet}`: the career host's race packet, exactly what the arcade viewer
  receives (`v.init('arcade-viewer')`). It carries the field with Mastery and the Stage 2-4 Staff and
  Fittings channel (`display.arcade.$staff`, frozen from `x.m6.staff.race` when the Series was
  entered), the course or arena, the venue, the setting, laps and format.
  `src/arcade/career-options.js` turns it into race options for both the browser and the headless
  engine.
- `{kind: "arcadeMode", cfg}`: an Arcade Mode pick from the main menu. The rival field is drawn
  from the seed.
- `{kind: "fixture", opts}`: tests. `opts.track` is a test track id (`oval`, `technical-rally`,
  `st-crossed-bridges`, `joust`, `practice`, ...) or `arena-<id>`. `opts.autopilot` lets the AI
  drive the player's turnout while scripted presses still apply.

## Messages: companion to client

- `welcome {protocol, version, minor, core, stepHz, server}`
- `raceReady {raceId, seed, timing, laps, format, practice, source, track, venue, field[]}`. Each entry in
  `field` has id, player, house, name, colors, species, coat, chariot, weapon, item, ancestry, sex,
  emblem, hand, abilities and boons: enough to build the models.
- `frame {raceId, seq, step, time, state, countdown, gust, finishOrder, racers[], debris[], javelins[], events[]}`
  - `state`: `intro`, `countdown`, `race`, `paused:race`, `paused:countdown`, `results` or `withdrawn`.
  - Each racer has: `id`, track position (`s` along, `d` across, `a` heading against the track,
    `v` speed), world pose (`x y z` and facing `dx dz`), `lap`, `finished`, `wrecked`, `steer`,
    `slide`, `skid`, `whip` (a Surge is running), `stamina`, `hp {driver, chariot, beasts[]}`, the Endurance, Nerve and
    Wear meters, `ram`, `swing`, `lance`, `lanceSide`, `javs`, `aim`, `ability`, `strategy`, `item`,
    `draft` and `leading`. Since 1.1 it also has `brake`, `throttle`, `braking`, `swingPhase`,
    `swingLeft`, `swingCooldown`, `lanceHeld` and `couched`.
  - `events`: everything that happened in those steps, in order, as `{type, step, ...data}`. Racers
    are referred to by id. Types: `racer`, `racerRemoved`, `start`, `countdown {n}`, `go`, `lap`,
    `finish {place}`, `results`, `withdrawn`, `pause`, `hurt`, `wreck {by, debris}`,
    `debrisRemoved`, `debrisHit`, `contact`, `ram`, `ramHit`, `swing`, `blow`, `duck`, `throw`,
    `lanceWall`, `beastStrike`, `ability`, `abilitySelect`, `boon`, `item`, `respawn`, `cheer`,
    `gesture`, `banner`, `alert`, `radio {who, text}`, and since 1.2 the `incident.*`, `hazard.*`, `setpiece.*`,
    `opportunity` and `rival.profile` events above. Godot turns these into sounds, animation and
    HUD toasts, just as race.js `onCoreEvent` does.
- `result {protocol, version, raceId, seed, steps, time, practice, status, outcome, order, digest}`. It is
  sent once, when the race ends. `outcome` is exactly what the career validates:
  `{version, placings}`, `{arena, version, placings}` for arenas, or `{practice, version}` for
  practice. Races (not practice) also carry `telemetry {version: 1, racers: [...]}`: one row per
  starter on how its race went (places at the start, half distance and last quarter, lead time,
  attacks, hits, kills, meters and hit points left). It is additive and optional: the career accepts
  an outcome without it. Godot passes it through unchanged. Fields: `src/arcade/telemetry.js`.
- `resultAck {raceId, digest, submitted, duplicate?, conflict?, ...}`
- `error {code, message}`. Codes: `bad-message`, `bad-json`, `too-long`, `no-hello`, `version`,
  `race-id`, `race-config`, `state`, `seq`, `bad-type`, `busy`, `internal`.

## Results are duplicate-safe

The race identity is `raceId`. For a career race this is the career's race token, and for Arcade
Mode it is Godot's own id. The companion's ledger hands a result to the career once per race:

- the first `submit` is passed on, and its answer is kept;
- the same result again (same digest) gets the first answer back, with `duplicate: true`;
- a different result for the same race gets `conflict: true` and is never passed on;
- a hand-over that fails (the career is busy) can be tried again.

The career layer has its own guard too. Its memory attempt rejects a second submission with a new
revision. So Godot should always resubmit through the companion rather than straight to the career.
A withdrawn race has no outcome and sends nothing to the career, as in the browser.

## Track snapshot: shape apart from the venue

`track` (src/arcade/track-snapshot.js) is geometry only:

- `kind`, `closed`, `width`, `length`, `lap`, `startS`, `finishS` and `hilly`;
- `points`, one every 2 m, with `pointFields` naming the columns: `s, x, y, z, tx, tz, nx, nz,
  curvature, bank, grade, crest, yLeft, yRight, terrain`;
- `segments` with bridge and footbridge flags, and the `terrains` table;
- `reversed` (true when the course is run the other way round; the points already run that way) and
  `crossings`, each `{s1, s2, x, z, angle, level}`: where the road crosses itself. `level` means
  the two roads meet on the flat (The Labyrinth, Crosstown Dirt): leave out walls and kerbs there,
  and cross traffic collides in the rules. Otherwise the stretch at `s2` is the higher one (a bridge);
- the 12 circuits are authored in arcade units in `src/arcade/circuits.js` (track rebuild,
  2026-12-10), so every track's snapshot is final geometry: none is trimmed or squeezed later;
- for arenas, `arena {id, terrain, centre, outline, spawns}`.

`venue` holds only keys for dressing: venue, setting, biome and colours, trees, street, landmarks,
props, farm, cavern, sea, paved, time of day (drawn from the seed when random), weather, snow, and
mud and water pools. Godot places venue kits by rule along any track's centreline. No track is
built per venue.

## Files

- `src/arcade/race-core.js`: the rules (no DOM, no Three.js), `createRaceCore(opts, host)`.
- `src/arcade/race.js`: the browser view over the core (unchanged for players).
- `src/arcade/headless.js`: race options from a config, headless race, session and result ledger.
- `src/arcade/protocol.js`: constants, version negotiation and controls.
- `src/arcade/track-snapshot.js`: track and venue snapshots.
- `src/arcade/race-script.js`: scripted inputs and checkpoints (shared by Node and Chrome).
- `src/arcade/dmath.js`: math that every JS engine computes the same way.
- `scripts/godot/race-companion.mjs`: the companion.
- `scripts/godot/fixtures.js`: saved fixtures (oval and rally finishes, contacts, abilities, pause,
  withdrawal, joust, arena, practice, combat lance, crossroads, incidents, a lost wheel, the cave collapse,
  and a career packet with Fittings).
- `src/arcade/incidents.js`, `setpieces.js`, `opportunities.js`: the 1.2 rules.
- `src/arcade/consumables.js`: the 1.3 race supplies (catalog, Dev Tools numbers, AI use).
- `scripts/godot/parity.mjs`: the Chrome-vs-Node check (`--node-only` for no browser). It writes
  `scripts/godot/fixtures/parity-report.json`.
- `tests/arcade-headless.test.js`: Node tests.
