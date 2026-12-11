// Race incidents (pre-balance plan R1, audit decision D4 "visible and physical", Mack 2026-12-10).
// Things that go wrong in a race that you can see and answer: a beast bolts or stumbles, the pair
// tangle in the traces, a wheel wobbles and then lets go on a worn chariot, the driver fumbles the
// reins, an animal or a spectator runs across the track, a load topples onto it, a crash ahead.
// The rules every incident keeps (from the GPT events guide, kept by Mack's pick):
// - a warning first, always: a visible tell (and an alert for the player) before anything bites;
// - at most `budget` (2) bad incidents per turnout per race, at least `spacing` (20) seconds apart;
// - never an unavoidable hit: track hazards appear far enough ahead to react, and leave a lane;
// - the odds rise as Endurance, Nerve and Wear fall, so management choices matter;
// - a failed answer hurts through the usual damage rules, so a wreck, an injury or a death follows
//   the existing rules; AI rivals live under exactly the same rules.
// Determinism: every roll here comes from the incident stream (its own seeded RNG) and every
// angle from dmath, so a race plays out the same in Chrome and Node. With incidents off, or none
// fired, a race is identical to one before this file existed.
import * as DM from './dmath.js';
import {tuneGroup} from '../config/tuning.js';

export const INCIDENTS = tuneGroup('racing', 'incidents', 'Race incidents', {
  rate: 0.0035, risk: 2, budget: 2, spacing: 20, startAfter: 10, hazardShare: 0.35, wheelWear: 45, severity: 1,
}, [
  ['rate', 'Chance per turnout per second (fresh turnout)', 0, 0.03, 0.0005], ['risk', 'How much low Endurance, Nerve and Wear raise the odds (x)', 0, 6, 0.1],
  ['budget', 'Bad incidents per turnout per race (most)', 0, 5, 1], ['spacing', 'Seconds between incidents on one turnout (least)', 5, 90, 1],
  ['startAfter', 'No incidents in the first seconds', 0, 60, 1], ['hazardShare', 'Share that are track hazards (animal, spectator, load)', 0, 1, 0.05],
  ['wheelWear', 'Wear below which a wobbling wheel comes off', 0, 100, 1], ['severity', 'Incident damage (x)', 0, 3, 0.05],
]);

// The turnout incidents: how long the tell lasts (warn), how long it bites (dur), which meter
// drives it, and the player's alert. The answer (`ease`) is the same for all: lift off and rein in.
export const TURNOUT_INCIDENTS = Object.freeze({
  bolt: { warn: 1.0, dur: 2.5, meter: 'nerve', base: 1, alert: ['BEASTS SPOOKED!', 'BEASTS BOLTING!'], tell: 'ears back, heads tossing', answer: 'rein in' },
  stumble: { warn: 0.6, dur: 1.2, meter: 'endurance', base: 1, alert: ['BEAST FALTERING!', 'STUMBLE!'], tell: 'a beast drops its head', answer: 'lift off' },
  tangle: { warn: 0.8, dur: 2.2, meter: 'endurance', base: 0.7, alert: ['TRACES TWISTING!', 'TANGLED!'], tell: 'the pair fall out of step', answer: 'no whip' },
  wobble: { warn: 0.8, dur: 3.2, meter: 'wear', base: 0.8, alert: ['WHEEL WOBBLE!', 'WHEEL WOBBLE!'], tell: 'the wheel shimmies', answer: 'ease below 80% pace' },
  fumble: { warn: 0.5, dur: 1.8, meter: 'nerve', base: 0.6, alert: ['NERVES!', 'REINS DROPPED!'], tell: 'the driver grabs at the reins', answer: 'lift off' },
});
// Track hazards: spawned ahead of a turnout, but anyone can run into them.
export const HAZARDS = Object.freeze({
  animal: { warn: 1.6, speed: 5.5, r: 1.0, alert: 'ANIMAL ON TRACK!' },
  spectator: { warn: 1.4, speed: 3.2, r: 0.8, alert: 'SPECTATOR ON TRACK!', bodyFor: 25 },
  load: { warn: 1.5, r: 0, alert: 'LOOK OUT!', cover: 0.45 },
});
// what runs out, by the venue's biome; what topples, by the setting
const ANIMAL = { plains: 'dog', highland: 'goat', frost: 'elk', meadow: 'deer', forest: 'deer', desert: 'jackal', swamp: 'boar', volcanic: 'goat', coast: 'dog', cavern: 'cave goat' };
const LOAD = { urban: 'barrels', rural: 'hay cart', wild: 'fallen log', cavern: 'ore cart' };

