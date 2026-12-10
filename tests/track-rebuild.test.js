// Track rebuild (Mack 2026-12-10): the 12 authored arcade circuits, reverse running, level crossings,
// race length brackets and the Series pick of track, length and direction.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPath,shapeFromSetup,testSetup,TEST_SHAPES,lapEstimate,arcadeLapsFor,reverseShape} from '../src/arcade/tracks.js';
import {ARCADE_CIRCUITS} from '../src/arcade/circuits.js';
import {RACE_LENGTHS,lapsForLength,lengthFromRoll,fitsLength} from '../src/arcade/race-length.js';
import {pickSeriesRace,ownCourseId,lapOf} from '../src/arcade/series-tracks.js';
import {circuitCatalog} from '../src/track/catalog.js';

const closedIds = TEST_SHAPES.map((t) => t.id).filter((id) => !/^(joust|mixed-rally|technical-rally|hill-rally|drag)$/.test(id));
// two parts of the road, far apart along it, closer than a road and a verge (crossings excepted)
function tooClose(p) {
  const pts = []; for (let s = 0; s < p.LEN; s += 4) { const q = p.tp(s); pts.push([s, q.x, q.z]); }
  const near = (a, b) => { const d = Math.abs(a - b) % p.LEN; return Math.min(d, p.LEN - d) < 70; };
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const ds = Math.min(pts[j][0] - pts[i][0], p.LEN - (pts[j][0] - pts[i][0])); if (ds < 90) continue;
    if (Math.hypot(pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]) >= p.width + 12) continue;
    if (p.crossings.some((c) => (near(c.s1, pts[i][0]) && near(c.s2, pts[j][0])) || (near(c.s2, pts[i][0]) && near(c.s1, pts[j][0])))) continue;
    return [pts[i][0], pts[j][0]];
  }
  return null;
}

test('track rebuild: the 12 circuits are authored for the arcade, raceable and never run into themselves', () => {
  assert.deepEqual(ARCADE_CIRCUITS.map((c) => c.id), Object.keys(circuitCatalog));
  for (const c of ARCADE_CIRCUITS) {
    assert.equal(c.name, circuitCatalog[c.id].name, c.id + ' keeps the sim name');
    assert.ok(c.desc.length > 60 && c.archetype && c.signature, c.id);
    const shape = shapeFromSetup({ course: c.id }), p = buildPath(shape);
    assert.ok(!shape.compress && p.squeeze === 0, c.id + ' is not trimmed or squeezed');
    const a = p.tp(0), b = p.tp(p.LEN - 1e-6); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.01, c.id + ' closes');
    for (const g of p.segs) if (g.k) assert.ok(1 / Math.abs(g.k) >= 30, c.id + ' bend radius');
    const lap = lapEstimate(p); assert.ok(lap > 35 && lap < 62, c.id + ' lap ' + lap);
    assert.equal(tooClose(p), null, c.id + ' runs too close to itself');
  }
  // a career setup naming the sim circuit (object with segments) gets the arcade layout, with the career's surfaces
  const sim = structuredClone(circuitCatalog.C05), surfaces = Object.fromEntries(sim.segments.map((s) => [s.id, 'mud']));
  const sh = shapeFromSetup({ course: sim, surfaces });
  assert.equal(sh.id, 'C05'); assert.ok(sh.pieces.every((p) => p.terrain === 'mud'));
  assert.ok(shapeFromSetup({ course: 'C07' }).pieces.some((p) => p.terrain === 'sand'), 'Ashen Ring keeps its surface changes in free play');
});

test('track rebuild: every closed track runs in reverse on the same road', () => {
  for (const id of closedIds) {
    const f = buildPath(shapeFromSetup(testSetup(id))), r = buildPath(shapeFromSetup({ ...testSetup(id), reverse: true }));
    assert.ok(r.reversed && /Reverse/.test(r.name), id);
    assert.ok(Math.abs(f.LEN - r.LEN) < 1e-6, id + ' same length');
    const ta = r.segs.reduce((t, g) => t + g.k * g.len, 0), tb = f.segs.reduce((t, g) => t + g.k * g.len, 0);
    assert.ok(Math.abs(ta + tb) < 1e-6, id + ' turns the other way');
    const a = r.tp(r.LEN - 1e-6), b = r.tp(0); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.05, id + ' closes');
    // the climbs become descents: the heights are the forward ones, read backwards
    if (f.hilly) { const hf = [], hr = []; for (let k = 0; k < 40; k++) { hf.push(f.yAt(f.LEN * k / 40)); hr.push(r.yAt(r.LEN * k / 40)); } assert.ok(Math.abs(Math.max(...hf) - Math.min(...hf) - (Math.max(...hr) - Math.min(...hr))) < 0.5, id + ' same relief'); }
  }
  const joust = shapeFromSetup(testSetup('joust')); assert.equal(reverseShape(joust), joust);
});

