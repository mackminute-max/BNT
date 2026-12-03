// The nine racing beasts, built from Mack's turnaround library (2026-11-29), each in
// three coats. Every beast is a painted quadruped: the torso, neck, tail, mane and tack
// merge into one mesh, the head is its own mesh (it nods), and each leg hangs from a
// pivot so the race loop can swing it. Beasts face +z with their hooves at y = 0.
import * as T from 'three';
import {makeKit,lathe,blob,limb,slab,horn,shade,mix} from './paint.js';

// c coat, d dark points (mane, tail, muzzle), l light (belly, socks, ruff), k horn/antler
export const COATS = {
  B01: [{ name: 'Bay', c: '#7a3a1c', d: '#24140c', l: '#ead6b0', k: '#3a2a20' }, { name: 'Black', c: '#2c2422', d: '#121010', l: '#dcd0bc', k: '#2a2420' }, { name: 'Grey', c: '#a6a6a2', d: '#4e4a48', l: '#ece8e0', k: '#3a3632' }],
  B02: [{ name: 'Brown', c: '#7a4a2a', d: '#3a2414', l: '#e2bc7c', k: '#d8c49a' }, { name: 'Dark', c: '#4a3220', d: '#22150e', l: '#b89058', k: '#cbb88e' }, { name: 'Pale', c: '#b08a62', d: '#5a4028', l: '#f0dcae', k: '#e0d0aa' }],
  B03: [{ name: 'Copper', c: '#9a4a1e', d: '#40200f', l: '#c8743a', k: '#efe4c8' }, { name: 'Black', c: '#2e2420', d: '#141010', l: '#5e4c40', k: '#e8dcc0' }, { name: 'Tawny', c: '#a8784a', d: '#5a3a20', l: '#d2a474', k: '#f0e6cc' }],
  B04: [{ name: 'Golden', c: '#c8945a', d: '#6a4a2a', l: '#f2dfb4', k: '#3a2a20' }, { name: 'Russet', c: '#a05a32', d: '#4a2a18', l: '#ecccA4', k: '#3a2a20' }, { name: 'Fawn', c: '#b8a080', d: '#5a4a38', l: '#f2e6ce', k: '#3a2a20' }],
  B05: [{ name: 'Brown', c: '#8a6a4a', d: '#4a3624', l: '#dccbac', k: '#c8a070' }, { name: 'Cream', c: '#d8ccb0', d: '#7a6a54', l: '#f2ead8', k: '#b8946a' }, { name: 'Dark', c: '#4a3e34', d: '#241e18', l: '#a8988a', k: '#d4b488' }],
  B06: [{ name: 'Rust', c: '#7e3418', d: '#341a0e', l: '#d4642a', k: '#e2d4b0' }, { name: 'Dark', c: '#3e2a20', d: '#1a120e', l: '#8a5a30', k: '#d8caa8' }, { name: 'Dun', c: '#9a7a52', d: '#4a3624', l: '#cfa462', k: '#ece0c0' }],
  B07: [{ name: 'Rust', c: '#9a4a22', d: '#341c10', l: '#ecca94', k: '#2a201a' }, { name: 'Grey', c: '#7a7672', d: '#2c2826', l: '#dcd6cc', k: '#2a2624' }, { name: 'Black', c: '#2a2624', d: '#100e0e', l: '#8e867c', k: '#1a1616' }],
  B08: [{ name: 'Ember', c: '#c0441e', d: '#7a2410', l: '#eed2a0', k: '#f0e2c0' }, { name: 'Moss', c: '#3e7a3a', d: '#1e4a22', l: '#e2daa2', k: '#ece2c0' }, { name: 'Tide', c: '#3a5a9a', d: '#1e2e5a', l: '#dae2ea', k: '#ece6d8' }],
  B09: [{ name: 'Gold', c: '#d08a2a', d: '#4a2a14', l: '#f6e6c2', k: '#3a2c22' }, { name: 'Sand', c: '#c8a878', d: '#5a4430', l: '#f6eedc', k: '#4a3a2c' }, { name: 'Dusk', c: '#8a5a4a', d: '#2e1e1c', l: '#ecccac', k: '#2a201c' }],
};

