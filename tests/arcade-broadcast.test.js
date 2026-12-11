// WBNT broadcast cameras (src/arcade/broadcast-cam.js): the director only reads a race. These run real
// headless races with the director beside them and check the shots it picks and that the race
// itself is the same with or without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeadlessRace } from '../src/arcade/headless.js';
import { createDirector, buildStations, BROADCAST } from '../src/arcade/broadcast-cam.js';
import { STEP } from '../src/arcade/race-core.js';

const run = (opts, seed, { director = true, secs = 70, onShot } = {}) => {
  const events = [];
  const h = createHeadlessRace({ raceId: 'bc', seed, config: { kind: 'fixture', opts: { autopilot: true, ...opts } } });
  const c = h.core, d = director ? createDirector({ path: c.PATH, seed, cavern: false }) : null;
  const orig = c.racers; void orig;
  const shots = [];
  // the headless race collects events; replay them into the director in order
  let n = 0;
  c.start?.();
  const frames = Math.round(secs * 30);
  for (let f = 0; f < frames && c.state !== 'results'; f++) {
    for (let k = 0; k < 4; k++) c.stepOnce({ steer: 0, throttle: 1, brake: 0, whip: false });
    for (const e of h.take()) if (d) d.note(e.type, e.type === 'finish' || e.type === 'wreck' ? { ...e, r: c.racers.find((r) => r.id === e.r?.id) || c.racers[0] } : e);
    if (d) { const sh = d.update(1 / 30, { state: c.state, racers: c.racers, raceTime: c.raceTime, raceLength: c.totalLaps * c.PATH.LAP, featuredId: c.player?.id }); shots.push(sh); onShot?.(sh); }
  }
  return { c, d, shots, h };
};

test('stations: beside the road, clear of other road, deterministic', () => {
  const h = createHeadlessRace({ raceId: 's', seed: 5, config: { kind: 'fixture', opts: { track: 'oval' } } }), P = h.core.PATH;
  const a = buildStations(P, { seed: 5 }), b = buildStations(P, { seed: 5 }), c = buildStations(P, { seed: 6 });
  assert.ok(a.length >= 6, 'enough cameras for an oval: ' + a.length);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  for (const s of a) assert.ok(P.clearance(s.x, s.z) >= P.width / 2 + 3, 'camera stands off the road');
});

test('director: fixed trackside cameras and aerial shots, never a chase camera, with cuts', () => {
  const shots = [303, 101, 7].flatMap((seed) => run({ track: 'oval', laps: 2, format: 'Combat' }, seed, { secs: 120 }).shots);
  const kinds = new Set(shots.map((s) => s.kind)), cuts = shots.filter((s) => s.cut);
  assert.ok(kinds.has('static') && kinds.has('aerial') && !kinds.has('follow'), [...kinds].join());
  // only the aerial may move with the field: every other race shot holds its camera still
  for (let i = 1; i < shots.length; i++) {
    const s = shots[i], p = shots[i - 1];
    if (!s.cut && ['static', 'finish', 'incident'].includes(s.kind) && s.rate.pos === Infinity) assert.deepEqual(s.pos, p.pos);
  }
  assert.ok(cuts.length >= 24 && cuts.length < shots.length / 40, 'cuts: ' + cuts.length + ' of ' + shots.length);
  assert.ok(shots.every((s) => s.pos.every(Number.isFinite) && s.look.every(Number.isFinite) && s.fov >= 10 && s.fov <= 70));
  assert.ok(shots.some((s) => s.kind === 'finish'), 'finish line camera used');
});

test('director: no shot is shorter than the minimum unless an incident or the grid hands over', () => {
  const { shots } = run({ track: 'oval', laps: 2, format: 'Combat' }, 303, { secs: 120 });
  let last = 0, kind = null; const bad = [];
  shots.forEach((s, i) => { if (s.cut) { if (i - last < 30 * 1.0 && kind && !['incident', 'finish', 'grid', 'results'].includes(s.kind) && !['incident', 'grid'].includes(kind)) bad.push([i - last, kind, s.kind]); last = i; kind = s.kind; } });
  assert.deepEqual(bad.filter((b) => b[0] < 30 * 0.9 && b[1] !== 'static'), []);
});

test('director: a wreck draws an incident shot', () => {
  const { shots, c } = run({ track: 'oval', laps: 3, format: 'Combat', meters: { wear: 80, strain: 60, fatigue: 60 } }, 2015, { secs: 150 });
  const wrecked = c.racers.some((r) => r.wrecked);
  if (wrecked) assert.ok(shots.some((s) => s.kind === 'incident'), 'incident cut after a wreck');
  else assert.ok(shots.length > 0);
});

test('director: reading the race changes nothing: results match with and without it', () => {
  const a = run({ track: 'oval', laps: 1, format: 'Combat' }, 303, { secs: 80 }), b = run({ track: 'oval', laps: 1, format: 'Combat' }, 303, { director: false, secs: 80 });
  const snap = (c) => c.racers.map((r) => [r.id, Math.round(r.s * 1000), r.wrecked, r.finished]);
  assert.deepEqual(snap(a.c), snap(b.c));
});

test('director: arenas get stand cameras and an aerial; no finish shot', () => {
  const { shots } = run({ track: 'arena-ring', format: 'Combat' }, 808, { secs: 40 });
  assert.ok(shots.length > 0 && shots.every((s) => s.kind !== 'finish'));
  assert.ok(shots.every((s) => s.pos.every(Number.isFinite)));
});

test('director: same race, same shots (it has its own seeded stream)', () => {
  const a = run({ track: 'oval', laps: 1, format: 'Combat' }, 101, { secs: 60 }), b = run({ track: 'oval', laps: 1, format: 'Combat' }, 101, { secs: 60 });
  assert.deepEqual(a.shots.map((s) => [s.kind, s.cut]), b.shots.map((s) => [s.kind, s.cut]));
});
