# Godot race protocol (bnt-race, version 1.1)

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

## Messages: client to companion

| t | fields | reply |
|---|---|---|
| `hello` | `protocol: "bnt-race"`, `versions: [1]` | `welcome {version, core, stepHz}`, or `error version` |
| `race` | `raceId`, `seed` (uint32, 0 = fresh), `config` (below) | `raceReady`, or `error race-config` |
| `snapshot` | (none) | `snapshot {track, venue}` (the same as in raceReady) |
| `start` | `raceId` | `frame` (countdown begins) |
| `input` | `raceId`, `seq` (rising integer), `steps`, `steer` (-1..1), `throttle` (0..1), `brake` (0..1), `whip`, `holdL`, `holdR`, `presses {ramL, ramR, wpnL, wpnR, ability, item, abCycle, stratUp, stratDown}` | `frame` (+ `result` when the race ends) |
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
    `slide`, `skid`, `whip`, `stamina`, `hp {driver, chariot, beasts[]}`, the Endurance, Nerve and
    Wear meters, `ram`, `swing`, `lance`, `lanceSide`, `javs`, `aim`, `ability`, `strategy`, `item`,
    `draft` and `leading`. Since 1.1 it also has `brake`, `throttle`, `braking`, `swingPhase`,
    `swingLeft`, `swingCooldown`, `lanceHeld` and `couched`.
  - `events`: everything that happened in those steps, in order, as `{type, step, ...data}`. Racers
    are referred to by id. Types: `racer`, `racerRemoved`, `start`, `countdown {n}`, `go`, `lap`,
    `finish {place}`, `results`, `withdrawn`, `pause`, `hurt`, `wreck {by, debris}`,
    `debrisRemoved`, `debrisHit`, `contact`, `ram`, `ramHit`, `swing`, `blow`, `duck`, `throw`,
    `lanceWall`, `beastStrike`, `ability`, `abilitySelect`, `boon`, `item`, `respawn`, `cheer`,
    `gesture`, `banner`, `alert`, `radio {who, text}`. Godot turns these into sounds, animation and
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
  withdrawal, joust, arena, practice, combat lance, and a career packet with Fittings).
- `scripts/godot/parity.mjs`: the Chrome-vs-Node check (`--node-only` for no browser). It writes
  `scripts/godot/fixtures/parity-report.json`.
- `tests/arcade-headless.test.js`: Node tests.
