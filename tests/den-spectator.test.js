// Gambling Den: the spectator race runs on the arcade engine (plan B1): the official result is the event's arcade
// race on its own seed, which the viewer replays; the viewer follows the backed turnout, and the Den ledger reads
// the career's betting records.
import test from 'node:test'; import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs'; import {validateM6} from '../src/career/m6/schema.js'; import {createM6, transactM6} from '../src/career/m6/current.js'; import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {prepareQuote} from '../src/career/m6/bookmaker.js';
import {betOdds} from '../src/career/m6/parlor.js';
import {denCompletion} from '../src/career/m6/den-runtime.js';
import {denCore, denOfficialRows, arcadeLiveView, arcadeRows, denViewAt} from '../src/career/m6/arcade-odds.js';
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

test('the official spectator result is the event\'s arcade race, step for step', () => {
  const {s} = withSlip(), e = s.m6.gambling.den.active.event, rows = denOfficialRows(e);
  assert.equal(rows.length, e.setup.entrants.length); assert.deepEqual(new Set(rows.map(r => r.id)), new Set(e.setup.entrants.map(x => x.ru.id)));
  assert.ok(rows.filter(r => r.status === 'Finished').every((r, i) => r.place === i + 1));
  // the viewer's core, stepped frame by frame, reaches the same result and the same live view at any step
  const core = denCore(e); core.start(); let mid = null;
  while (['countdown', 'race'].includes(core.state)) { core.stepOnce(); if (core.step === 1500) mid = arcadeLiveView(core); }
  assert.deepEqual(arcadeRows(core), rows); assert.deepEqual(denViewAt(e, 1500), mid);
  assert.equal(core.player.player, false, 'no turnout is the player\'s in a spectator race');
});

test('the spectator result settles the slip', () => {
  const {s} = withSlip(), cap = denCompletion(s), gold = s.career.treasury;
  const t = transactM6(s, makeE5Command(s, 'm6.denSettle', {eventId: cap.eventId, confirmed: true}, 'settle1'), {spectator: cap}).state, last = t.m6.gambling.den.last;
  assert.equal(t.m6.gambling.den.active, null); assert.equal(last.bets.length, 2); assert.equal(t.career.treasury, gold + last.payout);
  assert.deepEqual(last.race.rows.map(r => [r.id, r.place]), cap.rows.map(r => [r.id, r.place]));
  assert.throws(() => transactM6(s, makeE5Command(s, 'm6.denSettle', {eventId: cap.eventId, confirmed: true}, 'settle2'), {spectator: {...cap}}), /Trusted spectator race result/);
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
