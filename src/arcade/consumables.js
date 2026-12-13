// Race supplies, wave 1 (pre-balance plan C1): eight consumables that answer the race incidents
// (R1, incidents.js), the cave collapse (R2, setpieces.js) and the Endurance, Nerve and Wear meters.
// They join the four original supplies (Healing Potion, Animal Salve, Stimulant, Repair Kit) under the
// same rules, which the Fittings and Consumables handoff keeps: one slot, one activation per race on
// the item button (D-pad Right / H), one unit spent per official Series race, bought between Series.
//
// Each one has an answer and a fallback, so the item is never dead weight:
// - the answer (cures): pressed during the tell or the bite of its incident, it ends it at once
//   (incident.end outcome "cured"), with no failed-answer damage;
// - the fallback: what it does otherwise (a meter back, a timed ward, a brace, a horn blast).
// So choosing the supply for a Series is a bet on what goes wrong: a worn chariot wants Axle Grease,
// a skittish team Calming Draught, an Ironhold cavern Series Bracing Straps.
//
// Rules the handoff fixed, kept here:
// - an activation that can do nothing at all (nothing to scatter, no meter to restore and nothing to
//   cure) is refused and does not use the race's one activation; the four originals keep their old
//   behaviour (always used);
// - meters come back only as far as this race spent them (no career restoration from a race item);
// - wards and braces end with the race; nothing stacks (one item a race);
// - Supply Rack / Alchemical Injector (fittings itemStr / itemDur) scale strength and duration by at
//   most +25% (the `boostCap`), never the number of uses.
// Determinism: no random numbers here. Every effect is a plain function of the race state, so with
// no supply carried a race is identical to one before this file existed.
import {tuneGroup} from '../config/tuning.js';

export const SUPPLY_RULES = tuneGroup('combat', 'supply-rules', 'Race supplies: shared rules', {boostCap: 0.25}, [
  ['boostCap', 'Most that fittings raise a supply’s strength or length (+x)', 0, 1, 0.05],
]);

// The catalog. `cures`: the incidents it ends; numbers are the Dev Tools tunables (strength, seconds).
// `use` is the animation (drink: raised to the lips, throw: flask to the beasts, hammer: worked into
// the chariot). `answers` is the player-facing line for the Market and the race toast.
export const SUPPLIES = tuneGroup('combat', 'supplies', 'Race supplies: incident answers (wave 1)', {
  calming: {name: 'Calming Draught', cures: ['bolt'], calm: 25, use: 'throw', color: '#7ab8ff', tier: 'Standard', price: 70,
    answers: 'Bolting beasts', fallback: 'the beasts will not bolt'},
  grease: {name: 'Axle Grease', cures: ['wobble'], wear: 15, wearRate: 0.5, dur: 20, use: 'hammer', color: '#d0a040', tier: 'Budget', price: 55,
    answers: 'Wheel wobble', fallback: 'Wear back and slower Wear'},
  salts: {name: 'Smelling Salts', cures: ['fumble'], nerve: 30, use: 'drink', color: '#e8e0a0', tier: 'Budget', price: 50,
    answers: 'Dropped reins', fallback: 'Nerve back'},
  draught: {name: 'Endurance Draught', cures: ['stumble'], endurance: 25, use: 'throw', color: '#f09050', tier: 'Standard', price: 65,
    answers: 'Stumbling beasts', fallback: 'Endurance back'},
  harness: {name: 'Harness Oil', cures: ['tangle'], stamina: 100, dur: 20, use: 'hammer', color: '#a07850', tier: 'Budget', price: 45,
    answers: 'Tangled traces', fallback: 'full stamina and Surge'},
  horn: {name: 'Warding Horn', cures: [], range: 100, calm: 6, use: 'drink', color: '#e0c070', tier: 'Standard', price: 75,
    answers: 'Animals and spectators on the track', fallback: 'scatters them; useless with none ahead'},
  straps: {name: 'Bracing Straps', cures: [], dur: 8, taken: 0.3, slow: 0.5, use: 'hammer', color: '#909090', tier: 'Standard', price: 80,
    answers: 'Debris, rubble and falling loads', fallback: 'braced against what lies on the track'},
  charm: {name: 'Ward Charm', cures: ['*warn'], dur: 40, use: 'drink', color: '#c090ff', tier: 'Premium', price: 120,
    answers: 'Any incident, at its warning', fallback: 'the next incident fizzles'},
}, [
  ['calming.calm', 'Calming Draught: seconds the beasts will not bolt', 0, 90, 1],
  ['grease.wear', 'Axle Grease: Wear restored (points)', 0, 60, 1], ['grease.wearRate', 'Axle Grease: Wear gained while greased (x)', 0, 1, 0.05], ['grease.dur', 'Axle Grease: seconds greased (no wobble)', 0, 90, 1],
  ['salts.nerve', 'Smelling Salts: Nerve restored (points)', 0, 80, 1],
  ['draught.endurance', 'Endurance Draught: Endurance restored (points)', 0, 80, 1],
  ['harness.stamina', 'Harness Oil: stamina restored (Surge refilled too)', 0, 100, 1], ['harness.dur', 'Harness Oil: seconds the traces will not tangle', 0, 90, 1],
  ['horn.range', 'Warding Horn: reach ahead (m)', 10, 300, 5], ['horn.calm', 'Warding Horn: seconds the beasts will not bolt', 0, 30, 1],
  ['straps.dur', 'Bracing Straps: seconds braced', 0, 30, 0.5], ['straps.taken', 'Bracing Straps: damage from debris, rubble and hazards (x)', 0, 1, 0.05], ['straps.slow', 'Bracing Straps: speed lost to them (x)', 0, 1, 0.05],
  ['charm.dur', 'Ward Charm: seconds the ward waits for an incident', 0, 180, 1],
]);
const S = SUPPLIES;
// the race toast and the Market line follow the tuned numbers
const TEXT = {
  calming: () => `ends a bolt; the beasts will not bolt for ${S.calming.calm} s`,
  grease: () => `settles a wheel wobble; else ${S.grease.wear} Wear back and no wobble for ${S.grease.dur} s`,
  salts: () => `ends dropped reins; ${S.salts.nerve} Nerve back`,
  draught: () => `ends a stumble; ${S.draught.endurance} Endurance back`,
  harness: () => `frees tangled traces; full stamina and Surge, no tangle for ${S.harness.dur} s`,
  horn: () => `scatters animals and spectators up to ${S.horn.range} m ahead`,
  straps: () => `${Math.round((1 - S.straps.taken) * 100)}% less harm from debris, rubble and hazards for ${S.straps.dur} s`,
  charm: () => `stops an incident at its warning; else wards off the next one for ${S.charm.dur} s`,
};
for (const [id, t] of Object.entries(TEXT)) S[id].text = t();
export const SUPPLY_IDS = Object.freeze(Object.keys(S));
export const isSupply = (id) => typeof id === 'string' && Object.hasOwn(S, id);
// The kinds each supply keeps away while its ward runs (bolt for calm, and so on)
const BLOCKS = { calming: ['bolt'], horn: ['bolt'], grease: ['wobble'], harness: ['tangle'] };

