// Detailed cartoon beasts (Mack 2026-12-03, model upgrade): all nine species in three
// coats, sculpted after the turnarounds in refs/beasts. Same skeleton and rig as beasts.js
// (body, four two-part legs, a bending neck with the head on it, a tail and two ears), so
// every beast animation works. Facing +z, feet at y = 0.
//
// Layers as the drivers: the body and neck are tables of cross-sections, and fur, manes and
// tack are lofted from the same tables pushed out, so they sit on the body and never cut
// through it. Each beast is built twice (full and far-away detail); setBeastDetail() picks.
import * as T from 'three';
import {loft,ringsZ,ringsP,sphere,tube,makeAtlas,makeKitHD,hdMaterial} from './paint-hd.js';
import {COATS,PLAN} from './beasts.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shadeHex = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();
const mixHex = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();

// ------------------------------------------------------------------ species
// body: cross-sections tail to chest [z (in h), half width, half height, centre y (in r)];
// shag: fur jaggedness; neck: [t, width, depth, crest] along the neck (in neckR);
// mane, tail, foot as beasts.js; points: dark lower legs; pattern: spots | stripes | rump | belly.
const HORSE_BODY = [[-1.06, 0.3, 0.32, 0.14], [-0.95, 0.66, 0.74, 0.1], [-0.72, 0.95, 0.98, 0.06], [-0.42, 0.98, 0.98, 0.0], [-0.05, 1.0, 1.0, -0.04], [0.32, 0.98, 1.04, 0.0], [0.62, 0.88, 1.06, 0.07], [0.88, 0.7, 0.94, 0.02], [1.04, 0.36, 0.6, -0.06]];
const DEER_BODY = [[-1.06, 0.3, 0.34, 0.16], [-0.94, 0.66, 0.76, 0.12], [-0.7, 0.9, 0.96, 0.06], [-0.38, 0.88, 0.9, -0.02], [0.0, 0.92, 0.94, -0.04], [0.34, 0.96, 1.02, 0.0], [0.64, 0.9, 1.04, 0.06], [0.9, 0.7, 0.92, 0.02], [1.05, 0.34, 0.56, -0.06]];
const HUMP_BODY = [[-1.06, 0.34, 0.36, 0.0], [-0.94, 0.72, 0.76, -0.02], [-0.66, 0.9, 0.9, -0.04], [-0.3, 0.94, 0.96, 0.0], [0.05, 1.0, 1.06, 0.08], [0.4, 1.02, 1.14, 0.16], [0.7, 0.94, 1.1, 0.16], [0.92, 0.74, 0.9, 0.06], [1.05, 0.4, 0.56, -0.04]];
const WOLF_BODY = [[-1.04, 0.3, 0.32, 0.18], [-0.92, 0.62, 0.66, 0.16], [-0.68, 0.78, 0.76, 0.14], [-0.36, 0.76, 0.72, 0.12], [0.0, 0.86, 0.9, 0.04], [0.34, 0.98, 1.04, -0.02], [0.66, 0.94, 1.06, 0.02], [0.9, 0.72, 0.9, 0.0], [1.05, 0.36, 0.56, -0.06]];
const LOW_BODY = [[-1.08, 0.36, 0.34, 0.06], [-0.94, 0.7, 0.68, 0.04], [-0.64, 0.92, 0.88, 0.0], [-0.3, 0.96, 0.94, -0.04], [0.06, 0.98, 0.98, -0.04], [0.42, 0.96, 0.98, 0.0], [0.72, 0.86, 0.92, 0.04], [0.94, 0.66, 0.76, 0.0], [1.06, 0.34, 0.48, -0.04]];
const RAM_BODY = [[-1.06, 0.34, 0.36, 0.1], [-0.94, 0.72, 0.78, 0.08], [-0.66, 0.96, 0.98, 0.04], [-0.3, 1.0, 1.0, 0.0], [0.06, 1.0, 1.02, 0.0], [0.42, 0.98, 1.02, 0.02], [0.72, 0.86, 0.96, 0.04], [0.94, 0.66, 0.8, 0.0], [1.06, 0.34, 0.5, -0.04]];
const HD = {
  B01: { body: HORSE_BODY, shag: 0, neck: [[-0.25, 1.9, 2.1, 0], [0, 1.75, 2.0, 0.1], [0.3, 1.25, 1.6, 0.22], [0.6, 1.0, 1.3, 0.28], [0.85, 0.9, 1.15, 0.2], [1.05, 0.82, 1.0, 0.05]], points: 'feather', ears: 'horse' },
  B02: { body: DEER_BODY, shag: 0.02, neck: [[-0.25, 1.9, 2.1, 0], [0, 1.7, 2.0, 0.05], [0.35, 1.3, 1.6, 0.1], [0.7, 1.05, 1.25, 0.1], [1.05, 0.85, 1.0, 0.05]], pattern: 'rump', points: 'dark', ears: 'big' },
  B03: { body: HUMP_BODY, shag: 0.08, neck: [[-0.4, 2.0, 2.0, 0], [0, 1.8, 1.9, 0.1], [0.6, 1.4, 1.5, 0.1], [1.1, 1.1, 1.2, 0]], points: 'dark', ears: 'small' },
  B04: { body: DEER_BODY, shag: 0, neck: [[-0.25, 1.9, 2.1, 0], [0, 1.7, 1.9, 0.05], [0.4, 1.2, 1.4, 0.08], [0.75, 1.0, 1.15, 0.06], [1.05, 0.9, 1.0, 0.03]], pattern: 'spots', ears: 'big' },
  B05: { body: RAM_BODY, shag: 0.1, neck: [[-0.3, 1.9, 2.0, 0], [0, 1.7, 1.9, 0.05], [0.5, 1.3, 1.4, 0.05], [1.05, 1.0, 1.05, 0]], points: 'light', ears: 'side' },
  B06: { body: HUMP_BODY, shag: 0.12, neck: [[-0.4, 2.1, 2.1, 0], [0, 1.9, 2.0, 0.12], [0.6, 1.5, 1.6, 0.14], [1.1, 1.15, 1.2, 0]], points: 'dark', ears: 'side' },
  B07: { body: WOLF_BODY, shag: 0.07, neck: [[-0.3, 1.9, 2.0, 0], [0, 1.75, 1.9, 0.05], [0.5, 1.35, 1.45, 0.08], [1.05, 1.05, 1.1, 0.02]], pattern: 'belly', points: 'light', ears: 'wolf' },
  B08: { body: LOW_BODY, shag: 0, neck: [[-0.25, 1.9, 2.0, 0], [0, 1.6, 1.7, 0.02], [0.4, 1.2, 1.3, 0.04], [0.8, 1.0, 1.05, 0.02], [1.05, 0.95, 1.0, 0]], pattern: 'belly', scales: true, ears: 'none' },
  B09: { body: DEER_BODY, shag: 0, neck: [[-0.25, 1.9, 2.1, 0], [0, 1.7, 2.0, 0.06], [0.35, 1.25, 1.5, 0.1], [0.7, 1.0, 1.2, 0.1], [1.05, 0.88, 1.0, 0.04]], pattern: 'stripes', points: 'dark', ears: 'big' },
};

