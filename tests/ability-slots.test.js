// Item 52 (Mack 2026-12-05): one Active Ability slot is free; Tactician Mastery opens the second
// (tier 2, near the bottom of the tree) and the third (Keystone, after the Shared Mastery band).
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {runOffer, runPreview, abilitySlots} from '../src/career/m4/progression.js';
import {ABILITIES} from '../src/sim/m6-interaction.js';
import {TALENT_BY_ID} from '../src/career/mastery/catalog.js';
import {buildProblems} from '../src/career/mastery/build.js';
import {abilitySlotsFor} from '../src/career/renown/effects.js';
import {masteryEffects} from '../src/career/mastery/career.js';

const setup = slots => { const f = fixture('veteran', 'p3-slots'), x0 = f.register(), s = structuredClone(f.store.state), x = s.championshipFoundation.instances[x0.id]; x.m6 = {interactionVersion: 3, activeAbility: null, abilities: []}; x.m4 = {...x.m4, terms: {...(x.m4?.terms ?? {}), abilitySlots: slots}}; return {s, x}; };
const ids = Object.keys(ABILITIES);

test('the Tactician unlocks sit near the bottom of the tree and after the Shared Mastery band', () => {
  const second = TALENT_BY_ID['second-ability'], third = TALENT_BY_ID['third-ability'];
  assert.equal(second.branch, 'tactician'); assert.equal(second.tier, 2);
  assert.equal(third.branch, 'tactician'); assert.equal(third.tier, 3);
  assert.match(buildProblems({'third-ability': 1}).join(' '), /Shared Mastery/);
  assert.ok(buildProblems({'clear-signals': 3, 'quick-response': 1, 'second-ability': 1}).length === 0, 'tier 2 opens after 4 MP of Tactician foundations');
});

test('slots: one free, plus one per Tactician unlock, never more than three', () => {
  assert.equal(abilitySlotsFor(masteryEffects({owned: {}})), 1);
  assert.equal(abilitySlotsFor(masteryEffects({owned: {'second-ability': 1}})), 2);
  assert.equal(abilitySlotsFor(masteryEffects({owned: {'second-ability': 1, 'third-ability': 1}})), 3);
  assert.equal(abilitySlotsFor({'career.ability.slots': 9}), 3);
  assert.equal(abilitySlots({m4: {terms: {abilitySlots: 1}}}), 1);
  assert.equal(abilitySlots({m4: {}}), 3, 'a Series registered before item 52 keeps three');
});

test('with one slot, a second ability is refused but the held one can still be upgraded', () => {
  const {s, x} = setup(1);
  x.m6.abilities = [{id: ids[0], level: 1}];
  assert.throws(() => runPreview(s, x, {id: 'm6-ability-' + ids[1], kind: 'ability', abilityId: ids[1]}), /slot is full.*Tactician/);
  const up = runPreview(s, x, {id: 'm6-ability-' + ids[0], kind: 'ability', abilityId: ids[0]});
  assert.equal(up.definition.level, 2);
  for (let k = 0; k < 30; k++) for (const c of runOffer(s, x, 'one-' + k).choices) if (c.kind === 'ability') assert.equal(c.abilityId, ids[0]);
});

test('with two slots, a second ability fills slot 2 of 2 and a third is refused', () => {
  const {s, x} = setup(2);
  x.m6.abilities = [{id: ids[0], level: 1}];
  assert.match(runPreview(s, x, {id: 'm6-ability-' + ids[1], kind: 'ability', abilityId: ids[1]}).definition.description, /slot 2 of 2/);
  x.m6.abilities.push({id: ids[1], level: 1});
  assert.throws(() => runPreview(s, x, {id: 'm6-ability-' + ids[2], kind: 'ability', abilityId: ids[2]}), /All 2 Active Ability slots are full/);
});
