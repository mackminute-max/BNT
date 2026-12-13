// Race incidents, track set pieces, opportunities and grudge rivals (pre-balance R1/R2, protocol 1.2).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHeadlessRace,createRaceSession} from '../src/arcade/headless.js';
import {INCIDENTS,incidentRisk,incidentWeights} from '../src/arcade/incidents.js';
import {SET_PIECES,eligibleSetPieces} from '../src/arcade/setpieces.js';
import {masteryEffects} from '../src/arcade/mastery.js';

const race = (seed, opts) => {
  const r = createHeadlessRace({ raceId: 't' + seed, seed, config: { kind: 'fixture', opts: { track: 'oval', laps: 2, format: 'Combat', autopilot: true, ...opts } } });
  r.core.simulate({});
  return { core: r.core, events: r.take() };
};
const worn = { incidents: true, meters: { wear: 70, strain: 70, fatigue: 70 } };

test('incident odds rise as Endurance, Nerve and Wear fall; wobbles lead on a worn chariot', () => {
  assert.equal(incidentRisk({}), 1);
  assert.ok(incidentRisk({ endurance: 40, nerve: 40, wear: 40 }) > 2);
  const w = incidentWeights({ wear: 20 }), f = incidentWeights({});
  assert.ok(w.wobble > f.wobble * 3 && w.wobble > w.bolt);
});

test('incidents: warned first, at most the budget per turnout, spaced, same rules for everyone', () => {
  let total = 0, wheels = 0;
  // seed 13 re-pinned for Surge (item 22c): the one-press whip moved the field, and seeds 1-8 no longer shed a wheel
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 13]) {
    const { core, events } = race(seed, worn);
    const warned = new Set(), per = {}, last = {};
    for (const e of events) {
      if (e.type === 'incident.warn') { warned.add(e.id); per[e.r] = (per[e.r] ?? 0) + 1; if (last[e.r] !== undefined) assert.ok(e.step - last[e.r] >= INCIDENTS.spacing * 120 - 1 || e.tell === 'ears back, heads tossing', 'spacing'); last[e.r] = e.step; }
      if (e.type === 'incident.start') assert.ok(warned.has(e.id), 'every incident is warned before it bites');
      if (e.type === 'hazard.warn') per[e.r] = (per[e.r] ?? 0) + 1;
      if (e.type === 'incident.wheelOff') wheels++;
    }
    for (const n of Object.values(per)) assert.ok(n <= INCIDENTS.budget, 'budget per turnout');
    total += core.incidents.log.length;
  }
  assert.ok(total > 8, 'worn turnouts meet incidents');
  assert.ok(wheels > 0, 'a worn chariot can lose a wheel');
});

test('a sound chariot never loses a wheel; fixtures without incidents see none', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { events } = race(seed, { incidents: true, meters: { wear: 0, strain: 60, fatigue: 60 } });
    assert.ok(!events.some((e) => e.type === 'incident.wheelOff'));
    assert.ok(!race(seed, {}).events.some((e) => /^(incident|hazard)\./.test(e.type)));
  }
});

test('a falling load leaves a lane clear; hazards are announced before they are live', () => {
  let falls = 0;
  for (let seed = 1; seed <= 20 && falls < 3; seed++) {
    const { core, events } = race(seed, worn);
    for (const e of events.filter((x) => x.type === 'hazard.fall')) {
      falls++;
      const ds = core.debris.filter((p) => e.debris.includes(p.id)).map((p) => p.d * e.hazard.side);
      assert.ok(Math.min(...ds) > -0.01 - 3, 'the load stays on its own side');
    }
    const seen = new Set();
    for (const e of events) { if (e.type === 'hazard.warn') seen.add(e.hazard.id); if (/^hazard\.(live|fall|hit)/.test(e.type)) assert.ok(seen.has(e.hazard.id)); }
  }
  assert.ok(falls > 0);
});

