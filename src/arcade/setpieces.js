// Track set pieces (pre-balance plan R2, Mack 2026-12-10 "drama, not stat tweaks"): rare, venue-bound
// moments that change the course for the rest of the race. The first is the Ironhold cave collapse:
// a rumble and dust (the warning), then a rock fall across part of the track ahead of the leader that
// always leaves a lane clear. The rubble behaves like wreck debris (hits cost speed and Chariot
// condition, rivals steer round it) and stays for the rest of the race, so the racing line changes.
// The same rules hold for the player and the rivals.
// The framework takes more set pieces by data alone (a Northreach avalanche, a Sundaran bridge
// collapse, a Frosthall ice crack): where it can happen, how often, how long the warning, how much of
// the width it closes and how heavy the pieces are. Only the cave collapse is in the table for now.
// Determinism: its own seeded stream and no trigonometry, so Chrome and Node agree.
import {tuneGroup} from '../config/tuning.js';

export const SETPIECE_TUNE = tuneGroup('racing', 'setpieces', 'Track set pieces', { chance: 1, damage: 1 }, [
  ['chance', 'How often set pieces happen (x the set piece’s own chance)', 0, 3, 0.05], ['damage', 'Set-piece damage (x)', 0, 3, 0.05],
]);

// where: what the venue must be (cavern, biomes, settings); chance: of happening in an eligible race;
// force: a race flag that makes it certain (the Ironhold prestige race); warn: seconds of warning
// [least, most]; length: metres of track the fall covers; cover: share of the width it closes
// [least, most], measured from one wall (a lane at least `lane` metres wide always stays clear);
// pieces and size: how many rocks and how big (debris units); strike: what a rock that lands on a
// turnout does; vfx: what the renderer shows in each phase (keys for Godot and the browser view).
export const SET_PIECES = Object.freeze([
  { id: 'caveCollapse', name: 'Cave collapse', where: { cavern: true }, chance: 0.4, force: 'prestige',
    warn: [3, 5], ahead: 80, length: [16, 24], cover: [0.5, 0.65], lane: 6.5, pieces: [11, 16], size: [1.2, 2.2],
    strike: { chariot: 8, driver: 4, beasts: 4 }, hit: { chariot: 6, beasts: 3, slow: 0.18 },
    alert: ['THE ROOF IS GOING!', 'ROCKFALL!'], vfx: { warn: ['rumble', 'dust', 'cracks', 'shake'], fall: ['rocks', 'dust', 'shake'] } },
]);

export function eligibleSetPieces({ cavern = false, biome = '', setting = '' } = {}) {
  return SET_PIECES.filter((p) => (p.where.cavern === undefined || p.where.cavern === cavern) && (!p.where.biome || p.where.biome.includes(biome)) && (!p.where.setting || p.where.setting.includes(setting)));
}