// body plan per species: torso length and radius, leg length and thickness, neck length,
// angle (0 = upright, larger leans forward) and radius, head kind and size, and features
export const PLAN = {
  B01: { len: 1.75, r: 0.44, w: 0.92, legL: 1.22, legT: 0.1, neckL: 0.95, neckA: 0.58, neckR: 0.25, head: 'horse', hs: 1.2, mane: 'hair', tail: 'hair', foot: 'hoof', feather: true },
  B02: { len: 1.75, r: 0.43, w: 0.9, legL: 1.38, legT: 0.085, neckL: 0.85, neckA: 0.42, neckR: 0.23, head: 'elk', hs: 1.15, mane: 'ruff', tail: 'stub', foot: 'cloven', rump: true },
  B03: { len: 1.8, r: 0.56, w: 0.95, legL: 0.72, legT: 0.13, neckL: 0.32, neckA: 1.15, neckR: 0.42, head: 'boar', hs: 1.2, mane: 'crest', tail: 'thin', foot: 'cloven', shag: true },
  B04: { len: 1.45, r: 0.35, w: 0.88, legL: 1.5, legT: 0.066, neckL: 0.8, neckA: 0.36, neckR: 0.16, head: 'strider', hs: 1, mane: null, tail: 'stub', foot: 'cloven', spots: true, socks: 0.45 },
  B05: { len: 1.5, r: 0.52, w: 0.96, legL: 0.95, legT: 0.09, neckL: 0.45, neckA: 0.85, neckR: 0.3, head: 'ram', hs: 1.1, mane: null, tail: 'stub', foot: 'cloven', fleece: true, socks: 0.6 },
  B06: { len: 1.9, r: 0.6, w: 0.96, legL: 0.98, legT: 0.14, neckL: 0.3, neckA: 1.1, neckR: 0.46, head: 'bison', hs: 1.25, mane: 'hump', tail: 'tuft', foot: 'cloven', shag: true },
  B07: { len: 1.6, r: 0.4, w: 0.9, legL: 1.05, legT: 0.09, neckL: 0.5, neckA: 0.95, neckR: 0.27, head: 'wolf', hs: 1.15, mane: 'wolfruff', tail: 'bushy', foot: 'paw', socks: 0.55, belly: true, shag: true },
  B08: { len: 1.7, r: 0.42, w: 0.92, legL: 0.92, legT: 0.12, neckL: 0.9, neckA: 0.5, neckR: 0.2, head: 'drake', hs: 1.15, mane: 'spines', tail: 'reptile', foot: 'claw', belly: true, scales: true },
  B09: { len: 1.6, r: 0.4, w: 0.88, legL: 1.38, legT: 0.08, neckL: 0.85, neckA: 0.55, neckR: 0.2, head: 'antelope', hs: 1.05, mane: 'short', tail: 'tuft', foot: 'cloven', stripes: true, socks: 0.4 },
};
export const BEAST_IDS = Object.keys(PLAN);

const V = (x, y, z) => new T.Vector3(x, y, z);
// a part that lies along +z (lathe built along y, then turned)
const alongZ = (g) => g.rotateX(Math.PI / 2);

