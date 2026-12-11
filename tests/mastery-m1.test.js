// Pre-balance plan item M1 (audit decision D5): the inert Mastery talents are wired or given live effects,
// and effectReport() tells the truth about where each key is applied.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {runOffer, selectRun, previewBoon, rerollRun, rerollsLeft, freezeProgression} from '../src/career/m4/progression.js';
import {drawBoon, ownedBoons, pactCost, PACT_COST} from '../src/career/p3/boons.js';
import {TALENTS} from '../src/career/mastery/catalog.js';
import {masteryEffects} from '../src/career/mastery/career.js';
import {effectReport, endowmentTerms, recoveryTerms, purchaseDiscount, trainingDiscount, masteryEntryCut, masteryWageCut, ARCADE_RACE_KEYS, MASTERY_WAITING} from '../src/career/renown/effects.js';
import {buildEntitlements} from '../src/career/championships/e5/rewards.js';
import {fingerprint} from '../src/career/cycles/contracts.js';

const terms = owned => {
  const m = masteryEffects({owned});
  return {endowment: endowmentTerms(m), recovery: recoveryTerms(m)};
};
const setup = (owned = {}) => {
  const f = fixture('veteran', 'm1-mastery'), x0 = f.register(), s = structuredClone(f.store.state), x = s.championshipFoundation.instances[x0.id];
  x.m6 = {interactionVersion: 3, activeAbility: null, abilities: []};
  x.m4 = {...x.m4, terms: {...(x.m4?.terms ?? {}), ...terms(owned)}};
  return {s, x};
};
const who = (s, x) => { const r = s.management.registries, ids = x.entrants.find(e => e.player).assetIds; return {driver: r.personnel[ids.driver], beasts: ids.beasts.map(id => r.beasts[id]), chariot: r.chariots[ids.chariot]}; };
const pick = (s, x, o, c, id) => selectRun(s, x, o, {rewardId: c.id, quoteFingerprint: c.quoteFingerprint}, id);
const nonTreat = o => o.choices.filter(c => c.kind !== 'treatment');

test('no Mastery: offers are exactly as before (three cards, same draw)', () => {
  const {s, x} = setup();
  assert.equal(nonTreat(runOffer(s, x, 'r1')).length, 3);
  const plain = setup(); delete plain.x.m4.terms.endowment;
  assert.deepEqual(runOffer(plain.s, plain.x, 'r1').choices.map(c => c.id), runOffer(s, x, 'r1').choices.map(c => c.id));
});

test('Expanded Selection, Master of Opportunity and Grand Strategist add Endowment cards (capped at two)', () => {
  assert.equal(nonTreat(runOffer(...Object.values(setup({'expanded-selection': 1})), 'r1')).length, 4);
  const many = setup({'expanded-selection': 1, 'master-of-opportunity': 1, 'grand-strategist': 1});
  assert.equal(many.x.m4.terms.endowment.choices, 2);
  const o = runOffer(many.s, many.x, 'r1'), ids = nonTreat(o).map(c => c.id);
  assert.equal(ids.length, 5); assert.equal(new Set(ids).size, 5, 'no card is offered twice');
});

test('Second Thoughts rerolls the open offer once per Series', () => {
  const {s, x} = setup({'second-thoughts': 1});
  x.phase = 'INTERMISSION_READY';
  const m = s.e5.instances[x.id], o = runOffer(s, x, 'r1'); m.runOffers.push(o);
  assert.equal(rerollsLeft(x), 1);
  const r = rerollRun(s, {offerId: o.id});
  assert.notEqual(r.offerId, o.id); assert.equal(m.runOffers.length, 1); assert.equal(m.runOffers[0].source.sourceId, o.source.sourceId);
  assert.notDeepEqual(m.runOffers[0].choices.map(c => c.id), o.choices.map(c => c.id));
  assert.equal(rerollsLeft(x), 0);
  assert.throws(() => rerollRun(s, {offerId: m.runOffers[0].id}), /No Endowment rerolls left/);
  const none = setup(); none.x.phase = 'INTERMISSION_READY'; const o2 = runOffer(none.s, none.x, 'r1'); none.s.e5.instances[none.x.id].runOffers.push(o2);
  assert.throws(() => rerollRun(none.s, {offerId: o2.id}), /No Endowment rerolls left/);
});

test('Reward Insight shows the next offer’s Boon before the race', () => {
  const {s, x} = setup({'reward-insight': 1});
  let hits = 0;
  for (let i = 0; i < 6; i++) {
    const shown = previewBoon(s, x);
    assert.ok(shown);
    x.raceResults.push({resultId: 'fake-' + i});   // the race happens
    const first = runOffer(s, x, 'fake-' + i).choices[0];
    if (first.id === shown.id && first.rarity === shown.rarity) hits++;
  }
  assert.ok(hits >= 5, 'the preview is the Boon that is offered (unless a Blood Pact became unaffordable)');
  assert.equal(previewBoon(...Object.values(setup()), null), null, 'nothing shown without the talent');
});

