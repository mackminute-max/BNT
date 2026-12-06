import test from 'node:test';
import assert from 'node:assert/strict';
import {arcadeField} from '../src/arcade/field.js';
import {arcadeHandling} from '../src/arcade/handling.js';

const beast = (fatigue, condition = 100) => ({speed: 55, power: 55, agility: 55, endurance: 55, discipline: 55, toughness: 55, condition, fatigue});
const ru = (id, fatigue) => ({id, driver: {driving: 50, condition: 100}, beasts: [beast(fatigue), beast(fatigue)], chariot: {condition: 100}});
const packet = (pf, extra = {}) => ({setup: {playerId: 'p', format: 'Pure', entrants: [{ru: ru('p', pf)}, {ru: ru('r', 0)}]}, display: {arcade: extra}});

test('beast fatigue from the career reaches the arcade start and costs top speed', () => {
  const tired = arcadeField(packet(80)), fresh = arcadeField(packet(0));
  assert.deepEqual(tired[0].start.beasts.map(b => b.fatigue), [80, 80]);
  assert.ok(tired[0].handling.top < fresh[0].handling.top, 'tired beasts are slower');
  const t = arcadeHandling(ru('a', 100)), f = arcadeHandling(ru('a', 0));
  assert.ok(t.top <= f.top * 0.91, 'full fatigue costs about a tenth of top speed');
});

test('driver fatigue reaches the arcade field for the player only and is bounded', () => {
  const f = arcadeField(packet(0, {p: {driverFatigue: 60}, r: {}}));
  assert.equal(f[0].dfat, 60);
  assert.equal(f[1].dfat, 0);
  assert.equal(arcadeField(packet(0, {p: {driverFatigue: 400}}))[0].dfat, 100);
  assert.equal(arcadeField(packet(0, {p: {driverFatigue: 'x'}}))[0].dfat, 0);
});