export function makeBeast(speciesId, coatIdx, P, S, VC) {
  const sp = PLAN[speciesId] ? speciesId : 'B01', p = PLAN[sp];
  const C = COATS[sp][((coatIdx | 0) % 3 + 3) % 3];
  const { len, r, w, legL, legT } = p, h = len / 2;
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const K = makeKit(), KN = makeKit(), KT = makeKit();
  const fj = p.shag ? 0.09 : p.fleece ? 0.12 : 0.05;
  // ---- torso: chest forward (+z), rump back; belly, spots and stripes painted in
  const paintCoat = (c, x, y, z) => {
    if (p.belly && y < -r * 0.45) c.lerp(new T.Color(C.l), Math.min(1, (-r * 0.45 - y) / (r * 0.25)));
    if (p.spots && y > -r * 0.2) { const n = Math.sin(x * 23 + z * 7.3) * Math.sin(z * 19 - y * 5.1); if (n > 0.55) c.lerp(new T.Color(C.l), 0.85); }
    if (p.stripes && y > -r * 0.6 && Math.abs(Math.sin(z * 9 + y * 2.2)) < 0.2 && z < h * 0.5) c.lerp(new T.Color(C.l), 0.8);
    if (p.rump && z < -h * 0.65) c.lerp(new T.Color(C.l), Math.min(1, (-h * 0.65 - z) / 0.15));
  };
  const torso = alongZ(lathe([[0.001, -h], [r * 0.62, -h + 0.05], [r * 0.92, -h * 0.72], [r * 0.98, -h * 0.35], [r * 0.9, 0], [r * 0.96, h * 0.4], [r * 1.0, h * 0.68], [r * 0.72, h * 0.95], [0.001, h]], 12));
  torso.scale(w, 1.05, 1);
  K.add(torso, C.c, { facet: p.fleece ? 0.35 : 0.12, jit: fj, grad: 0.3, paint: paintCoat });
  // shoulders and haunches give the side view its muscle
  for (const sx of [-1, 1]) {
    K.add(blob(r * 0.38, r * 0.62, r * 0.48, 1).translate(sx * r * 0.62 * w, r * 0.02, h * 0.5), C.c, { facet: 0.1, jit: fj, paint: paintCoat });
    K.add(blob(r * 0.42, r * 0.66, r * 0.55, 1).translate(sx * r * 0.6 * w, r * 0.06, -h * 0.55), C.c, { facet: 0.1, jit: fj, paint: paintCoat });
  }
  if (p.fleece) for (let i = 0; i < 9; i++) K.add(blob(r * 0.4, r * 0.34, r * 0.4, 0), mix(C.c, C.l, 0.25), { at: [((i % 3) - 1) * r * 0.5, r * 0.62, (Math.floor(i / 3) - 1) * h * 0.55], facet: 0.3, jit: 0.12 });
  // ---- neck, from the top of the chest, leaning forward by neckA
  const nb = V(0, r * 0.25, h * 0.72), nr = p.neckR;
  const neckTop = nb.clone().add(V(0, Math.cos(p.neckA) * p.neckL, Math.sin(p.neckA) * p.neckL));
  KN.add(lathe([[nr * 1.45, -0.1], [nr * 1.25, p.neckL * 0.3], [nr, p.neckL * 0.75], [nr * 0.9, p.neckL * 1.05], [0.001, p.neckL * 1.12]], 9), C.c, { at: nb.toArray(), rot: [p.neckA, 0, 0], scale: [w, 1, 1.1], facet: 0.08, jit: fj, paint: p.belly ? (c, x, y, z) => { if (z > nr * 0.4) c.lerp(new T.Color(C.l), 0.85); } : null });
  // ---- manes, crests and humps
  if (p.mane === 'hair') KN.add(slab(0.1, 0.2, 0.08, 0.14, p.neckL * 1.08).translate(0, 0, -nr * 0.9), C.d, { at: nb.toArray(), rot: [p.neckA, 0, 0], facet: 0.2, jit: 0.1 });
  if (p.mane === 'short') KN.add(slab(0.05, 0.1, 0.04, 0.08, p.neckL * 1.02).translate(0, 0, -nr * 0.95), C.d, { at: nb.toArray(), rot: [p.neckA, 0, 0], facet: 0.15 });
  if (p.mane === 'ruff') KN.add(blob(nr * 1.6, nr * 1.9, nr * 1.5, 1), C.l, { at: [0, nb.y + p.neckL * 0.25, nb.z + p.neckL * 0.2], rot: [p.neckA, 0, 0], facet: 0.35, jit: 0.1 });
  if (p.mane === 'wolfruff') { K.add(blob(r * 0.95 * w, r * 0.95, r * 0.75, 1), C.d, { at: [0, r * 0.25, h * 0.6], facet: 0.4, jit: 0.12 }); K.add(blob(nr * 1.1, nr * 1.2, nr, 1), C.l, { at: [0, -r * 0.2, h * 0.92], facet: 0.35 }); }
  if (p.mane === 'hump') { K.add(blob(r * 1.05 * w, r * 0.95, h * 0.55, 1).translate(0, r * 0.45, h * 0.35), C.l, { facet: 0.4, jit: 0.14, under: C.c, underY: r * 0.05 }); K.add(blob(r * 0.85, r * 0.75, r * 0.6, 1), C.l, { at: [0, -r * 0.2, h * 0.85], facet: 0.4, jit: 0.14 }); }
  if (p.mane === 'crest') for (let i = 0; i < 8; i++) K.add(new T.ConeGeometry(0.07, 0.3 - Math.abs(i - 3) * 0.03, 4), C.d, { at: [0, r * 0.95 + 0.06, h * 0.75 - i * len * 0.11], rot: [-0.4, 0, 0], jit: 0.1 });
  if (p.mane === 'spines') {
    for (let i = 0; i < 7; i++) K.add(new T.ConeGeometry(0.06, 0.26 - i * 0.012, 4), C.d, { at: [0, r * 1.0 + 0.04, h * 0.7 - i * len * 0.14], rot: [-0.5, 0, 0] });
    for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4; KN.add(new T.ConeGeometry(0.05, 0.2, 4), C.d, { at: nb.clone().lerp(neckTop, t).add(V(0, nr * Math.sin(p.neckA) * 0.9, -nr * Math.cos(p.neckA) * 0.9)).toArray(), rot: [p.neckA - 0.5, 0, 0] }); }
  }
  // ---- tails
  const rump = [0, r * 0.45, -h * 0.95], tailAt = p.tail === 'bushy' ? [0, r * 0.45, -h * 0.9] : p.tail === 'reptile' ? [0, r * 0.1, -h * 0.82] : rump;
  if (p.tail === 'hair') KT.add(horn([[0, 0, 0], [0, -0.12, -0.25], [0, -0.6, -0.4], [0, -1.05, -0.36]], 0.13, 0.07, 6), C.d, { at: rump, facet: 0.25, jit: 0.12 });
  if (p.tail === 'stub') K.add(blob(0.1, 0.16, 0.08, 0), p.rump || p.socks ? C.l : C.c, { at: [0, r * 0.35, -h - 0.02], rot: [0.5, 0, 0], facet: 0.2 });
  if (p.tail === 'thin') { KT.add(horn([[0, 0, 0], [0, -0.15, -0.12], [0, -0.42, -0.14]], 0.035, 0.02, 4), C.c, { at: rump }); KT.add(blob(0.05, 0.1, 0.05, 0), C.d, { at: [0, rump[1] - 0.46, rump[2] - 0.14] }); }
  if (p.tail === 'tuft') { KT.add(horn([[0, 0, 0], [0, -0.2, -0.1], [0, -0.6, -0.12]], 0.04, 0.025, 4), C.c, { at: rump }); KT.add(blob(0.08, 0.16, 0.08, 0), C.d, { at: [0, rump[1] - 0.7, rump[2] - 0.12], facet: 0.3 }); }
  if (p.tail === 'bushy') KT.add(horn([[0, 0, 0], [0, -0.04, -0.3], [0, -0.22, -0.62], [0, -0.42, -0.8]], 0.13, 0.09, 6), C.c, { at: [0, r * 0.45, -h * 0.9], facet: 0.35, jit: 0.12, under: C.l, underY: -0.34, underSoft: 0.15 });
  if (p.tail === 'reptile') {
    KT.add(horn([[0, 0, 0], [0, -0.15, -0.5], [0, -0.45, -1.1], [0.05, -0.75, -1.7], [0.15, -0.95, -2.2]], r * 0.62, 0.03, 7), C.c, { at: [0, r * 0.1, -h * 0.82], facet: 0.08, paint: (c, x, y) => { if (y < -0.05 - r * 0.25) c.lerp(new T.Color(C.l), 0.7); } });
    for (let i = 0; i < 5; i++) KT.add(new T.ConeGeometry(0.05, 0.18, 4), C.d, { at: [0.01 * i, r * 0.5 - 0.12 - i * 0.17, -h * 0.82 - 0.3 - i * 0.38], rot: [-0.9, 0, 0] });
  }
  // ---- tack: blanket in the house colour with a trim hem, breast collar in the trim
  const blanket = slab(r * 2.05 * w, h * 0.95, r * 1.9 * w, h * 0.9, 0.08);
  K.add(blanket, P, { at: [0, r * 0.96, -h * 0.05], facet: 0.03, grad: 0.1 });
  for (const sx of [-1, 1]) {
    const x = sx * (r * 1.0 * w + 0.03);
    K.add(new T.BoxGeometry(0.05, r * 0.7, h * 0.9), P, { at: [x, r * 0.62, -h * 0.05], rot: [0, 0, sx * 0.12], grad: 0.15 });
    K.add(new T.BoxGeometry(0.07, 0.08, h * 0.94), S, { at: [x + sx * 0.03, r * 0.28, -h * 0.05], rot: [0, 0, sx * 0.12], grad: 0 });
  }
  K.add(new T.TorusGeometry(nr * 1.3, 0.045, 4, 10), S, { at: [0, nb.y + 0.08, nb.z + 0.03], rot: [p.neckA + Math.PI / 2, 0, 0], scale: [w, 1, 1] });
  const bodyMesh = K.build(VC); body.add(bodyMesh);
  // the neck bends at its base; the head rides on top of it
  const neck = new T.Group(); neck.position.copy(nb); body.add(neck);
  const nm = KN.build(VC); nm.geometry.translate(-nb.x, -nb.y, -nb.z); neck.add(nm);
  // the tail swings from the rump
  let tail = null;
  if (KT.count) { tail = new T.Group(); tail.position.set(...tailAt); body.add(tail); const tm = KT.build(VC); tm.geometry.translate(-tailAt[0], -tailAt[1], -tailAt[2]); tail.add(tm); }
  // ---- head
  const head = new T.Group(); head.position.copy(neckTop).sub(nb); head.scale.setScalar(p.hs); neck.add(head);
  buildHead(p.head, C, S, head, VC);
  // ---- legs
  const legs = [], drop = r * 0.42;
  for (const [sx, front] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) {
    const pivot = new T.Group(); pivot.position.set(sx * r * 0.52 * w, -drop, front ? h * 0.55 : -h * 0.58);
    const L = legL, t = legT, UK = makeKit(), LK = makeKit(), knee = -L * 0.48, sock = p.socks ? -L * (1 - p.socks) : null;
    const legPaint = { facet: 0.06, jit: fj * 0.8, ...(sock != null ? { under: C.l, underY: sock, underSoft: 0.06 } : {}) };
    UK.add(limb(t * (front ? 2.0 : 2.5), t * 1.1, L * 0.5, 8).translate(0, 0.05, front ? 0 : -0.03), C.c, legPaint);
    LK.add(limb(t * 1.05, t * 0.85, L * 0.45, 7).translate(0, -L * 0.48, front ? 0.01 : -0.06), C.c, legPaint);
    const fz = front ? 0.01 : -0.06;
    if (p.feather) LK.add(lathe([[t * 0.9, -L * 0.72], [t * 1.6, -L * 0.88], [t * 2.0, -L * 0.96], [t * 1.7, -L + 0.06]], 8), C.l, { at: [0, 0, fz], facet: 0.25, jit: 0.1 });
    if (p.foot === 'hoof') LK.add(lathe([[t * 1.35, -L], [t * 1.45, -L + 0.06], [t * 1.15, -L + 0.14], [0.001, -L + 0.15]], 8), C.k, { at: [0, 0, fz + 0.02] });
    if (p.foot === 'cloven') for (const hx of [-1, 1]) LK.add(lathe([[t * 0.62, -L], [t * 0.66, -L + 0.05], [t * 0.45, -L + 0.12], [0.001, -L + 0.13]], 6), C.k, { at: [hx * t * 0.42, 0, fz + 0.02] });
    if (p.foot === 'paw') { LK.add(blob(t * 1.35, t * 0.75, t * 1.65, 1), p.socks ? C.l : C.c, { at: [0, -L + t * 0.6, fz + t * 0.7], facet: 0.12 }); for (const hx of [-1, 0, 1]) LK.add(new T.ConeGeometry(0.02, 0.07, 3), C.k, { at: [hx * t * 0.65, -L + 0.04, fz + t * 2.1], rot: [Math.PI / 2, 0, 0] }); }
    if (p.foot === 'claw') { LK.add(blob(t * 1.3, t * 0.7, t * 1.8, 1), C.c, { at: [0, -L + t * 0.55, fz + t * 0.8], facet: 0.12 }); for (const hx of [-1, 0, 1]) LK.add(horn([[0, 0, 0], [0, -0.03, 0.08], [0, -0.08, 0.12]], 0.035, 0.01, 4), C.k, { at: [hx * t * 0.7, -L + 0.1, fz + t * 2.2] }); }
    // the leg bends at the knee (or hock): the lower leg and foot hang from it
    pivot.add(UK.build(VC));
    const lower = new T.Group(); lower.position.set(0, knee, 0); pivot.add(lower);
    const lm = LK.build(VC); lm.geometry.translate(0, -knee, 0); lower.add(lm);
    pivot.userData = { lower, front: !!front, sx, rest: pivot.position.clone() };
    body.add(pivot); legs.push(pivot);
  }
  body.position.y = legL + drop;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, body, legs, head, neck, tail, ears: head.userData.ears, rings: head.userData.rings, baseY: body.position.y, coat: C.name, species: sp, plan: p };
}

