// Detailed cartoon beasts (Mack 2026-12-03, model upgrade sample): sculpted to match the
// beast turnarounds in refs/beasts. The sample covers the horse (a heavy draught breed
// with feathered legs, a long mane and a blaze); the other eight species still come from
// beasts.js until the rollout. Same skeleton and rig as beasts.js (body, four two-part
// legs, a bending neck with the head on it, a tail and two ears), so every beast
// animation works unchanged. Facing +z, hooves at y = 0.
import * as T from 'three';
import {loft,ringsZ,ringsP,sphere,tube,makeAtlas,makeKitHD,hdMaterial} from './paint-hd.js';
import {makeBeast,COATS} from './beasts.js';

export const HD_BEASTS = { B01: true };
const V = (x, y, z) => new T.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const shadeHex = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();

// the atlas: brush marks that model the muscles (darken only, like the turnaround's
// painted shadow shapes), the house blanket with its trim, and the bridle leather
const atlasCache = new Map();
function horseAtlas(C, P, S) {
  const key = C.name + P + S;
  if (atlasCache.has(key)) return atlasCache.get(key);
  const marks = (g, w, h, n, seed, alpha) => {
    g.fillStyle = `rgba(60,20,0,${alpha})`;
    for (let i = 0; i < n; i++) {
      const x = ((Math.sin(i * 12.9898 + seed) * 43758.5453) % 1 + 1) % 1 * w, y = ((Math.sin(i * 78.233 + seed) * 12345.678) % 1 + 1) % 1 * h;
      const L = h * (0.12 + 0.1 * ((i * 7) % 5) / 5), W2 = w * 0.03;
      // a flame-shaped stroke pointing up the body, like the drawn muscle shadows
      g.beginPath(); g.moveTo(x - W2, y + L * 0.3); g.quadraticCurveTo(x - W2 * 0.3, y - L * 0.2, x + W2 * 0.4, y - L * 0.6); g.quadraticCurveTo(x + W2 * 0.2, y, x + W2, y + L * 0.3); g.closePath(); g.fill();
    }
  };
  const A = makeAtlas(512, [
    // the body: muscle strokes on the sides (u 0.1..0.4 and 0.6..0.9 are the flanks), v along
    ['body', (g, w, h) => { marks(g, w, h, 46, 1.3, 0.22); g.fillStyle = 'rgba(40,10,0,0.18)'; g.fillRect(0, 0, w, h * 0.04); }],
    ['leg', (g, w, h) => { marks(g, w, h, 18, 4.1, 0.2); }],
    ['neck', (g, w, h) => { marks(g, w, h, 24, 7.7, 0.18); }],
    // the house blanket: the colour with a trim band and a fringe along both lower edges
    ['blanket', (g, w, h) => { g.fillStyle = P; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); for (const [x0, x1] of [[0, 0.09], [0.91, 1]]) { g.fillStyle = S; g.fillRect(x0 * w, 0, (x1 - x0) * w, h); g.fillStyle = shadeHex(S, 0.65); for (let y = 0; y < h; y += 10) g.fillRect(x0 < 0.5 ? 0 : w * 0.96, y, w * 0.04, 6); } g.strokeStyle = shadeHex(S, 0.7); g.lineWidth = 3; g.strokeRect(w * 0.13, h * 0.06, w * 0.74, h * 0.88); }],
    ['bridle', (g, w, h) => { g.fillStyle = '#3a2214'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8a048'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2, (i + 0.5) / 6 * h, w * 0.07, 0, 7); g.fill(); } }],
  ]);
  atlasCache.set(key, A);
  return A;
}

// Same signature as beasts.js makeBeast, plus the race's toon-material maker (LM).
export function makeBeastHD(speciesId, coatIdx, P, S, VC, LM) {
  if (!HD_BEASTS[speciesId]) return makeBeast(speciesId, coatIdx, P, S, VC);
  const C = COATS.B01[((coatIdx | 0) % 3 + 3) % 3];
  // the plan as beasts.js (B01), so the legs, neck and head sit where the animations expect
  const p = { len: 1.75, r: 0.44, w: 0.92, legL: 1.22, legT: 0.1, neckL: 0.95, neckA: 0.58, neckR: 0.25, head: 'horse', hs: 1.2 };
  const { len, r, w, legL, legT } = p, h = len / 2;
  const atlas = horseAtlas(C, P, S), MAT = hdMaterial(LM, atlas);
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const K = makeKitHD(atlas), KN = makeKitHD(atlas), KT = makeKitHD(atlas);
  const coat = C.c, dark = C.d, light = C.l;

  // ---------------------------------------------------------------- body
  // cross-sections from the tail to the chest: [z, half width, half height, centre y]
  // (in r; z in h): round rump, broad haunches, a deep barrel, a sloping shoulder, the chest
  const BR = [[-1.06, 0.3, 0.32, 0.14], [-0.95, 0.66, 0.74, 0.1], [-0.72, 0.95, 0.98, 0.06], [-0.42, 0.98, 0.98, 0.0], [-0.05, 1.0, 1.0, -0.04], [0.32, 0.98, 1.04, 0.0], [0.62, 0.88, 1.06, 0.07], [0.88, 0.7, 0.94, 0.02], [1.04, 0.36, 0.6, -0.06]];
  const bodyR = BR.map(([z, a, b, y]) => [z * h, a * r * w, b * r, y * r, { sq: 2.15 }]);
  K.add(loft(ringsZ(bodyR), { seg: 26, up: [0, 1, 0], dome: 0.55 }), coat, { cell: 'body', grad: 0.2, uvMap: (u, v) => [u, v] });
  // shoulder and haunch masses under the skin
  for (const sx of [-1, 1]) {
    K.add(sphere(r * 0.42, r * 0.72, r * 0.5), coat, { at: [sx * r * 0.62 * w, r * 0.02, h * 0.55], rot: [-0.35, 0, 0], grad: 0.2 });
    K.add(sphere(r * 0.46, r * 0.78, r * 0.62), coat, { at: [sx * r * 0.6 * w, r * 0.0, -h * 0.6], rot: [0.25, 0, 0], grad: 0.2 });
  }
  // the house blanket over the back, with its trim and fringe
  const blanketR = BR.slice(2, 7).map(([z, a, b, y]) => [z * h * 0.92, a * r * w + 0.035, b * r + 0.03, y * r, { sq: 2.15 }]);
  K.add(loft(ringsZ(blanketR), { seg: 16, up: [0, 1, 0], arc: [-0.12, Math.PI + 0.12], sub: 2 }), '#ffffff', { cell: 'blanket', uvMap: (u, v) => [u, v], grad: 0.15 });
  const nb = V(0, r * 0.25, h * 0.72);

  // ---------------------------------------------------------------- neck: arched, deep at the base
  const nr = p.neckR, neckTop = nb.clone().add(V(0, Math.cos(p.neckA) * p.neckL, Math.sin(p.neckA) * p.neckL));
  const NP = (t) => nb.clone().lerp(neckTop, t).add(V(0, Math.sin(t * Math.PI) * 0.06, -Math.sin(t * Math.PI) * 0.04));
  const neckRings = [[-0.25, 1.9, 2.1, 0.0], [0.0, 1.75, 2.0, 0.1], [0.3, 1.25, 1.6, 0.22], [0.6, 1.0, 1.3, 0.28], [0.85, 0.9, 1.15, 0.2], [1.05, 0.82, 1.0, 0.05]]
    .map(([t, a, b, o]) => { const q = NP(t); return [q.x, q.y, q.z, nr * a * 0.62 * w, nr * b * 0.66, { oy: o * nr }]; });
  KN.add(loft(ringsP(neckRings), { seg: 18, dome: 0.4, sub: 3 }), coat, { cell: 'neck', grad: 0.2 });
  // the mane: a ridge along the crest and long locks falling on both sides
  const crestPt = (t) => { const q = NP(t), tg = NP(Math.min(1.05, t + 0.02)).sub(NP(Math.max(-0.1, t - 0.02))).normalize(); const up = new T.Vector3().crossVectors(tg, V(1, 0, 0)).normalize(); return { q, up, rad: nr * lerp(1.25, 0.85, t) * 0.66 }; };
  const ridge = []; for (let i = 0; i <= 8; i++) { const t = -0.05 + i / 8 * 1.12, c = crestPt(t); const at = c.q.clone().addScaledVector(c.up, c.rad * (1.0 + 0.1 * Math.sin(t * 3))); ridge.push([at.x, at.y, at.z, 0.11, 0.07]); }
  KN.add(loft(ringsP(ridge), { seg: 10, sub: 2, dome: 0.6 }), dark, { grad: 0.3 });
  for (let i = 0; i < 15; i++) {
    const t = 0.0 + i / 14 * 1.0, c = crestPt(t);
    for (const sx of [-1, 1]) {
      
      const root = c.q.clone().addScaledVector(c.up, c.rad * 0.9).add(V(sx * 0.06, 0, 0));
      const Ln = 0.5 + 0.16 * Math.sin(i * 1.7 + sx) + (t < 0.5 ? 0.15 : 0);
      const pts = [root, root.clone().add(V(sx * 0.15, -0.06, -0.04)), root.clone().add(V(sx * 0.23, -Ln * 0.55, -0.05)), root.clone().add(V(sx * 0.2 + sx * 0.04 * Math.sin(i), -Ln, 0.02))].map((v) => v.toArray());
      KN.add(tube(pts, 0.085 + 0.012 * (i % 3), 0.008, 6, 7), shadeHex(dark, 0.9 + 0.2 * ((i + sx) % 2)), { grad: 0.35 });
    }
  }

  // ---------------------------------------------------------------- tail: thick, long and full
  const tailAt = [0, r * 0.5, -h * 0.98];
  KT.add(tube([[0, 0, 0], [0, -0.02, -0.14], [0, -0.16, -0.24]], 0.1, 0.08, 10), dark, { grad: 0.3 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, rx = Math.cos(a) * 0.06, rz = Math.sin(a) * 0.04, Lt = 1.0 + 0.18 * Math.sin(i * 2.3);
    KT.add(tube([[rx, -0.08, -0.2 + rz], [rx * 2, -0.35, -0.34 + rz], [rx * 2.6, -0.75, -0.36 + rz * 1.5], [rx * 2.2 + 0.03 * Math.sin(i), -Lt, -0.28 + rz]], 0.075, 0.012, 6, 9), shadeHex(dark, 0.9 + 0.2 * (i % 2)), { grad: 0.35 });
  }

  // ---------------------------------------------------------------- head
  const neck = new T.Group(); neck.position.copy(nb); body.add(neck);
  const head = new T.Group(); head.position.copy(neckTop).sub(nb); head.scale.setScalar(p.hs); neck.add(head);
  const earList = [], rings = [];
  {
    const KH = makeKitHD(atlas);
    // the skull from the poll to the muzzle, along a line sloping forward and down; the
    // jowl swells under the back of it, the bridge narrows, the muzzle flares
    const p0 = V(0, 0.13, -0.1), d = V(0, -0.42, 0.91).normalize(), Lh = 0.68;
    const HR = [[0, 0.12, 0.13, 0], [0.14, 0.15, 0.2, -0.05], [0.3, 0.14, 0.17, -0.03], [0.5, 0.105, 0.115, 0.015], [0.72, 0.098, 0.105, 0.0], [0.88, 0.112, 0.118, -0.012], [1.0, 0.085, 0.085, -0.02]];
    const hr = HR.map(([t, a, b, o]) => { const q = p0.clone().addScaledVector(d, t * Lh); return [q.x, q.y, q.z, a, b, { oy: o }]; });
    const blaze = (c, x, y, z, t, nx, ny, nz) => {
      const along = (z - p0.z) * d.z + (y - p0.y) * d.y, top = ny * 0.91 + nz * 0.42;
      const wid = 0.025 + along * 0.06;
            if (along > Lh * 0.9) c.lerp(new T.Color('#6a4a40'), 0.5);
    };
    KH.add(loft(ringsP(hr), { seg: 24, dome: 0.55, sub: 3 }), coat, { paint: blaze, grad: 0.15 });
    // the blaze: a white stripe from the brow to the nose, lying on the face
    { const upv = new T.Vector3().crossVectors(d, V(1, 0, 0)).normalize(); const bl = [];
      for (const [t, wd] of [[0.12, 0.03], [0.3, 0.045], [0.5, 0.05], [0.72, 0.058], [0.9, 0.07]]) { let k = 0; while (k < HR.length - 2 && HR[k + 1][0] < t) k++; const f = (t - HR[k][0]) / (HR[k + 1][0] - HR[k][0]); const b = lerp(HR[k][2], HR[k + 1][2], f), o = lerp(HR[k][3], HR[k + 1][3], f); const q = p0.clone().addScaledVector(d, t * Lh).addScaledVector(upv, b + o - 0.004); bl.push([q.x, q.y, q.z, wd, 0.012, { sq: 3 }]); }
      KH.add(loft(ringsP(bl), { seg: 10, side: [1, 0, 0], sub: 3, dome: 0.5 }), light, { grad: 0.05 }); }
    // the lower lip and chin
    KH.add(sphere(0.07, 0.05, 0.08), shadeHex(coat, 0.85), { at: p0.clone().addScaledVector(d, Lh * 0.9).add(V(0, -0.09, -0.02)).toArray() });
    for (const sx of [-1, 1]) {
      // nostrils, flared at the front of the muzzle
      KH.add(sphere(0.03, 0.04, 0.025, 8, 6), '#1a0c08', { at: p0.clone().addScaledVector(d, Lh * 0.96).add(V(sx * 0.06, 0.01, 0.0)).toArray(), rot: [0, sx * 0.5, 0], grad: 0 });
      // eyes: almond, a dark iris with a bright catchlight, under a lid
      const e = V(sx * 0.13, 0.08, 0.06);
      KH.add(sphere(0.045, 0.035, 0.03, 12, 8), '#f2e6d0', { at: e.toArray(), rot: [0, sx * 1.15, 0], grad: 0 });
      KH.add(sphere(0.03, 0.03, 0.02, 10, 6), '#1a0e08', { at: e.clone().add(V(sx * 0.014, 0, 0.006)).toArray(), rot: [0, sx * 1.15, 0], grad: 0 });
      KH.add(sphere(0.009, 0.009, 0.005, 6, 4), '#ffffff', { at: e.clone().add(V(sx * 0.028, 0.012, 0.012)).toArray(), grad: 0 });
      KH.add(tube([[sx * 0.12, 0.105, 0.02], [sx * 0.145, 0.115, 0.06], [sx * 0.13, 0.1, 0.1]], 0.014, 0.008, 6, 6), shadeHex(coat, 0.7), { grad: 0 });
      // the bridle: cheek strap, noseband, browband, with the bit rings at the corner of the mouth
      KH.add(tube([[sx * 0.135, 0.16, -0.08], [sx * 0.155, 0.02, 0.06], [sx * 0.15, -0.08, 0.19]], 0.014, 0.014, 6, 8), '#ffffff', { cell: 'bridle', uvMap: (u, v) => [u, v] });
      const ring = V(sx * 0.17, -0.09, 0.2);
      KH.add(new T.TorusGeometry(0.045, 0.012, 6, 12), '#c8a048', { at: ring.toArray(), rot: [0, Math.PI / 2, 0] });
      const a = new T.Object3D(); a.position.copy(ring); head.add(a); rings.push(a);
    }
    const nose = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2; const q = p0.clone().addScaledVector(d, Lh * 0.62); nose.push([q.x + Math.cos(a) * 0.12, q.y + Math.sin(a) * 0.125, q.z + Math.sin(a) * 0.055, 0.016, 0.014]); }
    KH.add(loft(ringsP(nose), { seg: 6, sub: 2 }), S, { grad: 0.1 });
    KH.add(tube([[-0.15, 0.16, -0.05], [0, 0.205, 0.0], [0.15, 0.16, -0.05]], 0.016, 0.016, 6, 8), S, { grad: 0.1 });
    // the forelock between the ears, falling over the brow
    for (const [x, L2] of [[-0.05, 0.22], [0.0, 0.27], [0.05, 0.2]]) KH.add(tube([[x, 0.2, -0.06], [x * 1.4, 0.21, 0.04], [x * 1.6, 0.13, 0.12], [x * 1.4, 0.2 - L2, 0.16]], 0.04, 0.006, 6, 8), dark, { grad: 0.3 });
    head.add(KH.build(MAT));
    // ears: leaf-shaped, on pivots so they can flick and pin back (as beasts.js)
    for (const sx of [-1, 1]) {
      const EK = makeKitHD(atlas), piv = new T.Group(), tilt = -0.2, out = 0.15, Le = 0.2;
      const rot = new T.Euler(tilt, 0, -sx * out), base = V(0, -Le / 2, 0).applyEuler(rot);
      piv.position.set(sx * 0.08 + base.x, 0.22 + base.y, -0.04 + base.z); piv.rotation.copy(rot);
      EK.add(loft(ringsP([[0, 0, 0, 0.04, 0.028], [0, Le * 0.35, 0.005, 0.05, 0.03], [0, Le * 0.7, 0.0, 0.035, 0.02], [0, Le, -0.01, 0.006, 0.006]]), { seg: 10, side: [1, 0, 0], sub: 3, dome: 0.4 }), coat, { grad: 0.3, paint: (c, x, y, z, t, nx, ny, nz) => { if (nz > 0.5 && Math.abs(x) < 0.025 && y > 0.03 && y < Le * 0.8) c.lerp(new T.Color('#3a1a10'), 0.7); } });
      piv.add(EK.build(MAT)); head.add(piv); earList.push({ g: piv, sx, rx: tilt, rz: -sx * out });
    }
  }

  // ---------------------------------------------------------------- legs
  const legs = [], drop = r * 0.42;
  for (const [sx, front] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) {
    const pivot = new T.Group(); pivot.position.set(sx * r * 0.52 * w, -drop, front ? h * 0.55 : -h * 0.58);
    const L = legL, t = legT, UK = makeKitHD(atlas), LK = makeKitHD(atlas), knee = -L * 0.48, fz = front ? 0.01 : -0.06;
    // the upper leg: a heavy forearm (front) or gaskin (hind) tapering to the knee or hock
    const up = front
      ? [[0.12, 2.3, 2.6, 0.0], [-0.05, 2.1, 2.4, 0.02], [-0.25, 1.6, 1.9, 0.03], [-0.45, 1.2, 1.4, 0.02], [knee + 0.02, 1.15, 1.3, 0.01]]
      : [[0.12, 2.6, 3.0, -0.05], [-0.08, 2.3, 2.7, -0.07], [-0.3, 1.6, 2.1, -0.06], [-0.48, 1.15, 1.6, -0.04], [knee + 0.02, 1.1, 1.35, -0.03]];
    UK.add(loft(up.map(([y, a, b, z]) => ({ x: 0, y, z, a: a * t, b: b * t })), { seg: 14, up: [0, 0, 1], dome: 0.4 }), coat, { cell: 'leg', grad: 0.2 });
    // the joint knob at the knee or hock
    LK.add(sphere(t * 1.2, t * 1.25, t * 1.3), coat, { at: [0, knee, fz + (front ? 0.01 : -0.02)], grad: 0.2 });
    // the cannon, fetlock and pastern: dark from the knee down (bay points)
    const lo = [[knee, 1.08, 1.2, fz], [knee - 0.12, 0.85, 0.95, fz], [-L * 0.72, 0.8, 0.9, fz], [-L * 0.86, 1.05, 1.15, fz + 0.01], [-L + 0.14, 0.95, 1.05, fz + 0.03]];
    LK.add(loft(lo.map(([y, a, b, z]) => ({ x: 0, y, z, a: a * t, b: b * t })), { seg: 12, up: [0, 0, 1], dome: 0.3 }), dark, { grad: 0.15, under: coat, underY: knee - 0.08, paint: (c, x, y) => { if (y > knee - 0.08) c.set(coat); } });
    // the feathering: long cream hair flaring over the hoof in tufts
    LK.add(loft([{ x: 0, y: -L * 0.62, z: fz, a: t * 0.95, b: t * 1.05 }, { x: 0, y: -L * 0.78, z: fz + 0.01, a: t * 1.55, b: t * 1.7 }, { x: 0, y: -L * 0.9, z: fz + 0.025, a: t * 2.0, b: t * 2.1 }, { x: 0, y: -L + 0.05, z: fz + 0.03, a: t * 2.05, b: t * 2.1 }],
      { seg: 22, up: [0, 0, 1], sub: 3, dome: 0.15, bump: (th, k) => 1 + 0.16 * k * Math.abs(Math.sin(th * 5.5)) }), light, { grad: 0.4, paint: (c, x, y) => { if (y > -L * 0.7) c.lerp(new T.Color(dark), Math.min(1, (y + L * 0.7) / 0.08)); } });
    for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2 + (front ? 0 : 0.2), ca = Math.cos(an), sa = Math.sin(an), j = 1 + 0.15 * Math.sin(k * 2.7);
      LK.add(tube([[ca * t * 1.5, -L * 0.8, fz + sa * t * 1.6], [ca * t * 2.1 * j, -L * 0.93, fz + 0.02 + sa * t * 2.2 * j], [ca * t * 2.5 * j, -L + 0.015, fz + 0.03 + sa * t * 2.6 * j]], 0.05, 0.008, 5, 4), shadeHex(light, 0.92 + 0.12 * (k % 2)), { grad: 0.3 }); }
    // the hoof, broad, just showing under the feathers
    LK.add(loft([{ x: 0, y: -L, z: fz + 0.04, a: t * 1.7, b: t * 1.85 }, { x: 0, y: -L + 0.07, z: fz + 0.035, a: t * 1.55, b: t * 1.65 }, { x: 0, y: -L + 0.12, z: fz + 0.03, a: t * 1.3, b: t * 1.4 }], { seg: 14, up: [0, 0, 1], sub: 1, dome: 0.1 }), C.k, { grad: 0.3 });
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
  return { group: g, body, legs, head, neck, tail, ears: earList, rings, baseY: body.position.y, coat: C.name, species: 'B01', plan: { ...p, mane: 'hair', tail: 'hair', foot: 'hoof', feather: true }, hd: true };
}
