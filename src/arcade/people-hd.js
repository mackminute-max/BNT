// Detailed cartoon drivers (Mack 2026-12-03, model upgrade): all thirteen ancestries in both
// sexes, sculpted after the turnarounds in refs/ancestries. The figure keeps the joints and
// rig of people.js (hips, torso, head, two-bone arms), so every driver animation works.
//
// Built in layers so nothing clips and gear can be swapped later (Mack wants cosmetic
// armour): the body is a table of cross-sections; every piece of gear is lofted from the
// same table pushed out by its layer's thickness (shirt, vest, straps, belt), so a piece
// always sits on top of the one under it. Gear comes from an outfit made of slots (top,
// vest, over, collar, shoulders, belt, wrap, legs, boots, bracers, gloves, extras); a
// cosmetic later just swaps a slot.
//
// Each driver is built twice, in full detail and in a lighter version for far away;
// setDriverDetail() picks one.
import * as T from 'three';
import {loft,ringsY,ringsP,sphere,tube,makeAtlas,makeKitHD,hdMaterial} from './paint-hd.js';
import {ANCESTRIES,tabardTexture} from './people.js';

export const hasHDDriver = (ancestry) => !!ANCESTRIES[ancestry || 'A01'];

const V = (x, y, z) => new T.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shadeHex = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();
const mixHex = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
function seeded(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const hashStr = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const pickR = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];

// ------------------------------------------------------------------ body plans
// legs: leg length (1 = human; dwarves, halflings, gnomes and goblins are short in the leg);
// stout: belly; head shape; eyes (size, iris colour); nose; ears; expression; features.
const BODY = {
  A01: { legs: 1, head: 'human', eye: 1, iris: '#4a2e18', nose: 'small', mouth: 0.1, brow: 0 },
  A02: { legs: 1, head: 'orc', eye: 0.9, iris: '#6a4a10', nose: 'broad', mouth: -0.15, brow: 0.3, tusks: 1, jaw: 1.15 },
  A03: { legs: 1.02, head: 'goliath', eye: 0.9, iris: '#3a5a7a', nose: 'broad', mouth: -0.05, brow: 0.2, stripes: true, jaw: 1.1 },
  A04: { legs: 0.78, head: 'dwarf', eye: 1, iris: '#3a6a8a', nose: 'big', mouth: 0.1, brow: 0.2, stout: 0.05 },
  A05: { legs: 0.78, head: 'dwarf', eye: 0.95, iris: '#4a2e18', nose: 'big', mouth: -0.05, brow: 0.3, stout: 0.04, tattoo: true },
  A06: { legs: 0.82, head: 'round', eye: 1.25, iris: '#5a3a1a', nose: 'button', mouth: 0.35, brow: -0.1, stout: 0.03, freckles: true },
  A07: { legs: 1.04, head: 'elf', eye: 1.05, iris: '#3a6a2a', nose: 'small', mouth: 0.15, brow: -0.05 },
  A08: { legs: 1.04, head: 'elf', eye: 1.05, iris: '#6a4a10', nose: 'small', mouth: 0.05, brow: 0 },
  A09: { legs: 1.03, head: 'elf', eye: 1.05, iris: '#1a5a6a', nose: 'small', mouth: 0.05, brow: 0 },
  A10: { legs: 0.8, head: 'round', eye: 1.3, iris: '#3a5a2a', nose: 'bulb', mouth: 0.3, brow: -0.1, stout: 0.02, freckles: true },
  A11: { legs: 0.82, head: 'goblin', eye: 1.3, iris: '#c89a20', nose: 'hook', mouth: 0.25, brow: 0.15, tusks: 0.5 },
  A12: { legs: 1, head: 'dragon', eye: 1, iris: '#e0a020', nose: 'none', mouth: 0, brow: 0.2 },
  A13: { legs: 0.95, head: 'tortle', eye: 1, iris: '#2a1a0a', nose: 'none', mouth: 0.1, brow: 0, stout: 0.05 },
};

// ------------------------------------------------------------------ outfits (from the turnarounds)
// Slots: top {kind sleeveless|short|long|crop, col, neck v|round|wrap}; vest {col, trim, open};
// over [{kind harness|sash|strap|strapX, col}]; collar {kind fur|scarf|mantle, col};
// shoulders {kind disc|pad|stud|fur, col}; belt {col, buckle ring|square|disc}; wrap {col, trim};
// legs {kind baggy|fitted|kilt|long, col, hem}; boots {kind tall|mid|short|bare|sandal|claw, col};
// bracers {col, kind leather|gold}; gloves; pouch; goggles. leather and metal colour the rest.
const L1 = '#5a341c', L2 = '#6e4426', GOLD = '#d4a03a', SILVER = '#b8bcc0';
const OUTFIT = {
  A01: { metal: GOLD, leather: L1, top: { kind: 'sleeveless', col: '#ecdfc0', neck: 'round' }, over: [{ kind: 'sash', col: '#1e5a62' }], shoulders: { kind: 'stud' }, belt: { buckle: 'ring' }, wrap: { col: '#1e5a62' }, legs: { kind: 'kilt', col: '#ecdfc0', hem: '#1e5a62', under: 'skin' }, boots: { kind: 'tall', col: '#6a4024' }, bracers: { kind: 'leather' } },
  A02: { metal: GOLD, leather: L1, top: { kind: 'sleeveless', col: '#d8c49a', neck: 'v' }, vest: { col: '#5a321c', trim: '#3a2010', harness: true }, over: [{ kind: 'harness' }], shoulders: { kind: 'disc', col: '#c8862e' }, belt: { buckle: 'ring' }, wrap: { col: '#8e2a1e', trim: GOLD }, legs: { kind: 'baggy', col: '#5a3626' }, boots: { kind: 'tall', col: '#7a4a28' }, bracers: { kind: 'leather' } },
  A03: { metal: GOLD, leather: L1, top: { kind: 'sleeveless', col: '#3e5a3a', neck: 'v' }, over: [{ kind: 'strapX' }], collar: { kind: 'fur', col: '#e0d0b0' }, shoulders: { kind: 'disc', col: '#c8962e' }, belt: { buckle: 'square' }, wrap: { col: '#2e4a2e', trim: '#d8c070' }, legs: { kind: 'fitted', col: '#4a3424' }, boots: { kind: 'tall', col: '#6a4024' }, bracers: { kind: 'leather' } },
  A04: { metal: SILVER, leather: L1, top: { kind: 'short', col: '#e8dcc0', neck: 'v' }, vest: { col: '#2a3e7a', trim: '#e8dcc0', open: true }, shoulders: { kind: 'disc', col: SILVER }, belt: { buckle: 'square' }, legs: { kind: 'baggy', col: '#4a3020' }, boots: { kind: 'mid', col: '#6a4024' }, bracers: { kind: 'leather' } },
  A05: { metal: GOLD, leather: L1, top: { kind: 'sleeveless', col: '#6a2a22', neck: 'v' }, vest: { col: '#4a2e1c', trim: '#2a1a10', open: true }, over: [{ kind: 'strapX' }], shoulders: { kind: 'pad' }, belt: { buckle: 'square' }, legs: { kind: 'baggy', col: '#3a2a20' }, boots: { kind: 'mid', col: '#5a3a24' }, bracers: { kind: 'leather', studs: true } },
  A06: { metal: GOLD, leather: L1, top: { kind: 'short', col: '#ece0c4', neck: 'v', puff: true }, vest: { col: '#3e6a32', trim: '#2a4a22', open: true }, collar: { kind: 'scarf', col: '#9a2a22' }, belt: { buckle: 'square' }, legs: { kind: 'baggy', col: '#5a3a24', short: true }, boots: { kind: 'bare' }, bracers: { kind: 'leather' }, pouch: true },
  A07: { metal: GOLD, leather: L1, top: { kind: 'long', col: '#e4d8bc', neck: 'v', rolled: true }, vest: { col: '#3e5a2e', trim: '#c8a040', long: true }, over: [{ kind: 'strap' }], shoulders: { kind: 'stud' }, belt: { buckle: 'square' }, wrap: { col: '#8a2a22' }, legs: { kind: 'fitted', col: '#4a3020' }, boots: { kind: 'tall', col: '#6a4024' }, bracers: { kind: 'leather' }, pouch: true },
  A08: { metal: GOLD, leather: L2, top: { kind: 'sleeveless', col: '#efe2c0', neck: 'v' }, collar: { kind: 'mantle', col: '#efe2c0' }, belt: { buckle: 'disc' }, wrap: { col: '#9a2a22' }, legs: { kind: 'long', col: '#efe2c0' }, boots: { kind: 'short', col: '#7a4a24' }, bracers: { kind: 'gold' } },
  A09: { metal: GOLD, leather: L2, top: { kind: 'sleeveless', col: '#ece0c4', neck: 'wrap' }, vest: { col: '#24365e', trim: '#ece0c4', open: true }, belt: { buckle: 'disc' }, wrap: { col: '#ece0c4' }, legs: { kind: 'long', col: '#24345a' }, boots: { kind: 'sandal', col: '#7a5a34' }, bracers: { kind: 'gold' } },
  A10: { metal: GOLD, leather: L1, top: { kind: 'short', col: '#ece0c4', neck: 'v', puff: true }, vest: { col: '#2a2420', trim: '#4a3424', open: true }, over: [{ kind: 'strapX' }], collar: { kind: 'scarf', col: '#c8621e' }, belt: { buckle: 'square' }, legs: { kind: 'baggy', col: '#4a3020' }, boots: { kind: 'mid', col: '#6a4024' }, gloves: true, goggles: true, pouch: true },
  A11: { metal: SILVER, leather: L1, top: { kind: 'crop', col: '#4a3020', neck: 'v' }, over: [{ kind: 'strapX' }], collar: { kind: 'scarf', col: '#8a2a22' }, shoulders: { kind: 'pad', col: '#8a8a88' }, belt: { buckle: 'square' }, legs: { kind: 'baggy', col: '#5a3a24', patches: true }, boots: { kind: 'mid', col: '#5a3a24', wraps: true }, gloves: true, goggles: true, pouch: true },
  A12: { metal: GOLD, leather: L2, top: { kind: 'sleeveless', col: '#ece0c4', neck: 'v' }, over: [{ kind: 'sash', col: '#9a2a22' }], shoulders: { kind: 'pad' }, belt: { buckle: 'disc' }, legs: { kind: 'baggy', col: '#e8dcc0' }, boots: { kind: 'claw', col: '#6a4024' }, bracers: { kind: 'leather' } },
  A13: { metal: GOLD, leather: L2, top: { kind: 'sleeveless', col: '#ece0c4', neck: 'wrap' }, vest: { col: '#24365e', trim: '#ece0c4', open: true }, belt: { buckle: 'disc' }, legs: { kind: 'fitted', col: '#d8c8a0' }, boots: { kind: 'claw', col: '#6a4024' }, bracers: { kind: 'leather' }, pouch: true },
};
export const OUTFITS = OUTFIT;

