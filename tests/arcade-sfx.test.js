import test from 'node:test';
import assert from 'node:assert/strict';
import {SFX} from '../src/arcade/sfx-data.js';
import {TRIGGERS,BY_ID} from '../src/arcade/sfx-triggers.js';
import {ABILITY_IDS} from '../src/arcade/abilities.js';

test('every clip a trigger uses is embedded, and nothing else is', () => {
  const used = new Set(TRIGGERS.flatMap((t) => t.clips));
  for (const n of used) assert.ok(SFX[n], 'missing clip ' + n);
  for (const n of Object.keys(SFX)) assert.ok(used.has(n), 'unused clip embedded: ' + n);
});
test('no generic "Ability fires" sound; each ability has its own', () => {
  assert.equal(BY_ID.pow, undefined);
  for (const id of ABILITY_IDS) assert.ok(BY_ID['pow_' + id]?.clips.length, 'no sound for ability ' + id);
});
test("Mack's tuning (2026-12-05) is the default", () => {
  assert.equal(BY_ID.hoof_dirt.vol, 0.36); assert.equal(BY_ID.whip.rate, 0.89); assert.equal(BY_ID.pow_thunder.vol, 0.8);
  assert.deepEqual(BY_ID.skid.clips, ['scrape_1', 'scrape_2', 'g_wheels_tire_skid_gravel']);
});
