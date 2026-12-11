// Rival shadow packages (plan S1, decision D1): every rival stable races with a hidden Staff, Fittings and
// Mastery package by Series tier, through the player's own multiplier groups and caps, scaled by difficulty.
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCreation} from '../src/management/creation/model.js';
import {M6CareerStore} from '../src/persistence/m6/store.js';
import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {shadowPackage, shadowSummary, shadowFocus, SHADOW_FOCUS, validateShadow} from '../src/career/m6/rival-shadow.js';
import {arcadeField} from '../src/arcade/field.js';
import {masteryEffects, withStaff} from '../src/arcade/mastery.js';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {createM6} from '../src/career/m6/current.js';
import {managementView} from '../src/management/model.js';
import {createTown} from '../src/management/town/town.js';

const TIERS = ['dustroad', 'ironwheel', 'bannerfall', 'crownfire', 'thunder-crown'];
const top = p => shadowSummary(p).top;

test('Shadow: budgets climb with the Series tier, nothing in the intro Cup', () => {
  for (const focus of Object.keys(SHADOW_FOCUS)) {
    const tops = TIERS.map(tier => top(shadowPackage({tier, difficulty: 'hard', focus, kind: 'signature'})));
    assert.ok(tops.every((v, i) => i === 0 || v > tops[i - 1]), focus + ' ' + tops);
  }
  const intro = shadowPackage({tier: 'dustroad', intro: true, difficulty: 'champion', focus: 'speed', kind: 'signature'});
  assert.deepEqual([intro.mods, intro.staff], [{}, {}]);
});

test('Shadow: difficulty scales the package Easy 70 / Hard 100 / Champion 115, and stables invest differently', () => {
  const p = d => shadowPackage({tier: 'bannerfall', difficulty: d, focus: 'speed', kind: 'signature'});
  assert.deepEqual([p('easy').scale, p('hard').scale, p('champion').scale], [0.7, 1, 1.15]);
  const k = 'race.beast.topSpeed.pct';
  assert.ok(p('easy').mods[k] < p('hard').mods[k] && p('hard').mods[k] < p('champion').mods[k]);
  const local = shadowPackage({tier: 'bannerfall', difficulty: 'hard', focus: 'speed', kind: 'local'});
  const rich = shadowPackage({tier: 'bannerfall', difficulty: 'hard', focus: 'speed', kind: 'signature', style: 'rich'});
  assert.ok(local.mods[k] < p('hard').mods[k] && p('hard').mods[k] < rich.mods[k]);
  // a signature rival's racing style picks its program; locals draw one from their id, always the same
  assert.equal(shadowFocus('org-1', 'brutal'), 'combat');
  assert.equal(shadowFocus('org-1', 'precise'), 'handling');
  assert.equal(shadowFocus('e-9'), shadowFocus('e-9'));
});

test('Shadow: the top package stays inside the player\'s caps, so a well-invested player can still lead', () => {
  const p = shadowPackage({tier: 'thunder-crown', difficulty: 'champion', focus: 'speed', kind: 'signature', style: 'rich'});
  const m = withStaff(masteryEffects(p.mods), p.staff);
  assert.ok(m.top <= 1.2 * 1.15 + 1e-9 && m.top > 1.2, String(m.top));   // Mastery cap +20%, Staff/Fittings cap +15%
  const maxed = withStaff(masteryEffects({'race.beast.topSpeed.pct': 1}), {top: 1});
  assert.ok(maxed.top >= m.top);
});

