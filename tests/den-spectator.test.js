// Gambling Den, Step 2 phase 2: the spectator race feeds the full sim race display (viewer-shaped packets, advance
// only), the viewer follows the backed turnout, and the Den ledger reads the career's betting records.
import test from 'node:test'; import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs'; import {validateM6} from '../src/career/m6/schema.js'; import {createM6, transactM6} from '../src/career/m6/current.js'; import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {prepareQuote} from '../src/career/m6/bookmaker.js';
import {betOdds} from '../src/career/m6/parlor.js';
import {DenAttempt} from '../src/career/m6/den-runtime.js';
import {createRace, step} from '../src/sim/race.js';
import {frameView} from '../src/prototype/buffered/projection.js';
import {followed, spectatorDisplay, provisionalRows} from '../src/management/den/race-host.js';
import {denLedger, fractional} from '../src/management/den/den.js';

const f = fixture('veteran', 'den-spectator-test');
const initial = () => { const s = createM6(f.store.state, {version: 1, nationality: 'N1', ancestry: 'A01', sex: 'female', startingNation: 'N1'}); s.career.treasury += 5000; s.m6.finance.credits += 5000; return validateM6(s); };
function withSlip() {
  let s = initial(); const cap = prepareQuote(s, {scope: 'den'});
  s = transactM6(s, makeE5Command(s, 'm6.quote', {quote: cap.quote}, 'q1'), {bookmaker: cap}).state;
  const q = s.m6.gambling.quote, [a, b] = q.entrantIds;
  const slip = [{type: 'win', picks: [b], stake: 5, odds: betOdds('win', [b], q.entrantIds, q.probabilities)}, {type: 'exacta', picks: [a, b], stake: 3, odds: betOdds('exacta', [a, b], q.entrantIds, q.probabilities)}];
  return {s: transactM6(s, makeE5Command(s, 'm6.denSlip', {eventId: q.eventId, slip, quoteFingerprint: q.fingerprint, confirmed: true}, 'slip1')).state, a, b};
}

test('the spectator viewer gets championship-viewer packets and only advances', () => {
  const {s} = withSlip(), career = {current: s}, run = new DenAttempt(career);
  const first = run.viewerRead(career, 'den-ch');
  assert.equal(first.persistence, 'between-races-v1'); assert.equal(first.attemptId, 'den-ch'); assert.equal(first.durable, false);
  assert.deepEqual(Object.keys(first.binding).sort(), ['eventId', 'kind', 'setupHash', 'version']);
  assert.equal(first.frames.length, 1); assert.equal(first.frames[0].tick, 0); assert.ok(first.base.track && first.setup.entrants.length >= 4 && first.dt > 0);
  const next = run.viewerExecute(career, {channel: 'den-ch', action: 'advance', ticks: 20});
  assert.equal(next.frames.length, 20); assert.deepEqual(next.frames.map(x => x.tick), Array.from({length: 20}, (_, i) => i + 1));
  assert.ok(next.events.every(e => Number.isInteger(e.presentationTick)));
  assert.deepEqual(next.binding, first.binding);
  assert.throws(() => run.viewerExecute(career, {channel: 'den-ch', action: 'sign', signAction: 'queue'}), /Spectators cannot give race orders/);
  assert.throws(() => run.viewerExecute(career, {channel: 'other', action: 'advance', ticks: 1}), /disconnected/);
  assert.throws(() => run.viewerExecute(career, {channel: 'den-ch', action: 'advance', ticks: 21}), /Invalid spectator advance/);
  // Same native race as a plain replay of the frozen setup.
  const ref = createRace(s.m6.gambling.den.active.event.setup); for (let i = 0; i < 20; i++) step(ref);
  assert.deepEqual(next.frames.at(-1), frameView(ref));
});

test('the spectator race runs to a cleared result that settles the slip', () => {
  const {s} = withSlip(), career = {current: s}, run = new DenAttempt(career);
  run.viewerRead(career, 'den-ch'); let p, guard = 0;
  do p = run.viewerExecute(career, {channel: 'den-ch', action: 'advance', ticks: 20}); while (!p.completion && ++guard < 2000);
  assert.ok(p.completion, 'race completes'); assert.equal(p.completion.clearance.cleared, true);
  assert.ok(['Ended', 'Stalled', 'Error'].includes(p.frames.at(-1).status));
});

test('the viewer follows the first backed turnout, else the favourite', () => {
  const {s, b} = withSlip(), a = s.m6.gambling.den.active;
  assert.equal(followed(a), b);
  const d = spectatorDisplay(a.event, a);
  assert.equal(d.spectator, true); assert.equal(d.stableName, a.event.names[b].organization); assert.equal(d.entries.length, a.event.setup.entrants.length);
  assert.ok(d.entries.find(e => e.id === b).backed);
  const plain = {...a, slip: [], live: null, stake: 0}, fav = a.entrantIds[a.probabilities.indexOf(Math.max(...a.probabilities))];
  assert.equal(followed(plain), fav);
});

test('the Den ledger lists the card, outstanding tickets and the accounts', () => {
  const fresh = denLedger(initial());
  assert.deepEqual(fresh.events.map(e => e.status), ['open', 'upcoming', 'upcoming']);
  assert.equal(fresh.outstanding.length, 0); assert.equal(fresh.outStake, 0);
  const {s} = withSlip(), L = denLedger(s);
  assert.deepEqual(L.events.map(e => e.status), ['running', 'upcoming', 'upcoming']);
  assert.equal(L.outstanding.length, 2); assert.equal(L.outStake, 8); assert.equal(L.settledStake, 0);
  assert.ok(L.outstanding.every(w => w.status === 'Awaiting result' && w.origin === 'Gambling Den'));
});

test('provisional rows rank runners by distance; fractional odds only when simple', () => {
  const rows = provisionalRows({entrants: [{id: 'x', q: 5, status: 'Racing'}, {id: 'y', q: 9, status: 'Racing'}, {id: 'z', q: 1, status: 'DNF'}]});
  assert.deepEqual(rows.map(r => [r.id, r.place]), [['y', 1], ['x', 2], ['z', null]]);
  assert.equal(fractional(5), '4/1'); assert.equal(fractional(2.5), '3/2'); assert.equal(fractional(3.69), '');
});
