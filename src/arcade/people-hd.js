// Detailed cartoon drivers (Mack 2026-12-03, model upgrade sample): sculpted to match the
// ancestry turnarounds in refs/ancestries. The sample covers the Karthen orc male; every
// other ancestry still comes from people.js until the rollout. The figure keeps the same
// joints and rig as people.js (hips, torso, head, two-bone arms), so every driver
// animation works unchanged. Facing +z, feet at y = 0, arms forward to the reins.
import * as T from 'three';
import {loft,ringsY,ringsP,sphere,disc,tube,makeAtlas,makeKitHD,hdMaterial} from './paint-hd.js';
import {ANCESTRIES,tabardTexture} from './people.js';

export const HD_DRIVERS = { 'A02:male': true };
export const hasHDDriver = (ancestry, sex) => !!HD_DRIVERS[(ancestry || 'A01') + ':' + (sex || 'male')];

const V = (x, y, z) => new T.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const shadeHex = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();

// ---- the detail atlas: leather straps with rivets and stitching, the belt, bracers,
// boot straps, the cloth folds of the trousers, muscle lines and the face marks
function orcAtlas(C) {
  const rivet = (g, x, y, r) => {
    g.fillStyle = shadeHex(C.metal, 0.55); g.beginPath(); g.arc(x, y + r * 0.25, r, 0, 7); g.fill();
    g.fillStyle = C.metal; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.35, 0, 7); g.fill();
  };
  const stitch = (g, x0, y0, x1, y1) => { g.save(); g.strokeStyle = shadeHex(C.leather, 1.9); g.lineWidth = 1.6; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); };
  const leather = (g, w, h, col) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    // grain: soft darker blotches
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.beginPath(); g.ellipse((i * 37) % w, (i * 53) % h, 6 + (i % 5) * 3, 3 + (i % 3) * 2, i, 0, 7); g.fill(); }
  };
  return makeAtlas(512, [
    // a strap: the face runs u 0.3..0.7, along v
    ['strap', (g, w, h) => { leather(g, w, h, C.leather); g.fillStyle = shadeHex(C.leather, 0.6); g.fillRect(0, 0, w * 0.28, h); g.fillRect(w * 0.72, 0, w * 0.28, h); stitch(g, w * 0.34, 0, w * 0.34, h); stitch(g, w * 0.66, 0, w * 0.66, h); for (let i = 0; i < 6; i++) rivet(g, w * 0.5, (i + 0.5) / 6 * h, w * 0.06); }],
    // the belt runs around (u) with a row of studs and stitched edges
    ['belt', (g, w, h) => { leather(g, w, h, C.leather); g.fillStyle = shadeHex(C.leather, 0.65); g.fillRect(0, 0, w, h * 0.12); g.fillRect(0, h * 0.88, w, h * 0.12); stitch(g, 0, h * 0.2, w, h * 0.2); stitch(g, 0, h * 0.8, w, h * 0.8); for (let i = 0; i < 10; i++) rivet(g, (i + 0.5) / 10 * w, h * 0.5, h * 0.1); }],
    // bracers: rows of rivets between strap bands
    ['bracer', (g, w, h) => { leather(g, w, h, C.leather2); for (const y of [0.08, 0.5, 0.92]) { g.fillStyle = shadeHex(C.leather, 0.75); g.fillRect(0, h * (y - 0.07), w, h * 0.14); stitch(g, 0, h * (y - 0.05), w, h * (y - 0.05)); } for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) rivet(g, (i + 0.5 + r * 0.5) / 8 * w, h * (0.28 + r * 0.44), w * 0.028); }],
    // boot leather: stitched seams and scuffs
    ['boot', (g, w, h) => { leather(g, w, h, C.boot); for (const x of [0.25, 0.75]) stitch(g, w * x, 0, w * x, h); g.fillStyle = 'rgba(255,240,210,0.12)'; for (let i = 0; i < 9; i++) g.fillRect((i * 61) % w, (i * 29) % h, 10, 2); }],
    // boot straps with a buckle on the outside
    ['bstrap', (g, w, h) => { leather(g, w, h, C.leather); g.fillStyle = shadeHex(C.leather, 0.6); g.fillRect(0, 0, w, h * 0.15); g.fillRect(0, h * 0.85, w, h * 0.15); for (let i = 0; i < 8; i++) rivet(g, (i + 0.5) / 8 * w, h * 0.5, h * 0.12); g.strokeStyle = C.metal; g.lineWidth = h * 0.12; g.strokeRect(w * 0.2, h * 0.12, w * 0.1, h * 0.76); }],
    // baggy trousers: long fold lines and a darker shadow at the bottom
    ['folds', (g, w, h) => { g.fillStyle = C.trousers; g.fillRect(0, 0, w, h); g.strokeStyle = shadeHex(C.trousers, 0.62); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { g.lineWidth = 3 + (i % 3) * 2; const x = (i + 0.3) / 9 * w; g.beginPath(); g.moveTo(x, h * (0.05 + (i % 3) * 0.08)); g.quadraticCurveTo(x + (i % 2 ? 14 : -14), h * 0.5, x + (i % 2 ? -6 : 8), h * (0.82 + (i % 2) * 0.12)); g.stroke(); } g.strokeStyle = shadeHex(C.trousers, 1.25); g.lineWidth = 2; for (let i = 0; i < 9; i++) { const x = (i + 0.55) / 9 * w; g.beginPath(); g.moveTo(x, h * 0.2); g.quadraticCurveTo(x + 8, h * 0.5, x, h * 0.75); g.stroke(); } }],
    // the cloth wrapped at the waist: diagonal folds
    ['wrap', (g, w, h) => { g.fillStyle = C.sash; g.fillRect(0, 0, w, h); g.strokeStyle = shadeHex(C.sash, 0.6); g.lineWidth = 4; for (let i = -4; i < 12; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.quadraticCurveTo(i * w / 8 + w * 0.15, h * 0.5, i * w / 8 + w * 0.08, h); g.stroke(); } g.fillStyle = C.gold; g.fillRect(0, h * 0.86, w, h * 0.08); }],
    // muscle lines for bare arms (white, so the skin colour shows; darker strokes multiply)
    ['muscle', (g, w, h) => { g.strokeStyle = 'rgba(40,40,10,0.42)'; g.lineCap = 'round'; g.lineWidth = 3.5; for (const x of [0.25, 0.75]) { g.beginPath(); g.moveTo(w * x, h * 0.12); g.quadraticCurveTo(w * (x + 0.06), h * 0.5, w * x, h * 0.88); g.stroke(); } g.lineWidth = 2.5; g.beginPath(); g.moveTo(w * 0.42, h * 0.65); g.quadraticCurveTo(w * 0.5, h * 0.72, w * 0.58, h * 0.65); g.stroke(); }],
    // the face marks: brows, the furrow, the nose wings, the mouth and the chin (darken only)
    ['face', (g, w, h) => {
      const X = (x) => w * (0.5 + x / 1.8), Y = (y) => h * (0.5 - y / 1.8); // part units of hs, centred
      g.strokeStyle = 'rgba(20,24,6,0.85)'; g.lineCap = 'round'; g.lineJoin = 'round';
      // a scowl: brows down to the middle, a furrow between them
      g.lineWidth = w * 0.028; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 0.12), Y(0.24)); g.lineTo(X(s * 0.62), Y(0.36)); g.stroke(); }
      g.lineWidth = w * 0.01; g.beginPath(); g.moveTo(X(-0.04), Y(0.34)); g.lineTo(X(-0.02), Y(0.2)); g.moveTo(X(0.04), Y(0.34)); g.lineTo(X(0.02), Y(0.2)); g.stroke();
      // cheek creases from the nose to the mouth corners
      g.lineWidth = w * 0.012; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 0.24), Y(-0.08)); g.quadraticCurveTo(X(s * 0.4), Y(-0.3), X(s * 0.36), Y(-0.48)); g.stroke(); }
      // the mouth: a hard line, turned down
      g.lineWidth = w * 0.02; g.beginPath(); g.moveTo(X(-0.3), Y(-0.48)); g.quadraticCurveTo(X(0), Y(-0.44), X(0.3), Y(-0.5)); g.stroke();
      g.lineWidth = w * 0.01; g.beginPath(); g.moveTo(X(-0.12), Y(-0.66)); g.quadraticCurveTo(X(0), Y(-0.7), X(0.12), Y(-0.66)); g.stroke();
    }],
    // the hanging sash's gold border, triangles and fringe (Karthen pattern; used on the wrap tails)
    ['sash', (g, w, h) => { g.fillStyle = C.sash; g.fillRect(0, 0, w, h); g.fillStyle = C.gold; g.fillRect(w * 0.08, 0, w * 0.06, h * 0.86); g.fillRect(w * 0.86, 0, w * 0.06, h * 0.86); for (let i = 0; i < 3; i++) { const y = h * (0.2 + i * 0.22); g.beginPath(); g.moveTo(w * 0.3, y + h * 0.14); g.lineTo(w * 0.5, y); g.lineTo(w * 0.7, y + h * 0.14); g.closePath(); g.lineWidth = 5; g.strokeStyle = C.gold; g.stroke(); } for (let x = 0; x < w; x += 6) { g.fillStyle = x % 12 ? C.gold : shadeHex(C.gold, 0.7); g.fillRect(x, h * 0.88, 4, h * 0.12); } }],
  ]);
}