test('track rebuild: level crossings and bridges are found', () => {
  const kinds = (id) => buildPath(shapeFromSetup(testSetup(id))).crossings.map((c) => c.level);
  assert.deepEqual(kinds('C10'), [true]);
  assert.deepEqual(kinds('st-crosstown-dirt'), [true]);
  assert.deepEqual(kinds('st-crossed-bridges'), [false]);
  for (const id of closedIds.filter((x) => !['C10', 'st-crosstown-dirt', 'st-crossed-bridges'].includes(x))) assert.deepEqual(kinds(id), [], id);
  // the Crossed Bridges crossing sits on the bridge
  const p = buildPath(shapeFromSetup(testSetup('st-crossed-bridges'))), c = p.crossings[0], g = p.segs.find((x) => x.s0 <= c.s2 && c.s2 < x.s0 + x.len);
  assert.ok(g.bridge);
});

test('track rebuild: race length brackets set the laps; circuits stop at 8, short circuits do not', () => {
  assert.deepEqual(Object.keys(RACE_LENGTHS), ['short', 'medium', 'long', 'epic']);
  assert.ok(RACE_LENGTHS.short.weight > RACE_LENGTHS.medium.weight && RACE_LENGTHS.medium.weight > RACE_LENGTHS.long.weight && RACE_LENGTHS.long.weight > RACE_LENGTHS.epic.weight);
  assert.equal(lapsForLength(45, 'epic', true), 8);
  assert.ok(lapsForLength(14, 'epic', false) > 20, 'an Epic race on The Sunken Bowl runs over 20 laps');
  const bowl = shapeFromSetup(testSetup('st-sunken-bowl')), c08 = shapeFromSetup(testSetup('C08'));
  assert.ok(arcadeLapsFor({ length: 'epic' }, bowl) > arcadeLapsFor({ length: 'short' }, bowl));
  assert.ok(arcadeLapsFor({ length: 'epic' }, c08) <= 8);
  // ovals with no bracket keep the career's laps, as before
  const oval = shapeFromSetup(testSetup('oval')); assert.equal(arcadeLapsFor({ overrides: { laps: 2 } }, oval), 2);
  for (const id of closedIds) { const lap = lapOf(id); for (const len of Object.keys(RACE_LENGTHS)) { const circuit = /^C\d\d$/.test(id); if (!circuit) assert.ok(fitsLength(lap, len, false), id + ' ' + len); } }
  const counts = { short: 0, medium: 0, long: 0, epic: 0 }; for (let i = 0; i < 1000; i++) counts[lengthFromRoll(i / 1000)]++;
  assert.deepEqual(counts, { short: 400, medium: 300, long: 200, epic: 100 });
});

test('track rebuild: a Series race draws its track, length and direction from its seed', () => {
  const N = 3000, len = { short: 0, medium: 0, long: 0, epic: 0 }; let rev = 0, short = 0;
  for (let i = 0; i < N; i++) { const t = pickSeriesRace('career-' + i + ':' + (i % 7), 'C08'); len[t.length]++; if (t.reverse) rev++; if (t.id) short++; }
  assert.ok(rev / N > 0.45 && rev / N < 0.55, 'reverse share ' + rev / N);
  assert.ok(len.short > len.medium && len.medium > len.long && len.long > len.epic, JSON.stringify(len));
  assert.ok(short / N > 0.45 && short / N < 0.62, 'short share ' + short / N);
  assert.deepEqual(pickSeriesRace('a:1', 'C03'), pickSeriesRace('a:1', 'C03'));
  // the event's own circuit is only kept when it can make the race's time within 8 laps
  for (let i = 0; i < 400; i++) { const t = pickSeriesRace('fit-' + i, 'C05'); if (!t.id) assert.ok(fitsLength(lapOf('C05'), t.length, true), t.length); }
  assert.equal(ownCourseId({ geometryId: 'geometry.c7' }), 'C07');
  assert.equal(ownCourseId({ course: { id: 'C11', segments: [] } }), 'C11');
  assert.equal(ownCourseId({ course: 'grand-oval' }), 'grand-oval');
});
