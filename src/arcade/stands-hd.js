// HD detail for the grandstands and the start gantry (detail leftovers, 2026-12-05): timber columns with caps and
// pennants, a boarded front barrier in the host's colours, stone-clad gantry pillars with cornices and finials.
// Pieces go into a scenery kit in world coordinates; `c.tp(s)` gives the road frame (x, z, nx, nz, tx, tz) and
// `c.PY(s, d)` the road height at a lateral offset.
import {rbox,shadeHex,flag,PI,TIMBER,BOARD,STONE,IRON_D} from './parts-hd.js';
import * as T from 'three';

const yaw = (p) => Math.atan2(p.tx, p.tz); // turns local +z onto the road's direction

export function addStandDetail(K, c) {
  const { tp, PY, s0, s1, o, base, tiers, th, awning, banners } = c;
  const H = tiers * th + 4.6, dCol = o * (base - 0.5), dBar = o * (base - 0.35), col = [banners[0], banners[1] || '#d8b050'];
  for (let s = s0; s <= s1; s += 18) {
    const p = tp(s), x = p.x + p.nx * dCol, z = p.z + p.nz * dCol, y0 = PY(s, dCol), ry = yaw(p);
    K.add(rbox(0.5, H, 0.5, 0.08, 1), TIMBER, { tex: 'wood', tile: 1.2, at: [x, y0 + H / 2, z], rot: [0, ry, 0] });
    K.add(rbox(0.9, 0.3, 0.9, 0.06, 1), shadeHex(TIMBER, 1.2), { tex: 'wood', tile: 1, at: [x, y0 + H + 0.1, z], rot: [0, ry, 0] });
    K.add(rbox(0.8, 0.5, 0.8, 0.06, 1), STONE, { tex: 'stone', tile: 1.2, at: [x, y0 + 0.25, z], rot: [0, ry, 0] });
    // a brace running back from the column to the tier below the awning
    K.add(rbox(0.2, 2.6, 0.2, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [x - o * p.nx * 0.9, y0 + H - 1.4, z - o * p.nz * 0.9], rot: [o * 0.0, ry, 0] });
    flag(K, x, y0 + H - 2.0, z, col[(s / 18 | 0) % 2], 2.0, 0.9);
  }
  // front barrier: boards between posts, painted in the host's two colours
  const step = 4;
  for (let s = s0 + step / 2, i = 0; s < s1; s += step, i++) {
    const p = tp(s), x = p.x + p.nx * dBar, z = p.z + p.nz * dBar, y0 = PY(s, dBar), ry = yaw(p);
    K.add(rbox(0.2, 1.0, step - 0.3, 0.03, 1), col[i % 2], { tex: 'wood', tile: 1.6, at: [x, y0 + 0.62, z], rot: [0, ry, 0] });
    K.add(rbox(0.3, 0.14, step - 0.1, 0.03, 1), TIMBER, { tex: 'wood', tile: 1.6, at: [x, y0 + 1.18, z], rot: [0, ry, 0] });
    const q = tp(s - step / 2), px = q.x + q.nx * dBar, pz = q.z + q.nz * dBar;
    K.add(rbox(0.3, 1.3, 0.3, 0.04, 1), shadeHex(TIMBER, 0.8), { tex: 'wood', tile: 1, at: [px, PY(s - step / 2, dBar) + 0.65, pz], rot: [0, yaw(q), 0] });
  }
}

export function addGantryDetail(K, c) {
  const { tp, PY, at, HALF, banners, stone } = c, p = tp(at), ry = yaw(p), gold = banners[1] || '#d8b050';
  for (const side of [-1, 1]) {
    const d = side * (HALF + 1.8), x = p.x + p.nx * d, z = p.z + p.nz * d, y0 = PY(at, d);
    K.add(rbox(2.8, 1.0, 2.8, 0.12, 1), shadeHex(stone, 0.9), { tex: 'stone', tile: 1.6, at: [x, y0 + 0.5, z], rot: [0, ry, 0] });
    K.add(rbox(1.8, 9.2, 1.8, 0.22, 2), stone, { tex: 'stone', tile: 1.6, at: [x, y0 + 5.6, z], rot: [0, ry, 0] });
    for (const dy of [3.4, 7.8]) K.add(rbox(2.1, 0.32, 2.1, 0.06, 1), shadeHex(stone, 1.12), { tex: 'stone', tile: 1.4, at: [x, y0 + dy, z], rot: [0, ry, 0] });
    K.add(rbox(2.7, 0.7, 2.7, 0.1, 1), shadeHex(stone, 1.1), { tex: 'stone', tile: 1.6, at: [x, y0 + 10.5, z], rot: [0, ry, 0] });
    K.add(new T.ConeGeometry(1.5, 1.6, 4), banners[0], { tex: 'tile', tile: 1.2, at: [x, y0 + 11.65, z], rot: [0, ry + PI / 4, 0] });
    K.add(new T.SphereGeometry(0.22, 8, 6), gold, { at: [x, y0 + 12.6, z] });
    // a torch bracket on the track face
    const tx = x - p.tx * 1.0 * 0, tz = z;
    K.add(rbox(0.12, 0.12, 0.7, 0.02, 1), IRON_D, { tex: 'metal', tile: 0.5, at: [x - side * p.nx * 1.0, y0 + 4.6, z - side * p.nz * 1.0], rot: [0, ry, 0] });
    K.add(new T.ConeGeometry(0.16, 0.5, 6), '#ff9a3a', { tex: 'glow', at: [x - side * p.nx * 1.0, y0 + 5.0, z - side * p.nz * 1.0], noAo: true, grad: 0.5 });
  }
}
