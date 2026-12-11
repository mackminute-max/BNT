// Scripted races, shared by the browser view and the headless engine: a script of player controls
// by rules step, and a checkpoint of the race state to compare. The parity check
// (scripts/godot/parity.mjs) runs the same script in Chrome (race.js over the core) and in Node
// (race-core.js alone) and needs the checkpoints to match exactly.
const PRESS_TO_INPUT = { ramL: 'ramLeft', ramR: 'ramRight', wpnL: 'wpnLeft', wpnR: 'wpnRight', ability: 'ability', item: 'item', abCycle: 'abCycle', stratUp: 'stratUp', stratDown: 'stratDown' };

// A script is a list of segments {from, steer, throttle, brake, whip, holdL, holdR, press:[...], every}:
// each holds from its step until the next segment's; its presses fire on its first step, and again
// each `every` steps when given. Steps count from the start of the countdown (core.step).
export function scriptInput(script = [], step) {
  let seg = null;
  for (const s of script) if (s.from <= step) seg = s; else break;
  if (!seg) return { steer: 0, throttle: 0, brake: 0 };
  const inp = { steer: seg.steer ?? 0, throttle: seg.throttle ?? 0, brake: seg.brake ?? 0, whip: !!seg.whip, holdL: !!seg.holdL, holdR: !!seg.holdR };
  inp.lance = inp.holdL || inp.holdR;
  const k = step - seg.from;
  if (seg.press && (k === 0 || (seg.every && k % seg.every === 0))) for (const p of seg.press) inp[PRESS_TO_INPUT[p]] = true;
  return inp;
}
// the same input as the protocol carries it: held controls plus running press counts
export function scriptMessage(script, step, counts) {
  const inp = scriptInput(script, step), presses = { ...counts };
  for (const [k, name] of Object.entries(PRESS_TO_INPUT)) if (inp[name]) presses[k] = (presses[k] ?? 0) + 1;
  return { steer: inp.steer, throttle: inp.throttle, brake: inp.brake, whip: inp.whip, holdL: inp.holdL, holdR: inp.holdR, presses };
}

// Everything the rules decide, at full precision: the two engines must agree to the bit. The world
// pose is drawn from the rules state through sin/cos, whose last bit may differ between JS engines
// (V8 versions pick different libm code), so it is compared to a micrometre.
const near = (v) => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : v);
export function checkpoint(core) {
  return {
    step: core.step, time: core.raceTime, state: core.state, contacts: core.contacts, leadChanges: core.leadChanges, debris: core.debris.length, javs: core.JAVS.length,
    finish: core.finishOrder.map((r) => r.id), wrecks: core.wrecks.map((r) => r.id),
    racers: core.racers.map((r) => [r.id, r.s, r.d, r.a, r.v, r.lap, r.finished ? 1 : 0, r.wrecked ? 1 : 0, r.hp.driver, r.hp.chariot, ...r.hp.beasts, r.stamina, r.strain ?? 0, r.stress ?? 0, r.wear ?? 0, near(r.wx), near(r.wz), r.strat ?? null, r.abs.map((a) => a.used).join(','), r.item && !r.itemUsed ? r.item : null,
      // protocol 1.1 fields: pedals, swing timing, lance hold
      r.lastBrake ?? 0, r.lastThrottle ?? 0, r.wpnT ?? 0, r.wpnCd ?? 0, r.wpnDir ?? 0, r.lance ?? 0, r.lanceHeld ?? 0, r.clance ?? 0, r.clHeld ?? 0, r.clDir ?? 0]),
    // protocol 1.2: incidents and hazards (only when the race runs them, so older fixtures keep their digests)
    ...(core.setpieces?.live.length ? { sp: core.setpieces.live.map((sp) => [sp.id, sp.kind, sp.phase, sp.at, sp.s0 ?? null, sp.t]) } : {}),
    ...(core.opportunities?.log.length ? { opp: core.opportunities.log.map((l) => [l.id, l.kind, l.t]) } : {}),
    ...(core.incidents?.enabled ? { inc: core.racers.map((r) => JSON.stringify(core.incidents.racerState(r))), hazards: core.hazards.map((h) => [h.id, h.kind, h.phase, h.s, h.d, h.t]), incLog: core.incidents.log.length } : {}),
  };
}
export function checkpointDigest(cp) {
  const t = JSON.stringify(cp);
  let a = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 16777619) >>> 0;
  return a.toString(16).padStart(8, '0');
}

// Run a fixture on a core (the headless engine) or a view handle (the browser): advance(n) runs
// n steps with the script's input. actions: [{at, do: 'pause'|'resume'|'withdraw'|'endPractice'}].
// Returns the checkpoints taken every `every` steps and at the end.
export async function runScript(engine, fx, { yieldEvery = 0, onYield = null } = {}) {
  const every = fx.checkEvery ?? 240, maxSteps = fx.maxSteps ?? 120 * 240, acts = [...(fx.actions ?? [])].sort((a, b) => a.at - b.at);
  const cps = [], log = [];
  const live = () => engine.state === 'countdown' || engine.state === 'race';
  let since = 0;
  while (engine.step < maxSteps) {
    while (acts.length && acts[0].at <= engine.step) {
      const a = acts.shift(), before = engine.step;
      if (a.do === 'pause' || a.do === 'resume') {
        engine.pause(a.do === 'pause');
        // while paused, a step changes nothing
        const tried = engine.stepOnce(scriptInput(fx.script, engine.step));
        log.push({ at: before, do: a.do, state: engine.state, stepped: !!tried, step: engine.step });
      } else if (a.do === 'withdraw') { engine.withdraw(); log.push({ at: before, do: a.do, state: engine.state }); }
      else if (a.do === 'endPractice') { engine.endPractice(); log.push({ at: before, do: a.do, state: engine.state }); }
    }
    if (!live()) break;
    engine.stepOnce(scriptInput(fx.script, engine.step));
    if (engine.step % every === 0) cps.push(checkpoint(engine.core));
    if (yieldEvery && ++since >= yieldEvery) { since = 0; await onYield(); }
  }
  cps.push(checkpoint(engine.core));
  const res = engine.core.result;
  return { checkpoints: cps.map(checkpointDigest), ...(fx.full ? { full: cps } : {}), last: cps.at(-1), log, result: res ? { status: res.status, outcome: res.outcome, order: (res.order ?? []).map((r) => r.id) } : null, steps: engine.step };
}

// the engine runScript drives: the rules core alone (Node), or the browser view's handle
export function coreEngine(core) {
  return { core, get state() { return core.state; }, get step() { return core.step; }, stepOnce: (i) => { const b = core.step; core.stepOnce(i); return core.step !== b; }, pause: (on) => core.pause(on), withdraw: () => core.withdraw(), endPractice: () => core.endPractice() };
}
export function viewEngine(h) {
  const core = h.core;
  return { core, get state() { return core.state; }, get step() { return core.step; }, stepOnce: (i) => { const b = core.step; h.advance(1, () => i); return core.step !== b; }, pause: (on) => h.pause(on), withdraw: () => h.withdraw(), endPractice: () => h.endPractice() };
}