const sq = (x) => x * x;
const low = (m) => Math.max(0, Math.min(1, 1 - m / 100));
// how much more likely an incident is, from the three live meters (0-100 each)
export function incidentRisk({ endurance = 100, nerve = 100, wear = 100 } = {}, risk = INCIDENTS.risk) {
  return 1 + risk * (sq(low(endurance)) + sq(low(nerve)) + 1.5 * sq(low(wear)));
}
// the weight of each turnout incident for those meters
export function incidentWeights({ endurance = 100, nerve = 100, wear = 100 } = {}) {
  const lo = { endurance: low(endurance), nerve: low(nerve), wear: low(wear) }, out = {};
  for (const [k, d] of Object.entries(TURNOUT_INCIDENTS)) out[k] = d.base + (k === 'wobble' ? 5 : 4) * sq(lo[d.meter]);
  return out;
}
export function pickWeighted(weights, roll) {
  const ks = Object.keys(weights), tot = ks.reduce((t, k) => t + weights[k], 0);
  let x = roll * tot;
  for (const k of ks) { x -= weights[k]; if (x < 0) return k; }
  return ks.at(-1);
}
export const settingKind = (setting, cavern) => (cavern ? 'cavern' : /urban/.test(setting || '') ? 'urban' : /rural/.test(setting || '') ? 'rural' : 'wild');

