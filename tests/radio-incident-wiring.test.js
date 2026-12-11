import test from 'node:test';
import assert from 'node:assert/strict';
import {INCIDENT_LINES} from '../src/reporting/radio-incident-lines.js';
import {LINES} from '../src/reporting/radio-lines.js';
import {radioCall, circumstanceKey} from '../src/arcade/radio-events.js';
import {makeRadio} from '../src/arcade/radio.js';

test('every radioCall key has lines', () => {
  const calls = [['incident.warn', {kind: 'bolt'}], ['incident.start', {kind: 'fumble'}], ['incident.wheelOff', {}], ['incident.crashAhead', {}],
    ['hazard.warn', {hazard: {kind: 'load'}}], ['setpiece.warn', {setpiece: {kind: 'caveCollapse'}}], ['setpiece.fall', {setpiece: {kind: 'caveCollapse'}}], ['setpiece.hit', {setpiece: {kind: 'caveCollapse'}}],
    ['opportunity', {kind: 'crowdRoar'}], ['rival.profile', {profile: 'desperate'}]];
  for (const [t, d] of calls) assert.ok(INCIDENT_LINES[radioCall(t, d).key], t);
  assert.equal(radioCall('lap', {}), null);
});
test('arcade radio speaks incident lines and circumstances', () => {
  assert.ok(INCIDENT_LINES[circumstanceKey('EV-CIR-001')]);
  for (const k of Object.keys(INCIDENT_LINES)) assert.ok(!(k in LINES), k);
  let got; const radio = makeRadio((l) => { if (l) got = l; }, () => 0.1);
  assert.ok(radio.say('incident_bolt_warn', {name: 'Mara', team: 'Redhawk'}, 1, 3));
  assert.match(got.text, /\S/);
  assert.ok(radio.say(circumstanceKey('EV-CIR-001'), {}, 20, 1));
});
