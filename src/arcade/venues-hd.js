// Detailed Northreach buildings and six shared props (Mack 2026-12-03, detail upgrade
// sample), from the world canon: heavy timber framing, stone foundations, steep roofs,
// fortified halls and practical outbuildings. Built with the scenery toolkit; each piece
// keeps the footprint and facing of the one it replaces (front toward +z, base at y = 0).
import * as T from 'three';
import {makeSceneKit,rbox,spin,pipe,gableRoof,gableEnd,shadeHex,mixHex} from './scenery-hd.js';
import {addWheel} from './chariots-hd.js';

let LMref = null;
export const setSceneryLM = (lm) => { LMref = lm; };
const PI = Math.PI;
const TIMBER = '#4e3020', BOARD = '#8a5a38', STONE = '#8e887c', IRON = '#8a8684', IRON_D = '#3e3a38';

// ---------------------------------------------------------------- parts
function footing(K, w, d, h) {
  K.add(rbox(w, h, d, 0.12, 2), STONE, { tex: 'stone', tile: 2, at: [0, h / 2, 0], grad: 0.12 });
  K.add(rbox(w + 0.3, 0.2, d + 0.3, 0.06, 1), shadeHex(STONE, 1.08), { tex: 'stone', tile: 2, at: [0, h + 0.02, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(0.7, h, 0.7, 0.08, 1), shadeHex(STONE, 1.1), { tex: 'stone', tile: 1.2, at: [sx * (w / 2 - 0.1), h / 2, sz * (d / 2 - 0.1)] });
}
// the timber frame round a boarded wall, y0..y0+h
function frame(K, w, h, d, y0, o = {}) {
  const t = o.t ?? 0.3, col = o.color || TIMBER;
  K.add(rbox(w - 0.2, h, d - 0.2, 0.05, 1), o.infill || BOARD, { tex: 'wood', tile: 2, at: [0, y0 + h / 2, 0], grad: 0.08 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(t, h + 0.1, t, 0.06, 1), col, { tex: 'wood', tile: 1, at: [sx * w / 2, y0 + h / 2, sz * d / 2] });
  for (const sz of [-1, 1]) for (const [y, hh] of [[y0 + 0.15, 0.3], [y0 + h * 0.52, 0.2], [y0 + h - 0.15, 0.3]]) K.add(rbox(w, hh, t * 0.8, 0.05, 1), col, { tex: 'wood', tile: 1.2, at: [0, y, sz * d / 2] });
  for (const sx of [-1, 1]) for (const [y, hh] of [[y0 + 0.15, 0.3], [y0 + h * 0.52, 0.2], [y0 + h - 0.15, 0.3]]) K.add(rbox(t * 0.8, hh, d, 0.05, 1), col, { tex: 'wood', tile: 1.2, at: [sx * w / 2, y, 0] });
  const n = Math.max(1, Math.round(w / 3) - 1);
  for (const sz of [-1, 1]) for (let i = 1; i <= n; i++) K.add(rbox(0.2, h, 0.2, 0.05, 1), col, { tex: 'wood', tile: 1, at: [-w / 2 + w * i / (n + 1), y0 + h / 2, sz * (d / 2 + 0.01)] });
  // corner braces
  const bl = Math.hypot(h * 0.42, 1.1), ba = Math.atan2(1.1, h * 0.42);
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) K.add(rbox(0.16, bl, 0.18, 0.04, 1), col, { tex: 'wood', tile: 1, at: [sx * (w / 2 - 0.65), y0 + h * 0.74 - 0.05, sz * (d / 2 + 0.02)], rot: [0, 0, sx * ba] });
}
function windowAt(K, x, y, z, face, o = {}) {
  const ww = o.w ?? 1.0, wh = o.h ?? 1.2;
  K.add(rbox(ww + 0.3, wh + 0.3, 0.14, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [x, y, z + face * 0.04], rot: [0, face > 0 ? 0 : PI, 0] });
  K.add(new T.PlaneGeometry(ww, wh), '#242a34', { at: [x, y, z + face * 0.13], rot: [0, face > 0 ? 0 : PI, 0], noAo: true });
  K.add(rbox(0.07, wh, 0.08, 0.02, 1), TIMBER, { at: [x, y, z + face * 0.15] }); K.add(rbox(ww, 0.07, 0.08, 0.02, 1), TIMBER, { at: [x, y, z + face * 0.15] });
  K.add(rbox(ww + 0.5, 0.12, 0.34, 0.04, 1), shadeHex(STONE, 1.05), { tex: 'stone', tile: 1, at: [x, y - wh / 2 - 0.2, z + face * 0.14] });
  for (const sx of [-1, 1]) K.add(rbox(ww / 2 - 0.02, wh, 0.07, 0.02, 1), o.shutter || '#5a6a50', { tex: 'wood', tile: 1.2, at: [x + sx * (ww / 2 + 0.2), y, z + face * (0.3)], rot: [0, face * sx * -0.95, 0] });
}
function doorAt(K, x, z, face, w = 1.5, h = 2.4, y0 = 1.2, o = {}) {
  const r = face > 0 ? 0 : PI;
  K.add(rbox(w + 0.5, h + 0.35, 0.22, 0.05, 1), TIMBER, { tex: 'wood', tile: 1, at: [x, y0 + h / 2 + 0.1, z + face * 0.05], rot: [0, r, 0] });
  K.add(rbox(w, h, 0.12, 0.03, 1), o.door || '#6a4428', { tex: 'wood', tile: w * 1.2, uoff: 0, at: [x, y0 + h / 2, z + face * 0.14], rot: [0, r, 0] });
  for (const y of [0.25, 0.75]) K.add(rbox(w * 0.96, 0.13, 0.04, 0.015, 1), IRON, { tex: 'metal', tile: 0.8, at: [x, y0 + h * y, z + face * 0.22], rot: [0, r, 0] });
  K.add(new T.TorusGeometry(0.1, 0.025, 6, 10), IRON_D, { at: [x + (w * 0.32), y0 + h * 0.5, z + face * 0.24] });
  K.add(rbox(w + 1.4, 0.18, 1.1, 0.04, 1), shadeHex(STONE, 1.1), { tex: 'stone', tile: 1.2, at: [x, y0 - 0.2 + 0.1, z + face * 0.6] });
}
function chimney(K, x, z, y0, h) {
  K.add(rbox(1.3, h, 1.3, 0.08, 1), STONE, { tex: 'stone', tile: 1.6, at: [x, y0 + h / 2, z] });
  K.add(rbox(1.7, 0.22, 1.7, 0.05, 1), shadeHex(STONE, 1.1), { tex: 'stone', tile: 1.6, at: [x, y0 + h + 0.11, z] });
  K.add(rbox(0.8, 0.12, 0.8, 0.03, 1), '#22201e', { at: [x, y0 + h + 0.25, z], noAo: true });
}
function torch(K, x, y, z) {
  K.add(rbox(0.1, 0.9, 0.1, 0.02, 1), IRON_D, { tex: 'metal', tile: 0.5, at: [x, y, z] });
  K.add(spin([[0.001, 0], [0.12, 0.05], [0.14, 0.2], [0.001, 0.2]], 8), '#5a3a20', { at: [x, y + 0.45, z] });
  K.add(new T.ConeGeometry(0.11, 0.34, 6), '#ff9a3a', { at: [x, y + 0.77, z], noAo: true, grad: 0.5 });
}
const banner = (K, x, y, z, w, h, col, face = 1, o = {}) => {
  K.add(rbox(w + 0.3, 0.1, 0.1, 0.03, 1), TIMBER, { tex: 'wood', tile: 1, at: [x, y + h + 0.05, z] });
  const seg = 6, g = new T.PlaneGeometry(w, h, seg, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, v = p.getY(i) / h + 0.5; p.setZ(i, Math.sin(u * PI * 2) * 0.05 * (1 - v)); if (v < 0.04 && Math.abs(u - 0.5) < 0.25 + 0.0) p.setY(i, p.getY(i) + h * 0.14 * (1 - Math.abs(u - 0.5) * 3.2)); }
  g.computeVertexNormals();
  K.add(g, col, { tex: 'cloth', tile: 1, at: [x, y + h / 2, z + face * 0.02], rot: [0, face > 0 ? 0 : PI, 0], grad: 0.05, ...o });
  K.add(new T.PlaneGeometry(w * 0.8, 0.08), o.trim || '#d8b050', { at: [x, y + h - 0.12, z + face * 0.06], rot: [0, face > 0 ? 0 : PI, 0], noAo: true });
};

// ---------------------------------------------------------------- buildings
export const HD_ARCH = {
  nr_cottage(K, V, r) {
    const w = 8 + r() * 4, d = 7, h = 4, f = 1.2;
    footing(K, w, d, f); frame(K, w - 0.4, h, d - 0.4, f);
    doorAt(K, -w * 0.2, d / 2 - 0.2, 1, 1.3, 2.3, f, { door: '#6a4428' });
    windowAt(K, w * 0.22, f + 2.0, d / 2 - 0.2, 1, { w: 1.0, h: 1.1, shutter: V.banners?.[1] ? mixHex(V.banners[1], '#5a6a50', 0.5) : '#5a6a50' });
    windowAt(K, -w * 0.4, f + 2.0, d / 2 - 0.2, 1, { w: 0.8, h: 0.9 });
    windowAt(K, 0, f + 2.0, -d / 2 + 0.2, -1, { w: 1.0, h: 1.0 });
    K.shift(0, f + h, 0);
    gableRoof(K, w - 0.4, d - 0.4, 4.2, { kind: 'thatch', color: '#8e7a4a', over: 0.9, thick: 0.4 });
    for (const sx of [-1, 1]) gableEnd(K, d - 0.4 + 0.1, 4.2 * 0.88, sx * (w / 2 - 0.2), sx, BOARD);
    K.shift(0, 0, 0);
    chimney(K, w * 0.3, -1, f + h - 0.5, 5.8);
    K.add(rbox(1.6, 0.9, 0.8, 0.05, 1), '#6a4a2a', { tex: 'wood', tile: 1, at: [w / 2 - 1.2, 0.45 + f, d / 2 + 0.3] });
  },
  nr_hall(K, V, r) {
    const w = 18, d = 9, h = 5, f = 1.4;
    footing(K, w, d, f); frame(K, w - 0.4, h, d - 0.4, f, { t: 0.4 });
    doorAt(K, 0, d / 2 - 0.2, 1, 3.0, 3.4, f, { door: '#5a3a22' });
    for (const x of [-6.5, -3.8, 3.8, 6.5]) windowAt(K, x, f + 3.4, d / 2 - 0.2, 1, { w: 0.8, h: 1.0 });
    for (const x of [-5.2, 5.2]) windowAt(K, x, f + 3.4, -d / 2 + 0.2, -1, { w: 0.8, h: 1.0 });
    for (const x of [-2.4, 2.4]) torch(K, x, f + 2.2, d / 2 + 0.15);
    banner(K, 0, f + h - 1.0 - 2.6, d / 2 + 0.05, 2.2, 2.6, V.banners[0], 1);
    K.shift(0, f + h, 0);
    gableRoof(K, w - 0.4, d - 0.4, 6.4, { kind: 'shingle', color: '#6a5a4c', over: 1.2 });
    for (const sx of [-1, 1]) gableEnd(K, d - 0.4 + 0.1, 6.4 * 0.9, sx * (w / 2 - 0.2), sx, BOARD);
    // crossed carved gable horns and two smoke louvres on the ridge
    for (const sx of [-1, 1]) for (const k of [-1, 1]) K.add(pipe([[sx * (w / 2 + 0.9), 6.2, 0], [sx * (w / 2 + 0.9 + k * 0.5), 7.6, 0], [sx * (w / 2 + 0.9 + k * 1.4), 8.6, 0]], 0.2, 0.07, 8, 6), '#6a4220', { tex: 'wood', tile: 0.8 });
    for (const x of [-4, 4]) { K.add(rbox(1.6, 0.9, 1.1, 0.06, 1), TIMBER, { tex: 'wood', tile: 1, at: [x, 6.4 + 0.4, 0] }); K.add(new T.ConeGeometry(1.1, 0.7, 4).rotateY(PI / 4), '#5a4a3e', { tex: 'shingle', tile: 1, at: [x, 6.4 + 1.15, 0] }); }
    K.shift(0, 0, 0);
  },
  nr_store(K, V, r) {
    const w = 6, d = 6, h = 4, f = 0.8;
    footing(K, w, d, f); frame(K, w - 0.3, h, d - 0.3, f);
    // big double doors with cross braces
    for (const sx of [-1, 1]) { K.add(rbox(1.3, 2.7, 0.12, 0.03, 1), '#6a4428', { tex: 'wood', tile: 1.3, at: [sx * 0.68, f + 1.45, d / 2 - 0.1] }); K.add(rbox(0.14, 3.0, 0.07, 0.02, 1), TIMBER, { at: [sx * 0.68, f + 1.45, d / 2 - 0.02], rot: [0, 0, sx * 0.84] }); for (const y of [0.5, 2.1]) K.add(rbox(1.25, 0.12, 0.05, 0.02, 1), IRON, { tex: 'metal', tile: 0.8, at: [sx * 0.68, f + y, d / 2 - 0.02] }); }
    K.add(rbox(3.2, 0.3, 0.3, 0.05, 1), TIMBER, { tex: 'wood', tile: 1, at: [0, f + 3.0, d / 2 - 0.05] });
    windowAt(K, -2.1, f + 2.6, d / 2 - 0.15, 1, { w: 0.6, h: 0.7 });
    K.shift(0, f + h, 0);
    gableRoof(K, w - 0.3, d - 0.3, 3.2, { kind: 'shingle', color: '#605248', over: 0.9 });
    for (const sx of [-1, 1]) gableEnd(K, d - 0.3 + 0.1, 3.2 * 0.88, sx * (w / 2 - 0.15), sx, BOARD);
    K.shift(0, 0, 0);
    // hoist beam with a pulley and rope under the front gable
    K.add(rbox(0.22, 0.22, 1.6, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [0, f + h + 1.8, d / 2 + 0.55] });
    K.add(new T.TorusGeometry(0.14, 0.03, 6, 10).rotateY(PI / 2), IRON_D, { at: [0, f + h + 1.6, d / 2 + 1.2] });
    K.add(pipe([[0, f + h + 1.5, d / 2 + 1.2], [0.02, f + h - 0.5, d / 2 + 1.2], [0, f + 1.8, d / 2 + 1.2]], 0.025, 0.025, 6, 4), '#c8b080', { tex: 'cloth', tile: 0.3 });
    K.add(new T.SphereGeometry(0.4, 8, 6).scale(1, 0.8, 0.9), '#b89a60', { tex: 'cloth', tile: 0.8, at: [0, f + 1.5, d / 2 + 1.2] });
  },
  nr_tower(K, V, r) {
    // four tapering legs, bracing, platforms, a boarded cabin and a shingle spire
    for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) K.add(rbox(0.6, 14.2, 0.6, 0.08, 1), TIMBER, { tex: 'wood', tile: 1, at: [x * 1.12 * 0.5 + x * 0.5 * 0.0, 7, z], rot: [-z * 0.01, 0, x * 0.012], grad: 0.1 });
    for (const [y0, y1] of [[0.5, 4.5], [4.5, 9.5]]) for (const sz of [-1, 1]) {
      const wx = 4.0 - (y0 / 14) * 0.25, a = Math.atan2(y1 - y0, wx - 0.6), l = Math.hypot(wx - 0.6, y1 - y0);
      for (const s of [-1, 1]) K.add(rbox(0.22, l, 0.2, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [0, (y0 + y1) / 2, sz * 2.02], rot: [0, 0, s * (PI / 2 - a)] });
      K.add(rbox(wx, 0.28, 0.3, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [0, y1, sz * 2.02] });
      K.add(rbox(0.3, 0.28, wx, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [sz * 2.02, y1, 0] });
    }
    K.add(rbox(4.8, 0.3, 4.8, 0.05, 1), '#6a4a2a', { tex: 'wood', tile: 2, at: [0, 9.6, 0] });
    // ladder up the front
    for (const x of [-0.45, 0.45]) K.add(rbox(0.1, 9.3, 0.1, 0.02, 1), '#7a5232', { tex: 'wood', tile: 1, at: [x, 4.9, 2.4], rot: [0.03, 0, 0] });
    for (let i = 0; i < 17; i++) K.add(rbox(1.0, 0.07, 0.07, 0.02, 1), '#7a5232', { at: [0, 0.5 + i * 0.55, 2.4 - i * 0.015] });
    // cabin
    K.add(rbox(5.6, 2.6, 5.6, 0.06, 1), BOARD, { tex: 'wood', tile: 2, at: [0, 11.0, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(0.34, 2.8, 0.34, 0.05, 1), TIMBER, { tex: 'wood', tile: 1, at: [sx * 2.8, 11.0, sz * 2.8] });
    for (const y of [9.8, 12.3]) { K.add(rbox(5.9, 0.26, 0.3, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [0, y, 2.8] }); K.add(rbox(5.9, 0.26, 0.3, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [0, y, -2.8] }); K.add(rbox(0.3, 0.26, 5.9, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [2.8, y, 0] }); K.add(rbox(0.3, 0.26, 5.9, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [-2.8, y, 0] }); }
    for (const [x, z, ry] of [[0, 2.82, 0], [0, -2.82, PI], [2.82, 0, PI / 2], [-2.82, 0, -PI / 2]]) K.add(new T.PlaneGeometry(1.5, 0.5), '#1e222a', { at: [x, 11.2, z], rot: [0, ry, 0], noAo: true });
    K.add(new T.ConeGeometry(4.8, 4.6, 4).rotateY(PI / 4), '#5e4e44', { tex: 'shingle', tile: 1.3, at: [0, 14.6 + 0.0, 0], grad: 0.15 });
    K.add(new T.ConeGeometry(5.3, 1.2, 4).rotateY(PI / 4), '#4a3c34', { tex: 'shingle', tile: 1.3, at: [0, 12.7 + 0.4, 0] });
    K.add(pipe([[0, 16.8, 0], [0, 18.6, 0]], 0.08, 0.05, 2, 6), TIMBER, { tex: 'wood', tile: 0.5 });
    banner(K, 0.8, 16.0, 0.0, 1.5, 2.2, V.banners[0], 1);
    K.add(rbox(1.7, 0.1, 0.1, 0.03, 1), TIMBER, { at: [0.8, 18.1, 0] });
  },
};

// ---------------------------------------------------------------- props
export const HD_PROPS = {
  barrel(K) {
    const prof = [[0.001, 0], [0.4, 0], [0.5, 0.2], [0.56, 0.55], [0.5, 0.9], [0.42, 1.1], [0.001, 1.1]];
    K.add(spin(prof, 16), '#8a5a34', { tex: 'wood', tile: 0.75, uvm: false, grad: 0.15 });
    K.add(new T.CylinderGeometry(0.42, 0.42, 0.04, 16), '#7a5030', { tex: 'wood', tile: 0.9, at: [0, 1.1, 0] });
    for (const [y, rr] of [[0.2, 0.505], [0.4, 0.545], [0.7, 0.545], [0.9, 0.5]]) K.add(new T.TorusGeometry(rr, 0.028, 6, 18).rotateX(PI / 2), IRON, { tex: 'metal', tile: 0.5, at: [0, y, 0] });
  },
  crates(K, r) {
    for (let i = 0; i < 3; i++) {
      const x = i * 1.2 - 1.2, y = i === 2 ? 1.1 : 0, rot = r() * 0.4, W = 1.1;
      const at = (dx, dy, dz) => { const c = Math.cos(rot), s = Math.sin(rot); return [x + dx * c + dz * s, y + dy, -dx * s + dz * c]; };
      K.add(rbox(W, W, W, 0.05, 1), '#a07040', { tex: 'wood', tile: 1.1, at: at(0, W / 2, 0), rot: [0, rot, 0] });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(0.12, W + 0.04, 0.12, 0.03, 1), '#5a3a22', { tex: 'wood', tile: 0.6, at: at(sx * W / 2, W / 2, sz * W / 2), rot: [0, rot, 0] });
      for (const dy of [0.06, W - 0.06]) for (const f of [[0, W / 2], [0, -W / 2]]) K.add(rbox(W, 0.12, 0.09, 0.02, 1), '#5a3a22', { tex: 'wood', tile: 0.8, at: at(f[0], dy, f[1]), rot: [0, rot, 0] });
      K.add(rbox(0.1, 1.35, 0.06, 0.02, 1), '#5a3a22', { tex: 'wood', tile: 0.8, at: at(0, W / 2, W / 2 + 0.02), rot: [0, rot, 0.78] });
      K.add(rbox(0.16, 0.05, 0.05, 0.01, 1), IRON, { tex: 'metal', tile: 0.4, at: at(0.0, W * 0.75, W / 2 + 0.06), rot: [0, rot, 0] });
    }
  },
  cart(K) {
    K.add(rbox(2.0, 0.22, 3.2, 0.05, 1), '#8a5a34', { tex: 'wood', tile: 2, at: [0, 0.86, 0], noAo: false });
    for (const sx of [-1, 1]) { K.add(rbox(0.12, 0.6, 3.2, 0.04, 1), '#7a4e2c', { tex: 'wood', tile: 1.6, at: [sx * 0.97, 1.28, 0] }); K.add(rbox(0.16, 0.12, 3.3, 0.04, 1), '#5a3a22', { tex: 'wood', tile: 1.6, at: [sx * 0.97, 1.62, 0] }); }
    for (const sz of [-1, 1]) K.add(rbox(2.0, 0.55, 0.1, 0.04, 1), '#7a4e2c', { tex: 'wood', tile: 1.6, at: [0, 1.25, sz * 1.55] });
    K.add(rbox(2.5, 0.12, 0.12, 0.03, 1), '#4e3020', { tex: 'wood', tile: 1, at: [0, 0.6, 0.05] });
    K.add(pipe([[0, 0.8, 1.5], [0, 0.7, 3.2], [0, 0.55, 4.6]], 0.07, 0.06, 6, 6), '#6a4428', { tex: 'wood', tile: 0.8 });
    for (const [x, z, s] of [[-0.4, -0.6, 1], [0.5, 0.2, 0.9], [-0.3, 0.9, 0.8]]) K.add(new T.SphereGeometry(0.5 * s, 8, 6).scale(1, 0.7, 0.9), '#c0a870', { tex: 'cloth', tile: 0.8, at: [x, 1.2, z], grad: 0.2 });
    for (const sx of [-1, 1]) { const wk = makeSceneKit({ ao: false }); addWheel(wk, sx, 0.6, { spokes: 8, ft: 0.06, hub: IRON }); const g = wk.build(LMref); g.position.set(sx * 1.2, 0.6, 0); K.__wheels = (K.__wheels || []); K.__wheels.push(g); }
  },
  hay(K, r) {
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const x = i * 1.5 - (n - 1) * 0.75, z = (r() - 0.5) * 0.5;
      K.add(new T.CylinderGeometry(0.8, 0.8, 1.2, 14).rotateZ(PI / 2), '#c2a458', { tex: 'thatch', tile: 1.4, at: [x, 0.8, z], rot: [0, 0, 0] });
      for (const dx of [-0.18, 0.2]) K.add(new T.TorusGeometry(0.805, 0.025, 5, 20).rotateY(PI / 2), '#7a5a30', { tex: 'cloth', tile: 0.4, at: [x + dx * 2.0, 0.8, z] });
      for (const sx of [-1, 1]) K.add(new T.CircleGeometry(0.78, 14).rotateY(sx * PI / 2), '#c8ae62', { tex: 'thatch', tile: 1.2, at: [x + sx * 0.601, 0.8, z] });
    }
  },
  banner(K, r, V) {
    K.add(pipe([[0, 0, 0], [0, 3.4, 0], [0, 6.2, 0]], 0.13, 0.08, 6, 8), '#4a2c18', { tex: 'wood', tile: 0.8 });
    K.add(spin([[0.001, 0], [0.22, 0.06], [0.2, 0.18], [0.001, 0.26]], 8), '#c89a48', { at: [0, 6.18, 0] });
    K.add(new T.ConeGeometry(0.08, 0.3, 6), '#c89a48', { at: [0, 6.6, 0] });
    K.add(rbox(1.9, 0.1, 0.1, 0.03, 1), '#4a2c18', { tex: 'wood', tile: 1, at: [0.8, 5.4, 0] });
    const v = V?.banners || ['#7a1f1f', '#d8b050'];
    banner(K, 0.8, 2.9, 0.05, 1.5, 2.4, v[Math.floor(r() * Math.min(2, v.length))], 1);
    K.add(rbox(0.9, 0.5, 0.9, 0.08, 1), STONE, { tex: 'stone', tile: 1.2, at: [0, 0.25, 0] });
  },
  trough(K) {
    K.add(rbox(2.4, 0.22, 0.9, 0.04, 1), '#6a4a2a', { tex: 'wood', tile: 1.6, at: [0, 0.3, 0] });
    for (const sz of [-1, 1]) K.add(rbox(2.4, 0.5, 0.1, 0.03, 1), '#7a5232', { tex: 'wood', tile: 1.6, at: [0, 0.55, sz * 0.4] });
    for (const sx of [-1, 1]) K.add(rbox(0.1, 0.5, 0.9, 0.03, 1), '#6a4a2a', { tex: 'wood', tile: 1.2, at: [sx * 1.15, 0.55, 0] });
    for (const x of [-0.8, 0.8]) for (const sz of [-1, 1]) K.add(rbox(0.05, 0.54, 0.12, 0.015, 1), IRON, { tex: 'metal', tile: 0.5, at: [x, 0.55, sz * 0.4] });
    K.add(new T.PlaneGeometry(2.2, 0.7).rotateX(-PI / 2), '#6a98b0', { at: [0, 0.74, 0], noAo: true, grad: 0 });
    for (const x of [-0.9, 0.9]) K.add(rbox(0.16, 0.3, 0.9, 0.03, 1), '#4e3020', { tex: 'wood', tile: 1, at: [x, 0.15, 0] });
  },
};

export function buildArchHD(kind, V, rnd = Math.random) {
  const f = HD_ARCH[kind]; if (!f || !LMref) return null;
  const K = makeSceneKit(); f(K, V, rnd); const g = new T.Group(); g.add(K.build(LMref)); return g;
}
export function buildPropHD(kind, V, rnd = Math.random) {
  const f = HD_PROPS[kind]; if (!f || !LMref) return null;
  const K = makeSceneKit(); f(K, rnd, V); const g = new T.Group(); g.add(K.build(LMref));
  if (K.__wheels) K.__wheels.forEach((w) => g.add(w));
  return g;
}
