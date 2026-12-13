import { spawnSync } from 'node:child_process';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDirector } from '../bnt/src/arcade/broadcast-cam.js';
import { createHeadlessRace } from '../bnt/src/arcade/headless.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const profile = join(project, '.local-user');
const path = join(profile, `broadcast-${randomUUID()}.jsonl`);
const cases = [
  ['oval 303', 303, 120, { track: 'oval', laps: 2, format: 'Combat' }],
  ['wreck race 2015', 2015, 150, { track: 'oval', laps: 3, format: 'Combat',
    meters: { wear: 80, strain: 60, fatigue: 60 } }],
  ['arena-ring 808', 808, 40, { track: 'arena-ring', format: 'Combat' }],
];

function trace([name, seed, seconds, opts]) {
  const h = createHeadlessRace({ raceId: 'bc', seed, config: { kind: 'fixture', opts: { autopilot: true, ...opts } } });
  const c = h.core;
  const d = createDirector({ path: c.PATH, seed, cavern: false });
  const frames = [], cuts = [];
  c.start();
  const featured = c.player?.id;
  for (let i = 0; i < seconds * 30 && c.state !== 'results'; i++) {
    for (let step = 0; step < 4; step++) c.stepOnce({ steer: 0, throttle: 1, brake: 0, whip: false });
    const view = { state: c.state, racers: c.racers, raceTime: c.raceTime,
      raceLength: c.totalLaps * c.PATH.LAP, featuredId: featured };
    const events = h.take();
    const racer = id => c.racers.find(r => r.id === id);
    for (const e of events) d.note(e.type, { ...e, r: racer(e.r), def: racer(e.def), att: racer(e.att) });
    const shot = d.update(1 / 30, view);
    if (shot.cut && c.state !== 'results') cuts.push([shot.kind, i]);
    frames.push({ state: c.state, time: c.raceTime, raceLength: view.raceLength, events,
      racers: c.racers.map(({ id, s, d, v, wx: x, wy: y, wz: z, dx, dz, finished, wrecked }) =>
        ({ id, s, d, v, x, y, z, dx, dz, finished, wrecked })) });
  }
  // The Godot view always cuts to the orbit at the terminal frame. Compare
  // the coverage through the race, then check that transition independently.
  const last = frames.at(-1);
  const terminal = last.state === 'results' ? frames.pop() : { ...last, state: 'results', events: [] };
  return { name, featured, ready: { seed, track: h.track, venue: { ...h.venue, cavern: false }, laps: c.totalLaps },
    frames, terminal, cuts };
}

mkdirSync(profile, { recursive: true });
writeFileSync(path, cases.map(fixture => JSON.stringify(trace(fixture))).join('\n'));
try {
  const godot = join(project, 'runtime', 'Godot_v4.7.2-stable_win64_console.exe');
  const result = spawnSync(godot, ['--headless', '--audio-driver', 'Dummy', '--script', 'res://race/broadcast_check.gd', '--', path], {
    cwd: project, stdio: 'inherit', env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile },
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  unlinkSync(path);
}