// The director: runs inside race-core with the core's own helpers (ctx). See race-core for the hooks:
// input() bends a turnout's controls, top() and motion() its movement, step() runs the schedule,
// the hazards and the timers, onWreck() calls a crash ahead.
export function createIncidents(ctx) {
  const { rng, emit, alert, hurt, cheer, tp, rel, gap, START_S, HALF, liveEnd, liveNerve, liveWear, newDebris, spendEnd, venue } = ctx;
  const T = INCIDENTS, SEV = () => T.severity;
  const hazards = [], log = [];
  let seq = 0, tick = 0;
  const on = !!ctx.enabled;
  const meters = (r) => ({ endurance: liveEnd(r), nerve: liveNerve(r), wear: liveWear(r) });
  const isPlayer = (r) => r === ctx.player();
  const record = (r, kind, outcome) => { log.push({ t: +ctx.raceTime().toFixed(3), id: r ? r.id : null, kind, outcome }); };
  const incOf = (r) => r.inc || (r.inc = { n: 0, at: -99, cur: null, limp: 0, eased: 0 });

  // ---- scheduling
  function eligible(r, now) {
    const s = incOf(r);
    return !r.wrecked && !r.finished && !(r.spawnT > 0) && r.v > 12 && !s.cur && s.n < T.budget && now - s.at >= T.spacing && r.s < ctx.raceLength() - 40;
  }
  function roll(now) {
    const rs = ctx.racers(), n = rs.length;
    if (!n) return;
    const from = Math.floor(rng() * n);
    for (let k = 0; k < n; k++) {
      const r = rs[(from + k) % n];
      if (!eligible(r, now)) continue;
      if (rng() >= T.rate * 0.5 * incidentRisk(meters(r), T.risk) * (r.spooked > 0 ? 1.5 : 1)) continue;
      if (rng() < T.hazardShare && !hazards.some((h) => h.phase !== 'down')) { if (spawnHazard(r, now)) return; }
      const w = incidentWeights(meters(r));
      // an event left a beast spooked (+1: bolts far likelier) or the beasts settled (-1)
      if (r.spooked) w.bolt *= r.spooked > 0 ? 4 : 0.3;
      // a race supply's ward keeps its incident away (consumables.js): it is simply not picked
      if (ctx.blocks) for (const k of Object.keys(w)) if (ctx.blocks(r, k)) w[k] = 0;
      const pick = pickWeighted(w, rng());
      if (w[pick] > 0) startIncident(r, pick, now);
      return;
    }
  }
  // ---- turnout incidents
  function startIncident(r, kind, now, { warn } = {}) {
    const d = TURNOUT_INCIDENTS[kind], s = incOf(r), g = ctx.guard ? ctx.guard(r, kind) : null;
    if (g === 'blocked') return;
    s.n++; s.at = now;
    // a Ward Charm takes it: it fizzles at the tell (it still counts toward the race's budget)
    if (g === 'warded') { emit('incident.warded', { r, kind }); record(r, kind, 'warded'); if (isPlayer(r)) alert('WARDED!', '#c090ff', 'the charm took it'); return; }
    const P = r.pers || {}, resp = r.mast?.response || 0; // Mastery's Quick Response (race.response.pct): a longer tell, a surer answer
    const tell = (warn ?? d.warn) * (1 + 2 * resp);
    s.cur = { id: ++seq, kind, phase: 'warn', t: tell, side: rng() < 0.5 ? 1 : -1, eased: 0, easedWarn: 0, warnLen: tell, whipped: false,
      // rivals decide once whether they answer it in time: disciplined and cautious ones more often
      aiEase: rng() < Math.max(0.15, Math.min(0.95, 0.5 + 0.3 * (P.td || 0) + 0.25 * (P.ca || 0) + resp)) };
    emit('incident.warn', { r, id: s.cur.id, kind, side: s.cur.side, dur: s.cur.t, tell: d.tell, answer: d.answer });
    if (isPlayer(r)) alert(d.alert[0], '#ffb070', d.answer);
  }
  function bite(r, c) {
    const d = TURNOUT_INCIDENTS[c.kind], sev = SEV();
    c.phase = 'active'; c.t = d.dur; c.age = 0;
    if (c.kind === 'stumble') {
      // the answer counts if the driver lifted for at least a third of the tell
      const ok = c.easedWarn >= c.warnLen * 0.33, hard = Math.max(0.4, r.v / 30);
      r.v *= ok ? 0.85 : 0.68;
      hurt(r, 'beasts', (ok ? 3 : 7) * sev * hard, c.side, 'incident');
      if (!ok && (r.slide || 0) > 0.5) { hurt(r, 'driver', 3 * sev, undefined, 'incident'); hurt(r, 'beasts', 4 * sev, c.side, 'incident'); }
      c.result = ok ? 'recovered' : 'failed';
    } else if (c.kind === 'tangle') r.stamina = Math.max(0, r.stamina - 8);
    else if (c.kind === 'fumble') r.nerveUsed += 4;
    emit('incident.start', { r, id: c.id, kind: c.kind, side: c.side, dur: c.t });
    if (isPlayer(r)) alert(d.alert[1], '#ff6a4a', d.answer);
  }
  function end(r, c, outcome) {
    emit('incident.end', { r, id: c.id, kind: c.kind, outcome });
    record(r, c.kind, outcome);
    incOf(r).cur = null;
  }
  function wheelOff(r, c) {
    const s = incOf(r), sev = SEV();
    s.limp = c.side;
    const piece = newDebris({ s: r.s + 1, d: Math.max(-HALF + 0.6, Math.min(HALF - 0.6, r.d + c.side * 1.2)), size: 1.6, wheel: true, kind: 'wheel', vs: r.v * 0.6, vd: c.side * 6 });
    hurt(r, 'chariot', 16 * sev, c.side, 'incident'); hurt(r, 'driver', 4 * sev, undefined, 'incident');
    if (!r.wrecked) { r.v *= 0.55; r.a += c.side * 0.3; }
    emit('incident.wheelOff', { r, id: c.id, side: c.side, piece: piece.id });
    if (isPlayer(r)) alert('WHEEL GONE!', '#ff4a3a', 'limping home');
    cheer(0.6, r, true);
  }
  // ---- track hazards
  function spawnHazard(r, now) {
    const kind = pickWeighted(hazardWeights(), rng()), H = HAZARDS[kind];
    const ahead = Math.max(35, r.v * (H.warn + 1.8)), s = r.s + ahead;
    if (s > ctx.raceLength() - 25) return false;
    const side = rng() < 0.5 ? 1 : -1, sk = settingKind(venue.setting, venue.cavern);
    const h = { id: ++seq, kind, variant: kind === 'animal' ? ANIMAL[venue.biome] || 'dog' : kind === 'load' ? LOAD[sk] : 'spectator',
      phase: 'warn', t: H.warn, s, d: side * (HALF + 1.2), side, r: H.r, vd: 0, target: r.id, hit: [] };
    incOf(r).n++; incOf(r).at = now;
    hazards.push(h);
    emit('hazard.warn', { hazard: snap(h), r });
    const at = snap(h);
    if (isPlayer(r) || ctx.nearXZ(at.x, at.z, 160)) alert(H.alert, '#ffb070', kind === 'load' ? 'it is coming down on the ' + (side > 0 ? 'left' : 'right') : 'running across');
    return true;
  }
  function hazardWeights() {
    const sk = settingKind(venue.setting, venue.cavern);
    return { animal: sk === 'urban' ? 0.6 : 1.2, spectator: sk === 'urban' ? 2 : sk === 'rural' ? 1 : 0.5, load: sk === 'wild' ? 0.7 : 1.5 };
  }
  function stepHazard(h, dt) {
    const H = HAZARDS[h.kind];
    h.t -= dt;
    if (h.phase === 'warn' && h.t <= 0) {
      if (h.kind === 'load') return fall(h);
      h.phase = 'live'; h.vd = -h.side * H.speed; emit('hazard.live', { hazard: snap(h) });
    } else if (h.phase === 'live') {
      h.d += h.vd * dt;
      if (Math.abs(h.d) > HALF + 1.5 && Math.sign(h.d) === -h.side) return clear(h);
      hitCheck(h);
    } else if (h.phase === 'down') {
      if (h.t <= 0) return clear(h);
      hitCheck(h);
    }
    return true;
  }
  // the load comes down on its side of the track: pieces of it lie across at most `cover` of the width
  function fall(h) {
    const W = HALF * 2, made = [], n = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const edge = h.side * (HALF - 0.6), dd = edge - h.side * rng() * (W * HAZARDS.load.cover - 0.6);
      made.push(newDebris({ s: h.s + (rng() - 0.5) * 10, d: dd, size: i < 2 ? 1.6 : 1, kind: 'load', variant: h.variant }));
    }
    emit('hazard.fall', { hazard: snap(h), debris: made.map((p) => p.id) });
    record(null, 'load', 'fell');
    return false;
  }
  function clear(h) { emit('hazard.clear', { hazard: snap(h) }); return false; }
  function hitCheck(h) {
    for (const r of ctx.racers()) {
      if (r.wrecked || r.v < 4 || h.hit.includes(r.id)) continue;
      const q = rel(r, h);
      if (q.f < -1.3 || q.f > 6.6 || Math.abs(q.l) > 1.35 + h.r) continue;
      h.hit.push(r.id);
      strike(r, h, Math.sign(q.l) || 1);
      if (h.phase !== 'down' && h.kind === 'spectator') { h.phase = 'down'; h.t = HAZARDS.spectator.bodyFor; h.vd = 0; emit('hazard.down', { hazard: snap(h), r }); }
      else if (h.kind === 'animal') { h.phase = 'gone'; return; }
    }
  }
  function strike(r, h, side) {
    const sev = SEV(), hard = Math.max(0.3, r.v / 30);
    const slow = ctx.slowMul ? ctx.slowMul(r) : 1; // Bracing Straps take some of the jolt
    if (h.phase === 'down') { r.v *= 1 - 0.1 * slow; hurt(r, 'beasts', 1.5 * sev * hard, side, 'hazard'); r.nerveUsed += 3; }
    else if (h.kind === 'animal') {
      hurt(r, 'beasts', 6 * sev * hard, side, 'hazard'); if (!r.wrecked) { r.v *= 1 - 0.25 * slow; r.a += side * 0.1; }
      // the beasts may take fright from it: a bolt, if the turnout has budget left
      const s = incOf(r);
      if (!r.wrecked && !s.cur && s.n < T.budget && rng() < 0.5) startIncident(r, 'bolt', ctx.raceTime(), { warn: 0.6 });
    } else if (h.kind === 'spectator') {
      hurt(r, 'beasts', 2 * sev * hard, side, 'hazard'); hurt(r, 'chariot', 2 * sev * hard, side, 'hazard');
      if (!r.wrecked) { r.v *= 1 - 0.2 * slow; r.nerveUsed += 10 * sev; }
      cheer(0.9, r, true);
    }
    emit('hazard.hit', { r, hazard: snap(h) });
    record(r, h.kind, 'hit');
    if (isPlayer(r)) alert(h.phase === 'down' ? 'RAN OVER THE BODY' : h.kind === 'animal' ? 'HIT THE ' + h.variant.toUpperCase() + '!' : 'HIT A SPECTATOR!', '#ff4a3a');
  }
  // what goes in frames and events: plain numbers, with the world position
  function snap(h) {
    const q = tp(h.s + START_S);
    return { id: h.id, kind: h.kind, variant: h.variant, phase: h.phase, s: h.s, d: h.d, x: q.x + q.nx * h.d, y: ctx.PY(h.s + START_S, Math.max(-HALF, Math.min(HALF, h.d))), z: q.z + q.nz * h.d, r: h.r, vd: h.vd, side: h.side, left: Math.max(0, h.t), target: h.target };
  }

  // ---- hooks
  // the controls a turnout drives with this step. aiDriven: the AI is at the reins (rivals, or the
  // player on autopilot), so it answers the incident as it decided at the tell.
  function input(r, inp, aiDriven) {
    const c = r.inc?.cur;
    if (!c) return inp;
    let i = inp;
    if (aiDriven && c.aiEase) {
      // a wobble is only settled below 80% pace, so a rival who answers it reins in hard
      if (c.kind === 'wobble' && r.v > 0.78 * (r.top || 30)) i = { ...i, throttle: 0, brake: Math.max(i.brake || 0, 0.35), whip: false };
      else i = { ...i, throttle: Math.min(i.throttle ?? 0, 0.35), whip: false };
    }
    if (c.phase === 'active' && c.kind === 'fumble') i = { ...i, steer: (i.steer || 0) * 0.2, whip: false };
    return i;
  }
  const eased = (inp) => (inp.throttle ?? 0) < 0.5 || (inp.brake ?? 0) > 0.2;
  // top-speed factor from incidents (and a lost wheel, for the rest of the race)
  function top(r) {
    const s = r.inc;
    if (!s) return 1;
    let k = s.limp ? 0.8 : 1;
    const c = s.cur;
    if (c && c.phase === 'active') {
      if (c.kind === 'bolt') k *= c.easeNow ? 1 : 1.08;
      else if (c.kind === 'stumble') k *= 0.85;
      else if (c.kind === 'tangle') k *= 0.72;
      else if (c.kind === 'wobble') k *= 0.94;
    }
    return k;
  }
  // sideways pulls and shakes, applied with the turnout's own movement (before the walls)
  function motion(r, inp, dt) {
    const s = r.inc;
    if (!s || r.wrecked) return;
    if (s.limp && r.v > 3) { r.d += s.limp * 0.8 * dt; r.wearUsed += 0.4 * dt; }
    const c = s.cur;
    if (!c) return;
    const e = eased(inp);
    c.easeNow = e;
    if (c.phase === 'warn') { if (e) c.easedWarn += dt; return; }
    if (e) c.eased += dt;
    c.age = (c.age || 0) + dt;
    if (c.kind === 'bolt') {
      const k = e ? 0.35 : 1;
      r.d += c.side * 3.4 * k * dt; r.a += c.side * 0.25 * k * dt;
      r.stamina = Math.max(0, r.stamina - 5 * dt); spendEnd(r, 2 * dt);
    } else if (c.kind === 'wobble') {
      const amp = 0.5 + 0.5 * low(liveWear(r));
      r.a += DM.sin(c.age * 13) * 0.9 * amp * dt * Math.min(1, r.v / 20);
      if (e && r.v < 0.8 * (r.top || 30)) c.settled = (c.settled || 0) + dt;
    } else if (c.kind === 'fumble') {
      r.a += c.side * DM.sin(c.age * 3.1) * (e ? 0.12 : 0.3) * dt;
    } else if (c.kind === 'tangle') {
      if (r.whip) { c.whipped = true; hurt(r, 'beasts', 4 * SEV() * dt, c.side, 'incident'); }
    }
  }
  // timers, outcomes and the schedule; once per rules step, after the turnouts have moved
  function step(dt) {
    if (!on || ctx.state() !== 'race') return;
    const now = ctx.raceTime();
    for (const r of ctx.racers()) {
      const c = r.inc?.cur;
      if (!c) continue;
      if (r.wrecked || r.finished) { end(r, c, r.wrecked ? 'wrecked' : 'finished'); continue; }
      c.t -= dt;
      if (c.phase === 'warn') { if (c.t <= 0) bite(r, c); continue; }
      if (c.kind === 'wobble' && (c.settled || 0) >= 1) { end(r, c, 'recovered'); continue; }
      if (c.t > 0) continue;
      let out = c.result;
      if (c.kind === 'bolt' || c.kind === 'fumble') out = c.eased >= TURNOUT_INCIDENTS[c.kind].dur * 0.5 ? 'recovered' : 'failed';
      else if (c.kind === 'tangle') out = c.whipped ? 'failed' : 'recovered';
      else if (c.kind === 'wobble') {
        // not eased in time: a worn chariot loses the wheel, a sound one only bends the rim
        if (liveWear(r) < T.wheelWear) { wheelOff(r, c); out = 'wheelOff'; } else { hurt(r, 'chariot', 4 * SEV(), c.side, 'incident'); out = 'failed'; }
      }
      end(r, c, out || 'recovered');
    }
    for (let i = hazards.length - 1; i >= 0; i--) if (!stepHazard(hazards[i], dt) || hazards[i].phase === 'gone') { if (hazards[i].phase === 'gone') emit('hazard.clear', { hazard: snap(hazards[i]) }); hazards.splice(i, 1); }
    // the schedule rolls twice a second
    tick += dt;
    if (tick >= 0.5 - 1e-9) { tick -= 0.5; if (now >= T.startAfter) roll(now); }
  }
  // a wreck: everyone coming up on it gets the yellow flag (a warning, never counted)
  function onWreck(w) {
    if (!on) return;
    for (const r of ctx.racers()) {
      if (r === w || r.wrecked || r.finished) continue;
      const g = gap(r.s, w.s);
      if (g > 5 && g < 90) { emit('incident.crashAhead', { r, wreck: w, dist: +g.toFixed(2) }); if (isPlayer(r)) alert('CRASH AHEAD!', '#ffd040', Math.round(g) + ' m'); }
    }
  }
  // where a rival should not drive: live and downed hazards (the core steers round them like debris)
  const avoid = () => hazards.filter((h) => h.phase !== 'warn' || h.kind !== 'load');
  // ---- race supplies (consumables.js): end an incident at once, or clear the track ahead
  function cure(r, kind) {
    const c = r.inc?.cur;
    if (!c || c.kind !== kind) return false;
    end(r, c, 'cured');
    if (isPlayer(r)) alert('SETTLED!', '#9fe09a', TURNOUT_INCIDENTS[kind].answer);
    return true;
  }
  // animals and spectators (at the rail or crossing) from just behind to `range` m ahead of r
  const scatterable = (r, range) => hazards.filter((h) => (h.kind === 'animal' || h.kind === 'spectator') && (h.phase === 'warn' || h.phase === 'live') && gap(r.s, h.s) > -3 && gap(r.s, h.s) < range);
  function scatter(r, range) {
    const hs = scatterable(r, range);
    for (const h of hs) {
      h.phase = 'gone';
      emit('hazard.scatter', { r, hazard: snap(h) }); record(r, h.kind, 'scattered');
      hazards.splice(hazards.indexOf(h), 1); emit('hazard.clear', { hazard: snap(h) });
    }
    return hs;
  }
  function reset() { hazards.length = 0; log.length = 0; seq = 0; tick = 0; }
  return {
    enabled: on, hazards, log, reset, input, top, motion, step, onWreck, avoid, snap, cure, scatter, scatterable,
    racerState(r) { const s = r.inc; if (!s) return null; return { n: s.n, limp: s.limp, cur: s.cur ? { id: s.cur.id, kind: s.cur.kind, phase: s.cur.phase, left: Math.max(0, s.cur.t), side: s.cur.side, eased: !!s.cur.easeNow } : null }; },
  };
}
