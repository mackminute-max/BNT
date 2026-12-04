// Detailed chariots (Mack 2026-12-03, detail upgrade sample), built from the Northreach
// turnarounds with the scenery toolkit: curved stave-built tub with riveted iron bands and
// straps, a side brace plate, bent-wood rail, plank floor, spoked wheels with iron tyres and
// studded hubs, and the pole with its collars and ring end. Same layout and hooks as
// chariots.js: the car faces +z, floor at y = 0.8 where the driver stands, axle at y = 0.8,
// the pole to the yoke at z = 4.15, and the function returns the two wheel groups.
import * as T from 'three';
import {makeSceneKit,rbox,spin,pipe,ribbon,band,shadeHex,mixHex} from './scenery-hd.js';

export const hasChariotHD = (kind) => kind === 'basic' || kind === 'speed' || kind === 'combat';

const WOOD = '#a8683a', WOOD_D = '#6a3e22', IRON = '#8a8684', IRON_D = '#4a4644', BRASS = '#c89a48';
const PI = Math.PI;

// one spoked wheel, in its own space: axle along x, the outer face toward +sx
export function addWheel(K, sx, wr, o = {}) {
  const spokes = o.spokes ?? 10, ft = o.ft ?? 0.075, trim = o.trim || IRON, hubCol = o.hub || IRON, tw = o.heavy ? 0.12 : o.thin ? 0.05 : 0.085, sk = o.heavy ? 1.35 : o.thin ? 0.7 : 1;
  // felloe (wooden rim) and the iron tyre with its rivets
  K.add(new T.TorusGeometry(wr - 0.11, ft, o.light ? 5 : 8, o.light ? 18 : 36).rotateY(PI / 2), WOOD, { tex: 'wood', tile: 0.9, noAo: true });
  K.add(spin([[wr - 0.035, -tw], [wr + 0.03, -tw], [wr + 0.048, -tw * 0.73], [wr + 0.048, tw * 0.73], [wr + 0.03, tw], [wr - 0.035, tw]].reverse(), o.light ? 18 : 40).rotateZ(PI / 2), IRON, { tex: 'metal', tile: 0.6, noAo: true });
  for (let k = 0; k < (o.light || o.thin ? 0 : o.heavy ? 18 : 24); k++) { const a = k * PI * 2 / (o.heavy ? 18 : 24); K.add(new T.CylinderGeometry(0.026, 0.022, 0.02, 6).rotateZ(PI / 2), IRON_D, { at: [sx * 0.089, Math.sin(a) * (wr + 0.006), Math.cos(a) * (wr + 0.006)], noAo: true }); }
  // tapered spokes from the hub to the felloe
  const sl = wr - 0.11 - ft * 0.4 - 0.16;
  for (let k = 0; k < spokes; k++) K.add(new T.CylinderGeometry(0.034 * sk, 0.055 * sk, sl, o.light ? 4 : 6, 1).translate(0, sl / 2 + 0.16, 0).rotateX(k * PI * 2 / spokes), k % 2 ? WOOD : shadeHex(WOOD, 0.92), { tex: 'wood', tile: 0.5, noAo: true });
  // the hub: a wooden barrel with iron collars, a stud ring and a domed cap
  K.add(spin([[0.001, -0.2], [0.13, -0.2], [0.17, -0.12], [0.205, -0.04], [0.205, 0.04], [0.17, 0.12], [0.13, 0.2], [0.001, 0.2]], o.light ? 8 : 16).rotateZ(PI / 2), WOOD_D, { tex: 'wood', tile: 0.5, noAo: true });
  for (const x of [-0.14, 0.14]) K.add(new T.TorusGeometry(0.19, 0.032, 6, 18).rotateY(PI / 2), hubCol, { tex: 'metal', tile: 0.5, at: [x, 0, 0], noAo: true });
  K.add(spin([[0.001, 0], [0.13, 0], [0.15, 0.03], [0.12, 0.07], [0.06, 0.1], [0.001, 0.115]], 14).rotateZ(-sx * PI / 2), hubCol, { tex: 'metal', tile: 0.5, at: [sx * 0.2, 0, 0], noAo: true });
  for (let k = 0; k < (o.light ? 0 : 8); k++) { const a = k * PI / 4; K.add(new T.CylinderGeometry(0.022, 0.026, 0.03, 6).rotateZ(PI / 2), IRON_D, { at: [sx * 0.215, Math.sin(a) * 0.115, Math.cos(a) * 0.115], noAo: true }); }
  K.add(new T.CylinderGeometry(0.035, 0.035, 0.05, 8).rotateZ(PI / 2), trim, { at: [sx * 0.3, 0, 0], noAo: true });
  if (o.blade) K.add(new T.ConeGeometry(0.1, 0.62, 5).rotateZ(-sx * PI / 2), '#c8ccd2', { tex: 'metal', tile: 0.6, at: [sx * 0.62, 0, 0], noAo: true });
}