// Sizes as people.js: human male 2 units; the orc is 1.1 tall, 1.28 broad, limbs 1.3.
export function makeDriverHD(who, VC, LM) {
  const A = ANCESTRIES.A02, fem = who.sex === 'female';
  const H = A.h * (fem ? 0.95 : 1), W = A.w * (fem ? 0.88 : 1), Tk = A.t * (fem ? 0.86 : 1), HS = A.head * (fem ? 0.97 : 1);
  const P = who.P || '#8e2a1e', S = who.S || '#d8a040';
  // the Karthen turnaround's palette
  const C = { skin: '#7f8c46', skinD: '#5e6a30', hair: '#16100c', shirt: '#d8c49a', leather: '#5a321c', leather2: '#6e4024', boot: '#7a4a28', metal: '#d09a3a', bronze: '#c8862e', trousers: '#5a3626', sash: '#8e2a1e', gold: '#d8a040' };
  const atlas = orcAtlas(C), MAT = hdMaterial(LM, atlas);
  const KL = makeKitHD(atlas), KT = makeKitHD(atlas), KH = makeKitHD(atlas), KU = { [-1]: makeKitHD(atlas), [1]: makeKitHD(atlas) }, KF = { [-1]: makeKitHD(atlas), [1]: makeKitHD(atlas) };
  // joints exactly as people.js, so the rig and animations match
  const hip = 0.95 * H, knee = 0.5 * H, chest = 1.38 * H, sh = 1.56 * H, neck = 1.66 * H;
  const hw = 0.12 * W;
  const skin = { grad: 0.1 };

  // ---------------------------------------------------------------- legs (static)
  const bootTop = 0.46 * H;
  for (const sx of [-1, 1]) {
    const x = sx * hw * 1.05;
    // baggy trousers, gathered into the boots
    KL.add(loft(ringsY([[bootTop - 0.04, 0.1 * Tk, 0.105 * Tk], [bootTop + 0.06, 0.125 * Tk, 0.13 * Tk], [knee + 0.06, 0.15 * Tk, 0.155 * Tk, { oy: 0.01 }], [lerp(knee, hip, 0.55), 0.15 * Tk, 0.15 * Tk], [hip, 0.15 * Tk, 0.15 * Tk], [hip + 0.06, 0.12 * Tk, 0.13 * Tk]], x, 0), { seg: 14, up: [0, 0, 1], dome: 0.2 }), '#ffffff', { cell: 'folds', grad: 0.2 });
    // the boot shaft: tall, flared at the cuff
    const B = (y, a, b, ex) => [y, a * Tk, b * Tk, ex];
    KL.add(loft(ringsY([B(0.04, 0.085, 0.1, { oy: 0.01 }), B(0.12, 0.095, 0.1), B(0.2, 0.09, 0.095), B(bootTop - 0.08, 0.1, 0.105), B(bootTop, 0.118, 0.122)], x, 0), { seg: 14, up: [0, 0, 1], dome: 0.1 }), '#ffffff', { cell: 'boot', grad: 0.25 });
    // the turned cuff
    KL.add(loft(ringsY([B(bootTop - 0.05, 0.124, 0.128), B(bootTop + 0.03, 0.132, 0.136)], x, 0), { seg: 14, up: [0, 0, 1], dome: 0.05 }), C.leather2, { grad: 0.3 });
    // the foot: heel to a broad round toe, with a dark sole
    KL.add(loft([{ x, y: 0.07, z: -0.09, a: 0.075 * Tk, b: 0.07 }, { x, y: 0.075, z: 0.0, a: 0.085 * Tk, b: 0.075 }, { x, y: 0.065, z: 0.12, a: 0.088 * Tk, b: 0.062 }, { x, y: 0.055, z: 0.2, a: 0.075 * Tk, b: 0.05 }], { seg: 12, up: [0, 1, 0], dome: 0.6 }), C.boot, { under: '#2a1a10', underY: 0.025, underSoft: 0.01, grad: 0.3 });
    // straps around the shaft, buckles on the outside
    for (const y of [0.14, 0.26, 0.37]) {
      KL.add(loft(ringsY([[y * H - 0.025, 0.104 * Tk, 0.108 * Tk, { sq: 2.2 }], [y * H + 0.025, 0.104 * Tk, 0.108 * Tk, { sq: 2.2 }]], x, 0), { seg: 16, up: [0, 0, 1], dome: 0.02, sub: 1 }), '#ffffff', { cell: 'bstrap' });
      KL.add(new T.BoxGeometry(0.03, 0.055, 0.03), C.metal, { at: [x + sx * 0.105 * Tk, y * H, 0.0] });
    }
    KL.add(new T.BoxGeometry(0.03, 0.04, 0.04), C.metal, { at: [x + sx * 0.08 * Tk, 0.1, 0.08] });
  }
  // the seat of the trousers
  KL.add(sphere(0.25 * W, 0.15 * H, 0.17 * W), C.trousers, { at: [0, hip + 0.03, -0.01], grad: 0.25 });

  // ---------------------------------------------------------------- torso
  // the trunk as a table of cross-sections: [y above the hip, half width, half depth, forward shift]
  const TR = [[0.0, 0.215, 0.155, 0.0], [0.12, 0.215, 0.16, 0.012], [0.3, 0.24, 0.175, 0.02], [0.43, 0.27, 0.19, 0.025], [0.56, 0.29, 0.18, 0.01], [0.64, 0.25, 0.16, -0.01], [0.71, 0.13, 0.11, 0.0]];
  const trunk = TR.map(([y, a, b, f]) => [hip + y * H, a * W, b * W, { oy: f * W, sq: 2.3 }]);
  // where the trunk's surface is (for straps that lie on it)
  const surf = (x, y, side) => {
    const yy = (y - hip) / H; let i = 0; while (i < TR.length - 2 && TR[i + 1][0] < yy) i++;
    const t = Math.min(1, Math.max(0, (yy - TR[i][0]) / (TR[i + 1][0] - TR[i][0])));
    const a = lerp(TR[i][1], TR[i + 1][1], t) * W, b = lerp(TR[i][2], TR[i + 1][2], t) * W, f = lerp(TR[i][3], TR[i + 1][3], t) * W;
    const k = Math.min(0.999, Math.abs(x) / a);
    return f + side * b * Math.pow(1 - Math.pow(k, 2.3), 1 / 2.3);
  };
  // the shirt: cream and sleeveless, open in a deep V over the chest
  const vNeck = (c, x, y, z) => { const top = hip + 0.71 * H, v0 = chest - 0.06 * H; if (z > 0 && y > v0 && Math.abs(x) < (y - v0) * 0.55 + 0.01) c.set(C.skin); if (y > top - 0.05 * H) c.set(C.skin); };
  KT.add(loft(ringsY(trunk), { seg: 22, up: [0, 0, 1], dome: 0.3 }), C.shirt, { paint: vNeck, grad: 0.18 });
  // pectorals and the trapezius under the skin of the V and the neck
  for (const sx of [-1, 1]) KT.add(sphere(0.12 * W, 0.08 * H, 0.06 * W), C.skin, { at: [sx * 0.085 * W, chest + 0.035 * H, surf(0.085 * W, chest + 0.035 * H, 1) - 0.045], ...skin });
  KT.add(sphere(0.25 * W, 0.08 * H, 0.15 * W), C.skin, { at: [0, sh - 0.02 * H, -0.02], ...skin });
  // the harness: two straps crossing on the chest and the back, over the shoulders
  const strap = (pts, side) => loft(pts.map(([x, y]) => ({ x, y, z: surf(x, y, side) + side * 0.012, a: 0.034 * W, b: 0.011, sq: 6 })), { seg: 8, up: [0, 0, side], side: [1, 0, 0], sub: 4, dome: 0.1 });
  for (const sx of [-1, 1]) for (const side of [1, -1]) {
    const pts = [[sx * 0.2 * W, sh + 0.0 * H], [sx * 0.13 * W, chest + 0.02 * H], [0, hip + 0.33 * H], [-sx * 0.13 * W, hip + 0.18 * H], [-sx * 0.19 * W, hip + 0.09 * H]];
    KT.add(strap(pts, side), '#ffffff', { cell: 'strap', uvMap: (u, v) => [u, v * 1.4 % 1] });
  }
  // over the shoulder tops, joining front and back
  for (const sx of [-1, 1]) KT.add(loft([{ x: sx * 0.2 * W, y: sh - 0.01 * H, z: surf(0.2 * W, sh, 1) }, { x: sx * 0.22 * W, y: sh + 0.045 * H, z: 0 }, { x: sx * 0.2 * W, y: sh - 0.01 * H, z: surf(0.2 * W, sh, -1) }].map((p) => ({ ...p, a: 0.036 * W, b: 0.012, sq: 6 })), { seg: 8, up: [0, 1, 0], side: [1, 0, 0], sub: 4, dome: 0.1 }), '#ffffff', { cell: 'strap' });
  // the ring where the straps cross, front and back
  for (const side of [1, -1]) KT.add(new T.TorusGeometry(0.045, 0.014, 6, 14), C.metal, { at: [0, hip + 0.33 * H, surf(0, hip + 0.33 * H, side) + side * 0.025] });
  // bronze discs on the shoulders, over the straps
  for (const sx of [-1, 1]) {
    const at = [sx * 0.2 * W, sh - 0.005 * H, surf(0.2 * W, sh - 0.01 * H, 1) + 0.02];
    const q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(sx * 0.35, 0.45, 0.82).normalize()), rot = new T.Euler().setFromQuaternion(q).toArray().slice(0, 3);
    KT.add(new T.CylinderGeometry(0.08 * W, 0.085 * W, 0.03, 20), C.bronze, { at, rot, grad: 0.4 });
    KT.add(new T.TorusGeometry(0.082 * W, 0.013, 6, 20).rotateX(Math.PI / 2), shadeHex(C.bronze, 0.7), { at, rot });
    KT.add(sphere(0.028, 0.028, 0.028, 8, 6), '#f0c870', { at: [at[0] + sx * 0.006, at[1] + 0.008, at[2] + 0.016] });
  }
  // the belt, the big ring buckle and the cloth wrapped below it
  const beltY = hip + 0.06 * H, beltA = 0.225 * W, beltB = 0.17 * W;
  KT.add(loft(ringsY([[beltY - 0.06 * H, beltA * 1.02, beltB * 1.02, { oy: 0.012 * W }], [beltY + 0.06 * H, beltA * 1.02, beltB * 1.02, { oy: 0.012 * W }]]), { seg: 24, up: [0, 0, 1], sub: 1, dome: 0.02 }), '#ffffff', { cell: 'belt', uvMap: (u, v) => [(u * 3) % 1, v] });
  KT.add(new T.TorusGeometry(0.07 * W, 0.022, 8, 18), C.metal, { at: [0, beltY, beltB + 0.04] });
  KT.add(new T.BoxGeometry(0.05, 0.11, 0.03), shadeHex(C.metal, 0.8), { at: [0.06 * W, beltY, beltB + 0.03] });
  KT.add(loft(ringsY([[hip - 0.06 * H, 0.24 * W, 0.18 * W, { oy: 0.01 }], [hip - 0.0 * H, 0.235 * W, 0.18 * W, { oy: 0.012 }]]), { seg: 24, up: [0, 0, 1], sub: 1, dome: 0.05 }), '#ffffff', { cell: 'wrap', uvMap: (u, v) => [(u * 2) % 1, v] });
  // the wrap's knot on the hip
  KT.add(sphere(0.06, 0.05, 0.05), C.sash, { at: [0.2 * W, hip - 0.02 * H, 0.08], grad: 0.3 });

  // ---------------------------------------------------------------- arms (bare and huge)
  const armR = 0.078 * Tk * 1.28, upper = 0.3 * H, fore = 0.27 * H, joints = {};
  for (const sx of [-1, 1]) {
    const s = V(sx * 0.27 * W, sh - 0.04 * H, 0);
    const e = s.clone().add(V(sx * 0.03, -upper * 0.75, upper * 0.62));
    const hnd = e.clone().add(V(-sx * 0.06 * W, -fore * 0.1, fore * 0.98));
    joints[sx] = { s, e, h: hnd };
    const at = (a, b, t) => a.clone().lerp(b, t);
    const ring = (a, b, t, ra, rb, ex = {}) => { const p = at(a, b, t); return [p.x, p.y, p.z, ra, rb, ex]; };
    // the upper arm: a round deltoid cap, the bicep swelling forward, tapering to the elbow
    KU[sx].add(loft(ringsP([ring(s, e, -0.12, armR * 0.9, armR * 0.9), ring(s, e, 0.08, armR * 1.25, armR * 1.2), ring(s, e, 0.35, armR * 1.2, armR * 1.15), ring(s, e, 0.6, armR * 1.12, armR * 1.22, { oy: armR * 0.1 }), ring(s, e, 0.9, armR * 0.95, armR * 0.95), ring(s, e, 1.08, armR * 0.85, armR * 0.85)]), { seg: 14, up: [0, 0, 1], dome: 0.6 }), C.skin, { cell: 'muscle', ...skin });
    KU[sx].add(sphere(armR * 1.35, armR * 1.15, armR * 1.25), C.skin, { at: s.clone().add(V(sx * armR * 0.25, armR * 0.05, 0)).toArray(), ...skin });
    // the forearm: thick under the elbow, tapering to the wrist, in a riveted bracer
    KF[sx].add(loft(ringsP([ring(e, hnd, -0.1, armR * 0.88, armR * 0.88), ring(e, hnd, 0.18, armR * 1.12, armR * 1.06), ring(e, hnd, 0.5, armR * 0.98, armR * 0.92), ring(e, hnd, 0.86, armR * 0.78, armR * 0.72), ring(e, hnd, 0.98, armR * 0.72, armR * 0.68)]), { seg: 14, up: [0, 1, 0], dome: 0.5 }), C.skin, { cell: 'muscle', ...skin });
    KF[sx].add(loft(ringsP([ring(e, hnd, 0.4, armR * 1.04, armR * 0.99), ring(e, hnd, 0.66, armR * 0.96, armR * 0.9), ring(e, hnd, 0.92, armR * 0.86, armR * 0.8)]), { seg: 16, up: [0, 1, 0], dome: 0.05, sub: 2 }), '#ffffff', { cell: 'bracer', grad: 0.15 });
    // a big fist round the reins: palm, curled fingers in a row, the thumb over them
    const hc = hnd.clone().add(V(0, 0, 0.05));
    KF[sx].add(sphere(0.08 * Tk, 0.075 * Tk, 0.085 * Tk), C.skin, { at: hc.toArray(), ...skin });
    for (let i = 0; i < 4; i++) KF[sx].add(sphere(0.026 * Tk, 0.032 * Tk, 0.034 * Tk, 8, 6), C.skin, { at: hc.clone().add(V((i - 1.5) * 0.034 * Tk * -sx * 0.6 - sx * 0.01, -0.045 * Tk + Math.abs(i - 1.5) * 0.006, 0.055 * Tk)).toArray(), ...skin });
    KF[sx].add(sphere(0.026 * Tk, 0.026 * Tk, 0.045 * Tk, 8, 6), C.skin, { at: hc.clone().add(V(-sx * 0.055 * Tk, 0.02, 0.04 * Tk)).toArray(), rot: [0.3, sx * 0.5, 0], ...skin });
  }

  // ---------------------------------------------------------------- neck and head
  const hs = 0.17 * HS * Math.min(1.15, Math.sqrt(H) + 0.12), hc = neck + 0.17 * H * HS;
  // a thick bull neck, sloping into the trapezius
  KH.add(loft(ringsY([[neck - 0.03, 0.12 * W, 0.11 * W], [neck + 0.06 * H, 0.1 * Tk, 0.095 * Tk], [hc - hs * 0.2, 0.085 * Tk, 0.09 * Tk, { oy: 0.01 }]]), { seg: 14, up: [0, 0, 1], dome: 0.2 }), C.skin, skin);
  // the skull and a broad square jaw (a table of [y, half width, half depth, forward shift] in hs)
  const HD = [[-0.92, 0.42, 0.36, 0.3], [-0.78, 0.66, 0.6, 0.24], [-0.45, 0.8, 0.8, 0.12], [-0.1, 0.82, 0.88, 0.04], [0.25, 0.8, 0.92, 0], [0.55, 0.74, 0.86, -0.05], [0.78, 0.5, 0.62, -0.08]];
  const headG = loft(HD.map(([y, a, b, f]) => ({ x: 0, y: y * hs, z: 0, a: a * hs, b: b * hs, oy: f * hs, sq: 2.25 })), { seg: 20, up: [0, 0, 1], dome: 0.55, sub: 3 });
  KH.add(headG, C.skin, { at: [0, hc, 0], ...skin, front: { cell: 'face', x0: -0.9 * hs, x1: 0.9 * hs, y0: -0.9 * hs, y1: 0.9 * hs, minNz: 0.3 } });
  // a heavy brow ridge, the broad flat nose and cheekbones
  KH.add(loft([{ x: -0.62 * hs, y: 0.3 * hs, z: 0.62 * hs, a: 0.12 * hs, b: 0.1 * hs }, { x: -0.2 * hs, y: 0.22 * hs, z: 0.86 * hs, a: 0.13 * hs, b: 0.12 * hs }, { x: 0, y: 0.2 * hs, z: 0.88 * hs, a: 0.1 * hs, b: 0.1 * hs }, { x: 0.2 * hs, y: 0.22 * hs, z: 0.86 * hs, a: 0.13 * hs, b: 0.12 * hs }, { x: 0.62 * hs, y: 0.3 * hs, z: 0.62 * hs, a: 0.12 * hs, b: 0.1 * hs }], { seg: 10, up: [0, 1, 0], side: [0, 0, 1], sub: 4 }), C.skin, { at: [0, hc, 0], ...skin, dark: 0.92 });
  KH.add(loft([{ x: 0, y: 0.12 * hs, z: 0.84 * hs, a: 0.09 * hs, b: 0.06 * hs }, { x: 0, y: -0.12 * hs, z: 0.98 * hs, a: 0.16 * hs, b: 0.1 * hs }, { x: 0, y: -0.22 * hs, z: 0.98 * hs, a: 0.22 * hs, b: 0.12 * hs }], { seg: 12, up: [0, 0, 1], dome: 0.5, sub: 3 }), C.skin, { at: [0, hc, 0], ...skin });
  for (const sx of [-1, 1]) {
    KH.add(sphere(0.04 * hs, 0.035 * hs, 0.03 * hs, 8, 6), '#1c1e08', { at: [sx * 0.08 * hs, hc - 0.25 * hs, 1.07 * hs] });
    KH.add(sphere(0.16 * hs, 0.12 * hs, 0.14 * hs), C.skin, { at: [sx * 0.46 * hs, hc - 0.14 * hs, 0.74 * hs], ...skin });
    // eyes: small and fierce, set deep under the brow
    KH.add(sphere(0.15 * hs, 0.1 * hs, 0.07 * hs, 12, 8), '#f4ead0', { at: [sx * 0.33 * hs, hc + 0.06 * hs, 0.86 * hs], rot: [0, sx * 0.4, sx * 0.12], grad: 0 });
    KH.add(sphere(0.065 * hs, 0.08 * hs, 0.03 * hs, 10, 6), '#5a3a10', { at: [sx * 0.29 * hs, hc + 0.06 * hs, 0.915 * hs], rot: [0, sx * 0.4, 0], grad: 0 });
    KH.add(sphere(0.035 * hs, 0.045 * hs, 0.02 * hs, 8, 6), '#100804', { at: [sx * 0.285 * hs, hc + 0.06 * hs, 0.94 * hs], rot: [0, sx * 0.4, 0], grad: 0 });
    KH.add(sphere(0.02 * hs, 0.02 * hs, 0.01 * hs, 6, 4), '#ffffff', { at: [sx * 0.27 * hs, hc + 0.09 * hs, 0.95 * hs], grad: 0 });
    // the eyelid: a heavy fold over the top of the eye
    KH.add(loft([{ x: sx * 0.17 * hs, y: 0.12 * hs, z: 0.9 * hs, a: 0.03 * hs, b: 0.03 * hs }, { x: sx * 0.33 * hs, y: 0.15 * hs, z: 0.9 * hs, a: 0.055 * hs, b: 0.04 * hs }, { x: sx * 0.49 * hs, y: 0.11 * hs, z: 0.78 * hs, a: 0.03 * hs, b: 0.03 * hs }], { seg: 8, up: [0, 1, 0], side: [0, 0, 1], sub: 3 }), C.skinD, { at: [0, hc, 0], grad: 0 });
    // tusks from the lower jaw
    KH.add(tube([[sx * 0.3 * hs, -0.62 * hs, 0.86 * hs], [sx * 0.34 * hs, -0.42 * hs, 0.96 * hs], [sx * 0.32 * hs, -0.22 * hs, 0.98 * hs]], 0.08 * hs, 0.015 * hs, 8), '#f2e8cc', { at: [0, hc, 0], grad: 0.3 });
    // pointed ears swept back, with a gold ring
    KH.add(loft([{ x: sx * 0.76 * hs, y: 0.02 * hs, z: -0.05 * hs, a: 0.18 * hs, b: 0.05 * hs }, { x: sx * 0.95 * hs, y: 0.18 * hs, z: -0.2 * hs, a: 0.12 * hs, b: 0.04 * hs }, { x: sx * 1.12 * hs, y: 0.36 * hs, z: -0.36 * hs, a: 0.03 * hs, b: 0.02 * hs }], { seg: 10, up: [1, 0, 0], side: [0, 0, 1], sub: 3, dome: 0.6 }), C.skin, { at: [0, hc, 0], ...skin });
    KH.add(new T.TorusGeometry(0.07 * hs, 0.02 * hs, 6, 12), C.gold, { at: [sx * 0.86 * hs, hc - 0.1 * hs, -0.06 * hs], rot: [0, Math.PI / 2, 0] });
  }
  // hair: a black crest from the brow to the crown, shaved sides, and a long braided tail
  // bound with gold rings down the back
  const crest = []; for (let i = 0; i <= 7; i++) { const a = -0.35 + i * 0.36, R = 0.9 + 0.2 * Math.sin(Math.min(1, i / 5) * Math.PI * 0.9); crest.push({ x: 0, y: Math.cos(a) * R * hs + 0.02 * hs, z: -Math.sin(a) * R * hs + 0.04 * hs, a: 0.16 * hs, b: 0.3 * hs }); }
  KH.add(loft(crest.reverse(), { seg: 10, up: [0, 1, 0], side: [1, 0, 0], sub: 3, dome: 0.4 }), C.hair, { at: [0, hc, 0], grad: 0.35 });
  // stubble shadow on the shaved sides
  const braid = [[0, 0.55, -0.85], [0, 0.1, -1.05], [0, -0.6, -1.08], [0, -1.4, -1.2], [0, -2.4, -1.4], [0, -3.4, -1.45], [0, -4.2, -1.4]].map(([x, y, z]) => V(x, hc + y * hs, z * hs));
  const bc = new T.CatmullRomCurve3(braid);
  const NB = 18;
  for (let i = 0; i <= NB; i++) {
    const t = i / NB, p = bc.getPointAt(t), r = (0.17 - 0.08 * t) * hs, sxo = (i % 2 ? 1 : -1) * r * 0.35;
    KH.add(sphere(r * 1.05, r * 1.3, r * 0.95, 10, 8), C.hair, { at: [p.x + sxo, p.y, p.z], rot: [0.3, 0, (i % 2 ? 1 : -1) * 0.5], grad: 0.3 });
  }
  for (const t of [0.12, 0.45, 0.8]) { const p = bc.getPointAt(t), tg = bc.getTangentAt(t); const g = new T.TorusGeometry((0.2 - 0.08 * t) * hs, 0.035 * hs, 6, 14); g.lookAt(tg); KH.add(g, C.gold, { at: p.toArray() }); }

  // ---------------------------------------------------------------- assemble the rig
  const g = new T.Group();
  const part = (kit, at) => { const m = kit.build(MAT); m.geometry.translate(-at.x, -at.y, -at.z); return m; };
  const hipP = V(0, hip, 0), neckP = V(0, neck, 0);
  g.add(KL.build(MAT));
  const torso = new T.Group(); torso.position.copy(hipP); g.add(torso); torso.add(part(KT, hipP));
  const head = new T.Group(); head.position.copy(neckP).sub(hipP); torso.add(head); head.add(part(KH, neckP));
  const arms = {};
  for (const sx of [-1, 1]) {
    const J = joints[sx], u = new T.Group(), f = new T.Group(), hand = new T.Object3D();
    u.position.copy(J.s).sub(hipP); torso.add(u); u.add(part(KU[sx], J.s));
    f.position.copy(J.e).sub(J.s); u.add(f); f.add(part(KF[sx], J.e));
    hand.position.copy(J.h).sub(J.e).add(V(0, 0, 0.04)); f.add(hand);
    const S0 = J.s.clone().sub(hipP), E0 = J.e.clone().sub(hipP), H0 = J.h.clone().sub(hipP);
    arms[sx] = { u, f, hand, S: S0, E: E0, H: H0, a: E0.distanceTo(S0), b: H0.distanceTo(E0), du: E0.clone().sub(S0).normalize(), df: H0.clone().sub(E0).normalize() };
  }
  // the stable's colours: the long sash panels hanging from the belt, front and back, with
  // the emblem (the back one streams behind at speed, as the old tabard did)
  const tex = tabardTexture(P, S, who.emblem || 'wheel');
  const tmat = LM ? LM({ map: tex, side: T.DoubleSide, flatShading: false }) : new T.MeshToonMaterial({ map: tex, side: T.DoubleSide });
  const panel = (w, h, sag) => {
    const pg = new T.PlaneGeometry(w, h, 6, 8), p = pg.attributes.position, uv = pg.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = (h / 2 - y) / h; p.setXYZ(i, x * (1 + t * 0.12), y - h / 2, sag * Math.sin(t * Math.PI) - Math.cos((x / w) * Math.PI) * 0.02); uv.setXY(i, x / w + 0.5, 1 - t); }
    pg.computeVertexNormals(); return pg;
  };
  const pw = 0.3 * W, ph = 0.6 * H;
  const front = new T.Mesh(panel(pw, ph, 0.03), tmat); front.position.set(0, beltY - 0.04 * H - hip, beltB + 0.06); front.rotation.x = -0.12; front.castShadow = true; torso.add(front);
  const back = new T.Group(); back.position.set(0, beltY - 0.04 * H - hip, -beltB - 0.03); torso.add(back);
  const bm = new T.Mesh(panel(pw, ph, 0.03), tmat); bm.rotation.y = Math.PI; bm.castShadow = true; back.add(bm);
  const step = Math.max(0, (0.85 - H) * 0.9);
  g.userData = { step, height: 2 * H, hd: true };
  const rig = { torso, head, arms, H, W, hip, sh: sh - hip, neck: neck - hip, chest: chest - hip, rest: { torso: torso.position.clone() } };
  return { group: g, cape: back, step, rig };
}
