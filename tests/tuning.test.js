// Dev Tools tuning registry (pending item 46).
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {tuneEntries, tuneGroups, TUNE_PAGES, cleanTune, tuneIsCustom, tuneDocument, parseTune, defaultOf, autoRange} from '../src/presentation/tune-all.js';
import {config} from '../src/config/config.js';

// Load modules in a fresh process with a saved tune, the way the game's HTML does.
const withTune = (values, code) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
  `globalThis.__BNT_TUNE__=${JSON.stringify({kind: 'BNT-tune', schema: 1, values})};${code}`], {encoding: 'utf8'}));

test('every tunable has a unique id, a label, a page and a default inside its range', () => {
  const list = tuneEntries(), ids = new Set();
  assert.ok(list.length > 500, 'expected every existing constant table, got ' + list.length);
  for (const e of list) {
    assert.ok(!ids.has(e.id), 'duplicate ' + e.id); ids.add(e.id);
    assert.ok(e.label && typeof e.label === 'string', e.id);
    assert.ok(TUNE_PAGES.some((p) => p.id === e.page), e.id);
    assert.ok(e.min <= e.def && e.def <= e.max && e.step > 0, `${e.id}: ${e.min} <= ${e.def} <= ${e.max}`);
  }
  for (const p of TUNE_PAGES) assert.ok(tuneGroups(p.id).length, 'no settings on page ' + p.id);
});

test('without a tune nothing changes; a saved tune is applied when the modules load', () => {
  const plain = withTune({}, `const r=await import('./src/arcade/race-rules.js'),m=await import('./src/arcade/meters.js'),g=await import('./src/career/gear.js');console.log(JSON.stringify({brake:r.DRIVE.brake,whip:m.METER_RULES.endWhip,potion:g.GEAR_PRICE.potion}))`);
  assert.deepEqual(plain, {brake: 22, whip: 0.4, potion: 60});
  const tuned = withTune({'racing.drive.brake': 30, 'racing.meters.endWhip': 0.2, 'economy.gear.potion': 45, 'racing.drive.coast': 999, 'nope.x': 1},
    `const r=await import('./src/arcade/race-rules.js'),m=await import('./src/arcade/meters.js'),g=await import('./src/career/gear.js'),e=await import('./src/sim/endowments.js');console.log(JSON.stringify({brake:r.DRIVE.brake,coast:r.DRIVE.coast,whip:m.METER_RULES.endWhip,frozen:Object.isFrozen(m.METER_RULES),potion:g.GEAR_PRICE.potion,boon:e.BOONS['blood-rush'].effect.amount}))`);
  assert.deepEqual(tuned, {brake: 30, coast: 10, whip: 0.2, frozen: true, potion: 45, boon: 0.15}, 'out-of-range values are clamped to the slider range');
});

test('rival difficulty knobs start at the current level and a tuned knob reads as Custom', () => {
  const top = tuneEntries().find((e) => e.id === 'racing.rivals.top');
  assert.equal(defaultOf(top, {difficulty: 'hard'}), 1.02);
  assert.equal(defaultOf(top, {difficulty: 'easy'}), 1);
  assert.equal(tuneIsCustom({'racing.rivals.top': 1.02}, {difficulty: 'hard'}), false, 'same as the level is not custom');
  assert.equal(tuneIsCustom({'racing.rivals.top': 1.02}, {difficulty: 'easy'}), true);
  assert.equal(tuneIsCustom({'economy.gear.potion': 10}), false, 'economy does not change race conditions');
  const r = withTune({'racing.rivals.top': 1.1}, `const d=await import('./src/config/difficulty.js');console.log(JSON.stringify([d.difficultyRules('easy').top,d.difficultyRules('champion').top,d.difficultyRules('champion').grip,d.difficultyRules('hard').custom]))`);
  assert.deepEqual(r, [1.1, 1.1, 1.06, true]);
});

test('export, import and clean keep only changed, known values', () => {
  assert.deepEqual(cleanTune({'racing.drive.brake': 22, 'racing.drive.coast': 3, bogus: 4, 'combat.ram.base': 'x'}), {'racing.drive.coast': 3});
  const doc = tuneDocument({'racing.drive.coast': 3}, {version: 't', difficulty: 'easy'});
  assert.equal(doc.kind, 'BNT-tune'); assert.equal(doc.custom, true);
  assert.deepEqual(doc.changes, [{id: 'racing.drive.coast', page: 'Racing', group: 'Speed, whip and steering', label: 'Coasting slowdown', default: 2.5, value: 3}]);
  const back = parseTune(JSON.stringify({...doc, values: {...doc.values, 'gone.setting': 1}}));
  assert.deepEqual(back, {values: {'racing.drive.coast': 3}, skipped: 1});
  assert.throws(() => parseTune('{"kind":"other"}'), /not a Blood and Thunder tune/);
  assert.deepEqual(autoRange(4), [0, 12, 1]);
});

test('Gambling Den simulation tune becomes valid spectator race overrides', () => {
  const o = withTune({'den.sim.draftBonus': 0.15, 'den.sim.tuning.impairment': 0.7}, `const m=await import('./src/career/m6/den-sim-tune.js');console.log(JSON.stringify(m.denSimOverrides()))`);
  assert.deepEqual(o, {draftBonus: 0.15, tuning: {impairment: 0.7}});
  assert.doesNotThrow(() => config(o));
  // every sim slider's whole range is a valid configuration
  for (const e of tuneEntries().filter((e) => e.id.startsWith('den.sim.'))) for (const v of [e.min, e.max]) {
    const [k, sub] = e.path.split('.');
    assert.doesNotThrow(() => config(sub ? {tuning: {[sub]: v}} : {[k]: v}), e.id + '=' + v);
  }
});