export function makeChariotHD(kind, P, S, lean, VC, LM) {
  const R = 0.95, ZS = 0.8, floorY = 0.8, front = 1.85, back = 1.45, T0 = 0.07;
  const top = (z) => back - drop + (front - back) * Math.min(1, Math.max(0, (z + 0.6) / (R * ZS + 0.6)));
  const K = makeSceneKit();
  const isSpeed = kind === 'speed', isCombat = kind === 'combat', drop = isSpeed ? 0.32 : 0, up = isSpeed ? 0.55 : 0;
  const wood = mixHex(P, WOOD, 0.3);
  // ---- the tub: a wall following the plan (right back, round the front, left back)
  const path = []; const N = 36;
  path.push([R, -0.62], [R, -0.3]);
  for (let i = 0; i <= N; i++) { const a = PI / 2 - i * PI / N; path.push([Math.sin(a) * R, Math.cos(a) * R * ZS]); }
  path.push([-R, -0.3], [-R, -0.62]);
  const wy = (p, t) => floorY - 0.03 + (top(p[1]) + 0.03 - (floorY - 0.03)) * t;
  const stave = (c, f) => ({ tex: 'wood', tile: 1.5, uvm: true, grad: 0.18, paint: (col, x, y, z) => { if (((Math.floor((x + 2) * 6 + z * 3)) & 1)) col.multiplyScalar(f); } });
  if (isSpeed) {
    // a striped hide sling laced between the floor frame and the rim
    const stripe = (a, b) => ({ tex: 'cloth', tile: 1.4, uvm: true, grad: 0.1, paint: (c, x, y, z) => { if (Math.floor((y * 3.2 + z * 2.4 + x * 0.4) * 1.6 + 40) % 2) c.set(b); else c.set(a); } });
    K.add(ribbon(path, wy, 0, T0 / 2, 1, 4), '#8a5a30', stripe('#7a4a24', '#e8d4a8'));
    K.add(ribbon(path, wy, 0, -T0 / 2, -1, 4), '#8a5a30', stripe('#6a3a1c', '#d8c498'));
    for (let i = 4; i < path.length - 4; i += 3) K.add(new T.SphereGeometry(0.022, 5, 4), '#3a2414', { at: [path[i][0] + (path[i][0] > 0 ? 0.045 : -0.045), top(path[i][1]) - 0.06, path[i][1]], noAo: true });
  } else {
    K.add(ribbon(path, wy, 0, T0 / 2, 1, 4), wood, stave(wood, 0.93));
    K.add(ribbon(path, wy, 0, -T0 / 2, -1, 4), shadeHex(wood, 0.8), stave(wood, 0.95));
  }
  // the rim of the wall
  { const pos = [], idx = [], uv = []; let len = 0;
    path.forEach((p, i) => { if (i) len += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l; for (const f of [-T0 / 2, T0 / 2]) { pos.push(p[0] + nx * f, top(p[1]) + 0.03, p[1] + nz * f); uv.push(len, f); } });
    for (let i = 0; i < path.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
    K.add(g, WOOD_D, { tex: 'wood', tile: 1.2, uvm: true }); }
  // iron bands round the tub (the upper one in the stable's trim colour), with rivets
  const bandAt = isSpeed ? [] : isCombat ? [0.14, 0.5, 0.82] : [0.2, 0.6];
  bandAt.forEach((b, bi) => {
    const y0 = floorY + (back - floorY) * b;
    band(K, path, y0, y0 + 0.11, T0 / 2, 0.028, bi ? mixHex(IRON, S, 0.55) : IRON, { tex: 'metal', tile: 0.7, grad: 0.05 });
    let acc = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], c = path[i], seg = Math.hypot(c[0] - a[0], c[1] - a[1]); acc += seg;
      if (acc < 0.24) continue; acc = 0;
      const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
      K.add(new T.CylinderGeometry(0.03, 0.026, 0.026, 6).rotateX(PI / 2), IRON_D, { at: [c[0] + nx * (T0 / 2 + 0.036), y0 + 0.055, c[1] + nz * (T0 / 2 + 0.036)], rot: [0, Math.atan2(nx, nz), 0] });
    }
  });
  // vertical straps over the stave joints at the front, and a centre strap with a plate
  if (isCombat) { for (const [y0, y1] of [[floorY - 0.02, floorY + 0.38], [floorY + 0.5, floorY + 0.72]]) band(K, path, y0, y1, T0 / 2 + 0.02, 0.04, IRON, { tex: 'metal', tile: 0.7, grad: 0.05 });
    K.add(new T.ConeGeometry(0.14, 0.5, 6).rotateX(PI / 2), '#b8bcc4', { tex: 'metal', tile: 0.5, at: [0, floorY + 0.35, R * ZS + T0 / 2 + 0.3] }); K.add(new T.CylinderGeometry(0.2, 0.22, 0.08, 10).rotateX(PI / 2), IRON, { tex: 'metal', tile: 0.5, at: [0, floorY + 0.35, R * ZS + T0 / 2 + 0.06] }); }
  for (const a0 of (isSpeed ? [] : [-0.95, -0.38, 0.38, 0.95, 0])) {
    const pts = [-0.05, 0, 0.05].map((d) => [Math.sin(a0 + d) * R, Math.cos(a0 + d) * R * ZS]);
    const yf = (p, t) => floorY + 0.02 + (top(p[1]) + 0.03 - floorY - 0.02) * t;
    K.add(ribbon(pts.reverse(), yf, 0, T0 / 2 + 0.03, 1, 3), a0 === 0 ? mixHex(IRON, S, 0.4) : IRON, { tex: 'metal', tile: 0.7, uvm: true, grad: 0.05 });
    if (a0 === 0) { const zc = R * ZS; K.add(rbox(0.2, 0.34, 0.03, 0.01, 1), IRON, { tex: 'metal', tile: 0.7, at: [0, floorY + 0.52, zc + T0 / 2 + 0.05] }); K.add(new T.ConeGeometry(0.05, 0.08, 4), IRON_D, { at: [0, floorY + 0.52, zc + T0 / 2 + 0.1], rot: [PI / 2, 0, 0] }); }
  }
  // the side brace plates seen in the turnaround: a riveted triangle each side
  for (const sx of (isSpeed ? [] : [-1, 1])) {
    const sh = new T.Shape(); sh.moveTo(0.4, 0); sh.lineTo(-0.62, 0); sh.lineTo(-0.62, back - floorY - 0.05); sh.closePath();
    const g = new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 });
    g.rotateY(-PI / 2);
    K.add(g, IRON, { tex: 'metal', tile: 0.8, at: [sx * (R + T0 / 2 + 0.002) + (sx > 0 ? 0.05 : 0), floorY + 0.05, 0], grad: 0.04 });
    K.add(pipe([[sx * (R + T0 / 2 + 0.07), floorY + 0.08, 0.36], [sx * (R + T0 / 2 + 0.07), floorY + 0.5, -0.1], [sx * (R + T0 / 2 + 0.07), back - 0.02, -0.6]], 0.03, 0.03, 6, 5), IRON_D, { tex: 'metal', tile: 0.5 });
  }
  // the rail hoop (bent wood) and its end posts
  const rail = [];
  for (let i = 0; i <= 12; i++) { const a = -PI / 2 + i * PI / 12, z = Math.cos(a) * R * ZS; rail.push([Math.sin(a) * R, top(z) + 0.075 + up, z]); }
  const bk = back - drop + up + 0.075, railPts = [[-R, floorY + 0.12, -0.62], [-R, bk, -0.62], [-R, bk, -0.3], ...rail, [R, bk, -0.3], [R, bk, -0.62], [R, floorY + 0.12, -0.62]];
  if (isSpeed) { for (const sx of [-1, 1]) for (const zz of [-0.62, 0.15]) K.add(pipe([[sx * R, floorY + 0.1, zz], [sx * R * 0.98, (floorY + bk) / 2, zz * 1.1], [sx * R, bk - 0.02, zz * 1.05]], 0.04, 0.04, 6, 5), WOOD, { tex: 'wood', tile: 0.8 }); K.add(pipe([[-R, bk - 0.1, -0.62], [0, bk + 0.18, -0.7], [R, bk - 0.1, -0.62]], 0.045, 0.045, 10, 5), WOOD, { tex: 'wood', tile: 0.8 }); }
  K.add(pipe(railPts, 0.058, 0.058, 60, 8), WOOD, { tex: 'wood', tile: 0.8, grad: 0.1 });
  for (const sx of [-1, 1]) K.add(new T.TorusGeometry(0.06, 0.016, 5, 10).rotateY(PI / 2), IRON, { tex: 'metal', tile: 0.4, at: [sx * R, bk, -0.45] });
  // floor: planks with gaps, a kick plate, and the axle beam
  for (let i = -3; i <= 3; i++) {
    const cx = i * 0.28, len = 1.5 - Math.abs(i) * 0.06, cz = 0.02 + (i % 2) * 0.04;
    K.add(rbox(0.265, 0.09, len, 0.025, 1), i % 2 ? WOOD : shadeHex(WOOD, 0.9), { tex: 'wood', tile: 2.65, uoff: -(cx - 0.1325) / 2.65, at: [cx, floorY, cz], noAo: true });
  }
  K.add(rbox(1.9, 0.12, 0.14, 0.04, 1), WOOD_D, { tex: 'wood', tile: 1.6, at: [0, floorY - 0.02, -0.05 - 0.0] });
  K.add(rbox(2.34, 0.14, 0.14, 0.04, 1), WOOD_D, { tex: 'wood', tile: 1.6, at: [0, 0.8, -0.05] });
  // the pole with its iron collars, the yoke and rings
  K.add(pipe([[0, floorY - 0.02, 0.6], [0, 0.95, 1.6], [0, 1.25, 3.0], [0, 1.4, 4.15]], 0.09, 0.07, 14, 8), WOOD, { tex: 'wood', tile: 0.8, grad: 0.05 });
  for (const [z, y, tilt] of [[1.3, 0.92, -0.2], [2.6, 1.18, -0.1], [3.7, 1.34, -0.07]]) K.add(new T.CylinderGeometry(0.108, 0.108, 0.1, 10, 1, true), IRON, { tex: 'metal', tile: 0.5, at: [0, y, z], rot: [PI / 2 + tilt, 0, 0] });
  K.add(rbox(2.0, 0.14, 0.16, 0.04, 1), WOOD_D, { tex: 'wood', tile: 1.6, at: [0, 1.4, 4.15] });
  K.add(new T.TorusGeometry(0.1, 0.028, 6, 14), IRON, { tex: 'metal', tile: 0.5, at: [0, 1.4, 4.28], rot: [PI / 2 * 0.0, 0, 0] });
  for (const sx of [-1, 1]) { K.add(new T.ConeGeometry(0.09, 0.2, 6), BRASS, { at: [sx * 1.04, 1.4, 4.15], rot: [0, 0, -sx * PI / 2] }); K.add(new T.TorusGeometry(0.08, 0.02, 5, 10), IRON, { at: [sx * 0.5, 1.5, 4.15] }); }
  lean.add(K.build(LM));
  // ---- the wheels
  const wheels = [];
  for (const sx of [-1, 1]) {
    const wg = new T.Group(); wg.position.set(sx * 1.14, 0.8, -0.05);
    const WK = makeSceneKit({ ao: false });
    addWheel(WK, sx, 0.8, isSpeed ? { spokes: 12, ft: 0.045, thin: true, hub: BRASS, trim: S } : isCombat ? { spokes: 10, ft: 0.1, heavy: true, blade: true, hub: IRON_D, trim: S } : { spokes: 10, ft: 0.075, hub: mixHex(IRON, S, 0.5), trim: S });
    wg.add(WK.build(LM)); lean.add(wg); wheels.push(wg);
  }
  lean.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return wheels;
}
