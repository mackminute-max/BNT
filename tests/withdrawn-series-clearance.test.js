// Mack 2026-12-12: after withdrawing from a Series the rivals' race could not be cleared ("RACE_CLEARANCE_BLOCKED:
// unresolved authoritative processing"): the one finisher was held in its run-off behind two wrecks, so the race
// ended with a unit still Clearing and the host refused it. clearing-finisher-setup.json is that race's frozen setup.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRace, step} from '../src/sim/race.js';
import {clearedNativeResult} from '../src/sim/foundation/checkpoint.js';
import {eligibility} from '../src/career/championships/progression.js';
import {fixtureE3} from './m2-e-e3-helpers.js';

const setup = JSON.parse(readFileSync(new URL('./fixtures/clearing-finisher-setup.json', import.meta.url), 'utf8'));
const run = rec => { const s = createRace(structuredClone(rec)); let n = 0; while (s.status !== 'Ended' && s.status !== 'Stalled' && n++ < 30000) step(s, []); return s; };

test('a race that ends with a finisher held behind wreckage still clears', () => {
  const s = run(setup);
  assert.equal(s.status, 'Ended');
  assert.ok(s.entrants.every(e => e.physical !== 'Clearing'), 'no unit is left in its run-off when the race ends');
  assert.doesNotThrow(() => clearedNativeResult(s));
});

test('every ended race in a seed sweep can be cleared', () => {
  for (let k = 0; k < 12; k++) {
    const s = run({...structuredClone(setup), seed: setup.seed + k * 7919});
    if (s.status === 'Ended') assert.doesNotThrow(() => clearedNativeResult(s), 'seed offset ' + k);
  }
});

test('tired beasts never stop a Turnout from starting; only low condition, injury or damage do', () => {
  const career = fixtureE3({courses: [null, null], fieldSize: 4});
  career.start();
  const state = career.store.state, x = structuredClone(career.x);
  const me = x.entrants.find(e => !e.player);
  for (const b of me.native.beasts) b.fatigue = 97;          // 3 Endurance left, condition untouched
  const row = eligibility(state, x).find(e => e.entrantId === me.id);
  assert.equal(row.mayStart, true, row.reason);
  me.native.beasts[0].condition = 3; me.native.beasts[1].condition = 3;   // genuinely broken beasts still block
  assert.equal(eligibility(state, x).find(e => e.entrantId === me.id).mayStart, false);
});