test('Reward Architect lifts rarity, Build Specialist weights held styles', () => {
  const x = {m4: {run: []}}, roll = seed => i => BigInt('0x' + fingerprint(['m1', seed, i]).slice(0, 12));
  const rare = opts => { let n = 0; for (let i = 0; i < 600; i++) if (drawBoon(x, roll(i), [], opts).rarity !== 'Common') n++; return n; };
  assert.ok(rare({rarity: 0.3}) > rare({}) + 60);
  const held = {m4: {run: []}}, first = drawBoon(held, roll('first'), [], {noPact: true});
  held.m4.run.push({kind: 'boon', boonId: first.boonId, level: 1, rarity: 'Common'});
  const same = opts => { let n = 0; for (let i = 0; i < 600; i++) if (drawBoon(held, roll('s' + i), [], opts).style === first.style) n++; return n; };
  assert.ok(same({styleWeight: 1}) > same({}) + 40);
});

test('Master Planner starts the Series holding a free Boon, never a Blood Pact', () => {
  const f = fixture('veteran', 'm1-free'), x0 = f.register(), s = structuredClone(f.store.state), x = s.championshipFoundation.instances[x0.id];
  s.m6 ??= {}; s.m6.renown ??= {upgrades: {owned: []}}; s.m6.mastery = {owned: {'master-planner': 1}};
  x.m4 = null; delete x.m4; freezeProgression(s, x);
  const b = ownedBoons(x);
  assert.equal(b.length, 1); assert.equal(x.m4.run[0].kind, 'boon');
});

test('Calculated Risk halves the Blood Pact price', () => {
  const {x} = setup({'adaptive-planning': 1});
  assert.equal(pactCost(x), Math.round(PACT_COST / 2)); assert.equal(pactCost(setup().x), PACT_COST);
});

test('Restorative Care, Sustainable Training, Field Repairs and The Long Game heal between races', () => {
  const {s, x} = setup({'restorative-care': 2, 'sustainable-training': 1, 'field-repairs': 1, 'the-long-game': 1});
  assert.deepEqual(x.m4.terms.recovery, {driver: 15, beast: 21, chariot: 13});
  const w = who(s, x); w.driver.condition = 50; w.beasts.forEach(b => { b.condition = 50; }); w.chariot.condition = 50; w.chariot.integrity = 60;
  const o = runOffer(s, x, 'heal'), c = o.choices.find(c => c.kind === 'boon' && !c.pact) ?? o.choices.find(c => c.kind === 'ability');
  const r = pick(s, x, o, c, 'heal-1');
  assert.equal(w.driver.condition, 65); w.beasts.forEach(b => assert.equal(b.condition, 71)); assert.equal(w.chariot.condition, 63); assert.equal(w.chariot.integrity, 73);
  assert.deepEqual(r.effectReceipt.result.recovery, {driver: 15, beast: 21, chariot: 13});
});

test('Fortune Favors the Bold adds 10% to purse Gold of races won', () => {
  const f = fixture('veteran', 'm1-wins'), x = f.register();
  const s = structuredClone(f.store.state), xx = s.championshipFoundation.instances[x.id], t = s.e5.instances[x.id].terms;
  xx.raceResults = [{eventIndex: 0, resultId: 'w1', rows: [{id: xx.playerId, started: true, status: 'Finished', place: 1}]}];
  xx.standings = []; xx.officialFinal = {championId: null}; xx.m4 = {...xx.m4, loadout: [], terms: {prize: 0, placement: 0, wins: 0.1}};
  const won = buildEntitlements(s, xx, t), purse = won.filter(e => e.source === 'w1' && e.kind === 'Gold').reduce((n, e) => n + e.amount, 0);
  assert.ok(purse > 0);
  assert.equal(won.find(e => e.source === 'mastery-wins')?.amount, Math.floor(purse * 0.1));
});

test('market, training, entry and wage cuts', () => {
  const s = {m6: {mastery: {owned: {'keen-eye': 1, 'talent-scout': 1, 'financial-reserve': 1, 'professional-organization': 1, 'maker-of-champions': 1}}}};
  assert.ok(purchaseDiscount(s, {category: 'beast'}) > 0.049); assert.equal(purchaseDiscount(s, {category: 'chariot'}), 0);
  assert.ok(purchaseDiscount(s, {category: 'driver'}) > 0.049);
  assert.ok(trainingDiscount(s, 'driver', 'driving') > 0.099);
  assert.equal(masteryEntryCut(s), 0.15); assert.equal(masteryWageCut(s), 0.1);
});

test('every talent effect is wired except the race keys plan item R2 owns', () => {
  const r = effectReport();
  const waiting = r.talents.filter(t => t.status !== 'wired').map(t => t.id).sort();
  assert.deepEqual(waiting, ['grand-strategist', 'master-of-the-arena', 'master-strategist', 'perfect-timing', 'quick-response', 'tireless-team']);
  const keys = new Set(TALENTS.flatMap(t => t.effect.map(([k]) => k)));
  for (const k of keys) if (k.startsWith('race.') && !MASTERY_WAITING[k]) assert.ok(ARCADE_RACE_KEYS.includes(k), k + ' is listed as an arcade key');
  const arcade = readFileSync(new URL('../src/arcade/mastery.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/career/m6/fittings.js', import.meta.url), 'utf8');
  for (const k of ARCADE_RACE_KEYS) assert.ok(arcade.includes(`'${k.slice(5)}'`) || arcade.includes(`'${k}'`), k + ' is read by the arcade');
  assert.ok(r.talents.every(t => !/not placed/.test(t.where)), r.talents.filter(t => /not placed/.test(t.where)).map(t => t.id).join());
});
