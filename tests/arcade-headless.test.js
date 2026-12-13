// The headless arcade race for Godot (src/arcade/race-core.js, headless.js, protocol.js) and its
// fixtures (scripts/godot/fixtures.js). Chrome-vs-Node parity itself: scripts/godot/parity.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { raceTelemetry } from '../src/career/renown/telemetry.js';
import { spawn } from 'node:child_process';
import { FIXTURES, resolveFixture } from '../scripts/godot/fixtures.js';
import { runNode, runProtocol } from '../scripts/godot/parity.mjs';
import { createRaceSession, createResultLedger, createHeadlessRace, racerFrame } from '../src/arcade/headless.js';
import { readControls, negotiate } from '../src/arcade/protocol.js';
import * as DM from '../src/arcade/dmath.js';
import { careerRaceOptions } from '../src/arcade/career-options.js';

const fx = (name) => FIXTURES.find((f) => f.name === name);
const hello = { t: 'hello', protocol: 'bnt-race', versions: [1] };

test('headless: the same seed, field and inputs give the same race, step for step', async () => {
  const a = await runNode(fx('contacts')), b = await runNode(fx('contacts'));
  assert.deepEqual(a.checkpoints, b.checkpoints);
  assert.equal(a.result.status, 'complete');
  assert.ok(a.last.contacts > 0);
  const c = await runNode({ ...fx('contacts'), seed: 304 });
  assert.notDeepEqual(c.checkpoints, a.checkpoints);
});

test('headless: protocol replay gives the same result as the core, presses as running counts', async () => {
  for (const name of ['oval-finish', 'abilities']) {
    const n = await runNode(fx(name)), p = await runProtocol(fx(name));
    assert.deepEqual(p.result.outcome, n.result.outcome, name);
    assert.equal(p.errors.length, 0);
  }
  const p = await runProtocol(fx('abilities'));
  assert.ok(p.events.ability >= 1 && p.events.item >= 1);
  assert.equal(p.stale.stale, 0); // an old seq is answered, not run
});

test('headless: pause is acknowledged and no step runs while paused', async () => {
  const p = await runProtocol(fx('pause'));
  assert.deepEqual(p.pauseAcks.map((a) => [a.paused, a.changed]), [[true, true], [false, true], [true, true], [false, true]]);
  assert.equal(p.pauseAcks[0].stepAfterInput, p.pauseAcks[0].step);
  const s = createRaceSession(); await s.handle(hello);
  await s.handle({ t: 'race', raceId: 'p1', seed: 3, config: fx('pause').config });
  await s.handle({ t: 'start', raceId: 'p1' });
  const ack = (await s.handle({ t: 'pause', raceId: 'p1', paused: true }))[0];
  assert.equal(ack.t, 'pauseAck'); assert.equal(ack.state, 'paused:countdown');
  assert.equal((await s.handle({ t: 'pause', raceId: 'p1', paused: true }))[0].changed, false);
});

test('headless: withdrawal ends the race with no result for the career', async () => {
  const p = await runProtocol(fx('withdrawal'));
  assert.equal(p.result.status, 'withdrawn'); assert.equal(p.result.outcome, null);
  assert.equal(p.submits.length, 0);
});

test('headless: a result is handed over once per race; the same again is a duplicate, a different one a conflict', async () => {
  let handed = 0;
  const ledger = createResultLedger(async () => ({ accepted: true, n: ++handed }));
  const env = { raceId: 'r-1', digest: 'abc', outcome: {} };
  const [a, b, c] = [await ledger.submit(env), await ledger.submit(env), await ledger.submit({ ...env, digest: 'xyz' })];
  assert.equal(handed, 1); assert.equal(a.n, 1); assert.equal(b.duplicate, true); assert.equal(b.n, 1); assert.equal(c.conflict, true);
  // a failed hand-over can be tried again
  let fail = true;
  const l2 = createResultLedger(async () => { if (fail) { fail = false; throw Error('career busy'); } return { accepted: true }; });
  await assert.rejects(l2.submit(env)); assert.equal((await l2.submit(env)).accepted, true);
  const p = await runProtocol(fx('oval-finish'));
  assert.equal(p.submits[0].submitted, true); assert.equal(p.submits[1].duplicate, true); assert.equal(p.submits[2].conflict, true);
});

