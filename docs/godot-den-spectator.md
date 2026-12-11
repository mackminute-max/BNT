# Hand-off for Codex: Gambling Den spectator races in Godot (plan B1)

Plan B1 moved betting onto the arcade race engine. The management side is done in JavaScript (branch
`claude/project-thread-xsv7i2`, PR into `integration/pre-balance`). This note lists what the Godot side needs so a
Den spectator race can play in Godot the way it now plays in the browser's arcade viewer. Nothing here changes the
player's own race.

## What changed in the rules (already in race-core.js, protocol unchanged except one config flag)

- **Spectator race.** A `race` message with `config: {kind: 'career', packet, spectator: true, maxTime}` runs a Gambling Den
  race: every turnout is driven by the AI, and the packet's player slot is raced as a rival. The companion
  ignores `input` controls for it (send `steps` only). The race ends once every turnout has finished or wrecked, or
  at `maxTime` race seconds (default 600).
- **Same race, same result.** The career settles the Den race by running the same packet on the same seed headless
  (`src/career/m6/arcade-odds.js`, `denOfficialRows`). Godot must therefore send the seed and packet it is given,
  unchanged, and never add inputs. The parity fixture `den-spectator` proves Chrome and Node agree.
- **Bookmaker samples** use `allAi: true` with a `playerPace`. Godot never runs these; they stay in Node or the
  management worker.

## Where the packet and seed come from

`src/career/m6/arcade-packet.js` `denRacePacket(event)` builds the packet from the active Den event
(`state.m6.gambling.den.active.event`), and `arcade-odds.js` `denRaceSeed(event)` and `denCap()` give the seed and
`maxTime`. The management page builds these when the player places a slip (`src/management/den/race-host.js`).

## What the Godot screen needs

1. **Start a spectator race** from the management WebView with `{packet, seed, maxTime, follow}`:
   `race {raceId, seed, config: {kind: 'career', packet, spectator: true, maxTime}}`, then `start`, then `input`
   messages with `steps` only (no controls).
2. **Camera follows `follow`** (a racer id: the turnout the player backed first, else the favourite). In the frame,
   `field[].player` is false for every turnout in a spectator race, so pick the followed racer by id. The HUD shows
   that turnout's meters; no ability, item or whip prompts.
3. **Playback speed** 1x, 2x and 4x: send more `steps` per frame (2, 4 or 8 at 60 fps). The race is identical at any
   speed. Pause is allowed (`pause` message).
4. **Intro, then auto-start** after about 1.8 seconds showing the field (no Go button).
5. **Betting rail** (prices, tickets, the in-race Win bet) stays in the HTML management layer. It needs, each
   time it repaints (4 times a second is enough), the current `step` and for every racer `id`, `s` (distance run),
   `lap`, `finished`, `wrecked`, plus `finishOrder`, `totalLaps` (from `raceReady.laps`) and the lap length. The
   browser builds this with `arcadeLiveView(core)`; Godot can pass the latest `frame` to the WebView and the page
   builds the same view from it. An in-race bet is checked by the worker against the official race at that `step`,
   so the step sent must be the one on screen.
6. **Race over.** When the frame's `state` is `results`, tell the WebView; it settles the tickets itself (the worker
   runs the race headless). Do not send `submit`: a spectator race has no career result. Then return to the Den.

## Tests to run after Godot changes

- `node scripts/godot/parity.mjs --only den-spectator,bookmaker-sample` (Chrome vs Node).
- `node --test tests/arcade-headless.test.js tests/den-spectator.test.js`.
