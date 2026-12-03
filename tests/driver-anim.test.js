// Driver animation (Mack 2026-11-30): the rig reaches its targets, and a left-handed driver
// is the mirror image of a right-handed one.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAnim,animEvent,poseDriver} from '../src/arcade/driver-anim.js';

// a symmetric stand-in for the rig makeDriver builds
function fakeRig() {
  const torso = new T.Group(); torso.position.set(0, 0.95, 0);
  const head = new T.Group(); head.position.set(0, 0.71, 0); torso.add(head);
  const arms = {};
  for (const sx of [-1, 1]) {
    const S = new T.Vector3(sx * 0.27, 0.57, 0), E = S.clone().add(new T.Vector3(sx * 0.03, -0.225, 0.186)), Hd = E.clone().add(new T.Vector3(-sx * 0.06, -0.027, 0.265));
    const u = new T.Group(), f = new T.Group(), hand = new T.Object3D();
    u.position.copy(S); torso.add(u); f.position.copy(E).sub(S); u.add(f); hand.position.copy(Hd).sub(E); f.add(hand);
    arms[sx] = { u, f, hand, S, E, H: Hd, a: E.distanceTo(S), b: Hd.distanceTo(E), du: E.clone().sub(S).normalize(), df: Hd.clone().sub(E).normalize() };
  }
  const g = new T.Group(); g.add(torso);
  return { g, rig: { torso, head, arms, H: 1, W: 1, hip: 0.95, sh: 0.61, neck: 0.71, chest: 0.43, rest: { torso: torso.position.clone() } } };
}
const sig = (o = {}) => ({ out: {}, hurt: 0, fear: 0, lean: 0, skid: 0, brake: 0, speed: 20, gait: 1, mode: 'race', weapon: 'mace', ...o });

test('Driver animation: the hand lands where the IK puts it', () => {
  const { g, rig } = fakeRig(), A = makeAnim('right');
  const out = poseDriver(rig, A, sig({ swing: { t: 0.5, side: -1 } }), 0.02);
  g.updateMatrixWorld(true);
  const hand = rig.arms[-1].hand.getWorldPosition(new T.Vector3());
  assert.ok(hand.distanceTo(out.grip) < 0.08, 'hand ' + hand.toArray() + ' grip ' + out.grip.toArray());
});

test('Driver animation: a left-handed driver mirrors a right-handed one', () => {
  for (const s of [{}, { swing: { t: 0.5, side: -1 } }, { hurt: 1 }, { whip: true }]) {
    const R = fakeRig(), L = fakeRig(), aR = makeAnim('right'), aL = makeAnim('left');
    aL.t = aR.t = 0; aL.gate = aR.gate = 0;
    const flip = s.swing ? { ...s, swing: { t: 0.5, side: 1 } } : s;
    let oR, oL;
    for (let i = 0; i < 20; i++) { oR = poseDriver(R.rig, aR, sig(s), 0.02); oL = poseDriver(L.rig, aL, sig(flip), 0.02); }
    assert.ok(oR.grip.x < 0 && oL.grip.x > 0, 'weapon in the primary hand');
    assert.ok(Math.abs(oR.grip.x + oL.grip.x) < 0.02 && Math.abs(oR.grip.y - oL.grip.y) < 0.02, JSON.stringify(s));
  }
});

test('Driver animation: a cross-body strike reaches less far than a forehand', () => {
  const f = fakeRig(), c = fakeRig();
  const of = poseDriver(f.rig, makeAnim('right'), sig({ swing: { t: 0.5, side: -1 } }), 0.02), oc = poseDriver(c.rig, makeAnim('right'), sig({ swing: { t: 0.5, side: 1 } }), 0.02);
  assert.ok(Math.abs(of.grip.x) > Math.abs(oc.grip.x));
});

test('Driver animation: gestures and items play out and end', () => {
  const { rig } = fakeRig(), A = makeAnim('right');
  for (const k of ['fist', 'roar', 'drink', 'throw', 'hammer', 'hit', 'duck', 'shock']) animEvent(A, k, { force: true, side: 1 });
  let thrown = false, blows = 0;
  for (let i = 0; i < 150; i++) { const o = poseDriver(rig, A, sig(), 0.02); thrown ||= o.thrown; if (o.blow) blows++; }
  assert.equal(A.act, null); assert.equal(A.item, null);
  for (const v of [...rig.torso.quaternion.toArray(), ...rig.arms[1].u.quaternion.toArray()]) assert.ok(Number.isFinite(v));
});

test('Driver animation: the crossbow (Mack 2026-12-02) aims to either side, mirrored, and reloads', () => {
  const pairs = [[{ weapon: 'crossbow' }, { weapon: 'crossbow' }], [{ weapon: 'crossbow', aim: 1 }, { weapon: 'crossbow', aim: -1 }], [{ weapon: 'crossbow', reload: 0.5 }, { weapon: 'crossbow', reload: 0.5 }]];
  for (const [sR, sL] of pairs) {
    const R = fakeRig(), L = fakeRig(), aR = makeAnim('right'), aL = makeAnim('left');
    aL.t = aR.t = 0; aL.gate = aR.gate = 0;
    let oR, oL;
    for (let i = 0; i < 20; i++) { oR = poseDriver(R.rig, aR, sig(sR), 0.02); oL = poseDriver(L.rig, aL, sig(sL), 0.02); }
    assert.ok(Math.abs(oR.grip.x + oL.grip.x) < 0.03 && Math.abs(oR.grip.y - oL.grip.y) < 0.03, JSON.stringify(sR));
    assert.ok(Math.abs(oR.wDir.x + oL.wDir.x) < 0.03, 'bow points mirrored ' + JSON.stringify(sR));
    if (sR.aim) assert.ok(oR.wDir.x > 0.6, 'aimed out to the left side');
    if (sR.reload) assert.ok(oR.wDir.y < -0.3, 'tipped nose down to wind it');
  }
});