test('headless: a career race packet with Staff and Fittings races headless and clears the career race', async () => {
  const { fx: f, career } = await resolveFixture(fx('fittings'));
  const opts = careerRaceOptions(f.config.packet).opts, me = opts.entrants.find((e) => e.player);
  assert.equal(me.mast.fit.collision, 0.2); assert.equal(me.mast.fit.absorb, 6); assert.ok(me.mast.top > 1);
  const n = await runNode(f);
  assert.equal(n.result.status, 'complete');
  const p = career.packet, packet = career.viewer.execute({ binding: p.binding, channel: 'arcade-viewer', id: 'arcade-result', view: { tick: p.frames.at(-1).tick, time: p.frames.at(-1).time }, action: 'arcade', outcome: n.result.outcome });
  assert.equal(packet.completion?.clearance?.cleared, true);
  // M4a: the race telemetry is sent with the outcome and published with the official result
  const t = n.result.outcome.telemetry, playerId = career.career.x.playerId;
  assert.equal(t.version, 1); assert.equal(t.racers.length, n.result.outcome.placings.length);
  const mine = t.racers.find((r) => r.id === playerId);
  assert.ok(mine.grid >= 1 && mine.best <= mine.worst && mine.attacks > 0 && mine.time > 0);
  career.career.runner.publish('publish-telemetry');
  const r = career.career.x.raceResults.at(-1), tm = raceTelemetry(career.career.x, r.eventIndex);
  assert.deepEqual(r.proof.telemetry, t);
  assert.equal(tm.id, playerId); assert.equal(tm.field, t.racers.length); assert.equal(tm.teams.length, t.racers.length - 1);
});

test('headless: handshake, versions and bad messages', async () => {
  assert.equal(negotiate({ t: 'hello', protocol: 'bnt-race', versions: [1, 7] }), 1);
  assert.equal(negotiate({ t: 'hello', protocol: 'bnt-race', versions: [9] }), null);
  const s = createRaceSession();
  assert.equal((await s.handle({ t: 'race', raceId: 'x' }))[0].code, 'no-hello');
  assert.equal((await s.handle({ t: 'hello', protocol: 'bnt-race', versions: [2] }))[0].code, 'version');
  assert.equal((await s.handle(hello))[0].t, 'welcome');
  assert.equal((await s.handle({ t: 'race', raceId: 'bad id!', config: {} }))[0].code, 'race-id');
  assert.equal((await s.handle({ t: 'race', raceId: 'ok', config: { kind: 'nope' } }))[0].code, 'race-config');
  const ready = (await s.handle({ t: 'race', raceId: 'ok', seed: 5, config: fx('rally-finish').config }))[0];
  assert.equal(ready.t, 'raceReady'); assert.equal(ready.track.closed, false); assert.ok(ready.track.points.length > 50);
  assert.ok(ready.field.length === 6 && ready.field.filter((r) => r.player).length === 1);
  assert.equal((await s.handle({ t: 'input', raceId: 'other', seq: 0 }))[0].code, 'race-id');
  const { presses, counts } = readControls({ presses: { ramL: 3, item: 1 } }, { ramL: 2 });
  assert.equal(presses.ramLeft, true); assert.equal(presses.item, true); assert.equal(presses.ability, false); assert.equal(counts.ramL, 3);
  assert.equal(readControls({ presses: { ramL: 2 } }, { ramL: 3 }).presses.ramLeft, false); // a late packet presses nothing
});

test('headless: the track snapshot keeps the shape apart from the venue dressing', () => {
  const r = createHeadlessRace({ raceId: 'snap', seed: 9, config: { kind: 'fixture', opts: { track: 'st-crossed-bridges' } } });
  assert.equal(r.track.version, 1); assert.ok(r.track.segments.some((s) => s.bridge));
  assert.ok(!('trees' in r.track) && 'trees' in r.venue);
  const a = createHeadlessRace({ raceId: 'arena', seed: 9, config: fx('arena').config });
  assert.ok(a.track.arena && a.track.arena.spawns.length >= 6);
});

test('headless: deterministic math stays within two ulps of the engine', () => {
  for (let i = 0; i < 20000; i++) {
    const x = (i - 10000) * 0.0137, y = (i % 97) - 48;
    for (const [f, g] of [[DM.sin, Math.sin], [DM.cos, Math.cos], [DM.exp, Math.exp]]) { const a = f(x / 10), b = g(x / 10); assert.ok(Math.abs(a - b) <= Math.max(Math.abs(b), 1e-300) * 4.5e-16 + 1e-300, f.name + ' ' + x); }
    const a = DM.atan2(y, x), b = Math.atan2(y, x); assert.ok(Math.abs(a - b) <= Math.abs(b) * 4.5e-16 + 1e-300, 'atan2');
  }
  assert.equal(DM.atan2(0, -1), Math.PI); assert.equal(DM.atan2(-0, -1), -Math.PI); assert.equal(DM.atan2(0, 0), 0);
});