// The director, inside race-core (ctx gives the core's helpers): setup() at the grid rolls whether a
// set piece happens and where; step() watches the leader, runs the warning and drops the rubble.
export function createSetPieces(ctx) {
  const { rng, emit, alert, hurt, cheer, tp, gap, START_S, HALF, newDebris } = ctx;
  const live = [];
  let seq = 0;
  const on = !!ctx.enabled;
  const between = (a, b) => a + rng() * (b - a);
  function setup() {
    live.length = 0; seq = 0;
    if (!on) return;
    const total = ctx.raceLength(), laps = ctx.laps();
    for (const P of eligibleSetPieces(ctx.venue)) {
      const forced = !!P.force && ctx.flags[P.force];
      if (!forced && rng() >= P.chance * SETPIECE_TUNE.chance) continue;
      // the leader's distance that sets it off: on a lap after the first when there are laps, else a third to two thirds in
      const at = laps > 1 ? (1 + Math.floor(rng() * (laps - 1))) * (total / laps) + rng() * 0.5 * (total / laps) : total * between(0.33, 0.66);
      live.push({ id: ++seq, kind: P.id, P, phase: 'pending', at: Math.min(at, total - P.ahead - 60), warnFor: between(P.warn[0], P.warn[1]), side: rng() < 0.5 ? 1 : -1, forced, t: 0 });
      break; // one set piece a race at most
    }
  }
  function trigger(sp, leader) {
    const P = sp.P, W = HALF * 2;
    const ahead = Math.max(P.ahead, leader.v * (sp.warnFor + 1.5)), len = between(P.length[0], P.length[1]);
    // the band runs from one wall; the far edge stops short so a lane of P.lane metres (plus the rocks' own reach) stays clear
    const reach = 1.3 + 0.5 * P.size[1], farEdge = Math.min(-HALF + W * between(P.cover[0], P.cover[1]), HALF - 1.4 - P.lane - reach);
    sp.s0 = leader.s + ahead; sp.s1 = sp.s0 + len;
    sp.band = sp.side < 0 ? [-HALF + 0.6, farEdge] : [-farEdge, HALF - 0.6]; // side -1: closes the right (negative d), +1 the left
    sp.lane = sp.side < 0 ? [farEdge + reach, HALF - 1.4] : [-HALF + 1.4, -farEdge - reach];
    sp.phase = 'warn'; sp.t = sp.warnFor;
    emit('setpiece.warn', { setpiece: snap(sp) });
    alert(P.alert[0], '#ffd040', 'keep to the ' + (sp.side < 0 ? 'left' : 'right'));
    cheer(0.5, null, true);
  }
  function fall(sp) {
    const P = sp.P, made = [], n = P.pieces[0] + Math.floor(rng() * (P.pieces[1] - P.pieces[0] + 1));
    for (let i = 0; i < n; i++) {
      const size = between(P.size[0], P.size[1]);
      made.push(newDebris({ s: between(sp.s0, sp.s1), d: between(sp.band[0], sp.band[1]), size, kind: 'rubble', heavy: true, r: size, setpiece: sp.id, hitK: P.hit }));
    }
    sp.phase = 'down'; sp.rubble = made.map((p) => p.id);
    // a rock that lands on a turnout: it was warned, but it hurts
    const D = SETPIECE_TUNE.damage;
    for (const r of ctx.racers()) {
      if (r.wrecked || r.finished) continue;
      const g = gap(sp.s0, r.s);
      if (g < -7 || g > sp.s1 - sp.s0 + 1 || r.d < sp.band[0] - 1 || r.d > sp.band[1] + 1) continue;
      hurt(r, 'chariot', P.strike.chariot * D, undefined, 'rubble'); hurt(r, 'driver', P.strike.driver * D, undefined, 'rubble'); hurt(r, 'beasts', P.strike.beasts * D, undefined, 'rubble');
      emit('setpiece.hit', { r, setpiece: snap(sp) });
    }
    emit('setpiece.fall', { setpiece: snap(sp), rubble: sp.rubble });
    alert(P.alert[1], '#ff4a3a');
    cheer(1, null, true);
  }
  function step(dt) {
    if (!on || !live.length || ctx.state() !== 'race') return;
    for (const sp of live) {
      if (sp.phase === 'pending') {
        const leader = ctx.leader();
        if (leader && leader.s >= sp.at) trigger(sp, leader);
      } else if (sp.phase === 'warn') { sp.t -= dt; if (sp.t <= 0) fall(sp); }
    }
  }
  // the lane a rival who has seen it aims for, when the band is ahead within reach
  function steer(r, target) {
    for (const sp of live) {
      if (sp.phase === 'pending') continue;
      const ds = gap(r.s, sp.s0);
      if (ds < -(sp.s1 - sp.s0) - 2 || ds > 30 + r.v * 1.2) continue;
      if (target > sp.band[0] - 2 && target < sp.band[1] + 2) target = sp.side < 0 ? Math.max(target, sp.lane[0] + 0.5) : Math.min(target, sp.lane[1] - 0.5);
    }
    return target;
  }
  function snap(sp) {
    const mid = sp.s0 === undefined ? null : (sp.s0 + sp.s1) / 2, dm = sp.band ? (sp.band[0] + sp.band[1]) / 2 : 0, q = mid === null ? null : tp(mid + START_S);
    return { id: sp.id, kind: sp.kind, name: sp.P.name, phase: sp.phase, forced: sp.forced, s0: sp.s0 ?? null, s1: sp.s1 ?? null, band: sp.band ?? null, lane: sp.lane ?? null, side: sp.side,
      x: q ? q.x + q.nx * dm : null, z: q ? q.z + q.nz * dm : null, warn: sp.warnFor, left: sp.phase === 'warn' ? Math.max(0, sp.t) : 0, vfx: sp.phase === 'pending' ? [] : sp.P.vfx[sp.phase === 'warn' ? 'warn' : 'fall'] };
  }
  return { enabled: on, live, setup, step, steer, snap, get planned() { return live.map((sp) => ({ kind: sp.kind, at: sp.at, forced: sp.forced })); } };
}