// Heads, built around the top of the neck, looking along +z.
function buildHead(kind, C, S, head, VC) {
  const K = makeKit(), c = C.c, d = C.d, l = C.l, k = C.k, eye = '#0c0806';
  const eyes = (x, y, z) => { for (const sx of [-1, 1]) { K.add(blob(0.035, 0.04, 0.03, 0), eye, { at: [sx * x, y, z], grad: 0 }); K.add(blob(0.012, 0.012, 0.01, 0), '#f4ecd8', { at: [sx * (x + 0.012), y + 0.015, z + 0.022], grad: 0 }); } };
  // ears are their own pieces, pivoting at the base, so they can flick and pin back
  const earList = [];
  const ears = (x, y, z, len, out, col = c, tilt = -0.2) => {
    for (const sx of [-1, 1]) {
      const EK = makeKit(), piv = new T.Group();
      const rot = new T.Euler(tilt, 0, -sx * out), base = V(0, -len / 2, 0).applyEuler(rot);
      piv.position.set(sx * x + base.x, y + base.y, z + base.z); piv.rotation.copy(rot);
      EK.add(new T.ConeGeometry(len * 0.32, len, 4).translate(0, len / 2, 0), col, {});
      piv.add(EK.build(VC)); head.add(piv); earList.push({ g: piv, sx, rx: tilt, rz: -sx * out });
    }
  };
  const muzzle = (wB, dB, wT, dT, L, ang, col = c, o = {}) => K.add(slab(wB, dB, wT, dT, L, 0, 2).rotateX(ang), col, { facet: 0.08, ...o });
  if (kind === 'horse' || kind === 'elk' || kind === 'strider' || kind === 'antelope') {
    const slim = kind === 'strider' ? 0.8 : kind === 'antelope' ? 0.82 : kind === 'elk' ? 0.92 : 1;
    K.add(blob(0.16 * slim, 0.16, 0.18, 1), c, { at: [0, 0.03, -0.02], facet: 0.08 });
    muzzle(0.24 * slim, 0.24, 0.15 * slim, 0.17, 0.52, 1.95, c, { under: d, underY: -0.3, underSoft: 0.08, paint: kind === 'antelope' || kind === 'horse' ? (cc, x, y) => { if (Math.abs(x) < 0.03 && y > -0.3) cc.lerp(new T.Color(l), 0.85); } : null });
    K.add(blob(0.085 * slim, 0.07, 0.09, 1), d, { at: [0, -0.2, 0.47] });
    eyes(0.12 * slim, 0.06, 0.1);
    if (kind === 'horse') { ears(0.08, 0.22, -0.04, 0.17, 0.15); K.add(blob(0.07, 0.1, 0.12, 0), d, { at: [0, 0.18, 0.06], facet: 0.3 }); }
    if (kind === 'elk') {
      ears(0.13, 0.14, -0.06, 0.2, 1.0);
      for (const sx of [-1, 1]) {
        const s = (x, y, z) => [sx * x, y, z];
        K.add(horn([s(0.07, 0.16, -0.04), s(0.22, 0.42, -0.14), s(0.42, 0.72, -0.18), s(0.55, 0.98, -0.05), s(0.6, 1.15, 0.12)], 0.05, 0.022, 5), k, {});
        K.add(horn([s(0.16, 0.32, -0.1), s(0.2, 0.42, 0.12), s(0.22, 0.48, 0.26)], 0.03, 0.012, 4), k, {});
        K.add(horn([s(0.36, 0.64, -0.17), s(0.36, 0.86, -0.06), s(0.36, 0.98, 0.02)], 0.028, 0.012, 4), k, {});
        K.add(horn([s(0.5, 0.9, -0.1), s(0.62, 1.0, -0.28), s(0.68, 1.06, -0.36)], 0.026, 0.01, 4), k, {});
        K.add(horn([s(0.48, 0.86, -0.12), s(0.42, 1.08, -0.2), s(0.4, 1.18, -0.22)], 0.026, 0.01, 4), k, {});
      }
    }
    if (kind === 'strider') { ears(0.09, 0.26, -0.06, 0.34, 0.35); for (const sx of [-1, 1]) K.add(new T.ConeGeometry(0.06, 0.2, 4), l, { at: [sx * 0.09, 0.26, -0.03], rot: [-0.2, 0, -sx * 0.35] }); }
    if (kind === 'antelope') {
      ears(0.12, 0.16, -0.08, 0.16, 0.9);
      for (const sx of [-1, 1]) {
        const s = (x, y, z) => [sx * x, y, z];
        K.add(horn([s(0.05, 0.16, 0.0), s(0.09, 0.48, -0.22), s(0.12, 0.72, -0.6), s(0.14, 0.82, -1.0), s(0.15, 0.82, -1.22)], 0.042, 0.012, 5), k, { paint: (cc, x, y, z) => { if (Math.sin(z * 40) > 0.6) cc.multiplyScalar(0.7); } });
      }
      K.add(slab(0.05, 0.12, 0.04, 0.1, 0.18).rotateX(-0.3), d, { at: [0, 0.14, -0.12] });
    }
  } else if (kind === 'boar') {
    K.add(blob(0.27, 0.27, 0.27, 1), c, { at: [0, 0.02, -0.04], facet: 0.2, jit: 0.1 });
    muzzle(0.42, 0.4, 0.24, 0.24, 0.5, 1.82, c, { facet: 0.15, jit: 0.08 });
    K.add(lathe([[0.13, 0], [0.14, 0.04], [0.001, 0.05]], 8).rotateX(Math.PI / 2), mix(d, '#c88a7a', 0.35), { at: [0, -0.12, 0.5] });
    for (const sx of [-1, 1]) {
      K.add(horn([[sx * 0.13, -0.18, 0.38], [sx * 0.21, -0.12, 0.44], [sx * 0.25, 0.04, 0.4], [sx * 0.22, 0.12, 0.33]], 0.045, 0.012, 5), k, {});
      K.add(new T.ConeGeometry(0.08, 0.2, 4), c, { at: [sx * 0.2, 0.22, -0.1], rot: [-0.4, 0, -sx * 0.7] });
    }
    for (let i = 0; i < 4; i++) K.add(new T.ConeGeometry(0.05, 0.2, 4), d, { at: [0, 0.26 - i * 0.02, 0.1 - i * 0.1], rot: [-0.5, 0, 0] });
    eyes(0.15, 0.09, 0.16);
  } else if (kind === 'ram') {
    K.add(blob(0.2, 0.2, 0.2, 1), mix(c, l, 0.2), { at: [0, 0.04, -0.02], facet: 0.2, jit: 0.1 });
    muzzle(0.26, 0.3, 0.17, 0.2, 0.42, 2.05, l, { under: d, underY: -0.28, underSoft: 0.1 });
    for (const sx of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 1.7, rr = 0.27 - i * 0.015; pts.push([sx * (0.16 + i * 0.016), 0.06 + Math.cos(a) * rr * 0.9, -0.06 - Math.sin(a) * rr]); }
      K.add(horn(pts, 0.1, 0.035, 6), k, { paint: (cc, x, y, z) => { if (Math.sin((y + z) * 60) > 0.5) cc.multiplyScalar(0.82); } });
      K.add(new T.ConeGeometry(0.05, 0.15, 4), c, { at: [sx * 0.2, 0.02, -0.06], rot: [0, 0, -sx * 1.5] });
    }
    eyes(0.14, 0.08, 0.12);
  } else if (kind === 'bison') {
    K.add(blob(0.32, 0.32, 0.3, 1), l, { at: [0, 0.05, -0.04], facet: 0.35, jit: 0.14 });
    muzzle(0.36, 0.36, 0.28, 0.26, 0.34, 2.05, c, { facet: 0.12 });
    K.add(blob(0.16, 0.1, 0.1, 1), d, { at: [0, -0.24, 0.3] });
    K.add(blob(0.16, 0.24, 0.14, 1), l, { at: [0, -0.32, 0.04], facet: 0.4, jit: 0.14 });
    for (const sx of [-1, 1]) {
      K.add(horn([[sx * 0.24, 0.16, 0], [sx * 0.42, 0.18, 0.02], [sx * 0.5, 0.32, 0.06], [sx * 0.46, 0.46, 0.1]], 0.075, 0.018, 5), k, {});
      K.add(new T.ConeGeometry(0.025, 0.12, 4), '#f0e6cc', { at: [sx * 0.1, -0.33, 0.33], rot: [Math.PI, 0, 0] });
    }
    eyes(0.2, 0.06, 0.14);
  } else if (kind === 'wolf') {
    K.add(blob(0.2, 0.19, 0.21, 1), c, { at: [0, 0.03, -0.03], facet: 0.2, jit: 0.1 });
    muzzle(0.22, 0.2, 0.12, 0.11, 0.42, 1.72, c, { under: l, underY: -0.12, underSoft: 0.04 });
    K.add(blob(0.05, 0.04, 0.045, 0), '#141010', { at: [0, -0.06, 0.45] });
    K.add(slab(0.16, 0.12, 0.08, 0.06, 0.32).rotateX(1.95), l, { at: [0, -0.1, 0.0] });
    for (const sx of [-1, 1]) K.add(new T.ConeGeometry(0.018, 0.07, 3), '#f4ecd8', { at: [sx * 0.06, -0.16, 0.36], rot: [Math.PI, 0, 0] });
    ears(0.11, 0.24, -0.06, 0.2, 0.25, d);
    K.add(blob(0.24, 0.16, 0.16, 1), d, { at: [0, 0.1, -0.16], facet: 0.4, jit: 0.12 });
    eyes(0.11, 0.08, 0.14);
  } else if (kind === 'drake') {
    K.add(blob(0.18, 0.16, 0.2, 1), c, { at: [0, 0.03, -0.02], facet: 0.12 });
    muzzle(0.24, 0.18, 0.14, 0.1, 0.5, 1.68, c, { under: l, underY: -0.1, underSoft: 0.03 });
    K.add(slab(0.2, 0.1, 0.1, 0.06, 0.44).rotateX(1.82), l, { at: [0, -0.1, 0.0] });
    for (const sx of [-1, 1]) {
      K.add(horn([[sx * 0.1, 0.12, -0.08], [sx * 0.17, 0.22, -0.28], [sx * 0.2, 0.26, -0.46]], 0.05, 0.01, 4), k, {});
      K.add(horn([[sx * 0.16, 0.0, -0.1], [sx * 0.24, 0.02, -0.24], [sx * 0.28, 0.04, -0.34]], 0.03, 0.008, 4), d, {});
      K.add(new T.ConeGeometry(0.015, 0.06, 3), '#f4ecd8', { at: [sx * 0.07, -0.09, 0.4], rot: [Math.PI, 0, 0] });
    }
    for (let i = 0; i < 3; i++) K.add(new T.ConeGeometry(0.04, 0.16, 4), d, { at: [0, 0.18 - i * 0.03, -0.04 - i * 0.12], rot: [-0.6, 0, 0] });
    eyes(0.12, 0.08, 0.1);
    K.add(blob(0.04, 0.02, 0.03, 0), '#ffc040', { at: [0.125, 0.085, 0.115], grad: 0 }); K.add(blob(0.04, 0.02, 0.03, 0), '#ffc040', { at: [-0.125, 0.085, 0.115], grad: 0 });
  }
  // bridle and a plume in the trim
  K.add(new T.TorusGeometry(0.17, 0.018, 3, 10), S, { at: [0, -0.06, 0.18], rot: [0.35, 0, 0], scale: [kind === 'boar' || kind === 'bison' ? 1.6 : 1, 1, 1] });
  K.add(new T.ConeGeometry(0.05, 0.24, 5), S, { at: [0, 0.3, -0.06], rot: [-0.25, 0, 0] });
  // the bit rings at the cheeks, where the reins meet the bridle (they nod with the head)
  const wide = kind === 'boar' || kind === 'bison' ? 1.6 : 1, rings = [];
  for (const sx of [-1, 1]) { K.add(new T.TorusGeometry(0.045, 0.014, 3, 8), '#c8a048', { at: [sx * 0.17 * wide, -0.09, 0.2], rot: [0, Math.PI / 2, 0] }); const a = new T.Object3D(); a.position.set(sx * 0.18 * wide, -0.09, 0.2); head.add(a); rings.push(a); }
  head.userData.rings = rings; head.userData.ears = earList;
  head.add(K.build(VC));
}
