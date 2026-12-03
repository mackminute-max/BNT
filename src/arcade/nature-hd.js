// HD trees, rocks and ground plants (Mack 2026-12-03, detail upgrade): several shapes per
// biome instead of one cone or one blob. Every plant is a handful of smooth, vertex-tinted
// forms built with the scenery kit, so a whole forest still merges into a few meshes.
import * as T from 'three';
import {makeSceneKit,rbox,spin,pipe,shadeHex,mixHex} from './scenery-hd.js';

const PI = Math.PI;
// A few built variants per kind, handed out as clones that share geometry: a forest or a long
// fence costs a handful of builds, not hundreds.
const VARIANTS = new Map();
export function variant(key, max, make) {
  let a = VARIANTS.get(key); if (!a) VARIANTS.set(key, a = []);
  if (a.length < max) { const g = make(); if (g) a.push(g); return g ? g.clone() : null; }
  return a[Math.floor(Math.random() * a.length)].clone();
}
let LMref = null;
export const setNatureLM = (lm) => { LMref = lm; };
const rngOf = (rnd) => ({ r: rnd, u: (a, b) => a + (b - a) * rnd(), p: (arr) => arr[Math.floor(rnd() * arr.length) % arr.length] });

// a lumpy sphere: an icosphere pushed in and out by a hash so the silhouette is leafy, not round
const hash = (x, y, z, s) => { const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s) * 43758.5453; return n - Math.floor(n); };
const lump = (rad, seed, amt = 0.28, detail = 1) => {
  const g = new T.IcosahedronGeometry(rad, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (hash(Math.round(x * 3), Math.round(y * 3), Math.round(z * 3), seed) - 0.5) * amt; p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
};
// foliage colour: lighter on top and on the outer face, with a little hue drift
const leafPaint = (base, lift = 0.35) => (c, x, y, z, t) => { c.lerp(new T.Color(mixHex(base, '#f4f0a0', 0.5)), Math.max(0, t - 0.4) * lift); };
const BARK = '#5a4028';
const trunk = (K, h, r0, r1, bend, col = BARK) => {
  const pts = [[0, -0.2, 0], [bend * 0.3, h * 0.35, 0], [bend, h * 0.7, bend * 0.3], [bend * 1.2, h, bend * 0.2]];
  K.add(pipe(pts, r0, r1, 5, 7), col, { tex: 'wood', tile: 1.6, grad: 0.1 });
  K.add(spin([[0.001, 0], [r0 * 2.0, 0], [r0 * 1.4, 0.4], [r0 * 1.05, 0.9], [0.001, 0.9]], 8), shadeHex(col, 0.9), { tex: 'wood', tile: 1.6, at: [0, -0.1, 0] });
};
const tier = (K, rad, h, y, col, seed, snow) => {
  K.add(new T.ConeGeometry(rad, h, 9, 1), col, { tex: 'plain', at: [0, y + h / 2, 0], rot: [0, hash(seed, y, 1, 3) * 3, 0], paint: leafPaint(col, 0.2), grad: 0.18 });
  K.add(new T.CylinderGeometry(rad * 0.98, rad * 0.9, 0.18, 9), shadeHex(col, 0.7), { tex: 'plain', at: [0, y + 0.05, 0], noAo: true });
  if (snow) K.add(new T.ConeGeometry(rad * 0.72, h * 0.62, 9, 1), '#f2f6f8', { at: [0, y + h * 0.56, 0], noAo: true, grad: 0.05 });
};

const TREES = {
  pine(K, leafs, R, snow = false) {
    const h = R.u(11, 17), n = 5 + Math.floor(R.u(0, 2)), col = R.p(leafs);
    trunk(K, h * 0.35, 0.55, 0.4, R.u(-0.2, 0.2));
    for (let i = 0; i < n; i++) { const t = i / (n - 1), rad = (3.6 - t * 2.6) * R.u(0.9, 1.1), th = 3.4 - t * 1.4; tier(K, rad, th, 2.4 + t * (h - 4.4), mixHex(col, '#6a8a50', t * 0.18), i + h, snow); }
    K.add(new T.ConeGeometry(0.4, 1.8, 6), shadeHex(col, 1.05), { at: [0, h + 0.5, 0] });
  },
  cypress(K, leafs, R) {
    const h = R.u(11, 19), col = R.p(leafs);
    trunk(K, 2.0, 0.4, 0.3, 0);
    K.add(new T.SphereGeometry(1, 10, 8).scale(R.u(1.5, 2.1), h * 0.55, R.u(1.5, 2.1)), col, { at: [0, h * 0.55 + 1.2, 0], paint: leafPaint(col, 0.25), grad: 0.15 });
    for (let i = 0; i < 4; i++) K.add(lump(1.0, i, 0.4, 1), shadeHex(col, 0.9 + i * 0.04), { at: [R.u(-0.6, 0.6), 2.6 + i * h * 0.2, R.u(-0.6, 0.6)], scale: [1.1, 1.8, 1.1] });
  },
  oak(K, leafs, R) {
    const h = R.u(4.0, 5.4), col = R.p(leafs), cr = R.u(3.6, 5.0);
    trunk(K, h, 0.85, 0.5, R.u(-0.5, 0.5));
    for (const a of [0.6, 3.6]) K.add(pipe([[0, h * 0.7, 0], [Math.sin(a) * 1.6, h * 0.95, Math.cos(a) * 1.6], [Math.sin(a) * 2.8, h * 1.15, Math.cos(a) * 2.8]], 0.3, 0.12, 2, 5), BARK, { tex: 'wood', tile: 1.4 });
    const blobs = [[0, h + 1.8, 0, 1], [cr * 0.55, h + 0.8, 0.5, 0.78], [-cr * 0.5, h + 1.0, -0.5, 0.82], [0.2, h + 0.8, -cr * 0.5, 0.8]];
    blobs.forEach(([x, y, z, k], i) => K.add(lump(cr * 0.62 * k, i + h, 0.34), i % 2 ? shadeHex(col, 0.9) : col, { at: [x, y, z], scale: [1, 0.85, 1], paint: leafPaint(col, 0.4), grad: 0.2 }));
    if (R.r() < 0.35) for (let i = 0; i < 6; i++) K.add(new T.SphereGeometry(0.17, 6, 5), '#d83a2a', { at: [R.u(-cr, cr) * 0.7, h + R.u(0.2, 1.8), R.u(-cr, cr) * 0.7], noAo: true });
  },
  olive(K, leafs, R) {
    const col = R.p(leafs), h = R.u(2.6, 3.4);
    K.add(pipe([[0, -0.2, 0], [0.5, h * 0.4, 0.2], [-0.2, h * 0.75, 0], [0.4, h, 0.1]], 0.55, 0.28, 8, 8), '#7a6a52', { tex: 'wood', tile: 1.2 });
    K.add(pipe([[0.2, h * 0.6, 0], [-1.4, h + 0.6, 0.4]], 0.24, 0.1, 4, 6), '#7a6a52', { tex: 'wood' });
    for (let i = 0; i < 5; i++) K.add(lump(R.u(1.4, 2.0), i + 4, 0.4), mixHex(col, '#a8b8a0', 0.25 + i * 0.05), { at: [R.u(-1.7, 1.7), h + R.u(0.6, 1.6), R.u(-1.5, 1.5)], scale: [1.1, 0.7, 1], paint: leafPaint(col, 0.3) });
  },
  palm(K, leafs, R) {
    const h = R.u(9, 13), lean = R.u(-1.4, 1.4), col = R.p(leafs);
    K.add(pipe([[0, -0.2, 0], [lean * 0.3, h * 0.4, 0], [lean * 0.8, h * 0.8, 0.2], [lean, h, 0.3]], 0.5, 0.32, 10, 8), '#8a6a42', { tex: 'wood', tile: 1.4 });
    for (let i = 0; i < 6; i++) K.add(new T.TorusGeometry(0.4 - i * 0.012, 0.06, 4, 8).rotateX(PI / 2), '#6a4a2a', { at: [lean * (i / 6) * 0.8, 0.8 + i * (h - 1.2) / 6, 0.1 * i / 6], noAo: true });
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + R.u(-0.2, 0.2), L = R.u(4.2, 5.4); K.add(pipe([[lean, h, 0.3], [lean + Math.sin(a) * L * 0.5, h + 1.3, 0.3 + Math.cos(a) * L * 0.5], [lean + Math.sin(a) * L, h - 0.6 - L * 0.12, 0.3 + Math.cos(a) * L]], 0.16, 0.04, 3, 3), shadeHex(col, 0.8), { tex: 'plain' }); K.add(new T.ConeGeometry(0.7, L * 0.85, 4).rotateX(PI / 2), col, { at: [lean + Math.sin(a) * L * 0.5, h + 0.5 - L * 0.04, 0.3 + Math.cos(a) * L * 0.5], rot: [0, a, 0.35], scale: [1, 0.22, 1], paint: leafPaint(col, 0.3), noAo: true }); }
    for (let i = 0; i < 3; i++) K.add(new T.SphereGeometry(0.28, 6, 5), '#c8782a', { at: [lean + R.u(-0.5, 0.5), h - 0.6, 0.3 + R.u(-0.5, 0.5)], noAo: true });
  },
  shrub(K, leafs, R) {
    const col = R.p(leafs);
    for (let i = 0; i < 5; i++) K.add(lump(R.u(0.7, 1.3), i + 9, 0.45), shadeHex(col, 0.9 + i * 0.05), { at: [R.u(-1.1, 1.1), R.u(0.4, 0.9), R.u(-1.1, 1.1)], scale: [1, 0.75, 1], paint: leafPaint(col, 0.3) });
    for (let i = 0; i < 5; i++) K.add(pipe([[R.u(-0.4, 0.4), 0, R.u(-0.4, 0.4)], [R.u(-1, 1), 0.8, R.u(-1, 1)], [R.u(-1.4, 1.4), 1.6, R.u(-1.4, 1.4)]], 0.05, 0.02, 3, 4), '#6a5a3a', { tex: 'wood' });
  },
};
TREES.snowpine = (K, leafs, R) => TREES.pine(K, leafs, R, true);

