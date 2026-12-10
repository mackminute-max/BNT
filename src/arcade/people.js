// Drivers for the arcade race: both sexes of all thirteen ancestries, built from Mack's
// Ancestry Character Design Library (2026-11-29). Every driver wears a tabard in the
// stable's colour with its emblem. Figures face +z with their feet at y = 0 and stand
// at the reins (arms forward). Human male is about 2 units tall.
import * as T from 'three';
import {makeKit,lathe,blob,limb,slab,horn,shade,mix} from './paint.js';
import {EMBLEM_SHAPES} from '../presentation/frame/emblems.js';

// h height, w breadth, t limb thickness, head size; skin and hair palettes; hair style;
// ears; extras. Costume: under (tunic), legs (trousers), leather, metal.
import {ANCESTRIES,ANCESTRY_IDS} from './ancestries.js';
export {ANCESTRIES,ANCESTRY_IDS};
export {EMBLEM_IDS} from './ancestries.js';

const pickR = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];
function seeded(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const hashStr = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };

// The tabard: the stable's colour with its emblem, a trim border and a hem.
const tabardCache = new Map();
export function tabardTexture(P, S, emblem) {
  const key = P + S + emblem;
  if (tabardCache.has(key)) return tabardCache.get(key);
  const c = document.createElement('canvas'); c.width = 128; c.height = 192;
  const g = c.getContext('2d');
  const draw = (img) => {
    g.fillStyle = P; g.fillRect(0, 0, 128, 192);
    // a woven look: faint vertical threads
    g.globalAlpha = 0.08; g.fillStyle = '#000'; for (let x = 0; x < 128; x += 4) g.fillRect(x, 0, 1, 192); g.globalAlpha = 1;
    g.strokeStyle = S; g.lineWidth = 7; g.strokeRect(5, 5, 118, 160);
    g.fillStyle = S; g.beginPath(); g.moveTo(0, 168); g.lineTo(64, 192); g.lineTo(128, 168); g.lineTo(128, 160); g.lineTo(0, 160); g.fill();
    if (img) g.drawImage(img, 24, 40, 80, 80);
    t.needsUpdate = true;
  };
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  draw(null);
  const shape = EMBLEM_SHAPES[emblem] || EMBLEM_SHAPES.wheel;
  if (typeof Image !== 'undefined') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="96" height="96"><g stroke="none">${shape(P, S)}</g></svg>`;
    const img = new Image(); img.onload = () => draw(img); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  tabardCache.set(key, t);
  return t;
}

// Build a driver. who: {ancestry, sex, P, S, emblem, seed}. Returns the group and
// the back flap of the tabard (the race loop streams it behind at speed).
export function makeDriver(who, VC, LM) {
  const A = ANCESTRIES[who.ancestry] || ANCESTRIES.A01, fem = who.sex === 'female';
  const r = seeded(who.seed ?? hashStr(who.ancestry + who.sex + Math.random()));
  // the figure is built in parts so it can move: legs and hips stay put; the torso bends at
  // the hips; the head turns on the neck; each arm bends at the shoulder and elbow
  const KL = makeKit(), KT = makeKit(), KH = makeKit(), KU = { [-1]: makeKit(), [1]: makeKit() }, KF = { [-1]: makeKit(), [1]: makeKit() };
  let K = KL;
  const H = A.h * (fem ? 0.95 : 1), W = A.w * (fem ? 0.88 : 1), Tk = A.t * (fem ? 0.86 : 1), HS = A.head * (fem ? 0.97 : 1);
  const skin = pickR(A.skin, r), hair = A.hair ? pickR(A.hair, r) : '#000', style = pickR(fem ? A.fstyle : A.style, r);
  const leather = pickR(['#5a341c', '#6b4024', '#4a2c18'], r), leather2 = shade(leather, 1.35), metal = A.gold ? '#d8a840' : pickR(['#c9a040', '#a8a8a0', '#b88a3a'], r), dark = '#120c0a';
  const P = who.P || '#7a1f1f', S = who.S || '#d8c070';
  // proportions (human male): hip 0.95, chest 1.38, shoulder 1.55, neck 1.66, head centre 1.83
  const hip = 0.95 * H, knee = 0.5 * H, chest = 1.38 * H, sh = 1.56 * H, neck = 1.66 * H;
  const hw = 0.12 * W * (fem ? 1.1 : 1); // leg spacing
  const scaly = A.scales, belly = A.belly;
  const skinOpts = { grad: 0.18, jit: scaly ? 0.14 : 0.04 };

  // legs and feet
  for (const sx of [-1, 1]) {
    const x = sx * hw;
    K.add(limb(0.125 * Tk, 0.09 * Tk, hip - knee, 7), A.legs, { at: [x, hip, 0], grad: 0.25 });
    K.add(limb(0.09 * Tk, 0.07 * Tk, knee - 0.08 * H, 7), A.barefoot || A.sandals || scaly || A.beak ? skin : A.legs, { at: [x, knee, 0], ...skinOpts });
    if (A.barefoot) {
      // big halfling feet with a tuft of hair
      K.add(blob(0.09, 0.05, 0.16, 1), skin, { at: [x, 0.04, 0.05], facet: 0.08 });
      K.add(blob(0.07, 0.035, 0.07, 0), hair, { at: [x, 0.08, 0.02] });
    } else if (scaly || A.beak) {
      K.add(blob(0.09, 0.05, 0.15, 1), skin, { at: [x, 0.04, 0.05], ...skinOpts });
      for (const cz of [-0.04, 0, 0.04]) K.add(new T.ConeGeometry(0.018, 0.07, 4).rotateX(Math.PI / 2), '#e8dcc0', { at: [x + cz, 0.03, 0.2] });
      K.add(lathe([[0.085, 0.1], [0.09, 0.2], [0.08, 0.32]].map(([a, b]) => [a * Tk, b * H]), 7), leather, { at: [x, 0, 0], grad: 0.3 }); // wraps
    } else {
      // boots with a turned cuff and straps
      const bh = (A.sandals ? 0.12 : 0.42) * H;
      K.add(slab(0.16 * Tk, 0.3 * Tk, 0.14 * Tk, 0.2 * Tk, bh, 0.02, 2), A.sandals ? skin : leather, { at: [x, 0, 0.03], facet: 0.05, grad: 0.35, under: shade(leather, 0.6), underY: 0.04 });
      if (!A.sandals) {
        K.add(slab(0.165 * Tk, 0.215 * Tk, 0.17 * Tk, 0.22 * Tk, 0.07), leather2, { at: [x, bh - 0.03, 0.02] });
        for (const y of [0.12, 0.26]) K.add(slab(0.168 * Tk, 0.25 * Tk, 0.165 * Tk, 0.235 * Tk, 0.035), leather2, { at: [x, y * H, 0.025] });
        K.add(new T.BoxGeometry(0.04, 0.04, 0.02), metal, { at: [x + sx * 0.06 * Tk, 0.27 * H, 0.1 * Tk] });
      } else {
        K.add(slab(0.17 * Tk, 0.31 * Tk, 0.17 * Tk, 0.31 * Tk, 0.03), leather, { at: [x, 0, 0.04] });
        for (const y of [0.1, 0.2, 0.3]) K.add(slab(0.15 * Tk, 0.15 * Tk, 0.15 * Tk, 0.15 * Tk, 0.025), leather2, { at: [x, y * H, 0] });
      }
    }
  }
  // hips, kilt or trousers
  K.add(blob(0.24 * W * (fem ? 1.12 : 1), 0.14 * H, 0.16 * W, 1), A.legs, { at: [0, hip + 0.02 * H, 0], grad: 0.2 });
  if (A.kilt) K.add(lathe([[0.3, 0], [0.27, 0.16], [0.23, 0.36]].map(([a, b]) => [a * W, b * H]), 10), A.under, { at: [0, hip - 0.28 * H, 0], scale: [1, 1, 0.72], grad: 0.25 });
  // torso: chest wide at the shoulders, narrower at the waist
  K = KT;
  const torsoCol = scaly || A.beak ? skin : A.under;
  K.add(lathe([[0.2, 0], [0.19, 0.12], [0.23, 0.32], [0.25, 0.46], [0.22, 0.58], [0.1, 0.66]].map(([a, b]) => [a, b * H * 1.02]), 10), torsoCol,
    { at: [0, hip + 0.04 * H, 0], scale: [1.22 * W * (fem ? 0.92 : 1), 1, 0.7 * W], grad: 0.25, jit: scaly ? 0.12 : 0.04, under: belly && !A.beak ? belly : undefined, underY: 0 });
  if (fem && !scaly && !A.beak) for (const sx of [-1, 1]) K.add(blob(0.085 * W, 0.075 * H, 0.07 * W, 1), torsoCol, { at: [sx * 0.085 * W, chest, 0.14 * W] });
  if (belly && !A.beak) K.add(slab(0.2 * W, 0.04, 0.24 * W, 0.04, 0.5 * H), belly, { at: [0, hip + 0.06 * H, 0.16 * W], jit: 0.1 });
  if (A.vest) K.add(lathe([[0.215, 0], [0.24, 0.3], [0.255, 0.46], [0.23, 0.56]].map(([a, b]) => [a, b * H]), 10), A.vest, { at: [0, hip + 0.1 * H, 0], scale: [1.24 * W, 1, 0.74 * W], grad: 0.3 });
  if (A.mantle || A.scarf) K.add(lathe([[0.27, 0], [0.24, 0.08], [0.12, 0.14]].map(([a, b]) => [a, b * H]), 10), A.mantle || A.scarf, { at: [0, sh - 0.05 * H, 0], scale: [1.3 * W, 1, 0.85 * W], grad: 0.3 });
  if (A.fur) K.add(lathe([[0.25, 0], [0.27, 0.05], [0.13, 0.13]].map(([a, b]) => [a, b * H]), 9), '#d8c8a8', { at: [0, sh - 0.04 * H, 0], scale: [1.3 * W, 1, 0.9 * W], facet: 0.25, jit: 0.15 });
  // belt, buckle and crossed straps
  K.add(lathe([[0.215, 0], [0.22, 0.07]].map(([a, b]) => [a, b * H]), 10), leather, { at: [0, hip + 0.06 * H, 0], scale: [1.2 * W, 1, 0.74 * W] });
  K.add(new T.TorusGeometry(0.045, 0.014, 4, 8), metal, { at: [0, hip + 0.095 * H, 0.165 * W] });
  for (const sx of [-1, 1]) K.add(new T.BoxGeometry(0.06, 0.62 * H, 0.38 * W), leather, { at: [0, hip + 0.36 * H, 0], rot: [0, 0, sx * 0.55] });
  // the tail of a dragonkin
  if (A.tail) KL.add(horn([[0, hip, -0.12], [0, hip - 0.25, -0.45], [0, 0.12, -0.85], [0.05, 0.05, -1.25]], 0.12, 0.02, 6), skin, { jit: 0.14 });
  // the tortle shell: integral, domed, with plates
  if (A.shell) {
    K.add(blob(0.36 * W, 0.42 * H, 0.2, 1), A.shell, { at: [0, chest - 0.05 * H, -0.2], facet: 0.08, grad: 0.4, jit: 0.12 });
    K.add(lathe([[0.37, 0], [0.38, 0.03], [0.34, 0.06]], 12), shade(A.shell, 1.35), { at: [0, chest - 0.05 * H, -0.18], rot: [Math.PI / 2, 0, 0], scale: [W, 1.15 * H, 1] });
  }
  // shoulder studs or pauldrons
  for (const sx of [-1, 1]) K.add(blob(0.075, 0.05, 0.075, 1), metal, { at: [sx * 0.24 * W, sh - 0.01 * H, 0.02], grad: 0.5 });
  // arms reaching to the reins
  const armR = 0.078 * Tk, upper = 0.3 * H, fore = 0.27 * H, joints = {};
  for (const sx of [-1, 1]) {
    K = KU[sx];
    const s = new T.Vector3(sx * 0.27 * W, sh - 0.04 * H, 0);
    const e = s.clone().add(new T.Vector3(sx * 0.03, -upper * 0.75, upper * 0.62));
    const hnd = e.clone().add(new T.Vector3(-sx * 0.06 * W, -fore * 0.1, fore * 0.98));
    K.add(horn([s.toArray(), s.clone().lerp(e, 0.5).toArray(), e.toArray()], armR * 1.05, armR * 0.85, 7), A.mantle && !fem ? A.mantle : skin, skinOpts);
    if (A.stripes) for (const t of [0.35, 0.7]) K.add(blob(armR * 1.08, 0.018, armR * 1.08, 0), shade(skin, 0.6), { at: s.clone().lerp(e, t).toArray() });
    if (A.tattoo) K.add(blob(armR * 1.06, 0.06, armR * 1.06, 0), shade(skin, 0.55), { at: s.clone().lerp(e, 0.5).toArray(), jit: 0.3 });
    joints[sx] = { s, e, h: hnd };
    K = KF[sx];
    K.add(horn([e.toArray(), e.clone().lerp(hnd, 0.5).toArray(), hnd.toArray()], armR * 0.85, armR * 0.75, 7), skin, skinOpts);
    K.add(horn([e.clone().lerp(hnd, 0.35).toArray(), e.clone().lerp(hnd, 0.85).toArray()], armR * 1.12, armR * 1.05, 7), leather, { grad: 0.3 });
    K.add(blob(0.065 * Tk, 0.065 * Tk, 0.075 * Tk, 1), scaly || A.goblin ? skin : skin, { at: hnd.clone().add(new T.Vector3(0, 0, 0.04)).toArray(), ...skinOpts });
    if (scaly) for (const k of [-1, 0, 1]) K.add(new T.ConeGeometry(0.012, 0.05, 3).rotateX(Math.PI / 2), '#efe2c8', { at: hnd.clone().add(new T.Vector3(k * 0.025, -0.03, 0.11)).toArray() });
  }
  // neck and head
  K = KH;
  const hc = neck + 0.17 * H * HS * (A.snout || A.beak ? 0.9 : 1);
  K.add(limb(0.075 * Tk * (A.snout ? 1.2 : 1), 0.085 * Tk, 0.12 * H), skin, { at: [0, neck + 0.08 * H, A.snout ? 0.02 : 0], ...skinOpts });
  const hs = 0.17 * HS * Math.min(1.15, Math.sqrt(H) + 0.12);
  const face = { z: hs * 0.92 };
  if (A.snout) {
    // a dragon's head: long snout, brow ridges, swept horns and spines
    K.add(blob(hs * 0.95, hs * 0.95, hs * 1.05, 1), skin, { at: [0, hc, 0], ...skinOpts });
    K.add(slab(hs * 1.1, hs * 0.9, hs * 0.7, hs * 0.5, hs * 1.2, 0, 1).rotateX(Math.PI / 2), skin, { at: [0, hc - hs * 0.25, hs * 0.2], facet: 0.08, ...skinOpts, under: belly, underY: hc - hs * 0.45 });
    for (const sx of [-1, 1]) {
      K.add(horn([[sx * hs * 0.5, hc + hs * 0.6, -hs * 0.1], [sx * hs * 0.75, hc + hs * 0.95, -hs * 0.7], [sx * hs * 0.7, hc + hs * 0.9, -hs * 1.4]], hs * 0.22, 0.01, 5), '#e8dcc0', { grad: 0.4 });
      K.add(new T.BoxGeometry(hs * 0.22, hs * 0.12, hs * 0.08), '#e8c040', { at: [sx * hs * 0.48, hc + hs * 0.15, hs * 0.8] });
      K.add(new T.BoxGeometry(hs * 0.08, hs * 0.1, hs * 0.08), dark, { at: [sx * hs * 0.5, hc + hs * 0.15, hs * 0.84] });
    }
    for (let i = 0; i < 4; i++) K.add(new T.ConeGeometry(hs * 0.12, hs * 0.5, 4), shade(skin, 0.75), { at: [0, hc + hs * 0.9 - i * hs * 0.25, -hs * 0.4 - i * hs * 0.3], rot: [-0.6, 0, 0] });
    face.z = hs * 1.4;
  } else if (A.beak) {
    // a tortle: rounded head, beak, heavy brow
    K.add(blob(hs * 1.05, hs * 1.0, hs * 1.15, 1), skin, { at: [0, hc, hs * 0.1], ...skinOpts, under: belly, underY: hc - hs * 0.4 });
    K.add(new T.ConeGeometry(hs * 0.4, hs * 0.55, 5).rotateX(Math.PI / 2 + 0.5), '#d8c890', { at: [0, hc - hs * 0.2, hs * 1.15] });
    for (const sx of [-1, 1]) { K.add(blob(hs * 0.16, hs * 0.16, hs * 0.08, 0), '#e8c040', { at: [sx * hs * 0.45, hc + hs * 0.2, hs * 0.95] }); K.add(blob(hs * 0.09, hs * 0.1, hs * 0.06, 0), dark, { at: [sx * hs * 0.45, hc + hs * 0.2, hs * 1.0] }); }
    K.add(new T.BoxGeometry(hs * 1.3, hs * 0.18, hs * 0.2), shade(skin, 0.8), { at: [0, hc + hs * 0.42, hs * 0.85], rot: [0.2, 0, 0] });
    face.z = hs * 1.2;
  } else {
    // mammal heads: skull, jaw, nose, eyes, brows, mouth and ears by ancestry
    const jaw = A.jaw || 1;
    K.add(blob(hs * 0.95, hs * 1.08, hs * 1.0, 1), skin, { at: [0, hc + hs * 0.06, 0], ...skinOpts });
    K.add(slab(hs * 1.1 * jaw * (fem ? 0.9 : 1), hs * 0.95, hs * 1.55, hs * 1.6, hs * 0.75, 0.04, 1), skin, { at: [0, hc - hs * 0.85, hs * 0.05], facet: 0.06, ...skinOpts });
    const nose = (A.nose || 1) * (fem ? 0.9 : 1);
    if (A.hook) K.add(horn([[0, hc + hs * 0.05, hs * 0.9], [0, hc - hs * 0.15, hs * (0.95 + 0.5 * nose / 2)], [0, hc - hs * 0.35, hs * (0.95 + 0.45 * nose / 2)]], hs * 0.2, hs * 0.05, 5), skin, skinOpts);
    else K.add(slab(hs * 0.28 * nose, hs * 0.3 * nose, hs * 0.12 * nose, hs * 0.1, hs * 0.48 * Math.min(1.4, nose)), shade(skin, 1.03), { at: [0, hc - hs * 0.32, hs * 0.9], rot: [-0.25, 0, 0], facet: 0.08 });
    for (const sx of [-1, 1]) {
      K.add(new T.BoxGeometry(hs * 0.28, hs * 0.15, hs * 0.06), '#f4ece0', { at: [sx * hs * 0.36, hc + hs * 0.08, hs * 0.92] });
      K.add(new T.BoxGeometry(hs * 0.14, hs * 0.15, hs * 0.07), A.ears === 'goblin' ? '#c8a020' : dark, { at: [sx * hs * 0.33, hc + hs * 0.08, hs * 0.94] });
      K.add(new T.BoxGeometry(hs * 0.42, hs * 0.08 * (A.brow || 1), hs * 0.1), A.style === 'bald' || style === 'bald' ? shade(skin, 0.7) : shade(hair, 0.9), { at: [sx * hs * 0.36, hc + hs * 0.28, hs * 0.9], rot: [0, 0, sx * (A.tusks ? 0.25 : -0.1)] });
      // ears
      const ex = sx * hs * 0.98, ey = hc + hs * 0.05;
      if (A.ears === 'elf') K.add(new T.ConeGeometry(hs * 0.16, hs * 0.85, 4).rotateZ(-sx * 1.15), skin, { at: [ex + sx * hs * 0.2, ey + hs * 0.18, -hs * 0.1], rot: [0.3, 0, 0], ...skinOpts });
      else if (A.ears === 'goblin') K.add(new T.ConeGeometry(hs * 0.3, hs * 1.6, 4).rotateZ(-sx * 1.35), skin, { at: [ex + sx * hs * 0.55, ey + hs * 0.18, -hs * 0.05], ...skinOpts });
      else if (A.ears === 'gnome') K.add(new T.ConeGeometry(hs * 0.2, hs * 0.75, 4).rotateZ(-sx * 1.0), skin, { at: [ex + sx * hs * 0.18, ey + hs * 0.2, -hs * 0.05], ...skinOpts });
      else if (A.ears === 'orc') K.add(new T.ConeGeometry(hs * 0.14, hs * 0.5, 4).rotateZ(-sx * 1.2), skin, { at: [ex + sx * hs * 0.1, ey + hs * 0.1, -hs * 0.05], ...skinOpts });
      else if (A.ears === 'fin') K.add(slab(hs * 0.05, hs * 0.5, hs * 0.04, hs * 0.1, hs * 0.55).rotateZ(-sx * 1.1), mix(skin, '#c8a0c8', 0.4), { at: [ex, ey, -hs * 0.05], jit: 0.12 });
      else K.add(blob(hs * 0.12, hs * 0.2, hs * 0.08, 0), skin, { at: [ex, ey, 0], ...skinOpts });
      if (A.tusks) K.add(new T.ConeGeometry(hs * 0.08, hs * 0.38, 4), '#f0e6cc', { at: [sx * hs * 0.38, hc - hs * 0.62, hs * 0.85], rot: [0.2, 0, sx * -0.15] });
    }
    K.add(new T.BoxGeometry(hs * 0.48, hs * 0.05, hs * 0.05), shade(skin, 0.55), { at: [0, hc - hs * 0.58, hs * 0.96] });
    // hair
    const hairOpts = { facet: 0.12, grad: 0.35, jit: 0.1 };
    if (style !== 'bald' && style !== 'none') {
      if (style !== 'mohawk') K.add(blob(hs * 1.02, hs * 0.7, hs * 1.06, 1), hair, { at: [0, hc + hs * 0.42, -hs * 0.06], ...hairOpts });
      if (style === 'curls' || style === 'wild') for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; K.add(blob(hs * 0.32, hs * 0.3, hs * 0.32, 0), hair, { at: [Math.sin(a) * hs * 0.85, hc + hs * (0.45 + 0.25 * r()) + (style === 'wild' ? hs * 0.25 : 0), Math.cos(a) * hs * 0.8 - hs * 0.15], rot: [r() * 3, r() * 3, 0], ...hairOpts }); }
      if (style === 'mohawk') K.add(slab(hs * 0.25, hs * 1.6, hs * 0.12, hs * 1.4, hs * 0.3), hair, { at: [0, hc + hs * 0.8, -hs * 0.1], ...hairOpts });
      if (style === 'long' || style === 'braids') K.add(slab(hs * 1.9, hs * 0.5, hs * 1.6, hs * 0.4, hs * (fem ? 2.6 : 2.1)).rotateX(Math.PI), hair, { at: [0, hc + hs * 0.55, -hs * 0.55], ...hairOpts });
      if (style === 'braids') for (const sx of [-1, 1]) K.add(horn([[sx * hs * 0.8, hc, hs * 0.1], [sx * hs * 0.85, hc - hs * 1.2, hs * 0.35], [sx * hs * 0.8, hc - hs * 2.2, hs * 0.45]], hs * 0.15, hs * 0.08, 5), hair, hairOpts);
      if (style === 'tail' || style === 'topknot' || style === 'braid' || style === 'bun') {
        const top = style === 'topknot' || style === 'bun';
        if (top) K.add(blob(hs * 0.34, hs * 0.3, hs * 0.34, 1), hair, { at: [0, hc + hs * 1.08, -hs * 0.25], ...hairOpts });
        if (!top || style === 'topknot') K.add(horn([[0, hc + hs * (top ? 1.05 : 0.5), -hs * 0.9], [0, hc - hs * 0.2, -hs * 1.15], [0, hc - hs * 1.2, -hs * 1.05]], hs * 0.2, hs * 0.08, 5), hair, hairOpts);
        K.add(new T.TorusGeometry(hs * 0.18, hs * 0.05, 4, 8), metal, { at: [0, hc + hs * (top ? 1.0 : 0.3), -hs * (top ? 0.4 : 1.0)], rot: [Math.PI / 2, 0, 0] });
      }
    }
    // beards
    const bt = fem ? A.fbeard : A.beard;
    if (bt === 'big' || bt === 'long') {
      const L = bt === 'long' ? 2.6 : 2.0;
      K.add(lathe([[0.001, -L], [hs * 0.35, -L * 0.75], [hs * 0.8, -L * 0.35], [hs * 0.95, 0], [hs * 0.7, hs * 0.25]].map(([a, b]) => [a, b * (b < 0 ? hs : 1)]), 8), hair, { at: [0, hc - hs * 0.45, hs * 0.45], scale: [1.1, 1, 0.75], ...hairOpts });
      K.add(blob(hs * 0.55, hs * 0.18, hs * 0.2, 0), hair, { at: [0, hc - hs * 0.42, hs * 1.0] });
      if (bt === 'long') K.add(new T.TorusGeometry(hs * 0.2, hs * 0.06, 4, 8), metal, { at: [0, hc - hs * 2.2, hs * 0.7], rot: [Math.PI / 2 - 0.3, 0, 0] });
    } else if (bt === 'sideburns') for (const sx of [-1, 1]) K.add(slab(hs * 0.25, hs * 0.3, hs * 0.2, hs * 0.25, hs * 0.9).rotateX(Math.PI), hair, { at: [sx * hs * 0.82, hc + hs * 0.2, hs * 0.2], ...hairOpts });
    else if (bt === 'moustache') for (const sx of [-1, 1]) K.add(horn([[0, hc - hs * 0.42, hs * 1.02], [sx * hs * 0.4, hc - hs * 0.45, hs * 0.95], [sx * hs * 0.65, hc - hs * 0.3, hs * 0.8]], hs * 0.12, hs * 0.04, 4), hair, hairOpts);
    if (A.goggles) {
      K.add(lathe([[hs * 1.04, 0], [hs * 1.06, hs * 0.16]], 10), leather, { at: [0, hc + hs * 0.45, 0] });
      for (const sx of [-1, 1]) { K.add(new T.CylinderGeometry(hs * 0.24, hs * 0.24, hs * 0.18, 8).rotateX(Math.PI / 2), metal, { at: [sx * hs * 0.32, hc + hs * 0.72, hs * 0.72], rot: [-0.5, 0, 0] }); K.add(new T.CylinderGeometry(hs * 0.18, hs * 0.18, hs * 0.2, 8).rotateX(Math.PI / 2), '#8ac8d8', { at: [sx * hs * 0.32, hc + hs * 0.74, hs * 0.76], rot: [-0.5, 0, 0] }); }
    }
  }
  // the earring, a mark of the Sundaran sheet, on most humans and elves
  if ((who.ancestry === 'A01' || A.ears === 'elf' || A.ears === 'goblin') && r() < 0.6) K.add(new T.TorusGeometry(0.025, 0.008, 3, 6), metal, { at: [0.98 * hs, hc - hs * 0.25, 0] });

  // assemble the rig: each part's mesh is moved so its joint sits at the group's origin
  const g = new T.Group();
  const part = (kit, at) => { const m = kit.build(VC); m.geometry.translate(-at.x, -at.y, -at.z); return m; };
  const hipP = new T.Vector3(0, hip, 0), neckP = new T.Vector3(0, neck, 0);
  g.add(KL.build(VC));
  const torso = new T.Group(); torso.position.copy(hipP); g.add(torso); torso.add(part(KT, hipP));
  const head = new T.Group(); head.position.copy(neckP).sub(hipP); torso.add(head); head.add(part(KH, neckP));
  const arms = {};
  for (const sx of [-1, 1]) {
    const J = joints[sx], u = new T.Group(), f = new T.Group(), hand = new T.Object3D();
    u.position.copy(J.s).sub(hipP); torso.add(u); u.add(part(KU[sx], J.s));
    f.position.copy(J.e).sub(J.s); u.add(f); f.add(part(KF[sx], J.e));
    hand.position.copy(J.h).sub(J.e).add(new T.Vector3(0, 0, 0.04)); f.add(hand);
    // joint positions in torso space, and the rest directions of the two bones
    const S0 = J.s.clone().sub(hipP), E0 = J.e.clone().sub(hipP), H0 = J.h.clone().sub(hipP);
    arms[sx] = { u, f, hand, S: S0, E: E0, H: H0, a: E0.distanceTo(S0), b: H0.distanceTo(E0), du: E0.clone().sub(S0).normalize(), df: H0.clone().sub(E0).normalize() };
  }
  // tabard: front panel in place, back panel on a pivot so it can stream behind
  const tex = tabardTexture(P, S, who.emblem || 'wheel');
  const tmat = LM({ map: tex, side: T.DoubleSide });
  const tw = 0.34 * W * (A.shell ? 0.9 : 1), th = 0.72 * H;
  const shapeG = (w, h) => { const sh2 = new T.Shape(); sh2.moveTo(-w * 0.42, 0); sh2.lineTo(w * 0.42, 0); sh2.lineTo(w / 2, -h * 0.85); sh2.lineTo(0, -h); sh2.lineTo(-w / 2, -h * 0.85); sh2.closePath(); const sg = new T.ShapeGeometry(sh2); const uv = sg.attributes.uv, p = sg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, 1 + p.getY(i) / h); return sg; };
  const front = new T.Mesh(shapeG(tw, th), tmat); front.position.set(0, sh - 0.02 * H - hip, 0.185 * W + (A.vest ? 0.02 : 0) + (fem ? 0.04 : 0)); front.rotation.x = -0.06; front.castShadow = true; torso.add(front);
  const back = new T.Group(); back.position.set(0, sh - 0.02 * H - hip, A.shell ? -0.42 : -0.185 * W); torso.add(back);
  const bm = new T.Mesh(shapeG(tw, th), tmat); bm.rotation.y = Math.PI; bm.castShadow = true; back.add(bm);
  // the smallest folk stand on a step so they can see over the breastwork
  const step = Math.max(0, (0.85 - H) * 0.9);
  g.userData = { step, height: 2 * H };
  const rig = { torso, head, arms, H, W, hip, sh: sh - hip, neck: neck - hip, chest: chest - hip, rest: { torso: torso.position.clone() } };
  return { group: g, cape: back, step, rig };
}
