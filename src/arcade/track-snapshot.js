// What Godot needs to build a race's world, as plain data. The track (shape) and the venue
// (look) are kept apart: the track is the centre line with its width, heights, banking and
// surfaces, the same for every venue; the venue is a style key (nation, setting, time of day,
// weather) whose dressing Godot places along any track by rule, as the browser does in race.js.
// Coordinates: x and z on the ground, y up. s runs along the centre line; d is the offset across
// it, positive to the left, along the normal (nx, nz). An arena's ground is plain (u, v) = (x, -z).
import {TERRAIN,BIOMES,VENUES} from './tracks.js';
import {settingFor} from './venue-settings.js';
import {makeRng,subSeed} from './rng.js';

export const SNAPSHOT_VERSION = 1;
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// samples every `every` metres of centre line (and the last point of an open track)
export function trackSnapshot(path, { every = 2 } = {}) {
  const half = path.width / 2, terrains = [];
  const tIndex = (t) => { let i = terrains.indexOf(t); if (i < 0) { i = terrains.length; terrains.push(t); } return i; };
  const count = Math.max(2, Math.ceil(path.LEN / every)), n = path.closed ? count : count + 1;
  const y = (s, d) => (path.yAt ? path.yAt(s, d) : 0);
  // [s, x, y, z, tx, tz, nx, nz, curvature, bank, grade, crest, yLeftEdge, yRightEdge, terrain]
  const points = Array.from({ length: n }, (_, i) => {
    const s = (i * path.LEN) / count, q = path.tp(s);
    return [r4(s), r4(q.x), r4(y(s, 0)), r4(q.z), r4(q.tx), r4(q.tz), r4(q.nx), r4(q.nz), r4(q.k || 0), r4(q.b || 0), r4(q.gy || 0), r4(q.cy || 0), r4(y(s, half)), r4(y(s, -half)), tIndex(q.terrain || 'dirt')];
  });
  const segments = (path.segs || []).map((g) => ({ s0: r4(g.s0), len: r4(g.len), curvature: r4(g.k || 0), terrain: g.terrain || 'dirt', rise: g.rise || 0, bank: g.bank || 0, bridge: !!g.bridge, footbridge: !!g.foot }));
  const snap = {
    version: SNAPSHOT_VERSION, kind: path.kind || 'Circuit', name: path.name || '', closed: !!path.closed, width: path.width, length: r4(path.LEN), lap: r4(path.LAP),
    startS: r4(path.START_S), finishS: r4(path.closed ? path.START_S : path.START_S + path.LAP), hilly: !!path.hilly && !path.arena, outside: path.outside ?? 1, bounds: path.bounds,
    pointFields: ['s', 'x', 'y', 'z', 'tx', 'tz', 'nx', 'nz', 'curvature', 'bank', 'grade', 'crest', 'yLeft', 'yRight', 'terrain'],
    terrains: terrains.map((id) => ({ id, label: TERRAIN[id]?.label ?? id, grip: TERRAIN[id]?.grip ?? 1, top: TERRAIN[id]?.top ?? 1, rough: TERRAIN[id]?.rough ?? 0, road: TERRAIN[id]?.road ?? null })),
    every, points, segments,
    // track rebuild (2026-12-10): whether the course is run in reverse, and where the road crosses itself
    // (level: on the flat, cross traffic collides; otherwise the later stretch is a bridge over the earlier)
    reversed: !!path.reversed,
    crossings: (path.crossings || []).map((c) => ({ s1: r4(c.s1), s2: r4(c.s2), x: r4(c.x), z: r4(c.z), angle: r4(c.angle), level: !!c.level })),
  };
  if (path.arena) {
    const A = path.arena;
    snap.arena = { id: A.id, terrain: A.terrain, centre: A.centre, def: A.def, outline: A.outline ?? null, spawns: A.spawns(8).map((p) => ({ u: r4(p.u), v: r4(p.v), a: r4(p.a) })) };
  }
  return snap;
}
// the time of day: the one asked for, or drawn from the race seed (the same in the browser and Godot)
export const TIMES_OF_DAY = ['day', 'dawn', 'dusk', 'night'];
export function timeOfDay(want, seed, cavern = false) {
  if (cavern) return 'cavern';
  return TIMES_OF_DAY.includes(want) ? want : TIMES_OF_DAY[Math.floor(makeRng(subSeed(seed >>> 0, 11))() * TIMES_OF_DAY.length)];
}
// the venue: what dresses the track, by key, never by geometry
export function venueSnapshot(opts, core) {
  const venue = VENUES[opts.venue] ? opts.venue : 'classic', set = settingFor(venue, opts.setting);
  return {
    version: SNAPSHOT_VERSION, venue, setting: opts.setting ?? 'wild', label: set.label, biome: core?.BIOME_ID ?? set.biome, biomeColours: core?.BIOME ?? BIOMES[set.biome] ?? null,
    trees: set.trees ?? null, treeDensity: set.treeK ?? 0, street: set.street ?? null, landmarks: set.marks ?? [], props: set.props ?? [], farm: set.farm ?? null,
    cavern: !!set.cavern, seaNear: !!set.seaNear, paved: set.paved ?? null, timeOfDay: timeOfDay(opts.tod, core?.seed ?? 0, !!set.cavern), weather: core?.WEATHER_PICK ?? opts.weather ?? 'Clear', snow: !!core?.SNOW,
    pools: core ? core.POOLS.map((p) => ({ s: r4(p.s), d: r4(p.d), r: r4(p.r), mud: p.mud })) : [],
  };
}
