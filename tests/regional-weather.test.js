import {regionalWeather} from '../src/career/m5/d2/catalog.js';
import {D2_CONTENT as D} from '../src/career/m5/d2/content.generated.js';
import {resolveVenue} from '../src/career/m5/d2/catalog.js';
import test from 'node:test';
import assert from 'node:assert/strict';
// Mack 2026-12-12: weather fits the region.
const weightsOf = n => D.competition.environment.find(e => e.id === 'environment.' + n.toLowerCase()).weatherWeights;
test('the desert never rains and the cold nations never have a heat wave', () => {
  assert.ok(!regionalWeather('N8', weightsOf('N8')).some(r => /Rain/.test(r.weather)));
  for (const n of ['N1', 'N2', 'N4']) assert.ok(!regionalWeather(n, weightsOf(n)).some(r => r.weather === 'Extreme Heat'), n);
  assert.deepEqual(regionalWeather('N5', weightsOf('N5')), weightsOf('N5'));
  assert.ok(weightsOf('N8').some(r => r.weather === 'Extreme Heat'), 'the desert keeps its heat and dust');
});
test('no resolved venue draws a weather its region forbids', () => {
  for (const v of D.competition.venue) for (let k = 0; k < 8; k++) {
    const w = resolveVenue(v, ['regional-weather', v.id, k]).schedule.weather;
    if (v.nationId === 'N8') assert.ok(!/Rain/.test(w), v.id + ' ' + w);
    if (['N1', 'N2', 'N4'].includes(v.nationId)) assert.notEqual(w, 'Extreme Heat', v.id);
  }
});