test('headless: the companion speaks the protocol over stdio', async () => {
  const child = spawn(process.execPath, ['scripts/godot/race-companion.mjs'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = []; let buf = '';
  child.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { lines.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
  child.stdin.write(JSON.stringify(hello) + '\n' + JSON.stringify({ t: 'race', raceId: 'c1', seed: 7, config: fx('joust').config }) + '\n' + JSON.stringify({ t: 'start', raceId: 'c1' }) + '\nnot json\n');
  child.stdin.end();
  await new Promise((ok) => child.on('close', ok));
  assert.deepEqual(lines.map((l) => l.t), ['welcome', 'raceReady', 'frame', 'error']);
  assert.equal(lines[3].code, 'bad-json');
});

test('headless: protocol 1.1 adds pedals, swing timing, lance hold and the finish order', async () => {
  const { scriptMessage } = await import('../src/arcade/race-script.js');
  const s = createRaceSession(), f = fx('combat-lance');
  assert.ok((await s.handle(hello))[0].minor >= 1);
  const ready = (await s.handle({ t: 'race', raceId: 'v11', seed: f.seed, config: f.config }))[0];
  assert.ok(ready.timing.swing > 0 && ready.timing.strikeAt === 0.5 && ready.timing.lanceCouch > 0);
  await s.handle({ t: 'start', raceId: 'v11' });
  let counts = {}, held = 0, couched = false, braking = false, swingKeys = true, res = null, order = null;
  for (let q = 0; !res && q < 9000; q++) {
    const m = scriptMessage(f.script, s.race.core.step, counts); counts = m.presses;
    for (const o of await s.handle({ t: 'input', raceId: 'v11', seq: q, steps: 1, ...m })) {
      if (o.t === 'result') res = o;
      if (o.t !== 'frame') continue;
      const p = o.racers.find((r) => r.id === 'P');
      held = Math.max(held, p.lanceHeld); couched ||= p.couched; braking ||= p.braking;
      swingKeys &&= 'swingPhase' in p && 'swingLeft' in p && 'swingCooldown' in p && 'brake' in p && 'throttle' in p;
      order = o.finishOrder;
    }
  }
  assert.ok(held > 1 && couched && braking && swingKeys);
  assert.equal(res.order.length, 6); assert.deepEqual(res.order.map((r) => r.place), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(order, res.order.filter((r) => r.finished).map((r) => r.id));
  assert.deepEqual(res.order.map((r) => r.id), res.outcome.placings.map((p) => p.id));
});

// Surge (pending item 22c): the whip is one press for a 2 s boost, per-species stock, refills like stamina
test('Surge: one press spends one, held does not repeat, refills over time, sent in frames (protocol 1.4)', async () => {
  const { SURGE, surgeMax } = await import('../src/arcade/race-rules.js');
  const { PROTOCOL_MINOR } = await import('../src/arcade/protocol.js');
  assert.equal(PROTOCOL_MINOR, 4);
  assert.equal(surgeMax('B01'), 4, 'the horse is the median');
  const all = ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08', 'B09'].map(surgeMax).sort((a, b) => a - b);
  assert.equal(all[4], surgeMax('B01'));
  assert.ok(surgeMax('B05') > surgeMax('B01') && surgeMax('B09') < surgeMax('B01'), 'sprinters more, endurance beasts fewer');
  const h = createHeadlessRace({ raceId: 'surge', seed: 11, config: { kind: 'fixture', opts: { track: 'oval', laps: 2, format: 'Pure', pick: { species: 'B01', format: 'Pure' } } } });
  h.core.start();
  const me = h.core.racers.find((x) => x.player);
  while (h.core.state !== 'race') h.core.stepOnce({ throttle: 1 });
  h.take();
  const start = me.surge, stam = me.stamina;
  assert.equal(me.surgeMax, 4); assert.ok(start >= 1);
  for (let i = 0; i < 120; i++) h.core.stepOnce({ throttle: 1, whip: true }); // held for a second
  assert.equal(me.surge, start - 1, 'held: one Surge only'); assert.ok(me.whip, 'boost running');
  assert.ok(me.stamina < stam - 10, 'a running Surge drains stamina as the held whip did');
  const fr = racerFrame(me, h.core);
  assert.equal(fr.surge, start - 1); assert.equal(fr.surgeMax, 4); assert.ok(fr.boostLeft > 0.9 && fr.boostLeft <= SURGE.time);
  for (let i = 0; i < 130; i++) h.core.stepOnce({ throttle: 1, whip: true }); // still held past the end
  assert.equal(me.whip, false, 'the boost ends after SURGE.time'); assert.equal(me.surge, start - 1);
  h.core.stepOnce({ throttle: 1 }); h.core.stepOnce({ throttle: 1, whip: true });
  assert.equal(me.surge, start - 2, 'a new press spends another');
  assert.equal(h.take().filter((e) => e.type === 'surge' && e.r === me.id).length, 2, 'one surge event per press');
  const before = me.surge;
  for (let i = 0; i < 120 * 12; i++) h.core.stepOnce({ throttle: 1 });
  assert.ok(me.surge > before, 'Surges come back over time');
});
