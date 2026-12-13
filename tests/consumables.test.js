// Race supplies wave 1 (pre-balance C1): src/arcade/consumables.js, the race-core hooks, protocol 1.3,
// the career gear catalog, rival supplies and the Series preview.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHeadlessRace,createRaceSession} from '../src/arcade/headless.js';
import {SUPPLIES,SUPPLY_IDS,isSupply} from '../src/arcade/consumables.js';
import {ITEMS} from '../src/arcade/race-rules.js';
import {GEAR,GEAR_PRICE} from '../src/career/gear.js';
import {gearBuy,gearEquip,supplyPlan,spendRaceItem,raceLoadout} from '../src/career/m6/gear-state.js';
import {shadowPackage,validateShadow} from '../src/career/m6/rival-shadow.js';
import {tuneEntries} from '../src/presentation/tune-all.js';
import {runScript,coreEngine} from '../src/arcade/race-script.js';
import {FIXTURES} from '../scripts/godot/fixtures.js';

const worn = {incidents: true, meters: {wear: 70, strain: 70, fatigue: 70}};
const race = (seed, opts) => {
  const r = createHeadlessRace({raceId: 's' + seed, seed, config: {kind: 'fixture', opts: {track: 'oval', laps: 2, format: 'Combat', autopilot: true, ...worn, ...opts}}});
  r.core.simulate({});
  return {core: r.core, events: r.take()};
};
// a race stopped part-way, for poking the rules directly
const live = (seed, opts, steps) => {
  const r = createHeadlessRace({raceId: 'l' + seed, seed, config: {kind: 'fixture', opts: {track: 'oval', laps: 2, format: 'Combat', autopilot: true, ...worn, ...opts}}});
  r.core.start();
  for (let i = 0; i < steps; i++) r.core.stepOnce({throttle: 1});
  return r;
};

test('catalog: eight wave-1 supplies, each with an answer and a fallback, in the race slot and the Market', () => {
  assert.equal(SUPPLY_IDS.length, 8);
  for (const id of SUPPLY_IDS) {
    const d = SUPPLIES[id];
    assert.ok(d.name && d.text && d.answers && d.fallback && ['drink', 'throw', 'hammer'].includes(d.use), id);
    assert.ok(ITEMS[id], 'race slot accepts ' + id);
    assert.equal(GEAR[id].kind, 'consumable'); assert.ok(GEAR_PRICE[id] > 0);
  }
  assert.ok(!isSupply('potion') && isSupply('charm'));
  // every bolt, stumble, tangle, wobble and fumble has an answer
  const cured = new Set(SUPPLY_IDS.flatMap((id) => SUPPLIES[id].cures));
  for (const k of ['bolt', 'stumble', 'tangle', 'wobble', 'fumble']) assert.ok(cured.has(k), k);
});

test('Dev Tools: supply strengths, lengths, prices and rival supplies are tunable; incident tables are listed', () => {
  const ids = new Set(tuneEntries().map((e) => e.id));
  for (const id of ['combat.supplies.calming.calm', 'combat.supplies.straps.taken', 'combat.supplies.charm.dur', 'combat.supply-rules.boostCap', 'economy.gear.charm', 'racing.shadow-supply.fromTier', 'racing.incidents.rate'])
    assert.ok(ids.has(id), id);
  assert.ok([...ids].some((i) => i.startsWith('racing.setpieces.')) && [...ids].some((i) => i.startsWith('racing.opportunities.')));
});

test('in the race: an answer cures its incident (outcome "cured"), the charm wards one off, the horn scatters', () => {
  let cures = 0, wards = 0, scattered = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const {core, events} = race(seed, {supply: ['grease', 'calming', 'salts', 'horn', 'charm', 'draught']});
    for (const e of events) {
      if (e.type === 'item' && e.cured) { cures++; assert.ok(events.some((x) => x.type === 'incident.end' && x.outcome === 'cured' && x.r === e.r)); }
      if (e.type === 'item') scattered += e.scattered || 0;
    }
    wards += core.incidents.log.filter((l) => l.outcome === 'warded').length;
    for (const l of core.supplies.log) assert.ok(SUPPLY_IDS.includes(l.item));
  }
  assert.ok(cures > 0, 'rivals answer incidents with their supplies');
  assert.ok(scattered > 0, 'a horn clears the track');
  const f = FIXTURES.find((x) => x.name === 'supplies'), r = createHeadlessRace({raceId: 'fx', seed: f.seed, config: f.config});
  r.core.start();
  return runScript(coreEngine(r.core), f).then(() => {
    assert.ok(r.core.incidents.log.some((l) => l.id === 'P' && l.outcome === 'warded') || wards > 0, 'a Ward Charm takes an incident at the tell');
  });
});

test('a useless press is refused and keeps the one use; restores only give back what this race spent', () => {
  const r = live(3, {supply: 'horn'}, 600);
  const p = r.core.racers.find((x) => x.player);
  assert.equal(r.core.useItem(p), false, 'no hazard ahead: nothing to scatter');
  assert.equal(p.itemUsed, false);
  assert.ok(r.take().some((e) => e.type === 'item.refused'));
  const s = live(3, {supply: 'salts', meters: {wear: 0, strain: 70, fatigue: 0}}, 600), q = s.core.racers.find((x) => x.player);
  q.nerveUsed = 12;
  assert.ok(s.core.useItem(q));
  assert.equal(q.nerveUsed, 0, 'Nerve back only as far as this race spent it');
  assert.equal(s.core.useItem(q), false, 'one use a race');
});