// ------------------------------------------------------------------ the atlas
const atlasCache = new Map();
function beastAtlas(sp, C, P, S) {
  const key = sp + C.name + P + S;
  if (atlasCache.has(key)) return atlasCache.get(key);
  const rnd = (i, s) => ((Math.sin(i * 12.9898 + s) * 43758.5453) % 1 + 1) % 1;
  const marks = (g, w, h, n, seed, alpha, col = '60,20,0') => {
    g.fillStyle = `rgba(${col},${alpha})`;
    for (let i = 0; i < n; i++) {
      const x = rnd(i, seed) * w, y = rnd(i, seed + 7) * h, L = h * (0.1 + 0.1 * rnd(i, seed + 3)), W2 = w * 0.03;
      g.beginPath(); g.moveTo(x - W2, y + L * 0.3); g.quadraticCurveTo(x - W2 * 0.3, y - L * 0.2, x + W2 * 0.4, y - L * 0.6); g.quadraticCurveTo(x + W2 * 0.2, y, x + W2, y + L * 0.3); g.closePath(); g.fill();
    }
  };
  const A = makeAtlas(512, [
    ['body', (g, w, h) => { marks(g, w, h, 46, 1.3, 0.2); }],
    ['leg', (g, w, h) => { marks(g, w, h, 18, 4.1, 0.18); }],
    ['neck', (g, w, h) => { marks(g, w, h, 24, 7.7, 0.16); }],
    ['fur', (g, w, h) => { g.strokeStyle = 'rgba(40,20,0,0.3)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 120; i++) { const x = rnd(i, 2.2) * w, y = rnd(i, 5.5) * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 12); g.stroke(); } }],
    ['scales', (g, w, h) => { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; for (let y = 0; y < h + 14; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < w + 14; x += 14) { g.beginPath(); g.arc(x, y, 8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); } }],
    ['blanket', (g, w, h) => { g.fillStyle = P; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); for (const [x0, x1] of [[0, 0.09], [0.91, 1]]) { g.fillStyle = S; g.fillRect(x0 * w, 0, (x1 - x0) * w, h); g.fillStyle = shadeHex(S, 0.65); for (let y = 0; y < h; y += 10) g.fillRect(x0 < 0.5 ? 0 : w * 0.96, y, w * 0.04, 6); } g.strokeStyle = shadeHex(S, 0.7); g.lineWidth = 3; g.strokeRect(w * 0.13, h * 0.06, w * 0.74, h * 0.88); }],
    ['bridle', (g, w, h) => { g.fillStyle = '#3a2214'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8a048'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2, (i + 0.5) / 6 * h, w * 0.07, 0, 7); g.fill(); } }],
    ['horn', (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(60,40,20,0.35)'; for (let y = 0; y < h; y += 12) g.fillRect(0, y, w, 4); }],
  ]);
  atlasCache.set(key, A);
  return A;
}

// ------------------------------------------------------------------ the builder
function buildBeast(sp, C, P, S, LM, q) {
  const p = PLAN[sp], X = HD[sp], lo = q < 1, SG = (n) => Math.max(6, Math.round(n * (lo ? 0.55 : 1))), SUB = lo ? 1 : 2;
  const { len, r, w, legL, legT } = p, h = len / 2;
  const atlas = beastAtlas(sp, C, P, S), MAT = hdMaterial(LM, atlas);
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const K = makeKitHD(atlas), KN = makeKitHD(atlas), KT = makeKitHD(atlas);
  const coat = C.c, dark = C.d, light = C.l;
  const shag = X.shag, jag = (n) => (th, t) => 1 + shag * Math.abs(Math.sin(th * n + t * 9)) * (lo ? 0.5 : 1);
  const coatCell = X.scales ? 'scales' : shag > 0.05 ? 'fur' : 'body';
  // the coat's pattern, painted by position
  const pat = (c, x, y, z, t, nx, ny) => {
    if (X.pattern === 'belly' && ny < -0.35) c.lerp(new T.Color(light), clamp((-ny - 0.35) * 3, 0, 1));
    if (X.pattern === 'rump' && z < -h * 0.68) c.lerp(new T.Color(light), clamp((-h * 0.68 - z) / 0.12, 0, 1));
    if (X.pattern === 'spots' && ny > -0.2) { const n = Math.sin(x * 23 + z * 7.3) * Math.sin(z * 19 - y * 5.1); if (n > 0.6) c.lerp(new T.Color(light), 0.9); }
    if (X.pattern === 'stripes' && ny > -0.5 && Math.abs(Math.sin(z * 8 + y * 2.4)) < 0.16 && z < h * 0.4) c.lerp(new T.Color(light), 0.85);
    if ((X.pattern === 'stripes' || X.pattern === 'spots') && ny < -0.55) c.lerp(new T.Color(light), 0.8);
  };

  // ---------------------------------------------------------------- body
  const BR = X.body.map(([z, a, b, y]) => [z * h, a * r * w, b * r, y * r, { sq: 2.15 }]);
  // the body's surface (for things that lie on it): half width/height and centre at z
  const bAt = (z) => { const zz = z / h; let i = 0; while (i < X.body.length - 2 && X.body[i + 1][0] < zz) i++; const t = clamp((zz - X.body[i][0]) / (X.body[i + 1][0] - X.body[i][0]), 0, 1); const R0 = X.body[i], R1 = X.body[i + 1]; return { a: lerp(R0[1], R1[1], t) * r * w, b: lerp(R0[2], R1[2], t) * r, y: lerp(R0[3], R1[3], t) * r }; };
  K.add(loft(ringsZ(BR), { seg: SG(26), up: [0, 1, 0], dome: 0.55, sub: SUB, bump: shag ? jag(11) : null }), coat, { cell: coatCell, grad: 0.2, paint: pat });
  for (const sx of [-1, 1]) {
    K.add(sphere(r * 0.42, r * 0.72, r * 0.5, SG(12), SG(8)), coat, { at: [sx * r * 0.6 * w, bAt(h * 0.55).y + r * 0.0, h * 0.55], rot: [-0.35, 0, 0], grad: 0.2, paint: pat });
    K.add(sphere(r * 0.46, r * 0.76, r * 0.6, SG(12), SG(8)), coat, { at: [sx * r * 0.58 * w, bAt(-h * 0.6).y, -h * 0.6], rot: [0.25, 0, 0], grad: 0.2, paint: pat });
  }
  // fleece: the ram's whole coat in thick curls; shaggy humps for the boar and the Grun'Jho
  if (p.fleece && !lo) for (let i = 0; i < 18; i++) { const z = lerp(-h * 0.8, h * 0.7, (i % 6) / 5), s = bAt(z), a = lerp(-0.9, 0.9, Math.floor(i / 6) / 2) + Math.PI / 2; K.add(sphere(r * 0.3, r * 0.26, r * 0.3, 8, 6), mixHex(coat, light, 0.2), { at: [Math.cos(a) * s.a * 0.95, s.y + Math.sin(a) * s.b * 0.95, z] }); }
  if (p.mane === 'hump') K.add(loft(ringsZ([[-h * 0.15, r * 0.9 * w, r * 0.5, r * 0.5], [h * 0.3, r * 1.12 * w, r * 0.85, r * 0.55], [h * 0.75, r * 1.16 * w, r * 0.95, r * 0.45], [h * 0.95, r * 0.95 * w, r * 0.8, r * 0.3], [h * 1.04, r * 0.6 * w, r * 0.5, r * 0.3]].map(([z, a, b, y]) => [z, a, b, y])), { seg: SG(20), up: [0, 1, 0], sub: SUB, dome: 0.4, bump: jag(9) }), mixHex(coat, light, 0.55), { cell: 'fur', grad: 0.3 });
  if (p.mane === 'crest') for (let i = 0; i < (lo ? 6 : 12); i++) { const z = lerp(h * 0.85, -h * 0.7, i / (lo ? 5 : 11)), s = bAt(z); K.add(new T.ConeGeometry(0.07, 0.26 - Math.abs(i / 11 - 0.25) * 0.15, 5), dark, { at: [0, s.y + s.b + 0.06, z], rot: [-0.45, 0, 0], grad: 0.3 }); }
  if (p.mane === 'spines') for (let i = 0; i < (lo ? 6 : 11); i++) { const z = lerp(h * 0.85, -h * 0.85, i / (lo ? 5 : 10)), s = bAt(z); K.add(new T.ConeGeometry(0.06, 0.24 - i * 0.008, 4), dark, { at: [0, s.y + s.b + 0.05, z], rot: [-0.55, 0, 0] }); }
  if (p.mane === 'wolfruff') K.add(loft(ringsZ([[h * 0.3, r * 1.0 * w, r * 1.05, r * 0.04], [h * 0.65, r * 1.02 * w, r * 1.12, r * 0.06], [h * 0.95, r * 0.8 * w, r * 0.98, 0]]), { seg: SG(22), up: [0, 1, 0], sub: SUB, dome: 0.3, bump: jag(13) }), dark, { cell: 'fur', grad: 0.3, paint: (c, x, y) => { if (y < 0) c.lerp(new T.Color(light), 0.8); } });
  // the house blanket over the back, with its trim and fringe
  const blanketR = X.body.slice(2, 7).map(([z, a, b, y]) => [z * h * 0.92, a * r * w * (1 + shag) + 0.035, b * r * (1 + shag) + 0.03, y * r, { sq: 2.15 }]);
  K.add(loft(ringsZ(blanketR), { seg: SG(16), up: [0, 1, 0], arc: [-0.12, Math.PI + 0.12], sub: SUB }), '#ffffff', { cell: 'blanket', grad: 0.15 });

  // ---------------------------------------------------------------- neck
  const nb = V(0, r * 0.25, h * 0.72), nr = p.neckR;
  const neckTop = nb.clone().add(V(0, Math.cos(p.neckA) * p.neckL, Math.sin(p.neckA) * p.neckL));
  const arch = sp === 'B01' ? 1 : 0.4;
  const NP = (t) => nb.clone().lerp(neckTop, t).add(V(0, Math.sin(clamp(t, 0, 1) * Math.PI) * 0.06 * arch, -Math.sin(clamp(t, 0, 1) * Math.PI) * 0.04 * arch));
  const NR = X.neck.map(([t, a, b, o]) => ({ t, a: nr * a * 0.62 * w, b: nr * b * 0.66, o: o * nr }));
  const nAt = (t) => { let i = 0; while (i < NR.length - 2 && NR[i + 1].t < t) i++; const k = clamp((t - NR[i].t) / (NR[i + 1].t - NR[i].t), 0, 1); return { a: lerp(NR[i].a, NR[i + 1].a, k), b: lerp(NR[i].b, NR[i + 1].b, k), o: lerp(NR[i].o, NR[i + 1].o, k) }; };
  const neckPaint = (c, x, y, z, t, nx, ny, nz) => { if ((X.pattern === 'belly' || X.pattern === 'stripes' || p.mane === 'ruff') && nz > 0.4 && ny < 0.3) c.lerp(new T.Color(light), 0.8); };
  KN.add(loft(NR.map(({ t, a, b, o }) => { const q2 = NP(t); return { x: q2.x, y: q2.y, z: q2.z, a, b, oy: o }; }), { seg: SG(18), dome: 0.4, sub: SUB, bump: shag ? jag(9) : null }), coat, { cell: shag > 0.05 ? 'fur' : X.scales ? 'scales' : 'neck', grad: 0.2, paint: neckPaint });
  // a point on the neck's surface: t along it, phi round it (PI/2 = the crest), m off the skin
  const neckFrame = (t) => { const c = NP(t), tg = NP(Math.min(1.1, t + 0.02)).sub(NP(Math.max(-0.3, t - 0.02))).normalize(); const side = V(1, 0, 0).addScaledVector(tg, -tg.x).normalize(); const up = new T.Vector3().crossVectors(tg, side).normalize(); if (up.y < 0) up.negate(); return { c, side, up }; };
  const onNeck = (t, phi, m, sx = 1) => { const { c, side, up } = neckFrame(t), s = nAt(t); return c.clone().addScaledVector(side, sx * Math.cos(phi) * (s.a + m)).addScaledVector(up, Math.sin(phi) * (s.b + m) + s.o); };
  // manes lie on the neck's surface (so they never cut through it) and hang from the crest
  if (p.mane === 'hair') {
    const ridge = []; for (let i = 0; i <= 8; i++) { const t = -0.05 + i / 8 * 1.12, q2 = onNeck(t, Math.PI / 2, 0.02); ridge.push([q2.x, q2.y, q2.z, 0.1, 0.07]); }
    KN.add(loft(ringsP(ridge), { seg: SG(10), sub: SUB, dome: 0.6 }), dark, { grad: 0.3 });
    const N = lo ? 8 : 15;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      for (const sx of [-1, 1]) {
        const Ln = 0.25 + 0.12 * Math.sin(i * 1.7 + sx) + (t < 0.5 ? 0.12 : 0);
        const pts = [onNeck(t, Math.PI / 2 - 0.1, 0.03, sx), onNeck(t, Math.PI * 0.32, 0.06, sx), onNeck(t, Math.PI * 0.12, 0.08, sx), onNeck(t, -0.05, 0.1, sx)];
        const end = pts[3].clone().add(V(sx * 0.02, -Ln, 0.02));
        KN.add(tube([...pts, end].map((v) => v.toArray()), 0.07 + 0.012 * (i % 3), 0.008, 6, lo ? 5 : 9), shadeHex(dark, 0.9 + 0.2 * ((i + (sx > 0 ? 1 : 0)) % 2)), { grad: 0.35 });
      }
    }
  }
  if (p.mane === 'short' || (!p.mane && sp === 'B04')) { const ridge = []; for (let i = 0; i <= 8; i++) { const t = -0.05 + i / 8 * 1.1, q2 = onNeck(t, Math.PI / 2, 0.025); ridge.push([q2.x, q2.y, q2.z, 0.045, 0.06]); } KN.add(loft(ringsP(ridge), { seg: SG(8), sub: SUB, dome: 0.6, bump: (th) => 1 + 0.2 * Math.abs(Math.sin(th * 4)) }), sp === 'B04' ? coat : dark, { grad: 0.3 }); }
  if (p.mane === 'ruff') KN.add(loft([0, 0.25, 0.5, 0.72].map((t) => { const q2 = NP(t), s = nAt(t); return { x: q2.x, y: q2.y, z: q2.z, a: s.a * 1.22, b: s.b * 1.22, oy: s.o - s.b * 0.08 }; }), { seg: SG(18), sub: SUB, dome: 0.3, bump: (th, t) => 1 + 0.14 * Math.abs(Math.sin(th * 7 + t * 5)) }), light, { cell: 'fur', grad: 0.3 });
  if (p.mane === 'spines') for (let i = 0; i < (lo ? 3 : 6); i++) { const t = (i + 0.5) / 6, q2 = onNeck(t, Math.PI / 2, 0.0); KN.add(new T.ConeGeometry(0.05, 0.2, 4), dark, { at: q2.toArray(), rot: [p.neckA - 0.7, 0, 0] }); }

  // ---------------------------------------------------------------- tail
  const tz = X.body[0][0] * h, tb = bAt(tz + 0.08);
  const tailAt = [0, tb.y + tb.b * 0.7, tz + 0.06];
  if (p.tail === 'hair') {
    KT.add(tube([[0, 0, 0], [0, -0.02, -0.14], [0, -0.16, -0.24]], 0.1, 0.08, SG(10)), dark, { grad: 0.3 });
    for (let i = 0; i < (lo ? 5 : 9); i++) { const a = (i / 9) * Math.PI * 2, rx = Math.cos(a) * 0.06, rz = Math.sin(a) * 0.04, Lt = 1.0 + 0.18 * Math.sin(i * 2.3); KT.add(tube([[rx, -0.08, -0.2 + rz], [rx * 2, -0.35, -0.34 + rz], [rx * 2.6, -0.75, -0.36 + rz * 1.5], [rx * 2.2 + 0.03 * Math.sin(i), -Lt, -0.28 + rz]], 0.075, 0.012, 6, lo ? 5 : 9), shadeHex(dark, 0.9 + 0.2 * (i % 2)), { grad: 0.35 }); }
  }
  if (p.tail === 'stub') KT.add(loft(ringsP([[0, 0, 0, 0.08, 0.06], [0, 0.04, -0.12, 0.1, 0.08], [0, -0.02, -0.2, 0.06, 0.05]]), { seg: SG(10), sub: SUB, dome: 0.6 }), X.pattern === 'rump' || p.socks ? light : coat, { grad: 0.2, paint: (c, x, y, z, t, nx, ny) => { if (ny < 0) c.set(light); } });
  if (p.tail === 'thin' || p.tail === 'tuft') { const L2 = p.tail === 'tuft' ? 0.62 : 0.42; KT.add(tube([[0, 0, 0], [0, -0.1, -0.12], [0, -L2 * 0.6, -0.16], [0, -L2, -0.14]], 0.04, 0.025, SG(8), lo ? 5 : 8), coat, { grad: 0.2 }); KT.add(loft(ringsP([[0, -L2 + 0.04, -0.14, 0.05, 0.05], [0, -L2 - 0.08, -0.14, 0.08, 0.07], [0, -L2 - 0.2, -0.12, 0.03, 0.03]]), { seg: SG(10), sub: SUB, dome: 0.6, bump: (th) => 1 + 0.3 * Math.abs(Math.sin(th * 4)) }), dark, { grad: 0.3 }); }
  if (p.tail === 'bushy') KT.add(loft(ringsP([[0, 0, 0, 0.07, 0.07], [0, -0.04, -0.25, 0.14, 0.14], [0, -0.2, -0.55, 0.15, 0.15], [0, -0.42, -0.78, 0.1, 0.1], [0, -0.55, -0.88, 0.03, 0.03]]), { seg: SG(14), sub: SUB, dome: 0.6, bump: (th, t) => 1 + 0.18 * Math.abs(Math.sin(th * 6 + t * 12)) }), coat, { cell: 'fur', grad: 0.3, paint: (c, x, y, z) => { if (z < -0.75) c.set(dark); else if (y < -0.12) c.lerp(new T.Color(light), 0.6); } });
  if (p.tail === 'reptile') {
    const pts = [[0, 0, 0], [0, -0.15, -0.5], [0, -0.45, -1.1], [0.05, -0.75, -1.7], [0.15, -0.95, -2.2]];
    KT.add(tube(pts, r * 0.62, 0.03, SG(12), lo ? 8 : 14), coat, { cell: 'scales', grad: 0.2, paint: (c, x, y, z, t, nx, ny) => { if (ny < -0.3) c.lerp(new T.Color(light), 0.75); } });
    const cv = new T.CatmullRomCurve3(pts.map((a) => V(...a)));
    for (let i = 0; i < (lo ? 4 : 8); i++) { const t = (i + 0.5) / 8, q2 = cv.getPointAt(t); KT.add(new T.ConeGeometry(0.05 * (1 - t * 0.6), 0.18 * (1 - t * 0.5), 4), dark, { at: [q2.x, q2.y + r * 0.62 * (1 - t) * 0.9 + 0.03, q2.z], rot: [-0.9, 0, 0] }); }
  }

  // ---------------------------------------------------------------- head
  const neck = new T.Group(); neck.position.copy(nb); body.add(neck);
  const head = new T.Group(); head.position.copy(neckTop).sub(nb); head.scale.setScalar(p.hs); neck.add(head);
  const { ears, rings } = buildHead(sp, p, X, C, S, head, atlas, MAT, lo, SG, SUB);

  // ---------------------------------------------------------------- legs
  const legs = [], drop = r * 0.42;
  for (const [sx, front] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) {
    const pivot = new T.Group(); pivot.position.set(sx * r * 0.52 * w, -drop, front ? h * 0.55 : -h * 0.58);
    const L = legL, t = legT, UK = makeKitHD(atlas), LK = makeKitHD(atlas), knee = -L * 0.48, fz = front ? 0.01 : -0.06;
    const upTab = front
      ? [[0.12, 2.3, 2.6, 0.0], [-0.05, 2.1, 2.4, 0.02], [-0.25 * L / 1.2, 1.6, 1.9, 0.03], [-0.45 * L / 1.2, 1.2, 1.4, 0.02], [knee + 0.02, 1.15, 1.3, 0.01]]
      : [[0.12, 2.6, 3.0, -0.05], [-0.08, 2.3, 2.7, -0.07], [-0.3 * L / 1.2, 1.6, 2.1, -0.06], [-0.46 * L / 1.2, 1.15, 1.6, -0.04], [knee + 0.02, 1.1, 1.35, -0.03]];
    const legCol = X.points === 'light' && p.socks ? coat : coat;
    UK.add(loft(upTab.map(([y, a, b, z]) => ({ x: 0, y, z, a: a * t, b: b * t })), { seg: SG(14), up: [0, 0, 1], dome: 0.4, sub: SUB, bump: shag ? jag(8) : null }), legCol, { cell: X.scales ? 'scales' : 'leg', grad: 0.2, paint: pat });
    LK.add(sphere(t * 1.2, t * 1.25, t * 1.3, SG(10), SG(8)), coat, { at: [0, knee, fz + (front ? 0.01 : -0.02)], grad: 0.2 });
    // the lower leg: coat, dark points or light socks from the knee down
    const lowCol = X.points === 'dark' || X.points === 'feather' ? dark : coat;
    const sock = p.socks ? -L * (1 - p.socks) : null;
    const lo2 = [[knee, 1.08, 1.2, fz], [knee - 0.12, 0.85, 0.95, fz], [-L * 0.72, 0.8, 0.9, fz], [-L * 0.86, 1.02, 1.12, fz + 0.01], [-L + 0.12, 0.95, 1.05, fz + 0.03]];
    LK.add(loft(lo2.map(([y, a, b, z]) => ({ x: 0, y, z, a: a * t, b: b * t })), { seg: SG(12), up: [0, 0, 1], dome: 0.3, sub: SUB }), lowCol, { grad: 0.15, paint: (c, x, y) => { if (y > knee - 0.08) c.set(coat); if (sock != null && y < sock) c.set(light); } });
    if (X.points === 'feather') {
      LK.add(loft([{ x: 0, y: -L * 0.62, z: fz, a: t * 0.95, b: t * 1.05 }, { x: 0, y: -L * 0.78, z: fz + 0.01, a: t * 1.55, b: t * 1.7 }, { x: 0, y: -L * 0.9, z: fz + 0.025, a: t * 2.0, b: t * 2.1 }, { x: 0, y: -L + 0.05, z: fz + 0.03, a: t * 2.05, b: t * 2.1 }], { seg: SG(22), up: [0, 0, 1], sub: SUB, dome: 0.15 }), light, { grad: 0.4, paint: (c, x, y) => { if (y > -L * 0.7) c.lerp(new T.Color(dark), Math.min(1, (y + L * 0.7) / 0.08)); } });
      for (let k = 0; k < (lo ? 6 : 12); k++) { const an = k / (lo ? 6 : 12) * Math.PI * 2 + (front ? 0 : 0.2), ca = Math.cos(an), sa = Math.sin(an), j = 1 + 0.15 * Math.sin(k * 2.7); LK.add(tube([[ca * t * 1.5, -L * 0.8, fz + sa * t * 1.6], [ca * t * 2.1 * j, -L * 0.93, fz + 0.02 + sa * t * 2.2 * j], [ca * t * 2.5 * j, -L + 0.015, fz + 0.03 + sa * t * 2.6 * j]], 0.05, 0.008, 5, 4), shadeHex(light, 0.92 + 0.12 * (k % 2)), { grad: 0.3 }); }
    }
    // feet
    if (p.foot === 'hoof') LK.add(loft([{ x: 0, y: -L, z: fz + 0.04, a: t * 1.7, b: t * 1.85 }, { x: 0, y: -L + 0.07, z: fz + 0.035, a: t * 1.55, b: t * 1.65 }, { x: 0, y: -L + 0.12, z: fz + 0.03, a: t * 1.3, b: t * 1.4 }], { seg: SG(14), up: [0, 0, 1], sub: 1, dome: 0.1 }), C.k, { grad: 0.3 });
    if (p.foot === 'cloven') for (const hx of [-1, 1]) LK.add(loft([{ x: hx * t * 0.45, y: -L, z: fz + 0.03, a: t * 0.6, b: t * 0.95 }, { x: hx * t * 0.42, y: -L + 0.06, z: fz + 0.02, a: t * 0.55, b: t * 0.8 }, { x: hx * t * 0.35, y: -L + 0.11, z: fz + 0.0, a: t * 0.4, b: t * 0.55 }], { seg: SG(10), up: [0, 0, 1], sub: 1, dome: 0.3 }), C.k, { grad: 0.3 });
    if (p.foot === 'paw' || p.foot === 'claw') {
      const claw = p.foot === 'claw', toes = claw ? 3 : 4;
      LK.add(sphere(t * 1.35, t * 0.75, t * 1.6, SG(10), SG(8)), X.points === 'light' ? light : coat, { at: [0, -L + t * 0.65, fz + t * 0.6], grad: 0.2 });
      for (let k = 0; k < toes; k++) {
        const hx = (k - (toes - 1) / 2) * t * 0.7;
        LK.add(sphere(t * 0.38, t * 0.36, t * 0.5, 8, 6), X.points === 'light' ? light : coat, { at: [hx, -L + t * 0.36, fz + t * 1.65] });
        LK.add(tube([[hx, -L + t * 0.4, fz + t * 2.0], [hx, -L + t * 0.25, fz + t * 2.45], [hx, -L + 0.01, fz + t * 2.6]], claw ? 0.035 : 0.025, 0.006, 5, 4), C.k, { grad: 0.2 });
      }
    }
    pivot.add(UK.build(MAT));
    const lower = new T.Group(); lower.position.set(0, knee, 0); pivot.add(lower);
    const lm = LK.build(MAT); lm.geometry.translate(0, -knee, 0); lower.add(lm);
    pivot.userData = { lower, front: !!front, sx, rest: pivot.position.clone() };
    body.add(pivot); legs.push(pivot);
  }

  // ---------------------------------------------------------------- assemble
  body.add(K.build(MAT));
  const nm = KN.build(MAT); nm.geometry.translate(-nb.x, -nb.y, -nb.z); neck.add(nm);
  const tail = new T.Group(); tail.position.set(...tailAt); body.add(tail); tail.add(KT.build(MAT));
  body.position.y = legL + drop;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, body, legs, head, neck, tail, ears, rings, baseY: body.position.y, coat: C.name, species: sp, plan: p, hd: true };
}

// ------------------------------------------------------------------ heads
// Each head runs along a line from the poll forward and down to the muzzle (the same space
// as beasts.js heads: the mouth is about (0, -0.2, 0.5)). Table rings: [t, half width,
// half height, offset up].
const HEADS = {
  horse: { len: 0.68, d: [0, -0.42, 0.91], p0: [0, 0.13, -0.1], rings: [[0, 0.12, 0.13, 0], [0.14, 0.15, 0.2, -0.05], [0.3, 0.14, 0.17, -0.03], [0.5, 0.105, 0.115, 0.015], [0.72, 0.098, 0.105, 0], [0.88, 0.112, 0.118, -0.012], [1, 0.085, 0.085, -0.02]], eye: [0.13, 0.08, 0.06], nose: 'nostrils', blaze: true },
  elk: { len: 0.62, d: [0, -0.4, 0.92], p0: [0, 0.12, -0.08], rings: [[0, 0.12, 0.13, 0], [0.15, 0.14, 0.17, -0.03], [0.35, 0.12, 0.14, -0.02], [0.6, 0.09, 0.1, 0.0], [0.85, 0.085, 0.09, -0.01], [1, 0.06, 0.06, -0.02]], eye: [0.12, 0.07, 0.05], nose: 'dark' },
  strider: { len: 0.55, d: [0, -0.45, 0.89], p0: [0, 0.12, -0.06], rings: [[0, 0.11, 0.12, 0], [0.18, 0.12, 0.14, -0.02], [0.4, 0.1, 0.11, -0.01], [0.7, 0.07, 0.075, 0], [0.92, 0.06, 0.06, -0.01], [1, 0.04, 0.04, -0.01]], eye: [0.11, 0.07, 0.04], nose: 'dark', bigEye: 1.3 },
  antelope: { len: 0.6, d: [0, -0.45, 0.89], p0: [0, 0.12, -0.06], rings: [[0, 0.11, 0.12, 0], [0.16, 0.12, 0.15, -0.02], [0.4, 0.1, 0.11, -0.01], [0.7, 0.075, 0.08, 0], [0.92, 0.07, 0.07, -0.01], [1, 0.05, 0.05, -0.01]], eye: [0.11, 0.07, 0.05], nose: 'dark', faceStripes: true },
  boar: { len: 0.6, d: [0, -0.25, 0.97], p0: [0, 0.08, -0.12], rings: [[0, 0.2, 0.2, 0], [0.2, 0.22, 0.22, -0.02], [0.45, 0.17, 0.17, -0.02], [0.75, 0.12, 0.11, -0.02], [0.95, 0.11, 0.1, -0.02], [1, 0.11, 0.1, -0.02]], eye: [0.19, 0.13, 0.22], bigEye: 1.45, nose: 'snout', tusks: 'boar' },
  bison: { len: 0.5, d: [0, -0.5, 0.87], p0: [0, 0.1, -0.08], rings: [[0, 0.22, 0.22, 0], [0.25, 0.24, 0.22, -0.02], [0.55, 0.2, 0.17, -0.02], [0.85, 0.16, 0.13, -0.02], [1, 0.13, 0.1, -0.02]], eye: [0.225, 0.1, 0.2], bigEye: 1.35, nose: 'wide', horns: 'bison', tusks: 'small', beard: true },
  ram: { len: 0.5, d: [0, -0.5, 0.87], p0: [0, 0.1, -0.06], rings: [[0, 0.15, 0.15, 0], [0.2, 0.15, 0.16, -0.01], [0.5, 0.12, 0.13, 0], [0.8, 0.09, 0.09, -0.01], [1, 0.07, 0.07, -0.01]], eye: [0.13, 0.06, 0.05], nose: 'dark', horns: 'ram' },
  wolf: { len: 0.55, d: [0, -0.12, 0.99], p0: [0, 0.06, -0.12], rings: [[0, 0.17, 0.17, 0], [0.2, 0.19, 0.17, 0], [0.42, 0.13, 0.12, -0.02], [0.7, 0.085, 0.08, -0.03], [0.92, 0.065, 0.06, -0.03], [1, 0.05, 0.045, -0.03]], eye: [0.12, 0.08, 0.1], nose: 'black', teeth: true, cheeks: true },
  drake: { len: 0.65, d: [0, -0.15, 0.99], p0: [0, 0.06, -0.1], rings: [[0, 0.15, 0.15, 0], [0.2, 0.16, 0.15, 0], [0.45, 0.12, 0.1, -0.01], [0.75, 0.1, 0.08, -0.02], [0.95, 0.08, 0.06, -0.02], [1, 0.06, 0.045, -0.02]], eye: [0.12, 0.08, 0.08], nose: 'reptile', teeth: true, horns: 'drake', reptile: true },
};
function buildHead(sp, p, X, C, S, head, atlas, MAT, lo, SG, SUB) {
  const kind = p.head, Hd = HEADS[kind] || HEADS.horse, KH = makeKitHD(atlas);
  const coat = C.c, dark = C.d, light = C.l, hornC = C.k;
  const p0 = V(...Hd.p0), d = V(...Hd.d).normalize(), Lh = Hd.len, upv = new T.Vector3().crossVectors(d, V(1, 0, 0)).normalize();
  const at = (t) => p0.clone().addScaledVector(d, t * Lh);
  const hAt = (t) => { const R = Hd.rings; let i = 0; while (i < R.length - 2 && R[i + 1][0] < t) i++; const k = clamp((t - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1); return R[i].map((v, j) => lerp(v, R[i + 1][j], k)); };
  // a point on the head's surface: t along, phi round (PI/2 = top), m off the skin
  const on = (t, phi, m = 0, sx = 1) => { const [, a, b, o] = hAt(t); return at(t).add(V(sx * Math.cos(phi) * (a + m), 0, 0)).addScaledVector(upv, Math.sin(phi) * (b + m) + o); };
  const headCol = kind === 'wolf' ? coat : coat;
  const headPaint = (c, x, y, z, t, nx, ny, nz) => {
    const along = (z - p0.z) * d.z + (y - p0.y) * d.y;
    if (kind === 'wolf' && (ny < -0.2 || (along > Lh * 0.35 && Math.abs(nx) > 0.5 && ny < 0.3))) c.lerp(new T.Color(light), 0.85);
    if (kind === 'strider' && along > Lh * 0.82) c.lerp(new T.Color(light), 0.7);
    if (kind === 'drake' && ny < -0.3) c.lerp(new T.Color(light), 0.8);
    if (Hd.faceStripes && Math.abs(Math.abs(x) - 0.06) < 0.02 && ny > 0) c.lerp(new T.Color(light), 0.9);
    if (kind === 'horse' && along > Lh * 0.9) c.lerp(new T.Color('#6a4a40'), 0.5);
  };
  KH.add(loft(Hd.rings.map(([t, a, b, o]) => { const q = at(t); return { x: q.x, y: q.y, z: q.z, a, b, oy: o }; }), { seg: SG(22), dome: 0.55, sub: SUB + (lo ? 0 : 1) }), headCol, { cell: X.scales ? 'scales' : undefined, paint: headPaint, grad: 0.15 });
  // jaw and chin under the muzzle
  KH.add(sphere(Hd.rings[2][1] * 0.6, 0.05, Hd.len * 0.12, SG(10), 6), shadeHex(coat, 0.88), { at: at(0.88).addScaledVector(upv, -hAt(0.88)[2] * 0.75).toArray(), grad: 0.1, paint: kind === 'wolf' || kind === 'drake' ? (c) => c.lerp(new T.Color(light), 0.8) : null });
  if (Hd.blaze) { const bl = []; for (const [t, wd] of [[0.12, 0.03], [0.3, 0.045], [0.5, 0.05], [0.72, 0.058], [0.9, 0.07]]) { const q = on(t, Math.PI / 2, -0.004); bl.push([q.x, q.y, q.z, wd, 0.012, { sq: 3 }]); } KH.add(loft(ringsP(bl), { seg: 10, side: [1, 0, 0], sub: SUB + 1, dome: 0.5 }), light, { grad: 0.05 }); }
  // noses
  const tip = at(1);
  if (Hd.nose === 'nostrils' || Hd.nose === 'wide') for (const sx of [-1, 1]) KH.add(sphere(0.03, 0.04, 0.025, 8, 6), '#1a0c08', { at: at(0.96).add(V(sx * hAt(0.96)[1] * 0.55, 0.01, 0)).toArray(), rot: [0, sx * 0.5, 0], grad: 0 });
  if (Hd.nose === 'dark' || Hd.nose === 'black') KH.add(sphere(hAt(1)[1] * 0.85, hAt(1)[2] * 0.7, 0.04, 10, 8), '#1a1210', { at: tip.clone().addScaledVector(d, 0.01).addScaledVector(upv, 0.01).toArray(), rot: [Math.atan2(-d.y, d.z), 0, 0], grad: 0.1 });
  if (Hd.nose === 'snout') { KH.add(new T.CylinderGeometry(0.11, 0.115, 0.05, SG(14)).rotateX(Math.PI / 2), mixHex(coat, '#d8a0a0', 0.4), { at: tip.toArray(), rot: [Math.atan2(-d.y, d.z), 0, 0], grad: 0.1 }); for (const sx of [-1, 1]) KH.add(sphere(0.025, 0.035, 0.02, 6, 4), '#1a0c08', { at: tip.clone().addScaledVector(d, 0.026).add(V(sx * 0.04, 0, 0)).toArray() }); }
  if (Hd.nose === 'reptile') for (const sx of [-1, 1]) KH.add(sphere(0.02, 0.015, 0.02, 6, 4), '#1a0c08', { at: on(0.95, Math.PI * 0.4, 0, sx).toArray() });
  // teeth along the jaw, tusks, horns and antlers
  if (Hd.teeth && !lo) for (const sx of [-1, 1]) for (const t of [0.55, 0.72, 0.88]) KH.add(new T.ConeGeometry(0.014, 0.05, 4).rotateX(Math.PI), '#f4ecd8', { at: on(t, -0.25, -0.01, sx).toArray() });
  if (Hd.tusks === 'boar' || Hd.tusks === 'small') { const k = Hd.tusks === 'boar' ? 1 : 0.6; for (const sx of [-1, 1]) { const b0 = on(0.8, -0.2, 0, sx); KH.add(tube([b0.toArray(), b0.clone().add(V(sx * 0.06 * k, 0.04 * k, 0.04 * k)).toArray(), b0.clone().add(V(sx * 0.07 * k, 0.16 * k, 0.0)).toArray(), b0.clone().add(V(sx * 0.04 * k, 0.24 * k, -0.05 * k)).toArray()], 0.03 * k, 0.006, 6, lo ? 4 : 8), '#f2e8cc', { grad: 0.3 }); } }
  if (Hd.horns === 'bison') for (const sx of [-1, 1]) { const b0 = on(0.08, Math.PI * 0.35, -0.02, sx); KH.add(tube([b0.toArray(), b0.clone().add(V(sx * 0.18, 0.02, 0)).toArray(), b0.clone().add(V(sx * 0.3, 0.14, 0.02)).toArray(), b0.clone().add(V(sx * 0.28, 0.3, 0.06)).toArray()], 0.07, 0.01, SG(8), lo ? 5 : 10), '#ffffff', { cell: 'horn', paint: (c) => c.set(hornC), grad: 0.3 }); }
  if (Hd.horns === 'ram') for (const sx of [-1, 1]) {
    // a spiral curl round the side of the head
    const pts = [], b0 = on(0.08, Math.PI * 0.42, -0.02, sx);
    for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 1.7, rr = 0.2 * (1 - i / 10 * 0.45); pts.push([b0.x + sx * (0.08 + i * 0.012), b0.y + 0.02 + Math.sin(a) * rr * 0.9 - (1 - Math.cos(a)) * 0.02, b0.z - 0.12 + (1 - Math.cos(a)) * rr * -0.55 + 0.12 * Math.cos(a)]); }
    KH.add(tube(pts, 0.085, 0.025, SG(10), lo ? 10 : 20), '#ffffff', { cell: 'horn', paint: (c) => c.set(hornC), grad: 0.3 });
  }
  if (kind === 'antelope') for (const sx of [-1, 1]) { const b0 = on(0.1, Math.PI * 0.45, -0.02, sx); KH.add(tube([b0.toArray(), b0.clone().add(V(sx * 0.03, 0.22, -0.12)).toArray(), b0.clone().add(V(sx * 0.07, 0.42, -0.38)).toArray(), b0.clone().add(V(sx * 0.1, 0.5, -0.66)).toArray()], 0.035, 0.008, 7, lo ? 6 : 12), '#ffffff', { cell: 'horn', paint: (c) => c.set(hornC), grad: 0.3 }); }
  if (kind === 'elk') for (const sx of [-1, 1]) {
    // antlers: a main beam sweeping back and up with tines off it
    const b0 = on(0.12, Math.PI * 0.45, -0.02, sx), beam = [b0, b0.clone().add(V(sx * 0.14, 0.2, -0.06)), b0.clone().add(V(sx * 0.32, 0.42, -0.14)), b0.clone().add(V(sx * 0.42, 0.66, -0.12)), b0.clone().add(V(sx * 0.4, 0.86, -0.02))];
    KH.add(tube(beam.map((v) => v.toArray()), 0.035, 0.012, 7, lo ? 6 : 12), C.k, { grad: 0.35 });
    const cv = new T.CatmullRomCurve3(beam);
    for (const [t, dx, dy, dz] of [[0.2, 0.04, 0.16, 0.18], [0.45, 0.02, 0.2, 0.16], [0.68, 0.1, 0.18, 0.1], [0.85, -0.08, 0.16, 0.02]]) { const q = cv.getPointAt(t); KH.add(tube([q.toArray(), q.clone().add(V(sx * dx * 0.5, dy * 0.6, dz * 0.5)).toArray(), q.clone().add(V(sx * dx, dy, dz)).toArray()], 0.02, 0.006, 5, 4), C.k, { grad: 0.35 }); }
  }
  if (Hd.horns === 'drake') for (const sx of [-1, 1]) { const b0 = on(0.12, Math.PI * 0.4, -0.01, sx); KH.add(tube([b0.toArray(), b0.clone().add(V(sx * 0.06, 0.12, -0.2)).toArray(), b0.clone().add(V(sx * 0.08, 0.18, -0.42)).toArray()], 0.04, 0.006, 6, lo ? 4 : 8), hornC, { grad: 0.35 }); KH.add(tube([on(0.3, 0.2, 0, sx).toArray(), on(0.1, 0.1, 0.06, sx).toArray(), on(-0.1, 0.0, 0.1, sx).toArray()], 0.025, 0.005, 5, 5), dark, {}); }
  if (Hd.beard) KH.add(loft(ringsP([[0, -0.15, 0.05, 0.12, 0.08], [0, -0.3, 0.12, 0.1, 0.07], [0, -0.42, 0.16, 0.04, 0.03]]), { seg: SG(10), sub: SUB, dome: 0.5, bump: (th) => 1 + 0.25 * Math.abs(Math.sin(th * 5)) }), shadeHex(dark, 1.1), { cell: 'fur', grad: 0.3 });
  if (kind === 'bison' || kind === 'boar') KH.add(loft(ringsP([[0, 0.2, -0.14, 0.14, 0.08], [0, 0.245, -0.03, 0.12, 0.07], [0, 0.22, 0.05, 0.06, 0.04]]), { seg: SG(10), sub: SUB, dome: 0.5, bump: (th) => 1 + 0.3 * Math.abs(Math.sin(th * 6)) }), kind === 'bison' ? light : dark, { cell: 'fur', grad: 0.3 });
  if (kind === 'horse') for (const [x, L2] of [[-0.05, 0.22], [0.0, 0.27], [0.05, 0.2]]) KH.add(tube([[x, 0.2, -0.06], [x * 1.4, 0.21, 0.04], [x * 1.6, 0.13, 0.12], [x * 1.4, 0.2 - L2, 0.16]], 0.04, 0.006, 6, lo ? 4 : 8), dark, { grad: 0.3 });
  // eyes: almond white, a dark iris with a catchlight, a lid over it
  const [ex, ey, ez] = Hd.eye, es = Hd.bigEye || 1;
  for (const sx of [-1, 1]) {
    const e = V(sx * ex, ey, ez), yaw = sx * 1.15;
    KH.add(sphere(0.045 * es, 0.035 * es, 0.03, 12, 8), Hd.reptile ? '#f0c040' : '#f2e6d0', { at: e.toArray(), rot: [0, yaw, 0], grad: 0 });
    KH.add(sphere(Hd.reptile ? 0.012 : 0.03 * es, 0.03 * es, 0.02, 10, 6), '#1a0e08', { at: e.clone().add(V(sx * 0.014, 0, 0.006)).toArray(), rot: [0, yaw, 0], grad: 0 });
    if (!lo) KH.add(sphere(0.009, 0.009, 0.005, 6, 4), '#ffffff', { at: e.clone().add(V(sx * 0.028, 0.012, 0.012)).toArray(), grad: 0 });
    KH.add(tube([[sx * (ex - 0.01), ey + 0.025 * es, ez - 0.04], [sx * (ex + 0.015), ey + 0.035 * es, ez], [sx * ex, ey + 0.02 * es, ez + 0.04]], 0.014, 0.008, 6, 6), kind === 'wolf' ? dark : shadeHex(coat, 0.7), { grad: 0 });
  }
  // the bridle: cheek straps and noseband in the trim, with bit rings at the mouth corners
  const rings = [], wide = hAt(0.75)[1] + 0.06;
  for (const sx of [-1, 1]) {
    const c0 = on(0.05, 0.6, 0.012, sx), c1 = on(0.4, 0.1, 0.012, sx), c2 = on(0.72, -0.1, 0.015, sx);
    KH.add(tube([c0.toArray(), c1.toArray(), c2.toArray()], 0.014, 0.014, 6, lo ? 4 : 8), '#ffffff', { cell: 'bridle' });
    const ring = c2.clone().add(V(sx * 0.02, -0.02, 0.02));
    KH.add(new T.TorusGeometry(0.045, 0.012, 6, 12), '#c8a048', { at: ring.toArray(), rot: [0, Math.PI / 2, 0] });
    const a = new T.Object3D(); a.position.copy(ring); head.add(a); rings.push(a);
  }
  const nose = []; for (let i = 0; i <= 12; i++) { const ph = (i / 12) * Math.PI * 2; const q = on(0.6, ph, 0.012, 1); nose.push([q.x, q.y, q.z, 0.016, 0.014]); }
  KH.add(loft(ringsP(nose), { seg: 6, sub: 1 }), S, { grad: 0.1 });
  head.add(KH.build(MAT));
  // ears: on pivots so they can flick and pin back (as beasts.js)
  const earList = [];
  const EAR = { horse: [0.08, 0.22, -0.04, 0.2, 0.15, 0.045], big: [0.12, 0.18, -0.06, 0.24, 0.9, 0.07], small: [0.14, 0.24, -0.06, 0.13, 0.35, 0.06], side: [0.16, 0.1, -0.06, 0.15, 1.3, 0.06], wolf: [0.11, 0.22, -0.08, 0.2, 0.25, 0.075] }[X.ears];
  if (EAR) for (const sx of [-1, 1]) {
    const [x, y, z, Le, out, wd] = EAR, EK = makeKitHD(atlas), piv = new T.Group(), tilt = -0.2;
    const rot = new T.Euler(tilt, 0, -sx * out), base = V(0, -Le * 0.4, 0).applyEuler(rot);
    piv.position.set(sx * x + base.x, y + base.y, z + base.z); piv.rotation.copy(rot);
    EK.add(loft(ringsP([[0, 0, 0, wd * 0.8, wd * 0.55], [0, Le * 0.35, 0.005, wd, wd * 0.6], [0, Le * 0.7, 0, wd * 0.7, wd * 0.4], [0, Le, -0.01, 0.006, 0.006]]), { seg: 10, side: [1, 0, 0], sub: SUB + 1, dome: 0.4 }), coat, { grad: 0.3, paint: (c, ex2, ey2, ez2, t, nx, ny, nz) => { if (nz > 0.5 && ey2 > Le * 0.12 && ey2 < Le * 0.85) c.lerp(new T.Color(kind === 'wolf' ? light : '#3a1a10'), 0.6); } });
    piv.add(EK.build(MAT)); head.add(piv); earList.push({ g: piv, sx, rx: tilt, rz: -sx * out });
  }
  return { ears: earList, rings };
}

// Same signature as beasts.js makeBeast, plus the race's toon-material maker (LM).
export function makeBeastHD(speciesId, coatIdx, P, S, VC, LM) {
  const sp = PLAN[speciesId] ? speciesId : 'B01';
  const C = COATS[sp][((coatIdx | 0) % 3 + 3) % 3];
  const hi = buildBeast(sp, C, P, S, LM, 1), lo = buildBeast(sp, C, P, S, LM, 0.5);
  // pair each mesh with the same part of the light build (same skeleton)
  const pairs = [];
  const swap = (hp, lp) => { const hm = hp.children.find((c) => c.isMesh), lm = lp.children.find((c) => c.isMesh); if (!hm || !lm) return; lp.remove(lm); lm.visible = false; hp.add(lm); pairs.push([hm, lm]); };
  swap(hi.body, lo.body); swap(hi.neck, lo.neck); swap(hi.head, lo.head); swap(hi.tail, lo.tail);
  hi.legs.forEach((lg, i) => { swap(lg, lo.legs[i]); swap(lg.userData.lower, lo.legs[i].userData.lower); });
  hi.ears.forEach((e, i) => swap(e.g, lo.ears[i].g));
  hi.group.userData.lod = pairs;
  return hi;
}
export function setBeastDetail(group, far) {
  const pairs = group.userData.lod; if (!pairs || group.userData.far === far) return;
  group.userData.far = far;
  for (const [h, l] of pairs) { h.visible = !far; l.visible = far; }
}
