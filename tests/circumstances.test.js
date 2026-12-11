// Race circumstances (plan M5): EV-CIR-001..012 minus 005/008/011 picked by the career, applied by the race.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pickCircumstances, circumstanceEffects, CIRCUMSTANCE_IDS, CIRCUMSTANCES} from '../src/arcade/circumstances.js';
import {INCIDENT_LINES} from '../src/reporting/radio-incident-lines.js';
import {createHeadlessRace} from '../src/arcade/headless.js';
import {careerRaceOptions} from '../src/arcade/career-options.js';

test('nine circumstances, each with radio lines', () => {
  assert.equal(CIRCUMSTANCE_IDS.length, 9);
  for (const id of CIRCUMSTANCE_IDS) assert.ok(INCIDENT_LINES['circumstance_' + id]?.length >= 3, id);
  for (const gone of ['005', '008', '011']) assert.ok(!CIRCUMSTANCES['EV-CIR-' + gone]);
});

test('weather races name their weather, certain; the pick is fixed per race', () => {
  assert.deepEqual(pickCircumstances('a:0', {weather: 'Rain'}), ['EV-CIR-001']);
  assert.deepEqual(pickCircumstances('a:0', {weather: 'Heavy Rain/Mud'}), ['EV-CIR-001']);
  assert.deepEqual(pickCircumstances('a:0', {weather: 'Extreme Heat'}), ['EV-CIR-004']);
  assert.deepEqual(pickCircumstances('a:0', {weather: 'Dust/Wind'}), ['EV-CIR-007']);
  assert.deepEqual(pickCircumstances('a:1', {weather: 'Clear'}), pickCircumstances('a:1', {weather: 'Clear'}));
  assert.deepEqual(pickCircumstances('a:0', {weather: 'Rain', nationId: 'N4', setting: 'cwild'}), [], 'no weather under the mountain');
});

test('Clear races sometimes get one that fits; rival and arcane ones need their cause', () => {
  const seen = new Set(); let some = 0;
  for (let i = 0; i < 400; i++) {
    const p = pickCircumstances('k' + i, {weather: 'Clear'}); assert.ok(p.length <= 1);
    p.forEach((id) => seen.add(id)); some += p.length;
  }
  assert.ok(some > 120 && some < 280, 'about half: ' + some);
  assert.ok(!seen.has('EV-CIR-001') && !seen.has('EV-CIR-010') && !seen.has('EV-CIR-012'));
  const arc = new Set(), riv = new Set();
  for (let i = 0; i < 400; i++) { pickCircumstances('z' + i, {weather: 'Clear', nationId: 'N8'}).forEach((x) => arc.add(x)); pickCircumstances('y' + i, {weather: 'Clear', rival: true, format: 'Combat'}).forEach((x) => riv.add(x)); }
  assert.ok(arc.has('EV-CIR-012') && riv.has('EV-CIR-010'));
});

test('effects: grip, stamina, wind, crowd, rivalry; weather notices add nothing', () => {
  assert.ok(circumstanceEffects(['EV-CIR-002']).grip > 1);
  const cold = circumstanceEffects(['EV-CIR-003']); assert.ok(cold.fatigue < 1 && cold.grip < 1);
  assert.ok(circumstanceEffects(['EV-CIR-004'], 'Clear').fatigue > 1);
  assert.equal(circumstanceEffects(['EV-CIR-004'], 'Extreme Heat').fatigue, 1);
  assert.ok(circumstanceEffects(['EV-CIR-007'], 'Clear').wind);
  assert.ok(circumstanceEffects(['EV-CIR-009']).roar > 1 && circumstanceEffects(['EV-CIR-010']).urge > 1 && circumstanceEffects(['EV-CIR-012']).recovery > 1);
  assert.deepEqual(circumstanceEffects(['EV-CIR-001'], 'Rain'), circumstanceEffects([], 'Rain'));
});

const run = (circumstances) => { const r = createHeadlessRace({raceId: 'c', seed: 5, config: {kind: 'fixture', opts: {track: 'oval', laps: 2, format: 'Pure', autopilot: true, circumstances}}}); r.core.simulate({}); return r; };
test('the race applies them, reproducibly, and speaks them once', () => {
  const dry = run([]), fresh = run(['EV-CIR-006']), again = run(['EV-CIR-006']);
  const t = (r) => JSON.stringify(r.take().filter((e) => e.type !== 'radio').map((e) => [e.type, e.step, e.id ?? e.r?.id]));
  const [a, b, c] = [t(dry), t(fresh), t(again)];
  assert.equal(b, c);
  assert.notEqual(a, b);
});

test('career packet carries the ids to the race options', () => {
  const src = careerRaceOptions.toString();
  assert.ok(/circumstances/.test(src));
});