test('Shadow: the arcade field applies a rival\'s package to that rival only', () => {
  const ru = id => ({id, driver: {driving: 50}, beasts: [{speed: 50, power: 50}], chariot: {rollingEfficiency: 50, protection: 50}});
  const pkg = shadowPackage({tier: 'crownfire', difficulty: 'hard', focus: 'combat', kind: 'signature'});
  const packet = sh => ({setup: {playerId: 'p', format: 'Combat', entrants: [{ru: ru('p')}, {ru: ru('r')}, {ru: ru('q')}]}, display: {arcade: {r: sh ? {shadow: {mods: pkg.mods, staff: pkg.staff}} : {}}}});
  const [p0, r0, q0] = arcadeField(packet(false)), [p1, r1, q1] = arcadeField(packet(true));
  assert.deepEqual(p1.handling, p0.handling);
  assert.deepEqual(q1.handling, q0.handling);
  assert.equal(p1.mast, null);
  assert.ok(r1.handling.top > r0.handling.top && r1.handling.grip > r0.handling.grip);
  assert.ok(r1.mast.dealt > 1 && r1.mast.taken < 1 && r1.mast.fit.protection > 0);
  assert.equal(r0.mast, null);
});

const request = {version: 5, id: 'shadow-t', slotId: 'slot-33333333-3333-3333-3333-333333333333', profileId: 'shadow-owner', careerId: 'shadow-career', ownerName: 'Owner', careerName: 'Stable', packageId: 'veteran', emblem: 'wheel', primary: '#203944', secondary: '#dfb863', recruitIdentities: true, ownerIdentity: {version: 1, nationality: 'N1', ancestry: 'A01', sex: 'female', startingNation: 'N1'}};
test('Shadow: Series entry freezes a package for every rival and none for the player', () => {
  const c = prepareCreation(request), map = new Map(c.records), store = new M6CareerStore({getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k)});
  store.open();
  const s = store.state, d = s.e5.board[0], a = Object.values(s.management.registries.assignments)[0];
  store.transaction(makeE5Command(s, 'e5.register', {templateId: d.id, instanceId: 'ignored', difficulty: 'hard', selection: {assignmentId: a.id, driverId: a.driverId, beastIds: a.beastIds, chariotId: a.chariotId}}, 'shadow-entry'));
  const x = store.state.championshipFoundation.instances[store.state.championshipFoundation.activeId];
  const rivals = x.entrants.filter(e => !e.player).map(e => e.id);
  assert.deepEqual(Object.keys(x.m6.shadow).sort(), rivals.sort());
  assert.ok(!x.m6.shadow[x.playerId]);
  for (const [id, p] of Object.entries(x.m6.shadow)) {
    assert.equal(p.scale, x.m6.names[id].kind === 'persistent' ? (x.m6.names[id].style === 'rich' ? 1.15 : 1) : 0.85);
    if (x.m6.names[id].kind === 'persistent') assert.equal(p.focus, {brutal: 'combat', precise: 'handling', rich: 'speed', dirty: 'endurance'}[x.m6.names[id].style]);
  }
  validateShadow(x);
  assert.throws(() => validateShadow({m6: {shadow: {a: {version: 1, focus: 'nope', tier: 'dustroad', scale: 1, mods: {}, staff: {}}}}}), /shadow/);
});

test('Shadow: the Rival Stables ledger shows a signature rival\'s Racing Program', () => {
  const f = fixture('veteran', 'shadow-ledger');
  const s = createM6(f.store.state, {version: 1, nationality: 'N1', ancestry: 'A01', sex: 'female', startingNation: 'N1'});
  s.m6.rivalry = {version: 1, rules: 'bnt-rivalry-v1', log: [], faces: {'org-a': {nationId: 'N1', team: 'Ironjaw Racing', style: 'brutal', driver: 'Bo Vell', ancestryId: 'A02', nickname: 'the Hammer', age: 27, form: 0, series: 1, met: 1, ahead: 1, behind: 1, theyWrecked: 0, youWrecked: 0, grudge: 0, out: 0, heirs: 0, reserve: null}}};
  const town = createTown({store: {state: s, presentation: null}, durableView: null, newId: k => k + '-1'}, {run() {}, navigate() {}, render() {}});
  town.open('rivals', 'stables');
  const h = town.html('rivals', s, managementView(s, {}));
  assert.match(h, /Racing Program/);
  assert.match(h, /Combat program/);
  assert.match(h, /Top speed<\/span><b>\+\d+%/);
  assert.ok(!/undefined|NaN/.test(h));
});