test('wards keep their incident away; Bracing Straps soften debris and rubble; wards end', () => {
  const r = live(5, {supply: 'straps'}, 600), p = r.core.racers.find((x) => x.player);
  assert.ok(r.core.useItem(p));
  assert.equal(r.core.supplies.takenMul(p, 'rubble'), SUPPLIES.straps.taken);
  assert.equal(r.core.supplies.takenMul(p, 'weapon'), 1, 'not weapon blows');
  for (let i = 0; i < 120 * (SUPPLIES.straps.dur + 1); i++) r.core.stepOnce({throttle: 1});
  assert.equal(r.core.supplies.takenMul(p, 'rubble'), 1, 'the brace ends');
  const c = live(5, {supply: 'calming'}, 600), q = c.core.racers.find((x) => x.player);
  assert.ok(c.core.useItem(q));
  assert.equal(c.core.supplies.guard(q, 'bolt'), 'blocked');
  assert.equal(c.core.supplies.guard(q, 'wobble'), null);
});

test('no supply carried: the race runs exactly as before (no supply events)', () => {
  const {events, core} = race(2, {});
  // the older items (potion, salve, stimulant, repair) still fire: only wave-1 supply events are ruled out
  assert.ok(!events.some((e) => (e.type === 'item' && SUPPLY_IDS.includes(e.item)) || /^item\.|incident\.warded|hazard\.scatter/.test(e.type)));
  assert.equal(core.supplies.log.length, 0);
});

test('protocol 1.3: minor 3 or later, supply state in frames, the supplies log in the result', async () => {
  const s = createRaceSession();
  const w = (await s.handle({t: 'hello', protocol: 'bnt-race', versions: [1]}))[0];
  assert.ok(w.minor >= 3);
  await s.handle({t: 'race', raceId: 'v13', seed: 2008, config: {kind: 'fixture', opts: {track: 'oval', laps: 1, format: 'Combat', autopilot: true, ...worn, supply: 'straps'}}});
  await s.handle({t: 'start', raceId: 'v13'});
  let res = null, sawSupply = false, seq = 0, presses = 0;
  for (let i = 0; i < 400 && !res; i++) {
    if (i === 20) presses = 1;
    const out = await s.handle({t: 'input', raceId: 'v13', seq: ++seq, steps: 60, steer: 0, throttle: 1, brake: 0, presses: {item: presses}});
    for (const m of out) {
      if (m.t === 'frame') { const me = m.racers.find((x) => x.id === 'P'); assert.ok('supply' in me && 'itemUsed' in me); if (me.supply) { sawSupply = true; assert.equal(me.supply.kind, 'straps'); } }
      if (m.t === 'result') res = m;
    }
  }
  assert.ok(sawSupply, 'the brace shows in frames');
  assert.ok(Array.isArray(res.supplies) && res.supplies.some((l) => l.id === 'P' && l.item === 'straps'));
});

test('career: buy and equip a supply, one unit per official race, Series preview warns of a shortfall', () => {
  const s = {career: {treasury: 1000}, m6: {}, championshipFoundation: {activeId: null}};
  gearBuy(s, {gearId: 'grease'}); gearBuy(s, {gearId: 'grease'});
  assert.equal(s.career.treasury, 1000 - 2 * GEAR_PRICE.grease);
  assert.equal(raceLoadout(s).item, 'grease');
  assert.deepEqual(supplyPlan(s, 5), {item: 'grease', name: 'Axle Grease', answers: 'Wheel wobble', stock: 2, races: 5, spend: 2, left: 0, short: 3});
  assert.equal(spendRaceItem(s), 'grease'); assert.equal(spendRaceItem(s), 'grease'); assert.equal(spendRaceItem(s), null);
  assert.equal(raceLoadout(s).item, null);
  gearBuy(s, {gearId: 'charm'}); gearEquip(s, {kind: 'item', gearId: 'charm'});
  assert.equal(supplyPlan(s, 1).short, 0);
});

test('rivals: shadow packages carry the program supply from Ironwheel up, Ward Charms for signature teams at Crownfire', () => {
  assert.equal(shadowPackage({tier: 'dustroad', difficulty: 'hard', focus: 'combat'}).item, undefined);
  assert.equal(shadowPackage({tier: 'ironwheel', difficulty: 'hard', focus: 'combat'}).item, 'straps');
  assert.equal(shadowPackage({tier: 'bannerfall', difficulty: 'hard', focus: 'endurance'}).item, 'grease');
  assert.equal(shadowPackage({tier: 'crownfire', difficulty: 'hard', focus: 'speed', kind: 'signature'}).item, 'charm');
  validateShadow({m6: {shadow: {a: shadowPackage({tier: 'crownfire', difficulty: 'hard', focus: 'speed'})}}});
  assert.throws(() => validateShadow({m6: {shadow: {a: {...shadowPackage({tier: 'crownfire', difficulty: 'hard', focus: 'speed'}), item: 'nope'}}}}));
});
