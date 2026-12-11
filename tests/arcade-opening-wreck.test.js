// Mack 2026-12-11: ending the second race of a career showed "The career host did not clear the race", and Retry
// save then showed "Stale or invalid presented reference". A rival's attack on the start grid wrecked the player in
// the native race's formal start tick, which contradicted the finish the live arcade race reported.
// opening-wreck-setup.json is that race's frozen setup (no names or save data; only ids and ratings).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRace, step} from '../src/sim/race.js';
import {concludeArcade} from '../src/sim/arcade.js';
import {clearedNativeResult} from '../src/sim/foundation/checkpoint.js';
import {fixtureE3} from './m2-e-e3-helpers.js';
import {ChampionshipViewer} from '../src/career/championships/viewer.js';

const setup = JSON.parse(readFileSync(new URL('./fixtures/opening-wreck-setup.json', import.meta.url), 'utf8'));
const finish = s => ({version: 1, placings: s.entrants.map((e, i) => ({id: e.id, time: 67.7 + i * 0.9 + (e.id === s.playerId ? 40 : 0)})).sort((a, b) => a.time - b.time)});

test('an arcade race can be cleared when a rival attack on the grid would wreck a starter in the native start tick', () => {
  const probe = createRace(structuredClone(setup));
  step(probe, []);
  const hazard = Object.keys(probe.wrecks).length > 0;   // true for this setup; tuning may change that, the rest must hold either way
  const s = createRace(structuredClone(setup));
  concludeArcade(s, finish(s));
  assert.doesNotThrow(() => clearedNativeResult(s));
  assert.equal(s.status, 'Ended');
  assert.deepEqual(Object.keys(s.wrecks), []);
  assert.equal(s.events.filter(e => ['WRECK_CREATED', 'RU_RETIRED'].includes(e.type)).length, 0, 'no native wreck is recorded for a race the live game finished');
  assert.ok(s.entrants.every(e => e.status === 'Finished'));
  if (hazard) assert.ok(s.events.some(e => e.type === 'RACE_STARTED'));
});

test('the same arcade result concludes the same race every time', () => {
  const a = createRace(structuredClone(setup)), b = createRace(structuredClone(setup));
  concludeArcade(a, finish(a)); concludeArcade(b, finish(b));
  assert.deepEqual(a.events.map(e => e.type), b.events.map(e => e.type));
  assert.equal(JSON.stringify(a.entrants.map(e => e.finishTime)), JSON.stringify(b.entrants.map(e => e.finishTime)));
});

test('sending the arcade result again after it was applied reports it again instead of a stale view', () => {
  const career = fixtureE3({courses: [null], fieldSize: 4});
  career.start(); career.runner.ensure();
  const viewer = new ChampionshipViewer(career.runner, career.store);
  const packet = viewer.init('retry-token');
  const view = {tick: packet.frames.at(-1).tick, time: packet.frames.at(-1).time};
  const ids = career.runner.ensure().state.entrants.map(e => e.id);
  const outcome = {version: 1, placings: ids.map((id, i) => ({id, time: 70 + i}))};
  const ask = id => viewer.execute({binding: packet.binding, channel: 'retry-token', action: 'arcade', id, view, outcome});
  assert.equal(ask('retry-token-arcade').completion.clearance.cleared, true);
  assert.equal(ask('retry-token-arcade-2').completion.clearance.cleared, true);
  const different = {version: 1, placings: [...outcome.placings].reverse().map((p, i) => ({...p, time: 70 + i}))};
  assert.throws(() => viewer.execute({binding: packet.binding, channel: 'retry-token', action: 'arcade', id: 'x', view, outcome: different}), /Stale or invalid presented reference/);
});