// ------------------------------------------------------------------ the atlas
const atlasCache = new Map();
function driverAtlas(C, key) {
  if (atlasCache.has(key)) return atlasCache.get(key);
  const rivet = (g, x, y, r, m = C.metal) => {
    g.fillStyle = shadeHex(m, 0.5); g.beginPath(); g.arc(x, y + r * 0.25, r, 0, 7); g.fill();
    g.fillStyle = m; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,250,230,0.9)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.33, 0, 7); g.fill();
  };
  const stitch = (g, x0, y0, x1, y1, col) => { g.save(); g.strokeStyle = col || shadeHex(C.leather, 1.9); g.lineWidth = 1.6; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); };
  const fill = (g, w, h, col, grain = 0.06) => { g.fillStyle = col; g.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${grain})`; g.beginPath(); g.ellipse((i * 37) % w, (i * 53) % h, 6 + (i % 5) * 3, 3 + (i % 3) * 2, i, 0, 7); g.fill(); } };
  const A = makeAtlas(512, [
    ['strap', (g, w, h) => { fill(g, w, h, C.leather); g.fillStyle = shadeHex(C.leather, 0.6); g.fillRect(0, 0, w * 0.28, h); g.fillRect(w * 0.72, 0, w * 0.28, h); stitch(g, w * 0.34, 0, w * 0.34, h); stitch(g, w * 0.66, 0, w * 0.66, h); for (let i = 0; i < 6; i++) rivet(g, w * 0.5, (i + 0.5) / 6 * h, w * 0.06); }],
    ['belt', (g, w, h) => { fill(g, w, h, C.leather); g.fillStyle = shadeHex(C.leather, 0.65); g.fillRect(0, 0, w, h * 0.12); g.fillRect(0, h * 0.88, w, h * 0.12); stitch(g, 0, h * 0.2, w, h * 0.2); stitch(g, 0, h * 0.8, w, h * 0.8); for (let i = 0; i < 10; i++) rivet(g, (i + 0.5) / 10 * w, h * 0.5, h * 0.09); }],
    ['bracer', (g, w, h) => { fill(g, w, h, C.bracer); for (const y of [0.08, 0.5, 0.92]) { g.fillStyle = shadeHex(C.bracer, 0.72); g.fillRect(0, h * (y - 0.07), w, h * 0.14); if (!C.goldBracer) stitch(g, 0, h * (y - 0.05), w, h * (y - 0.05)); } for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) rivet(g, (i + 0.5 + r * 0.5) / 8 * w, h * (0.28 + r * 0.44), w * 0.026, C.goldBracer ? '#f0d080' : C.metal); }],
    ['boot', (g, w, h) => { fill(g, w, h, C.boot); for (const x of [0.25, 0.75]) stitch(g, w * x, 0, w * x, h); g.fillStyle = 'rgba(255,240,210,0.12)'; for (let i = 0; i < 9; i++) g.fillRect((i * 61) % w, (i * 29) % h, 10, 2); }],
    ['bstrap', (g, w, h) => { fill(g, w, h, C.leather); g.fillStyle = shadeHex(C.leather, 0.6); g.fillRect(0, 0, w, h * 0.15); g.fillRect(0, h * 0.85, w, h * 0.15); for (let i = 0; i < 8; i++) rivet(g, (i + 0.5) / 8 * w, h * 0.5, h * 0.12); }],
    // cloth: soft folds in the cloth's own colour
    ['legs', (g, w, h) => { g.fillStyle = C.legs; g.fillRect(0, 0, w, h); g.strokeStyle = shadeHex(C.legs, 0.68); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { g.lineWidth = 3 + (i % 3) * 2; const x = (i + 0.3) / 9 * w; g.beginPath(); g.moveTo(x, h * (0.05 + (i % 3) * 0.08)); g.quadraticCurveTo(x + (i % 2 ? 14 : -14), h * 0.5, x + (i % 2 ? -6 : 8), h * (0.82 + (i % 2) * 0.12)); g.stroke(); } if (C.patches) { g.fillStyle = shadeHex(C.legs, 1.3); g.fillRect(w * 0.15, h * 0.4, w * 0.12, h * 0.12); g.fillRect(w * 0.62, h * 0.2, w * 0.1, h * 0.1); stitch(g, w * 0.15, h * 0.4, w * 0.27, h * 0.4, '#2a1a10'); } }],
    ['wrap', (g, w, h) => { g.fillStyle = C.wrap; g.fillRect(0, 0, w, h); g.strokeStyle = shadeHex(C.wrap, 0.62); g.lineWidth = 4; for (let i = -4; i < 12; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.quadraticCurveTo(i * w / 8 + w * 0.15, h * 0.5, i * w / 8 + w * 0.08, h); g.stroke(); } if (C.wrapTrim) { g.fillStyle = C.wrapTrim; g.fillRect(0, h * 0.84, w, h * 0.09); } }],
    // a sash or vest: the colour with a trim band down both edges (u 0 and 1)
    ['vest', (g, w, h) => { fill(g, w, h, C.vest, 0.04); g.fillStyle = C.vestTrim; g.fillRect(0, 0, w * 0.07, h); g.fillRect(w * 0.93, 0, w * 0.07, h); g.fillRect(0, 0, w, h * 0.05); stitch(g, w * 0.09, 0, w * 0.09, h, shadeHex(C.vestTrim, 0.7)); stitch(g, w * 0.91, 0, w * 0.91, h, shadeHex(C.vestTrim, 0.7)); }],
    ['sash', (g, w, h) => { g.fillStyle = C.sash; g.fillRect(0, 0, w, h); g.strokeStyle = shadeHex(C.sash, 0.65); g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(w * 0.32, (i + 0.2) / 8 * h); g.quadraticCurveTo(w * 0.5, (i + 0.6) / 8 * h, w * 0.68, (i + 0.2) / 8 * h); g.stroke(); } g.fillStyle = shadeHex(C.sash, 1.35); g.fillRect(w * 0.27, 0, w * 0.03, h); g.fillRect(w * 0.7, 0, w * 0.03, h); }],
    // the kilt: cloth with a band of waves along the hem (v = 0 is the hem)
    ['kilt', (g, w, h) => { g.fillStyle = C.kilt; g.fillRect(0, 0, w, h); g.strokeStyle = shadeHex(C.kilt, 0.8); g.lineWidth = 2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo((i + 0.5) / 12 * w, 0); g.lineTo((i + 0.5) / 12 * w, h); g.stroke(); } g.fillStyle = C.hem; g.fillRect(0, h * 0.82, w, h * 0.05); g.fillRect(0, h * 0.95, w, h * 0.05); g.strokeStyle = C.hem; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= w; x += 4) { const y = h * 0.91 + Math.sin(x / w * Math.PI * 16) * h * 0.025; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }],
    // muscle lines and markings on bare skin (white; darker marks multiply the skin)
    ['muscle', (g, w, h) => { g.strokeStyle = 'rgba(40,30,10,0.3)'; g.lineCap = 'round'; g.lineWidth = 3; for (const x of [0.25, 0.75]) { g.beginPath(); g.moveTo(w * x, h * 0.15); g.quadraticCurveTo(w * (x + 0.05), h * 0.5, w * x, h * 0.85); g.stroke(); } }],
    ['stripes', (g, w, h) => { g.fillStyle = 'rgba(30,30,40,0.55)'; for (let i = 0; i < 4; i++) { const y = h * (0.15 + i * 0.22); g.beginPath(); g.moveTo(0, y); g.lineTo(w * 0.5, y + h * 0.1); g.lineTo(w, y); g.lineTo(w, y + h * 0.06); g.lineTo(w * 0.5, y + h * 0.16); g.lineTo(0, y + h * 0.06); g.closePath(); g.fill(); } }],
    ['tattoo', (g, w, h) => { g.strokeStyle = 'rgba(30,40,70,0.65)'; g.lineWidth = 5; for (const x of [0.25, 0.75]) { g.beginPath(); g.moveTo(w * (x - 0.12), h * 0.6); g.lineTo(w * x, h * 0.42); g.lineTo(w * (x + 0.12), h * 0.6); g.moveTo(w * (x - 0.12), h * 0.72); g.lineTo(w * x, h * 0.54); g.lineTo(w * (x + 0.12), h * 0.72); g.stroke(); } }],
    ['scales', (g, w, h) => { g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 2; for (let y = 0; y < h + 16; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w + 16; x += 16) { g.beginPath(); g.arc(x, y, 9, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); } }],
    ['fur', (g, w, h) => { g.fillStyle = C.fur; g.fillRect(0, 0, w, h); g.strokeStyle = shadeHex(C.fur, 0.7); g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 90; i++) { const x = (i * 47) % w, y = (i * 31) % h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 14); g.stroke(); } }],
    ['face', (g, w, h) => {
      const X = (x) => w * (0.5 + x / 1.8), Y = (y) => h * (0.5 - y / 1.8);
      g.strokeStyle = C.faceInk; g.lineCap = 'round'; g.lineJoin = 'round';
      const m = C.mouth;
      // the mouth: a curve that smiles (m > 0) or frowns (m < 0)
      g.lineWidth = w * 0.018; g.beginPath(); g.moveTo(X(-0.26), Y(-0.5 + m * 0.12)); g.quadraticCurveTo(X(0), Y(-0.5 - m * 0.2), X(0.26), Y(-0.5 + m * 0.12)); g.stroke();
      if (C.lips) { g.strokeStyle = C.lips; g.lineWidth = w * 0.012; g.beginPath(); g.moveTo(X(-0.14), Y(-0.56)); g.quadraticCurveTo(X(0), Y(-0.62), X(0.14), Y(-0.56)); g.stroke(); g.strokeStyle = C.faceInk; }
      if (m > 0.2) for (const s of [-1, 1]) { g.lineWidth = w * 0.01; g.beginPath(); g.moveTo(X(s * 0.3), Y(-0.42)); g.lineTo(X(s * 0.34), Y(-0.5)); g.stroke(); }
      if (C.creases) { g.lineWidth = w * 0.011; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 0.22), Y(-0.1)); g.quadraticCurveTo(X(s * 0.38), Y(-0.3), X(s * 0.34), Y(-0.46)); g.stroke(); } }
      if (C.freckles) { g.fillStyle = 'rgba(120,50,20,0.45)'; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(X(s * (0.28 + (i % 3) * 0.08)), Y(-0.12 - Math.floor(i / 3) * 0.08), w * 0.008, 0, 7); g.fill(); } }
    }],
  ]);
  atlasCache.set(key, A);
  return A;
}

// ------------------------------------------------------------------ the builder
// Sizes as people.js: a human male is 2 units tall. q = quality (1 full, 0.5 far away).
function buildDriver(who, VC, LM, q) {
  const id = ANCESTRIES[who.ancestry] ? who.ancestry : 'A01', A = ANCESTRIES[id], B = BODY[id], O = OUTFIT[id], fem = who.sex === 'female';
  const r = seeded(who.seed ?? hashStr(id + who.sex + (who.name || '') + (who.P || '')));
  const lo = q < 1, SG = (n) => Math.max(6, Math.round(n * (lo ? 0.55 : 1))), SUB = lo ? 1 : 2;
  const H = A.h * (fem ? 0.95 : 1), W = A.w * (fem ? 0.88 : 1), Tk = A.t * (fem ? 0.86 : 1), HS = A.head * (fem ? 0.97 : 1);
  const skin = pickR(A.skin, r), hair = A.hair ? pickR(A.hair, r) : '#000', style = pickR(fem ? A.fstyle : A.style, r);
  const scaly = !!A.scales, beaky = !!A.beak;
  const metal = O.metal, leather = O.leather;
  const P = who.P || '#8e2a1e', S = who.S || '#d8a040';
  const C = {
    metal, leather, bracer: O.bracers?.kind === 'gold' ? '#d8a840' : shadeHex(leather, 1.15), goldBracer: O.bracers?.kind === 'gold', boot: O.boots?.col || '#6a4024',
    legs: O.legs.col, patches: O.legs.patches, wrap: O.wrap?.col || '#8a2a22', wrapTrim: O.wrap?.trim, vest: O.vest?.col || '#444', vestTrim: O.vest?.trim || '#222',
    sash: (O.over || []).find((o) => o.kind === 'sash')?.col || '#1e5a62', kilt: O.legs.col, hem: O.legs.hem || '#1e5a62', fur: O.collar?.col || '#e0d0b0',
    mouth: B.mouth, creases: B.brow > 0.15 && !fem, freckles: B.freckles, lips: fem && !scaly && !beaky ? 'rgba(140,40,40,0.55)' : null,
    faceInk: 'rgba(24,14,8,0.82)',
  };
  const atlas = driverAtlas(C, id + (fem ? 'f' : 'm') + leather + metal + (C.patches ? 'p' : '')), MAT = hdMaterial(LM, atlas);
  const KL = makeKitHD(atlas), KT = makeKitHD(atlas), KH = makeKitHD(atlas), KU = { [-1]: makeKitHD(atlas), [1]: makeKitHD(atlas) }, KF = { [-1]: makeKitHD(atlas), [1]: makeKitHD(atlas) };
  const SK = { grad: 0.1 }, SKC = scaly ? { cell: 'scales', grad: 0.12 } : { grad: 0.1 };

  // ---- joints. The rig's joints follow people.js, except that short-legged folk carry the
  // same torso on shorter legs (their whole figure is scaled up a touch to keep the height).
  const legK = B.legs, Hs = H * (legK < 0.9 ? 1 + (1 - legK) * 0.45 : 1);
  const hip = 0.95 * H * legK + (legK < 0.9 ? 0.02 : 0), knee = hip * 0.53;
  const up = (y) => hip + (y - 0.95) * Hs; // heights above the hip scale with the torso
  const chest = up(1.38), sh = up(1.56), neck = up(1.66);
  const hw = 0.12 * W * (fem ? 1.08 : 1);

  // ---- the trunk as cross-sections: [y above the hip (in Hs), half width, half depth, forward]
  const stout = B.stout || 0;
  const TR = fem
    ? [[0, 0.215, 0.15, 0], [0.12, 0.19 + stout, 0.14 + stout, 0.006 + stout * 0.6], [0.26, 0.185 + stout * 0.6, 0.135 + stout * 0.5, 0.01], [0.38, 0.205, 0.168, 0.034], [0.46, 0.215, 0.172, 0.03], [0.56, 0.235, 0.152, 0.004], [0.64, 0.215, 0.14, -0.006], [0.71, 0.11, 0.1, 0]]
    : [[0, 0.21, 0.15, 0], [0.12, 0.205 + stout, 0.15 + stout, 0.01 + stout * 0.7], [0.28, 0.222 + stout * 0.6, 0.158 + stout * 0.6, 0.014 + stout * 0.4], [0.42, 0.245, 0.168, 0.018], [0.54, 0.262, 0.164, 0.008], [0.63, 0.235, 0.15, -0.006], [0.71, 0.12, 0.104, 0]];
  const tY = (y) => hip + y * Hs;
  // resample the table densely along a smooth curve; every layer then reads the same
  // piecewise-straight table, so a layer pushed out by d is d clear of the one under it everywhere
  { const out = [], n = TR.length; for (let i = 0; i < n - 1; i++) { const r0 = TR[Math.max(0, i - 1)], r1 = TR[i], r2 = TR[i + 1], r3 = TR[Math.min(n - 1, i + 2)]; for (let k = 0; k < 4; k++) { const t = k / 4, t2 = t * t, t3 = t2 * t; out.push(r1.map((_, j) => 0.5 * (2 * r1[j] + (-r0[j] + r2[j]) * t + (2 * r0[j] - 5 * r1[j] + 4 * r2[j] - r3[j]) * t2 + (-r0[j] + 3 * r1[j] - 3 * r2[j] + r3[j]) * t3))); } } out.push(TR[n - 1]); TR.length = 0; TR.push(...out); }
  const tAt = (y) => { const yy = (y - hip) / Hs; let i = 0; while (i < TR.length - 2 && TR[i + 1][0] < yy) i++; const t = clamp((yy - TR[i][0]) / (TR[i + 1][0] - TR[i][0]), 0, 1); return { a: lerp(TR[i][1], TR[i + 1][1], t) * W, b: lerp(TR[i][2], TR[i + 1][2], t) * W, f: lerp(TR[i][3], TR[i + 1][3], t) * W }; };
  const SQ = 2.3;
  // the trunk's surface at (x, y) on the front (side 1) or back (-1), pushed out by off
  const surf = (x, y, side, off = 0) => { const { a, b, f } = tAt(y); const k = Math.min(0.999, Math.abs(x) / (a + off)); return f + side * (b + off) * Math.pow(1 - Math.pow(k, SQ), 1 / SQ); };
  // the trunk lofted between two heights, pushed out by off (each layer of clothing)
  const shell = (y0, y1, off, o = {}) => { const ys = [y0, ...TR.map(([y]) => tY(y)).filter((y) => y > y0 + 1e-4 && y < y1 - 1e-4), y1]; return loft(ys.map((y) => { const s = tAt(y); return { x: 0, y, z: 0, a: s.a + off, b: s.b + off, oy: s.f, sq: SQ }; }), { seg: SG(o.seg || 22), up: [0, 0, 1], sub: 1, dome: 0.05, ...(o.arc ? { arc: o.arc } : {}) }); };
  // layers (how far each sits off the skin)
  const LAY = { vest: 0.012, strap: 0.024, belt: 0.034, collar: 0.03 };

  // ---------------------------------------------------------------- legs and feet (static)
  const bootTop = O.boots.kind === 'tall' ? knee * 0.98 : O.boots.kind === 'mid' ? knee * 0.72 : O.boots.kind === 'short' ? knee * 0.42 : 0.04;
  const legW = (y) => { const t = clamp(y / hip, 0, 1); return 0.105 * Tk * lerp(0.85, 1.25, t); };
  const legSkin = O.legs.kind === 'kilt' || O.legs.short;
  for (const sx of [-1, 1]) {
    const x = sx * hw * 1.05;
    // the bare leg, under everything (shows under a kilt or short trousers)
    KL.add(loft(ringsY([[0.06, legW(0.06) * 0.8, legW(0.06) * 0.85], [knee, legW(knee) * 0.92, legW(knee) * 0.95], [hip, legW(hip), legW(hip)], [hip + 0.05, legW(hip) * 0.9, legW(hip) * 0.9]], x, 0), { seg: SG(12), up: [0, 0, 1], sub: SUB, dome: 0.2 }), skin, SKC);
    // trousers: baggy and gathered, fitted, or long and wide to the ankle
    const lk = O.legs.kind;
    if (lk !== 'kilt') {
      const yb = O.legs.short ? knee * 0.85 : lk === 'long' ? 0.12 : Math.max(bootTop - 0.04, 0.1);
      const bag = lk === 'baggy' ? 1.32 : lk === 'long' ? 1.3 : 1.06;
      const rings = [[yb, legW(yb) * (lk === 'long' ? 1.25 : 1.04), legW(yb) * (lk === 'long' ? 1.25 : 1.06)], [lerp(yb, knee, 0.5), legW(knee) * bag * 0.98, legW(knee) * bag], [knee + 0.04, legW(knee) * bag, legW(knee) * bag * 1.02, { oy: 0.008 }], [lerp(knee, hip, 0.55), legW(hip) * bag * 0.92, legW(hip) * bag * 0.92], [hip, legW(hip) * 1.12, legW(hip) * 1.12], [hip + 0.07, legW(hip) * 1.02, legW(hip) * 1.04]];
      KL.add(loft(ringsY(rings, x, 0), { seg: SG(14), up: [0, 0, 1], sub: SUB, dome: 0.15 }), '#ffffff', { cell: 'legs', grad: 0.2 });
    }
    // footwear
    const bk = O.boots.kind, bt = (y) => legW(y) * 1.12;
    if (bk === 'bare' || bk === 'claw' || bk === 'sandal') {
      // a big bare foot (halflings with hairy tops), or a clawed one with wraps
      const fs = bk === 'bare' ? 1.3 : bk === 'claw' ? 1.25 : 1;
      KL.add(loft([{ x, y: 0.06, z: -0.07 * fs, a: 0.06 * Tk * fs, b: 0.055 }, { x, y: 0.06, z: 0.03, a: 0.072 * Tk * fs, b: 0.06 }, { x, y: 0.05, z: 0.13 * fs, a: 0.08 * Tk * fs, b: 0.045 }, { x, y: 0.035, z: 0.19 * fs, a: 0.07 * Tk * fs, b: 0.03 }], { seg: SG(12), up: [0, 1, 0], sub: SUB, dome: 0.6 }), skin, { ...SKC, under: shadeHex(skin, 0.8), underY: 0.015 });
      if (bk === 'bare' && !lo) for (let i = 0; i < 4; i++) KL.add(sphere(0.035, 0.022, 0.03, 8, 5), hair, { at: [x + (i - 1.5) * 0.03 * Tk, 0.1, 0.06 + (i % 2) * 0.03] });
      if (bk === 'claw') for (let i = -1; i <= 1; i++) KL.add(tube([[x + i * 0.04 * Tk, 0.04, 0.2 * fs], [x + i * 0.05 * Tk, 0.02, 0.27 * fs], [x + i * 0.05 * Tk, 0.0, 0.29 * fs]], 0.018, 0.004, 5, 4), '#efe2c8', { grad: 0.2 });
      // leg wraps or sandal straps
      for (const y of (bk === 'sandal' ? [0.08, 0.16, 0.24, 0.32] : [0.12, 0.2, 0.28, 0.36])) KL.add(loft(ringsY([[y - 0.022, bt(y) * 0.92, bt(y) * 0.95], [y + 0.022, bt(y) * 0.92, bt(y) * 0.95]], x, 0), { seg: SG(14), up: [0, 0, 1], sub: 1, dome: 0.02 }), bk === 'sandal' ? O.boots.col : '#d8c8a0', { grad: 0.2 });
    } else {
      // boots: a shaft up to the boot top, a turned cuff, straps with buckles, a round toe
      KL.add(loft(ringsY([[0.04, bt(0.04) * 0.95, bt(0.04) * 1.02, { oy: 0.01 }], [0.14, bt(0.14) * 0.95, bt(0.14) * 0.98], [bootTop - 0.05, bt(bootTop), bt(bootTop) * 1.02], [bootTop, bt(bootTop) * 1.1, bt(bootTop) * 1.12]], x, 0), { seg: SG(14), up: [0, 0, 1], sub: SUB, dome: 0.1 }), '#ffffff', { cell: 'boot', grad: 0.25 });
      if (bk !== 'short') KL.add(loft(ringsY([[bootTop - 0.045, bt(bootTop) * 1.13, bt(bootTop) * 1.15], [bootTop + 0.03, bt(bootTop) * 1.2, bt(bootTop) * 1.22]], x, 0), { seg: SG(14), up: [0, 0, 1], sub: 1, dome: 0.05 }), shadeHex(O.boots.col, 1.2), { grad: 0.3 });
      KL.add(loft([{ x, y: 0.07, z: -0.09, a: 0.075 * Tk, b: 0.07 }, { x, y: 0.075, z: 0.0, a: 0.085 * Tk, b: 0.075 }, { x, y: 0.065, z: 0.12, a: 0.088 * Tk, b: 0.062 }, { x, y: 0.055, z: 0.19, a: 0.075 * Tk, b: 0.05 }], { seg: SG(12), up: [0, 1, 0], sub: SUB, dome: 0.6 }), O.boots.col, { under: '#2a1a10', underY: 0.025, underSoft: 0.01, grad: 0.3 });
      const straps = bk === 'tall' ? [0.16, 0.3, 0.44].map((k) => k * knee / 0.5) : bk === 'mid' ? [0.15, 0.27].map((k) => k * knee / 0.5) : [0.12];
      for (const y of straps) if (y < bootTop - 0.04) {
        KL.add(loft(ringsY([[y - 0.022, bt(y) * 1.06, bt(y) * 1.08], [y + 0.022, bt(y) * 1.06, bt(y) * 1.08]], x, 0), { seg: SG(16), up: [0, 0, 1], sub: 1, dome: 0.02 }), '#ffffff', { cell: 'bstrap' });
        KL.add(new T.BoxGeometry(0.026, 0.05, 0.026), metal, { at: [x + sx * bt(y) * 1.08, y, 0.0] });
      }
      if (O.boots.wraps) for (const y of [bootTop + 0.04, bootTop + 0.09]) KL.add(loft(ringsY([[y - 0.02, legW(y) * 1.3, legW(y) * 1.32], [y + 0.02, legW(y) * 1.3, legW(y) * 1.32]], x, 0), { seg: SG(12), up: [0, 0, 1], sub: 1, dome: 0.02 }), '#d8c8a0', { grad: 0.2 });
    }
  }
  // the seat
  KL.add(sphere(0.235 * W, 0.13 * Hs, 0.16 * W, SG(12), SG(8)), O.legs.kind === 'kilt' ? skin : O.legs.col, { at: [0, hip + 0.03, -0.01], grad: 0.25 });
  // a kilt: pleated cloth from the waist to above the knee, with a patterned hem
  if (O.legs.kind === 'kilt') {
    const y0 = knee + (hip - knee) * 0.12, y1 = hip + 0.06;
    KL.add(loft(ringsY([[y0, 0.33 * W, 0.24 * W, { oy: 0.01 }], [lerp(y0, y1, 0.5), 0.29 * W, 0.21 * W, { oy: 0.01 }], [y1, 0.235 * W, 0.175 * W, { oy: 0.01 }]]), { seg: SG(24), up: [0, 0, 1], sub: SUB, dome: 0.02, bump: (th) => 1 + 0.025 * Math.sin(th * 12) }), '#ffffff', { cell: 'kilt', uvMap: (u, v) => [u * 3 % 1, v], grad: 0.25 });
  }

  // ---------------------------------------------------------------- torso
  const top = O.top, neckV = top.neck;
  // the trunk, painted: skin where the top leaves it bare (a V or a wrap neck, a crop top)
  const v0 = chest - 0.04 * Hs;
  const trunkPaint = (c, x, y, z) => {
    if (y > tY(0.66)) { c.set(skin); return; }
    if (neckV === 'v' && z > 0 && y > v0 && Math.abs(x) < (y - v0) * 0.55 + 0.012) c.set(skin);
    if (neckV === 'wrap' && z > 0 && y > chest - 0.08 * Hs && x * 0.8 + (y - chest) * 1.2 > 0.04) c.set(skin);
    if (top.kind === 'crop' && y < tY(0.3) && y > tY(0.1)) c.set(skin);
  };
  KT.add(loft(ringsY(TR.map(([y, a, b, f]) => [tY(y), a * W, b * W, { oy: f * W, sq: SQ }])), { seg: SG(22), up: [0, 0, 1], sub: 1, dome: 0.3 }), top.col, { paint: trunkPaint, grad: 0.18 });
  if (scaly || beaky) KT.add(loft(ringsY(TR.filter(([y]) => y < 0.6).map(([y, a, b, f]) => [tY(y), a * W * 0.55, 0.02, { oy: f * W + b * W - 0.004, sq: 3 }])), { seg: SG(10), up: [0, 0, 1], sub: SUB, dome: 0.1, arc: [0.15, Math.PI - 0.15] }), A.belly || '#e8d0a0', { grad: 0.1 });
  // the vest: open at the front (or closed), with a trim on its edges
  if (O.vest) {
    const vy0 = O.vest.long ? hip - 0.2 * Hs : tY(0.08), vy1 = tY(0.64);
    const gap = O.vest.open ? 0.36 : 0.0;
    if (O.vest.long) KT.add(loft(ringsY([[hip - 0.25 * Hs, 0.3 * W, 0.22 * W, { oy: 0.01 }], [hip, 0.24 * W, 0.18 * W, { oy: 0.01 }], [tY(0.1), 0.215 * W + LAY.vest, 0.16 * W + LAY.vest, { oy: 0.012 }]]), { seg: SG(20), up: [0, 0, 1], sub: SUB, arc: [Math.PI / 2 + 0.35, Math.PI / 2 + Math.PI * 2 - 0.35] }), '#ffffff', { cell: 'vest', grad: 0.2 });
    KT.add(shell(O.vest.long ? tY(0.08) : vy0, vy1, LAY.vest, { arc: [Math.PI / 2 + gap, Math.PI / 2 + Math.PI * 2 - gap], seg: 24 }), '#ffffff', { cell: 'vest', grad: 0.2 });
  }
  // straps and sashes lie on the body (and over the vest)
  const strapG = (pts, side, wd = 0.034, th = 0.011, off = LAY.strap) => loft(pts.map(([x, y]) => ({ x, y, z: surf(x, y, side, off), a: wd * W, b: th, sq: 6 })), { seg: 8, up: [0, 0, side], side: [1, 0, 0], sub: lo ? 2 : 4, dome: 0.1 });
  const overShoulder = (sx, wd, cell, col) => KT.add(loft([{ x: sx * 0.19 * W, y: sh - 0.02 * Hs, z: surf(0.19 * W, sh - 0.02 * Hs, 1, LAY.strap) }, { x: sx * 0.21 * W, y: sh + 0.05 * Hs, z: 0 }, { x: sx * 0.19 * W, y: sh - 0.02 * Hs, z: surf(0.19 * W, sh - 0.02 * Hs, -1, LAY.strap) }].map((p) => ({ ...p, a: wd * W, b: 0.012, sq: 6 })), { seg: 8, up: [0, 1, 0], side: [1, 0, 0], sub: lo ? 2 : 4, dome: 0.1 }), col, cell ? { cell } : {});
  for (const ov of O.over || []) {
    if (ov.kind === 'harness' || ov.kind === 'strapX') {
      const wd = ov.kind === 'harness' ? 0.034 : 0.026;
      for (const sx of [-1, 1]) for (const side of [1, -1]) KT.add(strapG([[sx * 0.19 * W, sh - 0.02 * Hs], [sx * 0.13 * W, chest + 0.02 * Hs], [0, tY(0.33)], [-sx * 0.13 * W, tY(0.18)], [-sx * 0.19 * W, tY(0.09)]], side, wd), '#ffffff', { cell: 'strap', uvMap: (u, v) => [u, v * 1.4 % 1] });
      for (const sx of [-1, 1]) overShoulder(sx, wd + 0.002, 'strap', '#ffffff');
      if (ov.kind === 'harness') for (const side of [1, -1]) KT.add(new T.TorusGeometry(0.042, 0.013, 6, SG(14)), metal, { at: [0, tY(0.33), surf(0, tY(0.33), side, LAY.strap) + side * 0.016] });
    } else if (ov.kind === 'strap') {
      for (const side of [1, -1]) KT.add(strapG([[0.19 * W, sh - 0.02 * Hs], [0.1 * W, chest], [-0.08 * W, tY(0.25)], [-0.19 * W, tY(0.1)]], side, 0.028), '#ffffff', { cell: 'strap' });
      overShoulder(1, 0.03, 'strap', '#ffffff');
    } else if (ov.kind === 'sash') {
      // a broad cloth band over the left shoulder to the right hip
      for (const side of [1, -1]) KT.add(strapG([[0.2 * W, sh - 0.02 * Hs], [0.1 * W, chest + 0.03 * Hs], [-0.06 * W, tY(0.28)], [-0.2 * W, tY(0.1)]], side, 0.07, 0.014, LAY.vest + 0.006), '#ffffff', { cell: 'sash' });
      overShoulder(1, 0.075, 'sash', '#ffffff');
    }
  }
  // collar: fur, a scarf, or a mantle over the shoulders
  if (O.collar) {
    const cy = sh - 0.02 * Hs, ck = O.collar.kind;
    if (ck === 'fur') KT.add(loft(ringsY([[cy - 0.06 * Hs, 0.29 * W, 0.2 * W, { oy: 0.0 }], [cy + 0.02 * Hs, 0.27 * W, 0.19 * W], [cy + 0.08 * Hs, 0.16 * W, 0.13 * W]]), { seg: SG(26), up: [0, 0, 1], sub: SUB, dome: 0.3, bump: (th, k) => 1 + 0.07 * Math.abs(Math.sin(th * 9)) * (1 - k) }), O.collar.col, { grad: 0.35 });
    if (ck === 'scarf') {
      KT.add(loft(ringsY([[neck - 0.05 * Hs, 0.14 * W, 0.12 * W, { oy: 0.01 }], [neck + 0.02 * Hs, 0.12 * W, 0.11 * W, { oy: 0.01 }]]), { seg: SG(16), up: [0, 0, 1], sub: 1, dome: 0.3, bump: (th) => 1 + 0.06 * Math.sin(th * 5) }), O.collar.col, { grad: 0.3 });
      KT.add(tube([[0.05, neck - 0.04 * Hs, 0.11 * W], [0.07, neck - 0.12 * Hs, 0.13 * W], [0.05, neck - 0.2 * Hs, 0.13 * W]], 0.035, 0.012, 6, 5), shadeHex(O.collar.col, 0.9), { grad: 0.3 });
    }
    if (ck === 'mantle') KT.add(loft(ringsY([[chest - 0.02 * Hs, 0.3 * W, 0.22 * W, { oy: 0.005 }], [cy, 0.29 * W, 0.2 * W], [neck - 0.01 * Hs, 0.15 * W, 0.13 * W]]), { seg: SG(24), up: [0, 0, 1], sub: SUB, dome: 0.2, bump: (th) => 1 + 0.02 * Math.sin(th * 10) }), O.collar.col, { grad: 0.3 });
  }
  // shoulders: metal discs, leather pads or studs
  if (O.shoulders) for (const sx of [-1, 1]) {
    const sk = O.shoulders.kind, col = O.shoulders.col || (sk === 'pad' ? shadeHex(leather, 1.2) : metal);
    if (sk === 'disc') {
      const at = [sx * 0.2 * W, sh - 0.005 * Hs, surf(0.2 * W, sh - 0.01 * Hs, 1, LAY.strap) + 0.018];
      const qq = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(sx * 0.35, 0.45, 0.82).normalize()), rot = new T.Euler().setFromQuaternion(qq).toArray().slice(0, 3);
      KT.add(new T.CylinderGeometry(0.068 * W, 0.072 * W, 0.026, SG(18)), col, { at, rot, grad: 0.4 });
      KT.add(new T.TorusGeometry(0.07 * W, 0.011, 6, SG(18)).rotateX(Math.PI / 2), shadeHex(col, 0.7), { at, rot });
    } else if (sk === 'stud') KT.add(sphere(0.04, 0.03, 0.04, 8, 6), metal, { at: [sx * 0.22 * W, sh + 0.03 * Hs, 0.02] });
  }
  // the belt, its buckle, the cloth wrapped under it and a pouch on the hip
  const beltY = hip + 0.06 * Hs, bS = tAt(beltY);
  KT.add(loft(ringsY([[beltY - 0.055 * Hs, bS.a + LAY.belt, bS.b + LAY.belt, { oy: bS.f }], [beltY + 0.055 * Hs, bS.a + LAY.belt, bS.b + LAY.belt, { oy: bS.f }]]), { seg: SG(24), up: [0, 0, 1], sub: 1, dome: 0.02 }), '#ffffff', { cell: 'belt', uvMap: (u, v) => [(u * 3) % 1, v] });
  const bz = bS.f + bS.b + LAY.belt + 0.012, bk = O.belt.buckle;
  if (bk === 'ring') KT.add(new T.TorusGeometry(0.06 * W, 0.02, 8, SG(16)), metal, { at: [0, beltY, bz + 0.01] });
  if (bk === 'square') { KT.add(new T.BoxGeometry(0.11 * W, 0.1 * Hs, 0.02), metal, { at: [0, beltY, bz] }); KT.add(new T.BoxGeometry(0.075 * W, 0.065 * Hs, 0.024), leather, { at: [0, beltY, bz + 0.002] }); }
  if (bk === 'disc') { KT.add(new T.CylinderGeometry(0.065 * W, 0.065 * W, 0.022, SG(18)).rotateX(Math.PI / 2), metal, { at: [0, beltY, bz + 0.004], grad: 0.4 }); KT.add(sphere(0.03, 0.03, 0.015, 8, 6), shadeHex(metal, 1.2), { at: [0, beltY, bz + 0.016] }); }
  if (O.wrap) { const w0 = tAt(hip); KT.add(loft(ringsY([[hip - 0.05 * Hs, w0.a + LAY.vest + 0.02, w0.b + LAY.vest + 0.018, { oy: w0.f }], [beltY - 0.05 * Hs, bS.a + LAY.vest + 0.006, bS.b + LAY.vest + 0.006, { oy: bS.f }]]), { seg: SG(24), up: [0, 0, 1], sub: 1, dome: 0.05 }), '#ffffff', { cell: 'wrap', uvMap: (u, v) => [(u * 2) % 1, v] }); if (!lo) KT.add(sphere(0.05, 0.045, 0.045, 8, 6), O.wrap.col, { at: [0.2 * W, hip - 0.02 * Hs, 0.07 * W], grad: 0.3 }); }
  if (O.pouch && !lo) { KT.add(new T.BoxGeometry(0.1, 0.11, 0.06), shadeHex(leather, 1.2), { at: [-0.2 * W - 0.02, beltY - 0.07 * Hs, 0.07 * W], rot: [0, 0.6, 0] }); KT.add(new T.BoxGeometry(0.105, 0.04, 0.065), leather, { at: [-0.2 * W - 0.02, beltY - 0.03 * Hs, 0.07 * W], rot: [0, 0.6, 0] }); }
  // the dragonkin's tail and the tortle's shell
  if (A.tail) KL.add(tube([[0, hip, -0.12], [0, hip - 0.2, -0.42], [0, 0.18, -0.8], [0.06, 0.06, -1.2], [0.1, 0.04, -1.45]], 0.13 * W, 0.015, SG(10), lo ? 8 : 16), skin, { ...SKC, under: A.belly, underY: 0.1 });
  if (A.shell) {
    const cy = chest - 0.08 * Hs, back = surf(0, cy, -1, 0.02);
    KT.add(sphere(0.34 * W, 0.42 * Hs, 0.17, SG(18), SG(12)), A.shell, { at: [0, cy, back - 0.08], grad: 0.4, paint: (c, x, y, z) => { const n = Math.sin(x * 26) * Math.sin(y * 22); if (Math.abs(n) < 0.12) c.multiplyScalar(0.65); } });
    KT.add(loft(ringsY([[cy - 0.42 * Hs, 0.001, 0.001], [cy - 0.4 * Hs, 0.3 * W, 0.08], [cy, 0.37 * W, 0.11], [cy + 0.38 * Hs, 0.3 * W, 0.08], [cy + 0.42 * Hs, 0.001, 0.001]], 0, back - 0.06), { seg: SG(20), up: [0, 0, 1], sub: SUB, dome: 0.1 }), shadeHex(A.shell, 1.35), { grad: 0.3 });
  }

  // ---------------------------------------------------------------- arms
  const armR = 0.074 * Tk, upper = 0.3 * Hs, fore = 0.27 * Hs, joints = {};
  const bare = top.kind === 'sleeveless' || top.kind === 'crop';
  for (const sx of [-1, 1]) {
    const s = V(sx * 0.27 * W, sh - 0.04 * Hs, 0);
    const e = s.clone().add(V(sx * 0.03, -upper * 0.75, upper * 0.62));
    const hnd = e.clone().add(V(-sx * 0.06 * W, -fore * 0.1, fore * 0.98));
    joints[sx] = { s, e, h: hnd };
    const ring = (a, b, t, ra, rb, ex = {}) => { const p = a.clone().lerp(b, t); return [p.x, p.y, p.z, ra, rb, ex]; };
    const UA = [[-0.12, 0.88, 0.88], [0.06, 1.12, 1.08], [0.35, 1.06, 1.04], [0.62, 1.0, 1.06, { oy: armR * 0.05 }], [0.9, 0.9, 0.9], [1.08, 0.84, 0.84]];
    const FA = [[-0.1, 0.86, 0.86], [0.2, 1.0, 0.96], [0.5, 0.92, 0.88], [0.86, 0.76, 0.72], [0.98, 0.72, 0.68]];
    const armSkin = bare || top.kind === 'short' || top.rolled ? skin : top.col;
    const markCell = B.stripes ? 'stripes' : B.tattoo ? 'tattoo' : scaly ? 'scales' : 'muscle';
    KU[sx].add(loft(ringsP(UA.map(([t, a, b, ex]) => ring(s, e, t, armR * a, armR * b, ex))), { seg: SG(14), up: [0, 0, 1], dome: 0.6, sub: SUB }), armSkin, armSkin === skin ? { cell: markCell, grad: 0.1 } : { grad: 0.2 });
    KU[sx].add(sphere(armR * 1.22, armR * 1.06, armR * 1.12, SG(12), SG(8)), armSkin === skin && !bare ? top.col : armSkin, { at: s.clone().add(V(sx * armR * 0.2, armR * 0.05, 0)).toArray(), grad: 0.1 });
    // sleeves: short (puffed for halflings and gnomes) or long
    if (top.kind === 'short' || top.kind === 'long') {
      const t1 = top.kind === 'short' ? 0.5 : 1.02, puff = top.puff ? 1.32 : 1.12;
      KU[sx].add(loft(ringsP([ring(s, e, -0.14, armR * 1.24, armR * 1.2), ring(s, e, t1 * 0.5, armR * puff, armR * puff), ring(s, e, t1, armR * (top.puff ? 1.15 : 1.08), armR * (top.puff ? 1.15 : 1.08))]), { seg: SG(14), up: [0, 0, 1], dome: 0.4, sub: SUB }), top.col, { grad: 0.25 });
    }
    const foreSkin = top.kind === 'long' && !top.rolled ? top.col : skin;
    KF[sx].add(loft(ringsP(FA.map(([t, a, b]) => ring(e, hnd, t, armR * a, armR * b))), { seg: SG(14), up: [0, 1, 0], dome: 0.5, sub: SUB }), foreSkin, foreSkin === skin ? { cell: scaly ? 'scales' : 'muscle', grad: 0.1 } : { grad: 0.2 });
    if (top.rolled) KF[sx].add(loft(ringsP([ring(e, hnd, -0.12, armR * 1.06, armR * 1.04), ring(e, hnd, 0.12, armR * 1.12, armR * 1.08)]), { seg: SG(14), up: [0, 1, 0], dome: 0.3, sub: 1 }), top.col, { grad: 0.3 });
    if (O.bracers) KF[sx].add(loft(ringsP([ring(e, hnd, 0.42, armR * 1.0, armR * 0.95), ring(e, hnd, 0.68, armR * 0.92, armR * 0.86), ring(e, hnd, 0.93, armR * 0.84, armR * 0.78)]), { seg: SG(16), up: [0, 1, 0], dome: 0.05, sub: SUB }), '#ffffff', { cell: 'bracer', grad: 0.15 });
    // the hand round the reins: palm, curled fingers, thumb over them (gloved or bare)
    const hc = hnd.clone().add(V(0, 0, 0.045)), hk = Tk * 0.92, handCol = O.gloves ? '#3a2416' : skin;
    KF[sx].add(sphere(0.07 * hk, 0.066 * hk, 0.075 * hk, SG(12), SG(8)), handCol, { at: hc.toArray(), ...SK });
    for (let i = 0; i < (lo ? 0 : 4); i++) KF[sx].add(sphere(0.023 * hk, 0.028 * hk, 0.03 * hk, 8, 6), O.gloves && i > 9 ? handCol : skin, { at: hc.clone().add(V((i - 1.5) * 0.03 * hk * -sx * 0.6 - sx * 0.01, -0.04 * hk + Math.abs(i - 1.5) * 0.005, 0.048 * hk)).toArray(), ...SK });
    KF[sx].add(sphere(0.023 * hk, 0.023 * hk, 0.04 * hk, 8, 6), skin, { at: hc.clone().add(V(-sx * 0.05 * hk, 0.018, 0.036 * hk)).toArray(), rot: [0.3, sx * 0.5, 0], ...SK });
  }

  // ---------------------------------------------------------------- neck and head
  const hs = 0.17 * HS * Math.min(1.15, Math.sqrt(H) + 0.12) * (B.head === 'goblin' ? 1.1 : B.head === 'round' ? 1.04 : 1), hc = neck + 0.17 * Hs * HS * (A.snout || beaky ? 0.9 : 1);
  KH.add(loft(ringsY([[neck - 0.04, 0.11 * W, 0.1 * W], [neck + 0.06 * Hs, 0.085 * Tk, 0.085 * Tk], [hc - hs * 0.25, 0.075 * Tk, 0.08 * Tk, { oy: 0.01 }]]), { seg: SG(14), up: [0, 0, 1], dome: 0.2, sub: SUB }), skin, SKC);
  buildHead(KH, { B, A, O, fem, hs, hc, skin, hair, style, metal, leather, lo, SG, SUB, SKC, r, id });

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
  // the stable's colours: long panels hanging from the belt, front and back, with the
  // emblem (the back one streams behind at speed, like the old tabard)
  const tex = tabardTexture(P, S, who.emblem || 'wheel');
  const tmat = LM ? LM({ map: tex, side: T.DoubleSide, flatShading: false }) : new T.MeshToonMaterial({ map: tex, side: T.DoubleSide });
  const panel = (w, h, sag) => {
    const pg = new T.PlaneGeometry(w, h, lo ? 2 : 6, lo ? 3 : 8), p = pg.attributes.position, uv = pg.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = (h / 2 - y) / h; p.setXYZ(i, x * (1 + t * 0.12), y - h / 2, sag * Math.sin(t * Math.PI) - Math.cos((x / w) * Math.PI) * 0.02); uv.setXY(i, x / w + 0.5, 1 - t); }
    pg.computeVertexNormals(); return pg;
  };
  const kiltLong = O.legs.kind === 'kilt';
  const pw = 0.27 * W, ph = (kiltLong ? 0.62 : 0.55) * Math.max(hip, 0.6);
  const pz = bS.b + LAY.belt + 0.03 + (kiltLong ? 0.06 : 0) + (O.legs.kind === 'baggy' ? 0.04 : 0);
  const front = new T.Mesh(panel(pw, ph, 0.03), tmat); front.position.set(0, beltY - 0.04 * Hs - hip, bS.f + pz); front.rotation.x = -0.14; front.castShadow = true; torso.add(front);
  const back = new T.Group(); back.position.set(0, beltY - 0.04 * Hs - hip, bS.f - pz - (A.tail ? 0.05 : 0)); torso.add(back);
  const bm = new T.Mesh(panel(pw, ph, 0.03), tmat); bm.rotation.y = Math.PI; bm.castShadow = true; back.add(bm);
  const step = Math.max(0, (0.85 - H) * 0.9);
  g.userData = { step, height: hc + hs, hd: true };
  const rig = { torso, head, arms, H: Hs, W, hip, sh: sh - hip, neck: neck - hip, chest: chest - hip, rest: { torso: torso.position.clone() } };
  return { group: g, cape: back, step, rig };
}

// ------------------------------------------------------------------ heads
function buildHead(K, o) {
  const { B, A, O, fem, hs, hc, skin, hair, style, metal, leather, lo, SG, SUB, SKC, r } = o;
  const at = [0, hc, 0];
  const add = (geo, col, opt = {}) => K.add(geo, col, { at, ...opt });
  const kind = B.head;
  if (kind === 'dragon') return dragonHead(K, o);
  if (kind === 'tortle') return tortleHead(K, o);
  // skull tables: [y, half width, half depth, forward] in hs
  const HEADS = {
    human: [[-0.92, 0.32, 0.32, 0.22], [-0.72, 0.56, 0.56, 0.18], [-0.4, 0.74, 0.8, 0.08], [-0.05, 0.78, 0.88, 0.03], [0.3, 0.78, 0.9, 0], [0.62, 0.68, 0.82, -0.05], [0.86, 0.42, 0.56, -0.08]],
    elf: [[-0.95, 0.24, 0.26, 0.24], [-0.74, 0.5, 0.52, 0.18], [-0.4, 0.7, 0.78, 0.08], [-0.05, 0.76, 0.88, 0.03], [0.3, 0.78, 0.9, 0], [0.62, 0.68, 0.82, -0.05], [0.88, 0.42, 0.56, -0.08]],
    orc: [[-0.92, 0.42, 0.36, 0.3], [-0.78, 0.66, 0.6, 0.24], [-0.45, 0.8, 0.8, 0.12], [-0.1, 0.82, 0.88, 0.04], [0.25, 0.8, 0.92, 0], [0.55, 0.74, 0.86, -0.05], [0.78, 0.5, 0.62, -0.08]],
    goliath: [[-0.95, 0.4, 0.36, 0.24], [-0.78, 0.62, 0.6, 0.18], [-0.42, 0.76, 0.82, 0.08], [-0.05, 0.78, 0.88, 0.03], [0.3, 0.76, 0.9, 0], [0.6, 0.66, 0.8, -0.05], [0.84, 0.4, 0.54, -0.08]],
    dwarf: [[-0.88, 0.4, 0.36, 0.2], [-0.7, 0.66, 0.6, 0.16], [-0.38, 0.84, 0.82, 0.08], [-0.05, 0.86, 0.88, 0.03], [0.3, 0.82, 0.9, 0], [0.6, 0.7, 0.8, -0.05], [0.84, 0.44, 0.54, -0.08]],
    round: [[-0.86, 0.36, 0.34, 0.18], [-0.66, 0.66, 0.62, 0.14], [-0.34, 0.86, 0.84, 0.06], [0.0, 0.9, 0.9, 0.02], [0.34, 0.86, 0.9, 0], [0.64, 0.72, 0.8, -0.04], [0.88, 0.44, 0.52, -0.06]],
    goblin: [[-0.82, 0.3, 0.3, 0.2], [-0.62, 0.56, 0.56, 0.16], [-0.3, 0.8, 0.8, 0.06], [0.05, 0.92, 0.9, 0.02], [0.4, 0.9, 0.9, 0], [0.68, 0.74, 0.8, -0.05], [0.9, 0.46, 0.52, -0.08]],
  };
  const HT = HEADS[kind] || HEADS.human;
  const jaw = B.jaw || 1;
  const headG = loft(HT.map(([y, a, b, f]) => ({ x: 0, y: y * hs, z: 0, a: a * hs * (y < -0.3 ? jaw : 1), b: b * hs, oy: f * hs, sq: kind === 'orc' || kind === 'goliath' || kind === 'dwarf' ? 2.25 : 2.05 })), { seg: SG(20), up: [0, 0, 1], dome: 0.55, sub: SUB + (lo ? 0 : 1) });
  add(headG, skin, { ...SKC, cell: undefined, front: { cell: 'face', x0: -0.9 * hs, x1: 0.9 * hs, y0: -0.9 * hs, y1: 0.9 * hs, minNz: 0.3 } });
  // the face's front, where the features sit
  const fz = (y) => { let i = 0; const yy = y / hs; while (i < HT.length - 2 && HT[i + 1][0] < yy) i++; const t = clamp((yy - HT[i][0]) / (HT[i + 1][0] - HT[i][0]), 0, 1); return (lerp(HT[i][2], HT[i + 1][2], t) + lerp(HT[i][3], HT[i + 1][3], t)) * hs; };
  const ey = 0.06 * hs, ex = (kind === 'goblin' || kind === 'round' ? 0.34 : 0.31) * hs, es = B.eye * (fem ? 1.08 : 1);
  // brow ridge for heavy-browed folk
  if (B.brow > 0.1) add(loft([[-0.62, 0.3, 0.62], [-0.2, 0.22 - B.brow * 0.1, 0.86], [0, 0.2 - B.brow * 0.08, 0.88], [0.2, 0.22 - B.brow * 0.1, 0.86], [0.62, 0.3, 0.62]].map(([x, y, z]) => ({ x: x * hs, y: y * hs, z: z * hs * (fz(y * hs) / (0.9 * hs)), a: 0.11 * hs, b: 0.09 * hs })), { seg: SG(10), up: [0, 1, 0], side: [0, 0, 1], sub: SUB + 1 }), skin, { grad: 0.1, dark: 0.93 });
  for (const sx of [-1, 1]) {
    const z = fz(ey);
    // eyes: white almond, coloured iris, dark pupil, a catchlight; a lid; a brow in the hair colour
    add(sphere(0.14 * hs * es, 0.1 * hs * es, 0.07 * hs, SG(12), SG(8)), '#f6eedc', { at: [sx * ex, hc + ey, z - 0.04 * hs], rot: [0, sx * 0.35, sx * 0.08], grad: 0 });
    add(sphere(0.068 * hs * es, 0.08 * hs * es, 0.03 * hs, SG(10), 6), B.iris, { at: [sx * (ex - 0.025 * hs), hc + ey, z + 0.018 * hs], rot: [0, sx * 0.35, 0], grad: 0 });
    add(sphere(0.036 * hs * es, 0.046 * hs * es, 0.02 * hs, 8, 6), '#0c0806', { at: [sx * (ex - 0.03 * hs), hc + ey, z + 0.036 * hs], rot: [0, sx * 0.35, 0], grad: 0 });
    if (!lo) add(sphere(0.02 * hs, 0.02 * hs, 0.01 * hs, 6, 4), '#ffffff', { at: [sx * (ex - 0.05 * hs), hc + ey + 0.03 * hs, z + 0.05 * hs], grad: 0 });
    // the upper lid (with lashes for women)
    add(loft([[-0.16, 0.06], [0, 0.1], [0.16, 0.05]].map(([dx, dy]) => ({ x: sx * ex + dx * hs * es, y: ey + dy * hs * es, z: z - 0.015 * hs + (0.16 - Math.abs(dx)) * 0.2 * hs, a: (fem ? 0.03 : 0.024) * hs, b: 0.022 * hs })), { seg: 8, up: [0, 1, 0], side: [0, 0, 1], sub: SUB + 1 }), fem ? '#1a0e08' : shadeHex(skin, 0.7), { grad: 0 });
    // the eyebrow (angled down to the middle in a scowl, up in a cheerful face)
    const bA = B.brow;
    const brow = [[-0.17, 0.2 - bA * 0.1], [0, 0.26], [0.17, 0.22 + bA * 0.04]].map(([d, dy]) => ({ x: sx * (ex + d * hs), y: ey + dy * hs, z: fz(ey + dy * hs) + 0.015 * hs, a: (fem ? 0.024 : 0.036) * hs, b: 0.02 * hs }));
    add(loft(brow.map((b2) => ({ ...b2, y: b2.y })), { seg: 8, up: [0, 1, 0], side: [0, 0, 1], sub: SUB + 1 }), o.A.hair ? hair : shadeHex(skin, 0.6), { grad: 0.1, at: [0, hc, 0] });
  }
  // nose
  const ny = -0.18 * hs, nz = fz(ny);
  const nose = B.nose;
  if (nose === 'small') add(loft([[0.12, 0.05, 0.02], [-0.12, 0.08, 0.08], [-0.2, 0.1, 0.07]].map(([y, a, f]) => ({ x: 0, y: y * hs, z: fz(y * hs) - 0.02 * hs + f * hs, a: a * hs, b: 0.06 * hs })), { seg: SG(10), up: [0, 0, 1], dome: 0.6, sub: SUB }), skin, SKC);
  if (nose === 'broad') { add(loft([[0.12, 0.08, 0.0], [-0.1, 0.15, 0.08], [-0.22, 0.2, 0.08]].map(([y, a, f]) => ({ x: 0, y: y * hs, z: fz(y * hs) - 0.02 * hs + f * hs, a: a * hs, b: 0.08 * hs })), { seg: SG(12), up: [0, 0, 1], dome: 0.5, sub: SUB }), skin, SKC); for (const sx of [-1, 1]) add(sphere(0.035 * hs, 0.03 * hs, 0.02 * hs, 6, 4), '#1c1408', { at: [sx * 0.08 * hs, hc - 0.25 * hs, nz + 0.07 * hs] }); }
  if (nose === 'big' || nose === 'bulb' || nose === 'button') { const s = nose === 'bulb' ? 0.26 : nose === 'big' ? 0.2 : 0.12; add(sphere(s * hs, s * 0.85 * hs, s * 0.9 * hs, SG(12), SG(8)), shadeHex(skin, 1.0), { at: [0, hc + ny, nz + s * 0.45 * hs], ...SKC }); if (nose !== 'button') add(sphere(s * 0.5 * hs, s * 0.6 * hs, s * 0.6 * hs, 8, 6), skin, { at: [0, hc + ny + s * 0.8 * hs, nz + s * 0.1 * hs] }); }
  if (nose === 'hook') add(tube([[0, 0.16 * hs, fz(0.16 * hs) - 0.03 * hs], [0, -0.02 * hs, fz(0) + 0.2 * hs], [0, -0.2 * hs, fz(-0.2 * hs) + 0.34 * hs], [0, -0.32 * hs, fz(-0.32 * hs) + 0.26 * hs]], 0.09 * hs, 0.03 * hs, SG(10), lo ? 5 : 10), skin, { at, grad: 0.15 });
  // cheeks for round faces
  if (kind === 'round' || kind === 'goblin') for (const sx of [-1, 1]) add(sphere(0.2 * hs, 0.15 * hs, 0.14 * hs, SG(10), 6), shadeHex(skin, 1.0), { at: [sx * 0.42 * hs, hc - 0.22 * hs, fz(-0.22 * hs) - 0.12 * hs], ...SKC });
  // tusks
  if (B.tusks) for (const sx of [-1, 1]) add(tube([[sx * 0.3 * hs, -0.62 * hs, fz(-0.62 * hs) - 0.06 * hs], [sx * 0.34 * hs, -0.42 * hs, fz(-0.42 * hs) + 0.06 * hs], [sx * 0.32 * hs, (-0.42 + 0.2 * B.tusks) * hs, fz(-0.2 * hs) + 0.07 * hs]], 0.08 * hs * B.tusks + 0.02 * hs, 0.012 * hs, 7, lo ? 4 : 7), '#f2e8cc', { at, grad: 0.3 });
  // ears
  const earT = A.ears;
  for (const sx of [-1, 1]) {
    const E = (pts, col = skin) => add(loft(pts.map(([x, y, z, a, b]) => ({ x: sx * x * hs, y: y * hs, z: z * hs, a: a * hs, b: b * hs })), { seg: SG(10), up: [1, 0, 0], side: [0, 0, 1], sub: SUB + 1, dome: 0.6 }), col, SKC);
    if (earT === 'round' || earT === 'small') { const k = earT === 'small' ? 0.85 : 1; E([[0.74, 0.08 * k, 0.0, 0.14 * k, 0.05], [0.84, 0.12 * k, -0.04, 0.12 * k, 0.04], [0.86, -0.12 * k, -0.02, 0.08 * k, 0.04]]); }
    if (earT === 'elf') E([[0.74, 0.02, -0.02, 0.15, 0.04], [0.92, 0.2, -0.16, 0.1, 0.035], [1.18, 0.48, -0.36, 0.02, 0.015]]);
    if (earT === 'orc') E([[0.76, 0.02, -0.05, 0.17, 0.05], [0.95, 0.18, -0.2, 0.11, 0.04], [1.12, 0.36, -0.36, 0.02, 0.02]]);
    if (earT === 'gnome') E([[0.82, 0.04, -0.04, 0.17, 0.045], [1.02, 0.2, -0.14, 0.12, 0.04], [1.3, 0.42, -0.28, 0.02, 0.015]]);
    if (earT === 'goblin') E([[0.84, 0.06, -0.04, 0.22, 0.05], [1.2, 0.14, -0.1, 0.18, 0.04], [1.75, 0.3, -0.18, 0.02, 0.015]]);
    if (earT === 'fin') { E([[0.74, 0.02, -0.02, 0.15, 0.03], [0.94, 0.14, -0.2, 0.14, 0.025], [1.12, 0.3, -0.42, 0.02, 0.015]], mixHex(skin, '#8ab8c8', 0.5)); }
    // an earring
    if (r() < 0.6 && earT !== 'none') add(new T.TorusGeometry(0.06 * hs, 0.017 * hs, 6, 10), metal, { at: [sx * (earT === 'goblin' ? 1.0 : 0.86) * hs, hc - 0.14 * hs, -0.04 * hs], rot: [0, Math.PI / 2, 0] });
  }
  buildHair(K, o, HT, fz);
  if (O.goggles) {
    const hAt = (y) => { let i = 0; while (i < HT.length - 2 && HT[i + 1][0] < y) i++; const t = clamp((y - HT[i][0]) / (HT[i + 1][0] - HT[i][0]), 0, 1); return HT[i].map((v, k) => lerp(v, HT[i + 1][k], t)); };
    add(loft([0.44, 0.6].map((y) => { const [, a, b, f] = hAt(y); return { x: 0, y: y * hs, z: 0, a: (a + 0.05) * hs, b: (b + 0.05) * hs, oy: f * hs }; }), { seg: SG(18), up: [0, 0, 1], sub: 1, dome: 0.02 }), leather, { grad: 0.3 });
    for (const sx of [-1, 1]) { const gy = 0.58 * hs, gz = fz(gy) + 0.06 * hs; add(new T.CylinderGeometry(0.17 * hs, 0.17 * hs, 0.12 * hs, SG(12)).rotateX(Math.PI / 2 - 0.45), metal, { at: [sx * 0.3 * hs, hc + gy, gz] }); add(new T.CylinderGeometry(0.13 * hs, 0.13 * hs, 0.13 * hs, SG(12)).rotateX(Math.PI / 2 - 0.45), '#8ac8d8', { at: [sx * 0.3 * hs, hc + gy + 0.01 * hs, gz + 0.012 * hs], grad: 0 }); }
  }
}

// hair: a cap over the skull (front hairline left open) and the style's shapes
function buildHair(K, o, HT, fz) {
  const { hs, hc, hair, style, fem, B, metal, lo, SG, SUB, r, A } = o;
  const at = [0, hc, 0];
  const add = (geo, col, opt = {}) => K.add(geo, col, { at, grad: 0.32, ...opt });
  if (style === 'none') return;
  const cap = (k = 1, from = -0.15, thick = 0.06) => add(loft(HT.filter(([y]) => y >= from - 0.01).map(([y, a, b, f]) => ({ x: 0, y: y * hs + 0.02 * hs, z: 0, a: (a + thick) * hs * k, b: (b + thick) * hs * k, oy: f * hs }))
.concat([{ x: 0, y: 0.97 * hs + 0.02 * hs, z: 0, a: (0.26 + thick) * hs * k, b: (0.32 + thick) * hs * k, oy: -0.08 * hs }]), { seg: SG(20), up: [0, 0, 1], sub: SUB, dome: 0.45, bump: (th, t) => { const front = Math.max(0, Math.sin(th)); return 1 - front * front * 0.6 * (1 - Math.min(1, t * 1.7)); } }), hair);
  const clumps = (n, y0, y1, rr, spread, dz = -0.2) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r(); add(sphere(rr * hs, rr * 0.9 * hs, rr * hs, 8, 6), hair, { at: [Math.cos(a) * spread * hs, hc + lerp(y0, y1, r()) * hs, Math.sin(a) * spread * hs + dz * hs], rot: [r() * 3, r() * 3, 0] }); } };
  const braid = (pts, r0, r1, n) => { const c = new T.CatmullRomCurve3(pts.map(([x, y, z]) => V(x * hs, hc + y * hs, z * hs))); for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), rr = lerp(r0, r1, t) * hs, so = (i % 2 ? 1 : -1) * rr * 0.35; K.add(sphere(rr * 1.05, rr * 1.3, rr * 0.95, 8, 6), hair, { at: [p.x + so, p.y, p.z], rot: [0.3, 0, (i % 2 ? 1 : -1) * 0.5], grad: 0.3 }); } for (const t of [0.15, 0.55, 0.92]) { const p = c.getPointAt(t), tg = c.getTangentAt(t), gg = new T.TorusGeometry(lerp(r0, r1, t) * hs * 1.1, 0.03 * hs, 6, 10); gg.lookAt(tg); K.add(gg, metal, { at: p.toArray() }); } };
  const backZ = -0.9;
  if (style === 'bald') return;
  if (style === 'mohawk') { const crest = []; for (let i = 0; i <= 7; i++) { const a = -0.35 + i * 0.36, R = 0.9 + 0.2 * Math.sin(Math.min(1, i / 5) * Math.PI * 0.9); crest.push({ x: 0, y: Math.cos(a) * R * hs + 0.02 * hs, z: -Math.sin(a) * R * hs + 0.04 * hs, a: 0.15 * hs, b: 0.26 * hs }); } add(loft(crest.reverse(), { seg: SG(10), up: [0, 1, 0], side: [1, 0, 0], sub: SUB, dome: 0.4 }), hair); }
  else if (style === 'short') cap(1, -0.05, 0.05);
  else if (style === 'wild') { cap(1, -0.05, 0.07); for (let i = 0; i < (lo ? 7 : 14); i++) { const a = (i / 14) * Math.PI * 2; const p0 = [Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.5 - 0.15]; add(tube([p0.map((v) => v * hs), [Math.cos(a) * 0.95 * hs, (0.95 + r() * 0.3) * hs, (Math.sin(a) * 0.95 - 0.25) * hs], [Math.cos(a) * 1.25 * hs, (1.1 + r() * 0.35) * hs, (Math.sin(a) * 1.1 - 0.35) * hs]], 0.16 * hs, 0.02 * hs, 6, 5), hair); } }
  else if (style === 'curls') { cap(1, -0.1, 0.08); clumps(lo ? 8 : 16, 0.25, 0.95, 0.26, 0.82, -0.12); if (fem) clumps(lo ? 4 : 8, -0.4, 0.2, 0.24, 0.85, -0.3); }
  else {
    cap(1, style === 'topknot' ? 0.1 : -0.15, 0.05);
    if (style === 'long' || style === 'braids') {
      // long hair falling down the back in locks
      const L = fem ? 3.4 : 2.6;
      for (let i = 0; i < (lo ? 5 : 9); i++) { const x = (i / 8 - 0.5) * 1.5; add(tube([[x * hs, 0.5 * hs, (backZ + 0.2 - Math.abs(x) * 0.1) * hs], [x * 1.05 * hs, -0.3 * hs, (backZ - 0.1) * hs], [x * hs, -L * 0.6 * hs, (backZ - 0.25) * hs], [x * 0.9 * hs, -L * hs, (backZ - 0.2) * hs]], 0.24 * hs, 0.05 * hs, 7, lo ? 5 : 9), hair); }
      if (style === 'braids') for (const sx of [-1, 1]) braid([[sx * 0.8, 0, 0.1], [sx * 0.85, -1.2, 0.35], [sx * 0.8, -2.2, 0.45]], 0.16, 0.09, lo ? 6 : 10);
    }
    if (style === 'tail' || style === 'braid' || style === 'topknot' || style === 'bun') {
      const top = style === 'topknot' || style === 'bun';
      add(sphere(0.3 * hs, 0.26 * hs, 0.3 * hs, 10, 8), hair, { at: [0, hc + (top ? 1.02 : 0.45) * hs, (top ? -0.25 : -0.85) * hs] });
      if (style === 'tail') for (let i = 0; i < 5; i++) add(tube([[0, 0.45 * hs, -0.95 * hs], [(i - 2) * 0.06 * hs, 0.1 * hs, -1.15 * hs], [(i - 2) * 0.1 * hs, -0.9 * hs, -1.2 * hs], [(i - 2) * 0.08 * hs, -(fem ? 2.2 : 1.6) * hs, -1.1 * hs]], 0.12 * hs, 0.03 * hs, 6, lo ? 5 : 8), hair);
      if (style === 'braid' || style === 'topknot') braid(style === 'topknot' ? [[0, 1.0, -0.4], [0, 0.4, -1.0], [0, -0.6, -1.12], [0, -1.6, -1.25], [0, -2.8, -1.4], [0, -3.8, -1.42]] : [[0, 0.45, -0.9], [0, -0.4, -1.1], [0, -1.4, -1.2], [0, -2.6, -1.3], [0, -3.6, -1.3]], 0.17, 0.08, lo ? 9 : 16);
    }
  }
  // beards
  const bt = fem ? A.fbeard : A.beard;
  if (bt === 'big' || bt === 'long') {
    const L = bt === 'long' ? 2.5 : 1.9;
    K.add(loft([[-0.12, 0.82, 0.5], [-0.45, 0.88, 0.62], [-0.85, 0.8, 0.6], [-L * 0.6, 0.58, 0.45], [-L, 0.2, 0.22]].map(([y, a, b]) => ({ x: 0, y: hc + y * hs, z: 0.36 * hs, a: a * hs, b: b * hs })), { seg: SG(16), up: [0, 0, 1], sub: SUB, dome: 0.5, bump: (th) => 1 + 0.05 * Math.abs(Math.sin(th * 6)) }), hair, { grad: 0.3 });
    // the moustache over it
    for (const sx of [-1, 1]) K.add(tube([[0, -0.34 * hs, fz(-0.34 * hs) + 0.04 * hs], [sx * 0.3 * hs, -0.38 * hs, fz(-0.38 * hs) + 0.02 * hs], [sx * 0.5 * hs, -0.55 * hs, fz(-0.55 * hs) - 0.02 * hs]], 0.11 * hs, 0.04 * hs, 7, 5), hair, { at, grad: 0.3 });
    if (bt === 'long') for (const y of [-1.5, -2.2]) K.add(new T.TorusGeometry(0.2 * hs, 0.05 * hs, 6, 12).rotateX(Math.PI / 2), metal, { at: [0, hc + y * hs, 0.6 * hs] });
  } else if (bt === 'moustache') for (const sx of [-1, 1]) K.add(tube([[0, -0.3 * hs, fz(-0.3 * hs) + 0.05 * hs], [sx * 0.32 * hs, -0.36 * hs, fz(-0.36 * hs) + 0.04 * hs], [sx * 0.58 * hs, -0.24 * hs, fz(-0.24 * hs) - 0.02 * hs]], 0.12 * hs, 0.04 * hs, 7, 6), hair, { at, grad: 0.3 });
  else if (bt === 'sideburns') for (const sx of [-1, 1]) K.add(sphere(0.16 * hs, 0.42 * hs, 0.26 * hs, 8, 6), hair, { at: [sx * 0.74 * hs, hc - 0.2 * hs, 0.1 * hs] });
}

// the dragonkin: a long snout, brow ridges, swept horns and a crest of spines
function dragonHead(K, o) {
  const { hs, hc, skin, A, lo, SG, SUB, SKC, B } = o;
  const at = [0, hc, 0], belly = A.belly || '#e8d0a0';
  const add = (geo, col, opt = {}) => K.add(geo, col, { at, ...opt });
  add(loft([[-0.6, 0.0, 0.55, 0.55], [-0.2, 0.15, 0.8, 0.85], [0.3, 0.6, 0.78, 0.8], [0.85, 1.0, 0.5, 0.42], [1.35, 1.35, 0.38, 0.3], [1.6, 1.45, 0.26, 0.2]].map(([z, y, a, b]) => ({ x: 0, y: (y * 0.1 - 0.05) * hs, z: z * hs, a: a * hs, b: b * hs, oy: 0 })), { seg: SG(18), up: [0, 1, 0], side: [1, 0, 0], sub: SUB + 1, dome: 0.6 }), skin, { ...SKC, under: belly, underY: -0.22 * hs, underSoft: 0.02 });
  // the lower jaw
  add(loft([[-0.2, 0.55, 0.3], [0.6, 0.48, 0.18], [1.35, 0.25, 0.1]].map(([z, a, b]) => ({ x: 0, y: -0.38 * hs, z: z * hs, a: a * hs, b: b * hs })), { seg: SG(12), up: [0, 1, 0], side: [1, 0, 0], sub: SUB, dome: 0.5 }), belly, { grad: 0.1 });
  for (const sx of [-1, 1]) {
    add(sphere(0.13 * hs, 0.09 * hs, 0.07 * hs, SG(10), 6), '#f6e8c0', { at: [sx * 0.45 * hs, hc + 0.22 * hs, 0.62 * hs], rot: [0, sx * 0.7, 0], grad: 0 });
    add(sphere(0.06 * hs, 0.08 * hs, 0.03 * hs, 8, 6), B.iris, { at: [sx * 0.5 * hs, hc + 0.22 * hs, 0.66 * hs], rot: [0, sx * 0.7, 0], grad: 0 });
    add(sphere(0.02 * hs, 0.07 * hs, 0.02 * hs, 6, 4), '#0c0806', { at: [sx * 0.52 * hs, hc + 0.22 * hs, 0.68 * hs], rot: [0, sx * 0.7, 0], grad: 0 });
    add(loft([[0.25, 0.32, 0.4], [0.5, 0.36, 0.7], [0.6, 0.3, 0.95]].map(([x, y, z]) => ({ x: sx * x * hs, y: y * hs, z: z * hs, a: 0.1 * hs, b: 0.08 * hs })), { seg: 8, up: [0, 1, 0], side: [0, 0, 1], sub: SUB + 1 }), skin, { grad: 0.2, dark: 0.85 });
    add(tube([[sx * 0.4 * hs, 0.45 * hs, 0.0], [sx * 0.6 * hs, 0.75 * hs, -0.55 * hs], [sx * 0.62 * hs, 0.7 * hs, -1.1 * hs], [sx * 0.5 * hs, 0.9 * hs, -1.45 * hs]], 0.16 * hs, 0.02 * hs, SG(8), lo ? 6 : 10), '#efe2c8', { grad: 0.4 });
    add(sphere(0.03 * hs, 0.02 * hs, 0.02 * hs, 6, 4), '#2a0c08', { at: [sx * 0.12 * hs, hc + 0.12 * hs, 1.55 * hs] });
    for (const zz of [0.4, 0.8, 1.15]) add(new T.ConeGeometry(0.03 * hs, 0.1 * hs, 4).rotateX(Math.PI), '#f4ecd8', { at: [sx * 0.3 * hs * (1.5 - zz * 0.5), hc - 0.3 * hs, zz * hs] });
  }
  for (let i = 0; i < (lo ? 3 : 6); i++) add(new T.ConeGeometry(0.1 * hs, 0.42 * hs - i * 0.03 * hs, 5), shadeHex(skin, 0.75), { at: [0, hc + (0.6 - i * 0.18) * hs, (-0.1 - i * 0.28) * hs], rot: [-0.9, 0, 0] });
}

// the tortle: a broad blunt head with a hooked beak
function tortleHead(K, o) {
  const { hs, hc, skin, A, lo, SG, SUB, B } = o;
  const at = [0, hc, 0];
  const add = (geo, col, opt = {}) => K.add(geo, col, { at, ...opt });
  add(loft([[-0.75, 0.0, 0.6, 0.62], [-0.3, 0.1, 0.82, 0.8], [0.2, 0.15, 0.8, 0.78], [0.62, 0.05, 0.62, 0.56], [0.9, -0.05, 0.42, 0.38]].map(([z, y, a, b]) => ({ x: 0, y: y * hs, z: z * hs, a: a * hs, b: b * hs })), { seg: SG(18), up: [0, 1, 0], side: [1, 0, 0], sub: SUB + 1, dome: 0.7 }), skin, { grad: 0.15, under: A.belly, underY: -0.32 * hs, underSoft: 0.03, paint: (c, x, y, z) => { if (y > 0.2 * hs && Math.sin(x * 60) * Math.sin(z * 60) > 0.75) c.multiplyScalar(0.8); } });
  add(loft([[0.55, -0.05, 0.36, 0.3], [0.85, -0.15, 0.26, 0.22], [1.0, -0.3, 0.1, 0.08]].map(([z, y, a, b]) => ({ x: 0, y: y * hs, z: z * hs, a: a * hs, b: b * hs })), { seg: SG(12), up: [0, 1, 0], side: [1, 0, 0], sub: SUB, dome: 0.5 }), '#c8b070', { grad: 0.3 });
  for (const sx of [-1, 1]) {
    add(sphere(0.14 * hs, 0.11 * hs, 0.08 * hs, SG(10), 6), '#f2e6c8', { at: [sx * 0.5 * hs, hc + 0.22 * hs, 0.38 * hs], rot: [0, sx * 0.8, 0], grad: 0 });
    add(sphere(0.07 * hs, 0.08 * hs, 0.03 * hs, 8, 6), B.iris, { at: [sx * 0.56 * hs, hc + 0.22 * hs, 0.43 * hs], rot: [0, sx * 0.8, 0], grad: 0 });
    add(loft([[0.32, 0.32, 0.38], [0.52, 0.36, 0.42], [0.66, 0.3, 0.32]].map(([x, y, z]) => ({ x: sx * x * hs, y: y * hs, z: z * hs, a: 0.06 * hs, b: 0.05 * hs })), { seg: 8, up: [0, 1, 0], side: [0, 0, 1], sub: SUB + 1 }), shadeHex(skin, 0.75), { grad: 0 });
  }
}

// Build a driver in full detail with a lighter far-away version beside each part.
// Same signature and return as people.js makeDriver.
export function makeDriverHD(who, VC, LM) {
  const seed = who.seed ?? hashStr((who.ancestry || 'A01') + who.sex + (who.P || '') + (who.emblem || '') + Math.random());
  const hi = buildDriver({ ...who, seed }, VC, LM, 1), lo = buildDriver({ ...who, seed }, VC, LM, 0.5);
  // pair each mesh of the full rig with the same part of the light rig
  const pairs = [];
  const hiParts = [hi.group, hi.rig.torso, hi.rig.head, hi.rig.arms[-1].u, hi.rig.arms[-1].f, hi.rig.arms[1].u, hi.rig.arms[1].f];
  const loParts = [lo.group, lo.rig.torso, lo.rig.head, lo.rig.arms[-1].u, lo.rig.arms[-1].f, lo.rig.arms[1].u, lo.rig.arms[1].f];
  hiParts.forEach((hp, i) => {
    const lm = loParts[i].children.find((c) => c.isMesh && c.geometry.attributes.color), hm = hp.children.find((c) => c.isMesh && c.geometry.attributes.color);
    if (!lm || !hm) return;
    loParts[i].remove(lm); lm.visible = false; hp.add(lm); pairs.push([hm, lm]);
  });
  hi.group.userData.lod = pairs;
  return hi;
}
// far = true shows the light versions (for turnouts far from the camera)
export function setDriverDetail(group, far) {
  const pairs = group.userData.lod; if (!pairs || group.userData.far === far) return;
  group.userData.far = far;
  for (const [h, l] of pairs) { h.visible = !far; l.visible = far; }
}