test('cave collapse: only under the mountain, certain in the prestige race, a clear lane, rubble that stays', () => {
  assert.deepEqual(eligibleSetPieces({ cavern: true }).map((p) => p.id), ['caveCollapse']);
  assert.deepEqual(eligibleSetPieces({ cavern: false, biome: 'frost' }), []);
  const cave = { setPieces: true, pick: { venue: 'N4', setting: 'cwild' } };
  for (let seed = 1; seed <= 3; seed++) {
    const { core, events } = race(seed, { ...cave, prestige: true });
    const warn = events.find((e) => e.type === 'setpiece.warn'), fall = events.find((e) => e.type === 'setpiece.fall');
    assert.ok(warn && fall && fall.step - warn.step >= SET_PIECES[0].warn[0] * 120 - 1, 'a 3-5 s warning');
    const sp = fall.setpiece, rocks = core.debris.filter((p) => p.kind === 'rubble');
    assert.ok(rocks.length >= SET_PIECES[0].pieces[0]);
    assert.ok(sp.lane[1] - sp.lane[0] >= SET_PIECES[0].lane - 1e-9, 'lane wide enough');
    for (const p of rocks) assert.ok(p.d - p.size * 0.5 - 1.3 >= sp.lane[1] || p.d + p.size * 0.5 + 1.3 <= sp.lane[0], 'no rock reaches into the lane');
  }
  assert.ok(!race(4, { setPieces: true, prestige: true }).events.some((e) => e.type === 'setpiece.warn'), 'not on an open-air venue');
});

test('opportunities: one per turnout a race at most; grudge rivals only in Combat', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const { core, events } = race(seed, { grudge: 3 });
    const per = {};
    for (const l of core.opportunities.log) { per[l.id] = (per[l.id] ?? 0) + 1; assert.equal(per[l.id], 1); }
    assert.ok(events.some((e) => e.type === 'rival.profile' && e.profile === 'grudgeMatch'));
    const pure = race(seed, { grudge: 3, format: 'Pure', pick: { format: 'Pure' } });
    assert.ok(!pure.events.some((e) => e.type === 'rival.profile'), 'never in Honors races');
  }
});

test('the four Mastery race keys reach the arcade', () => {
  const m = masteryEffects({ 'race.ability.cooldown.pct': -0.12, 'race.response.pct': 0.15, 'race.beast.fatigueOnset.pct': 0.1, 'race.team.strategy.pct': 0.04 });
  assert.equal(m.cooldown, -0.12); assert.equal(m.response, 0.15); assert.equal(m.fatigueOnset, 0.1); assert.equal(m.teamStrategy, 0.04); assert.ok(m.active);
  assert.equal(masteryEffects(null).cooldown, 0);
});

test('protocol 1.2: hazards, set pieces, incidents and opportunities in frames and the result', async () => {
  const s = createRaceSession();
  const w = (await s.handle({ t: 'hello', protocol: 'bnt-race', versions: [1] }))[0];
  assert.ok(w.minor >= 2);
  const ready = (await s.handle({ t: 'race', raceId: 'v12', seed: 2008, config: { kind: 'fixture', opts: { track: 'oval', laps: 2, format: 'Combat', autopilot: true, setPieces: true, prestige: true, pick: { venue: 'N4', setting: 'cwild' }, ...worn } } }))[0];
  assert.equal(ready.rules.incidents, true); assert.equal(ready.rules.setPieces, true);
  await s.handle({ t: 'start', raceId: 'v12' });
  let res = null, sawHaz = false, sawSp = false, sawRubble = false, keys = true;
  for (let q = 0; !res && q < 3000; q++) {
    for (const o of await s.handle({ t: 'input', raceId: 'v12', seq: q, steps: 6, throttle: 1 })) {
      if (o.t === 'result') res = o;
      if (o.t !== 'frame') continue;
      keys &&= Array.isArray(o.hazards) && Array.isArray(o.setpieces) && o.racers.every((r) => 'incident' in r && 'limp' in r && 'opportunity' in r);
      sawHaz ||= o.hazards.length > 0; sawSp ||= o.setpieces.length > 0; sawRubble ||= o.debris.some((p) => p.kind === 'rubble' && p.heavy);
    }
  }
  assert.ok(keys && sawSp && sawRubble);
  assert.ok(res && Array.isArray(res.incidents) && Array.isArray(res.opportunities) && res.setpieces.length === 1);
});