export const HD_TREE_KINDS = Object.keys(TREES);
// hex colour list for the biome's leaves -> a tree group, or null when the kind is unknown
export function makeTreeHD(kind, leafHex, rnd = Math.random) {
  const f = TREES[kind]; if (!f || !LMref) return null;
  return variant('tree:' + kind, 6, () => { const K = makeSceneKit(); f(K, leafHex, rngOf(rnd)); const g = new T.Group(); g.add(K.build(LMref)); return g; });
}

// ground clutter: rocks in several shapes with strata, tufts, heather, drifts, stumps
const rockGeo = (rad, seed, flat = 0.7) => { const g = lump(rad, seed, 0.5, 1); g.scale(1.15, flat, 1); return g; };
const rockPaint = (base) => (c, x, y, z, t) => { const s = Math.floor(y * 2.6) % 2; if (s) c.multiplyScalar(0.93); c.lerp(new T.Color(mixHex(base, '#8a9a50', 0.5)), Math.max(0, t - 0.72) * 0.5); };
export const NATURE_PROPS = {
  rock(K, r, V) { const n = 1 + Math.floor(r() * 3), base = V?.stone || '#8a8478'; for (let i = 0; i < n; i++) K.add(rockGeo(0.55 + r() * 0.9, i, 0.65), mixHex(base, '#6a6660', 0.3 + r() * 0.3), { tex: 'stone', tile: 1.6, at: [(r() - 0.5) * 2.4, 0.25, (r() - 0.5) * 2.4], rot: [r() * 0.4, r() * 6, r() * 0.4], paint: rockPaint(base) }); },
  boulder(K, r, V) { const base = V?.stone || '#7a766c'; K.add(rockGeo(2.2 + r() * 1.4, 3, 0.7), mixHex(base, '#605c54', 0.3), { tex: 'stone', tile: 2.4, at: [0, 0.9, 0], rot: [r() * 0.3, r() * 6, r() * 0.3], paint: rockPaint(base) }); for (let i = 0; i < 3; i++) K.add(rockGeo(0.6 + r() * 0.5, i + 6, 0.7), mixHex(base, '#605c54', 0.5), { tex: 'stone', tile: 1.6, at: [(r() - 0.5) * 6, 0.2, (r() - 0.5) * 6], rot: [0, r() * 6, 0] }); },
  icerock(K, r) { K.add(rockGeo(1.5, 4, 1.2), '#c0dcec', { at: [0, 0.9, 0], rot: [0, r() * 6, 0], paint: (c, x, y, z, t) => c.lerp(new T.Color('#ffffff'), t * 0.5) }); for (let i = 0; i < 3; i++) K.add(new T.ConeGeometry(0.3, 1.4 + r(), 5), '#d8f0fc', { at: [(r() - 0.5) * 2, 0.7, (r() - 0.5) * 2], rot: [r() * 0.5, 0, r() * 0.5], noAo: true }); },
  stump(K, r) { K.add(spin([[0.001, 0], [0.9, 0], [0.62, 0.3], [0.5, 0.8], [0.001, 0.8]], 10), '#6a4a2a', { tex: 'wood', tile: 1.2 }); K.add(new T.CircleGeometry(0.5, 12).rotateX(-PI / 2), '#c8a070', { at: [0, 0.81, 0], noAo: true }); for (let i = 0; i < 3; i++) K.add(new T.TorusGeometry(0.1 + i * 0.12, 0.012, 4, 14).rotateX(PI / 2), '#8a6a40', { at: [0, 0.82, 0], noAo: true }); K.add(new T.SphereGeometry(0.34, 6, 5).scale(1.4, 0.5, 1), '#5f8a3c', { at: [0.5, 0.7, 0.1] }); },
  tuft(K, r, V) { const col = V?.grass || '#a89a5a'; for (let i = 0; i < 9; i++) { const a = r() * 6, d = r() * 0.7; K.add(new T.ConeGeometry(0.1, 0.9 + r() * 0.8, 3), mixHex(col, '#d8d080', r() * 0.5), { at: [Math.sin(a) * d, 0.45, Math.cos(a) * d], rot: [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7], noAo: true }); } },
  dunegrass(K, r) { for (let i = 0; i < 12; i++) { const a = r() * 6, d = r() * 0.6; K.add(pipe([[Math.sin(a) * d, 0, Math.cos(a) * d], [Math.sin(a) * d + (r() - 0.5) * 0.5, 1.1, Math.cos(a) * d], [Math.sin(a) * d + (r() - 0.5) * 1.3, 1.8, Math.cos(a) * d + 0.3]], 0.05, 0.01, 4, 3), mixHex('#b8b060', '#e0d890', r()), { noAo: true }); } },
  heather(K, r) { for (let i = 0; i < 4; i++) K.add(lump(0.55 + r() * 0.4, i + 2, 0.4), ['#7a4a7a', '#8a5a8a', '#6a3a6a', '#7a6a9a'][i], { at: [(r() - 0.5) * 1.6, 0.35, (r() - 0.5) * 1.6], scale: [1, 0.7, 1] }); for (let i = 0; i < 8; i++) K.add(new T.SphereGeometry(0.1, 5, 4), '#d090d0', { at: [(r() - 0.5) * 1.8, 0.7 + r() * 0.2, (r() - 0.5) * 1.8], noAo: true }); },
  drift(K, r) { K.add(new T.SphereGeometry(1, 10, 6).scale(2.6 + r(), 0.5, 1.7), '#f4f7fa', { at: [0, -0.1, 0], grad: 0.05, rot: [0, r() * 6, 0] }); K.add(new T.SphereGeometry(1, 8, 5).scale(1.4, 0.4, 1.0), '#fafcfe', { at: [0.8, 0.1, 0.5], noAo: true }); },
  railZ(K, r, V) { for (let i = 0; i <= 2; i++) K.add(rbox(0.22, 1.5, 0.22, 0.05, 1), '#5a3a22', { tex: 'wood', at: [0, 0.75, -2.5 + i * 2.5] }); for (const y of [0.55, 1.15]) K.add(rbox(0.12, 0.2, 5.3, 0.03, 1), '#7a5232', { tex: 'wood', tile: 1.6, at: [0, y, 0] }); },
  wallZ(K, r, V) { const base = V?.stone || '#9a9488'; for (let i = 0; i < 3; i++) K.add(rbox(1.3, 1.0 + r() * 0.2, 1.8, 0.3, 1), mixHex(base, '#6a665c', r() * 0.4), { tex: 'stone', tile: 1.6, at: [(r() - 0.5) * 0.1, 0.55, -1.8 + i * 1.8], rot: [0, (r() - 0.5) * 0.1, 0] }); K.add(rbox(1.0, 0.25, 5.2, 0.1, 1), mixHex(base, '#5a564c', 0.4), { tex: 'stone', at: [0, 1.15, 0] }); },
  vergePost(K, r, V) {
    const b = V?.banners || ['#8e2a1e', '#d8a040'];
    K.add(spin([[0.001, 0], [0.5, 0], [0.4, 0.5], [0.001, 0.5]], 8), '#8a867a', { tex: 'stone', at: [0, 0, 0] });
    K.add(pipe([[0, 0.3, 0], [0, 3.6, 0], [0, 6.0, 0]], 0.13, 0.07, 4, 6), '#4a2c18', { tex: 'wood' });
    K.add(new T.SphereGeometry(0.17, 8, 6), b[1], { at: [0, 6.1, 0], noAo: true });
    const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(1.7, 0.15); sh.lineTo(1.45, 0.6); sh.lineTo(1.7, 1.05); sh.lineTo(0, 1.2); sh.closePath();
    for (const ry of [0, PI]) K.add(new T.ShapeGeometry(sh), b[0], { tex: 'cloth', at: [0, 4.6, 0], rot: [0, ry + 0.2, 0], noAo: true, grad: 0 });
    K.add(new T.PlaneGeometry(1.5, 0.16), b[1], { at: [0.85, 4.74, 0.02], rot: [0, 0.2, 0], noAo: true }); K.add(new T.PlaneGeometry(1.5, 0.16), b[1], { at: [0.85, 4.74, -0.02], rot: [0, PI + 0.2, 0], noAo: true });
  },
};

export function buildNatureHD(kind, V, rnd = Math.random) {
  const f = NATURE_PROPS[kind]; if (!f || !LMref) return null;
  return variant('nat:' + kind + ':' + (V?.id || ''), 5, () => { const K = makeSceneKit(); f(K, rnd, V); const g = new T.Group(); g.add(K.build(LMref)); return g; });
}