// The director, run inside race-core with the core's own helpers (ctx):
// use(r) -> event data or false; aiWants(r) -> bool; guard(r, kind) for incidents.js; takenMul(r, src)
// and slowMul(r) for debris, rubble and hazards; wearMul(r); step(dt); racerState(r) for frames.
export function createSupplies(ctx) {
  const { emit, fv, inc, liveEnd, liveNerve, liveWear, raceTime, racers, setpieceWarning } = ctx;
  const log = [];
  const cap = (v) => Math.max(-SUPPLY_RULES.boostCap, Math.min(SUPPLY_RULES.boostCap, v || 0));
  const str = (r) => 1 + cap(fv(r, 'itemStr'));
  const dur = (r) => 1 + cap(fv(r, 'itemDur'));
  const fx = (r) => r.sup || (r.sup = { kind: null, t: 0, blocks: [], ward: 0, brace: 0, wearRate: 1 });

  function startWard(r, kind, secs, extra = {}) {
    const f = fx(r);
    f.kind = kind; f.t = secs * dur(r); f.blocks = BLOCKS[kind] || []; f.ward = 0; f.brace = 0; f.wearRate = 1;
    Object.assign(f, extra);
  }
  // what an activation would do now, without doing it (the AI and the HUD prompt read this too)
  function plan(r, id) {
    const d = S[id], cur = r.inc?.cur || null;
    const cure = cur && (d.cures.includes(cur.kind) || (d.cures.includes('*warn') && cur.phase === 'warn')) ? cur.kind : null;
    const p = { cure, restore: 0, scatter: 0, ward: false };
    if (id === 'salts') p.restore = Math.min(r.nerveUsed, d.nerve * str(r));
    else if (id === 'draught') p.restore = Math.min(r.endUsed, d.endurance * str(r));
    else if (id === 'grease') { p.restore = Math.min(r.wearUsed, d.wear * str(r)); p.ward = true; }
    else if (id === 'harness') { p.restore = Math.min(100 - r.stamina, d.stamina * str(r)) + Math.max(0, (r.surgeMax ?? 0) - (r.surge ?? 0)); p.ward = true; }
    else if (id === 'horn') p.scatter = inc.scatterable(r, d.range).length;
    else p.ward = true; // calming, straps, charm: a ward always counts
    p.valid = !!(p.cure || p.restore > 0.5 || p.scatter || p.ward);
    return p;
  }
  // the player's (or a rival's) press: false when it can do nothing (the activation is kept)
  function use(r, id) {
    const d = S[id];
    if (!d) return false;
    const p = plan(r, id);
    if (!p.valid) { emit('item.refused', { r, item: id }); return false; }
    if (p.cure) inc.cure(r, p.cure);
    if (id === 'salts') r.nerveUsed = Math.max(0, r.nerveUsed - p.restore);
    else if (id === 'draught') r.endUsed = Math.max(0, r.endUsed - p.restore);
    else if (id === 'grease') { r.wearUsed = Math.max(0, r.wearUsed - p.restore); startWard(r, 'grease', d.dur, { wearRate: d.wearRate }); }
    else if (id === 'harness') { r.stamina = Math.min(100, r.stamina + d.stamina * str(r)); if (r.surgeMax) { r.surge = r.surgeMax; r.surgeFill = 0; } startWard(r, 'harness', d.dur); }
    else if (id === 'calming') { startWard(r, 'calming', d.calm); r.spooked = 0; }
    else if (id === 'horn') { p.scatter = inc.scatter(r, d.range).length; startWard(r, 'horn', d.calm); }
    else if (id === 'straps') startWard(r, 'straps', d.dur, { brace: 1 });
    else if (id === 'charm') { if (!p.cure) startWard(r, 'charm', d.dur, { ward: 1 }); }
    log.push({ t: +raceTime().toFixed(3), id: r.id, item: id, cured: p.cure || null, scattered: p.scatter || 0 });
    return { cured: p.cure || null, restored: Math.round(p.restore), scattered: p.scatter || 0, ward: fx(r).t > 0 ? fx(r).kind : null, wardFor: +Math.max(0, fx(r).t).toFixed(2) };
  }
  // incidents.js asks before an incident starts: 'blocked' (a ward keeps it away: it is not picked),
  // 'warded' (the charm takes it: it fizzles at the tell and uses the charm), or null
  function guard(r, kind) {
    const f = r.sup;
    if (!f || f.t <= 0) return null;
    if (f.blocks.includes(kind)) return 'blocked';
    if (f.ward > 0) { f.ward = 0; f.t = 0; f.kind = null; return 'warded'; }
    return null;
  }
  const blocks = (r, kind) => !!(r.sup && r.sup.t > 0 && r.sup.blocks.includes(kind));
  const BRACED = ['debris', 'rubble', 'hazard'];
  const takenMul = (r, src) => (r.sup && r.sup.brace && r.sup.t > 0 && BRACED.includes(src) ? S.straps.taken : 1);
  const slowMul = (r) => (r.sup && r.sup.brace && r.sup.t > 0 ? S.straps.slow : 1);
  const wearMul = (r) => (r.sup && r.sup.t > 0 ? r.sup.wearRate : 1);
  function step(dt) {
    for (const r of racers()) { const f = r.sup; if (f && f.t > 0) { f.t -= dt; if (f.t <= 0) { f.t = 0; emit('item.end', { r, kind: f.kind }); f.kind = null; f.brace = 0; f.ward = 0; f.wearRate = 1; f.blocks = []; } } }
  }
  // Rivals (and the player on autopilot): use it when it answers what is happening now, or when the
  // fallback is clearly worth it. Plain thresholds, no dice, so a rival with a supply races the same
  // in Chrome and Node.
  function aiWants(r, id) {
    const d = S[id], cur = r.inc?.cur;
    if (!d) return false;
    const p = plan(r, id);
    if (!p.valid) return false;
    if (p.cure) return id !== 'charm' || cur.phase === 'warn';
    switch (id) {
      case 'salts': return liveNerve(r) < 35 && p.restore >= 10;
      case 'draught': return liveEnd(r) < 35 && p.restore >= 10;
      case 'grease': return liveWear(r) < 40 && p.restore >= 8;
      case 'harness': return r.stamina < 15 || (r.surgeMax > 1 && r.surge === 0);
      case 'calming': return (r.spooked || 0) > 0; // an event left the beasts spooked; else it waits for a bolt
      case 'horn': return inc.scatterable(r, Math.min(d.range, 60)).length > 0;
      case 'straps': return setpieceWarning(r) || ctx.heavyAhead(r, 35);
      case 'charm': return false; // only at a warning (above)
    }
    return false;
  }
  const racerState = (r) => (r.sup && r.sup.t > 0 ? { kind: r.sup.kind, left: r.sup.t } : null);
  function reset() { log.length = 0; for (const r of racers()) r.sup = null; }
  return { use, plan, guard, blocks, takenMul, slowMul, wearMul, step, aiWants, racerState, reset, log };
}
