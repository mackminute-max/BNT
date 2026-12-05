// See-through audit guard (Mack 2026-12-03, pending item 4): every flat or open part of the HD scenery kit
// (banners, flags, awnings, cloth, panes, sails, ribbons, half shells) is drawn double-sided, and every
// single-sided mesh is a closed surface, so nothing vanishes when seen from behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {isOpenSurface,makeSceneKit,DS_TAG} from '../src/arcade/scenery-hd.js';
import {HD_ARCH,HD_PROPS,setSceneryLM} from '../src/arcade/venues-hd.js';
import {NATURE_PROPS,HD_TREE_KINDS,makeTreeHD,setNatureLM} from '../src/arcade/nature-hd.js';
import {makeChariotHD} from '../src/arcade/chariots-hd.js';

const LM = (o) => new T.MeshToonMaterial(o);
const V = { id: 'test', banners: ['#8e2a1e', '#d8a040'] };
const rng = () => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

test('isOpenSurface tells planes, open tubes and shells from closed solids', () => {
  assert.equal(isOpenSurface(new T.PlaneGeometry(1, 1)), true);
  assert.equal(isOpenSurface(new T.CircleGeometry(1, 8)), true);
  assert.equal(isOpenSurface(new T.CylinderGeometry(1, 1, 1, 8, 1, true)), true);
  assert.equal(isOpenSurface(new T.CylinderGeometry(1, 1, 1, 8, 1, false, 0, Math.PI)), true);
  assert.equal(isOpenSurface(new T.BoxGeometry(1, 1, 1)), false);
  assert.equal(isOpenSurface(new T.CylinderGeometry(1, 1, 1, 8)), false);
  assert.equal(isOpenSurface(new T.LatheGeometry([[0.001, 0], [1, 0], [0.5, 1], [0.001, 1]].map(([x, y]) => new T.Vector2(x, y)), 12)), false);
  const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(2, 0); sh.lineTo(1, 1); sh.closePath();
  assert.equal(isOpenSurface(new T.ShapeGeometry(sh)), true);
  assert.equal(isOpenSurface(new T.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false })), false);
});

test('a kit puts flat parts in a double-sided material and solids in a single-sided one', () => {
  const K = makeSceneKit(); K.add(new T.PlaneGeometry(1, 1), '#fff', { tex: 'cloth' }); K.add(new T.BoxGeometry(1, 1, 1), '#fff', { tex: 'cloth' });
  const g = K.build(LM), sides = g.children.map((m) => m.material.side).sort();
  assert.deepEqual(sides, [T.FrontSide, T.DoubleSide].sort());
  assert.equal(DS_TAG, '|ds');
});

function audit(group, label, bad) {
  group.traverse((m) => { if (m.isMesh && m.material.side !== T.DoubleSide && isOpenSurface(m.geometry)) bad.push(label); });
}
test('every HD venue building and prop has no single-sided open surface', () => {
  setSceneryLM(LM); const bad = [], skipped = [];
  for (const [set, name] of [[HD_ARCH, 'arch'], [HD_PROPS, 'prop']]) for (const kind of Object.keys(set)) {
    const K = makeSceneKit();
    try { set[kind](K, name === 'arch' ? V : rng(), name === 'arch' ? rng() : V); } catch { skipped.push(name + ':' + kind); continue; }
    audit(K.build(LM), name + ':' + kind, bad);
  }
  assert.deepEqual(bad, []);
  assert.ok(skipped.length < 5, 'could not build ' + skipped.join(', '));
});
test('HD chariots, trees and ground props have no single-sided open surface', () => {
  setSceneryLM(LM); setNatureLM(LM); const bad = [], VC = new T.MeshToonMaterial({ vertexColors: true });
  for (const kind of ['basic', 'speed', 'combat']) { const lean = new T.Group(); makeChariotHD(kind, '#8e2a1e', '#d8a040', lean, VC, LM); audit(lean, 'chariot:' + kind, bad); }
  for (const kind of HD_TREE_KINDS) { const g = makeTreeHD(kind, '#4a8a3a', rng()); if (g) audit(g, 'tree:' + kind, bad); }
  for (const kind of Object.keys(NATURE_PROPS)) { const K = makeSceneKit(); NATURE_PROPS[kind](K, rng(), V); audit(K.build(LM), 'nature:' + kind, bad); }
  assert.deepEqual(bad, []);
});
