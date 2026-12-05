// Detail toolkit for the chariots and the scenery (Mack 2026-12-03, detail upgrade sample).
// The same idea as the HD drivers and beasts: smooth, bevelled shapes instead of boxes,
// and surface detail painted into textures (wood grain, stone courses, shingles, thatch,
// riveted iron, cloth). Each material is a small tiling texture, so a building is a few
// merged meshes (one per material) and wall detail keeps its real-world size.
//   const K = makeSceneKit();
//   K.add(geometry, '#colour', { tex: 'wood', tile: 1.6, at, rot, scale, grad, paint });
//   group.add(K.build(LM));
// Texture coordinates come from the geometry's own uv when it has them in metres (o.uvm),
// else from the world position, projected along the face's main axis.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------------------------------------------------------------- textures
// Each draws on a near-white ground (the vertex colour multiplies it), at S px per tile.
const TEXDEF = {
  plain: { tile: 1, draw: null },
  // vertical boards with grain, knots, seams and nails (10 boards across)
  wood: { tile: 2, draw(g, S) {
    const r = rng(11), n = 10, pw = S / n;
    g.fillStyle = '#f4efe8'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) {
      const x0 = i * pw;
      g.fillStyle = `rgba(60,30,10,${0.02 + r() * 0.13})`; g.fillRect(x0, 0, pw, S);
      for (let k = 0; k < 7; k++) {
        const x = x0 + pw * (0.1 + r() * 0.8), w = (r() - 0.5) * 6;
        g.strokeStyle = `rgba(50,25,10,${0.1 + r() * 0.16})`; g.lineWidth = 0.8 + r() * 1.4;
        g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + w, S * 0.3, x - w, S * 0.65, x + w * 0.4, S); g.stroke();
      }
      if (r() < 0.45) { const kx = x0 + pw * (0.3 + r() * 0.4), ky = r() * S; g.strokeStyle = 'rgba(40,20,8,0.4)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(kx, ky, pw * 0.12, pw * 0.2, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(kx, ky, pw * 0.05, pw * 0.09, 0, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(25,12,5,0.5)'; g.fillRect(x0, 0, 3, S);
      g.fillStyle = 'rgba(255,240,210,0.25)'; g.fillRect(x0 + 3, 0, 2, S);
      const by = r() * S; g.fillStyle = 'rgba(25,12,5,0.4)'; g.fillRect(x0, by, pw, 3);
      for (const ny of [S * 0.06, S * 0.94]) { g.fillStyle = 'rgba(20,12,8,0.55)'; g.beginPath(); g.arc(x0 + pw * 0.5, ny, 2.6, 0, 7); g.fill(); }
    }
  } },
  // dressed stone laid in courses (5 courses per tile)
  stone: { tile: 2, draw(g, S) {
    const r = rng(23), rows = 5, rh = S / rows;
    g.fillStyle = '#ddd8d0'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < rows; j++) {
      const widths = []; let tot = 0;
      while (tot < S - 40) { const w = S * (0.17 + r() * 0.2); widths.push(w); tot += w; }
      widths.push(S - tot); const sc = 1; void sc;
      let x = 0;
      for (const w of widths) {
        const t = 0.8 + r() * 0.2, y = j * rh;
        g.fillStyle = `rgb(${255 * t | 0},${252 * t | 0},${246 * t | 0})`; g.fillRect(x + 3, y + 3, w - 6, rh - 6);
        g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x + 3, y + 3, w - 6, 5); g.fillRect(x + 3, y + 3, 5, rh - 6);
        g.fillStyle = 'rgba(40,34,28,0.2)'; g.fillRect(x + 3, y + rh - 10, w - 6, 7); g.fillRect(x + w - 10, y + 3, 7, rh - 6);
        for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(40,34,28,${0.05 + r() * 0.1})`; g.beginPath(); g.arc(x + 6 + r() * (w - 12), y + 6 + r() * (rh - 12), 1 + r() * 2.4, 0, 7); g.fill(); }
        if (r() < 0.25) { g.strokeStyle = 'rgba(40,34,28,0.3)'; g.lineWidth = 1.2; g.beginPath(); const cx = x + w * r(), cy = y + 8; g.moveTo(cx, cy); g.lineTo(cx + 8 * (r() - 0.5), cy + rh * 0.3); g.lineTo(cx + 14 * (r() - 0.5), cy + rh * 0.55); g.stroke(); }
        x += w;
      }
    }
    g.fillStyle = 'rgba(30,26,22,0.6)'; for (let j = 0; j <= rows; j++) g.fillRect(0, j * rh - 1.5, S, 3);
  } },
  // scalloped wooden shingles (8 courses, 10 across)
  shingle: { tile: 1.6, draw(g, S) {
    const r = rng(37), rows = 8, rh = S / rows, n = 10, sw = S / n;
    g.fillStyle = '#4a4540'; g.fillRect(0, 0, S, S);
    for (let j = rows - 1; j >= 0; j--) for (let i = -1; i <= n; i++) {
      const x = i * sw + (j % 2 ? sw / 2 : 0), y = j * rh, t = 0.78 + r() * 0.22;
      const gr = g.createLinearGradient(0, y, 0, y + rh * 1.6); gr.addColorStop(0, `rgb(${210 * t | 0},${205 * t | 0},${198 * t | 0})`); gr.addColorStop(1, `rgb(${255 * t | 0},${250 * t | 0},${242 * t | 0})`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + sw - 1, y); g.lineTo(x + sw - 1, y + rh * 1.35 - sw * 0.35); g.quadraticCurveTo(x + sw / 2, y + rh * 1.35 + sw * 0.15, x + 1, y + rh * 1.35 - sw * 0.35); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(25,20,16,0.55)'; g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = 'rgba(40,30,20,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + sw * 0.35, y + 2); g.lineTo(x + sw * 0.4, y + rh); g.moveTo(x + sw * 0.7, y + 2); g.lineTo(x + sw * 0.66, y + rh); g.stroke();
    }
  } },
  // bundled thatch with lashing bands
  thatch: { tile: 2, draw(g, S) {
    const r = rng(41);
    g.fillStyle = '#e9e0c4'; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 1400; k++) {
      const x = r() * S, y = r() * S, l = S * (0.1 + r() * 0.2), sl = (r() - 0.5) * 0.12, tone = r();
      g.strokeStyle = tone < 0.5 ? `rgba(60,45,20,${0.1 + r() * 0.25})` : `rgba(255,248,225,${0.2 + r() * 0.4})`; g.lineWidth = 1 + r() * 1.6;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + l * sl, y + oy + l); g.stroke(); }
    }
    for (let b = 0; b < 4; b++) { const y = (b + 0.5) * S / 4; g.fillStyle = 'rgba(45,32,16,0.55)'; g.fillRect(0, y, S, 5); g.fillStyle = 'rgba(255,240,200,0.3)'; g.fillRect(0, y + 5, S, 2); }
  } },
  // riveted iron plate with seams, scratches and rust
  metal: { tile: 1, draw(g, S) {
    const r = rng(53);
    g.fillStyle = '#e4e6ea'; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 7; k++) { const x = r() * S, y = r() * S, rr = S * (0.1 + r() * 0.2); const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(120,60,20,0.2)'); gr.addColorStop(1, 'rgba(120,60,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(30,30,36,${0.06 + r() * 0.1})`; g.lineWidth = 1; const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * S * 0.4, y + (r() - 0.5) * 8); g.stroke(); }
    g.fillStyle = 'rgba(25,25,32,0.55)'; g.fillRect(0, 0, S, 3); g.fillRect(0, S / 2 - 1.5, S, 3); g.fillRect(0, 0, 3, S); g.fillRect(S / 2 - 1.5, 0, 3, S);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 3, S, 2); g.fillRect(3, 0, 2, S);
    for (let i = 0; i < 8; i++) for (const y of [S * 0.1, S * 0.5 + S * 0.1, S * 0.4, S * 0.9]) { const x = (i + 0.5) * S / 8; g.fillStyle = 'rgba(25,25,32,0.55)'; g.beginPath(); g.arc(x + 1.5, y + 1.5, 4.6, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x - 0.6, y - 0.6, 3.4, 0, 7); g.fill(); g.fillStyle = 'rgba(25,25,32,0.35)'; g.beginPath(); g.arc(x + 1, y + 1, 1.6, 0, 7); g.fill(); }
  } },
  // terracotta barrel tiles, rows overlapping, ribs running down the slope
  tile: { tile: 1.6, draw(g, S) {
    const r = rng(71), n = 9, cw = S / n, rows = 8, rh = S / rows;
    g.fillStyle = '#e8d8cc'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const x = i * cw, y = j * rh, t = 0.82 + r() * 0.18;
      const gr = g.createLinearGradient(x, 0, x + cw, 0); gr.addColorStop(0, `rgb(${215 * t | 0},${205 * t | 0},${198 * t | 0})`); gr.addColorStop(0.45, `rgb(${255 * t | 0},${248 * t | 0},${240 * t | 0})`); gr.addColorStop(1, `rgb(${200 * t | 0},${190 * t | 0},${182 * t | 0})`);
      g.fillStyle = gr; g.fillRect(x + 1, y, cw - 2, rh + 2);
      g.fillStyle = 'rgba(40,20,12,0.42)'; g.fillRect(x, y + rh - 6, cw, 6); g.fillStyle = 'rgba(255,240,225,0.35)'; g.fillRect(x + 1, y + 1, cw - 2, 3);
      g.fillStyle = 'rgba(30,16,10,0.55)'; g.fillRect(x - 1, y, 3, rh);
      if (r() < 0.12) { g.fillStyle = 'rgba(60,70,30,0.25)'; g.beginPath(); g.arc(x + r() * cw, y + r() * rh, 5 + r() * 6, 0, 7); g.fill(); }
    }
  } },
  // rectangular slates in staggered courses
  slate: { tile: 1.6, draw(g, S) {
    const r = rng(83), rows = 9, rh = S / rows, n = 8, sw = S / n;
    g.fillStyle = '#3a3c44'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < rows; j++) for (let i = -1; i <= n; i++) {
      const x = i * sw + (j % 2 ? sw / 2 : 0), y = j * rh, t = 0.75 + r() * 0.25;
      g.fillStyle = `rgb(${225 * t | 0},${230 * t | 0},${240 * t | 0})`; g.fillRect(x + 2, y + 1, sw - 4, rh * 1.35);
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + 2, y + 1, sw - 4, 3);
      g.fillStyle = 'rgba(15,16,22,0.5)'; g.fillRect(x + 2, y + rh * 1.35 - 3, sw - 4, 4); g.fillRect(x + sw - 4, y + 1, 3, rh * 1.35);
    }
  } },
  // lime plaster with stains and hairline cracks
  plaster: { tile: 2, draw(g, S) {
    const r = rng(97);
    g.fillStyle = '#f6f2ea'; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 90; k++) { const x = r() * S, y = r() * S, rr = 10 + r() * 38; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(120,100,70,${0.04 + r() * 0.08})`); gr.addColorStop(1, 'rgba(120,100,70,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let k = 0; k < 8; k++) { let x = r() * S, y = r() * S; g.strokeStyle = 'rgba(60,50,40,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 6; i++) { x += (r() - 0.5) * 20; y += 8 + r() * 14; g.lineTo(x, y); } g.stroke(); }
    const gr = g.createLinearGradient(0, S * 0.8, 0, S); gr.addColorStop(0, 'rgba(80,60,40,0)'); gr.addColorStop(1, 'rgba(80,60,40,0.22)'); g.fillStyle = gr; g.fillRect(0, S * 0.8, S, S * 0.2);
  } },
  // patched hide and felt with stitching and lashing
  hide: { tile: 2, draw(g, S) {
    const r = rng(101);
    g.fillStyle = '#efe6d6'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const t = 0.82 + r() * 0.18; g.fillStyle = `rgb(${255 * t | 0},${248 * t | 0},${232 * t | 0})`; g.fillRect(i * S / 4 + 2, j * S / 4 + 2, S / 4 - 4, S / 4 - 4);
      g.strokeStyle = 'rgba(60,40,24,0.55)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.strokeRect(i * S / 4 + 7, j * S / 4 + 7, S / 4 - 14, S / 4 - 14); g.setLineDash([]);
      for (let k = 0; k < 18; k++) { g.fillStyle = `rgba(80,56,30,${0.04 + r() * 0.07})`; g.beginPath(); g.arc(i * S / 4 + r() * S / 4, j * S / 4 + r() * S / 4, 1 + r() * 4, 0, 7); g.fill(); }
    }
    g.fillStyle = 'rgba(30,20,12,0.5)'; for (let k = 0; k <= 4; k++) { g.fillRect(k * S / 4 - 1.5, 0, 3, S); g.fillRect(0, k * S / 4 - 1.5, S, 3); }
  } },
  // woven cloth with soft folds
  cloth: { tile: 1, draw(g, S) {
    const r = rng(67);
    g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < S; i += 4) { g.fillStyle = `rgba(60,50,40,${0.04 + (i % 8 ? 0.02 : 0)})`; g.fillRect(i, 0, 2, S); g.fillRect(0, i, S, 2); }
    for (let k = 0; k < 6; k++) { const x = r() * S, w = S * (0.08 + r() * 0.1); const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(0.5, 'rgba(40,30,20,0.13)'); gr.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, S); }
  } },
};
const texCache = new Map();
function texture(name) {
  const D = TEXDEF[name] || TEXDEF.plain;
  if (!texCache.has(name)) {
    let t = null;
    if (D.draw && typeof document !== 'undefined') {
      const S = 512, c = document.createElement('canvas'); c.width = c.height = S; D.draw(c.getContext('2d'), S);
      t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
    }
    texCache.set(name, t);
  }
  return texCache.get(name);
}
const matCache = new WeakMap();
// a group name ending in DS_TAG is double-sided: flat or open parts (banners, flags, awnings, cloth, panes, sails,
// ribbons) that would vanish from behind (see-through audit, Mack 2026-12-03)
export const DS_TAG = '|ds';
function sceneMaterial(LM, key) {
  const ds = key.endsWith(DS_TAG), name = ds ? key.slice(0, -DS_TAG.length) : key, side = ds ? T.DoubleSide : T.FrontSide;
  if (name === 'glow') return new T.MeshBasicMaterial({ vertexColors: true, side });
  if (!LM) return new T.MeshToonMaterial({ vertexColors: true, map: texture(name), side });
  let per = matCache.get(LM); if (!per) { per = new Map(); matCache.set(LM, per); }
  if (!per.has(key)) per.set(key, LM({ vertexColors: true, map: texture(name), flatShading: false, side }));
  return per.get(key);
}
const CLOSED = new Set(['BoxGeometry', 'RoundedBoxGeometry', 'IcosahedronGeometry', 'DodecahedronGeometry', 'OctahedronGeometry', 'TetrahedronGeometry', 'CapsuleGeometry']);
const FLAT = new Set(['PlaneGeometry', 'CircleGeometry', 'RingGeometry', 'ShapeGeometry']);
// true when the surface has a free edge (a plane, an open tube, a half shell): it needs both sides drawn.
// Tiny free edges (the pinhole where a lathe meets its axis) do not count.
export function isOpenSurface(geo) {
  const ty = geo.type;
  if (FLAT.has(ty)) return true;
  if (CLOSED.has(ty)) return false;
  if (ty === 'SphereGeometry' && geo.parameters && (geo.parameters.phiLength ?? 7) >= Math.PI * 2 - 1e-3 && (geo.parameters.thetaLength ?? 4) >= Math.PI - 1e-3 && (geo.parameters.thetaStart ?? 0) === 0) return false;
  if ((ty === 'CylinderGeometry' || ty === 'ConeGeometry') && geo.parameters) return !!geo.parameters.openEnded || (geo.parameters.thetaLength ?? 7) < Math.PI * 2 - 1e-3;
  const pos = geo.attributes.position, idx = geo.index, n = idx ? idx.count : pos.count, key = (i) => Math.round(pos.getX(i) * 1000) + ',' + Math.round(pos.getY(i) * 1000) + ',' + Math.round(pos.getZ(i) * 1000);
  const edges = new Map();
  for (let f = 0; f < n; f += 3) {
    const v = [0, 1, 2].map((k) => idx ? idx.getX(f + k) : f + k), kk = v.map(key);
    for (let e = 0; e < 3; e++) {
      const a = kk[e], b = kk[(e + 1) % 3]; if (a === b) continue;
      const id = a < b ? a + '|' + b : b + '|' + a, rec = edges.get(id);
      if (rec) rec.n++; else edges.set(id, { n: 1, len: Math.hypot(pos.getX(v[e]) - pos.getX(v[(e + 1) % 3]), pos.getY(v[e]) - pos.getY(v[(e + 1) % 3]), pos.getZ(v[e]) - pos.getZ(v[(e + 1) % 3])) });
    }
  }
  for (const r of edges.values()) if (r.n === 1 && r.len > 0.03) return true;
  return false;
}

// ---------------------------------------------------------------- the kit
const _c = new T.Color(), _m = new T.Matrix4(), _p = new T.Vector3(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3();
const hash3 = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
export function makeSceneKit(opt = {}) {
  const groups = {}, ao = opt.ao !== false; let sh0 = [0, 0, 0];
  function add(geo, color, o = {}) {
    const open = o.double ?? isOpenSurface(geo);
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const sc = o.scale == null ? [1, 1, 1] : typeof o.scale === 'number' ? [o.scale, o.scale, o.scale] : o.scale;
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, span = Math.max(1e-4, g.boundingBox.max.y - y0);
    const hasUv = !!g.attributes.uv, own = hasUv ? g.attributes.uv.array.slice() : null;
    const at0 = o.at || [0, 0, 0];
    _m.compose(_p.set(at0[0] + sh0[0], at0[1] + sh0[1], at0[2] + sh0[2]), _q.setFromEuler(_e.set(...(o.rot || [0, 0, 0]))), _s.set(...sc));
    const local = g.attributes.position.array.slice();
    g.applyMatrix4(_m);
    const p = g.attributes.position, nrm = g.attributes.normal, cnt = p.count, name = o.tex || 'plain', gname = open ? name + DS_TAG : name;
    const tile = o.tile || (TEXDEF[name] || TEXDEF.plain).tile;
    const uv = new Float32Array(cnt * 2), cols = new Float32Array(cnt * 3), base = new T.Color(color), grad = o.grad ?? 0.1;
    for (let i = 0; i < cnt; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)), nz = Math.abs(nrm.getZ(i));
      let u, v;
      if (o.uvm && own) { u = own[i * 2] / tile; v = own[i * 2 + 1] / tile; }
      else if (nx >= ny && nx >= nz) { u = z / tile; v = y / tile; }
      else if (ny >= nz) { u = x / tile + (o.uoff || 0); v = z / tile; }
      else { u = x / tile; v = y / tile; }
      uv[i * 2] = u + (o.uoff || 0); uv[i * 2 + 1] = v;
      const t = (local[i * 3 + 1] - y0) / span;
      _c.copy(base);
      if (o.paint) o.paint(_c, x, y, z, t, nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      let sh = (1 + grad * (t - 0.6)) * (o.dark ?? 1) * (0.97 + 0.06 * hash3(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4)));
      if (ao && !o.noAo) sh *= clamp(0.74 + 0.26 * (y / 0.9), 0.74, 1);
      cols[i * 3] = _c.r * sh; cols[i * 3 + 1] = _c.g * sh; cols[i * 3 + 2] = _c.b * sh;
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(cols, 3));
    (groups[gname] ||= []).push(g);
    return g;
  }
  function build(LM) {
    const out = new T.Group();
    for (const [name, parts] of Object.entries(groups)) {
      const m = new T.Mesh(mergeGeometries(parts), sceneMaterial(LM, name)); m.castShadow = true; m.receiveShadow = opt.receive === true;
      out.add(m); parts.length = 0;
    }
    return out;
  }
  return { add, build, shift: (x = 0, y = 0, z = 0) => { sh0 = [x, y, z]; }, get tris() { return Object.values(groups).flat().reduce((s, g) => s + g.attributes.position.count / 3, 0); } };
}

// ---------------------------------------------------------------- shapes
// a box with softly rounded edges, centred on the origin
// (thin trim, under 0.35 across, is a plain box: the bevel would be too small to see and costs ten times the triangles)
export const rbox = (w, h, d, r = 0.04, seg = 2) => Math.min(w, h, d) < 0.35 ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, Math.min(seg, r > 0.2 ? 2 : 1), Math.min(r, Math.min(w, h, d) * 0.49));
// a lathe from [radius, y] points (closed to the axis by the caller)
export const spin = (pts, seg = 14) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
// a smooth round tube through points, tapering r0 to r1
export function pipe(points, r0, r1, seg = 8, rad = 6) {
  const cv = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), n = Math.max(2, seg), pos = [], idx = [];
  const fr = cv.computeFrenetFrames(n, false);
  for (let i = 0; i <= n; i++) {
    const t = i / n, P = cv.getPointAt(t), r = r0 + (r1 - r0) * t;
    for (let k = 0; k < rad; k++) { const a = k / rad * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; pos.push(P.x + fr.normals[i].x * c + fr.binormals[i].x * s, P.y + fr.normals[i].y * c + fr.binormals[i].y * s, P.z + fr.normals[i].z * c + fr.binormals[i].z * s); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < rad; k++) { const a = i * rad + k, b = i * rad + (k + 1) % rad, c = (i + 1) * rad + k, d = (i + 1) * rad + (k + 1) % rad; idx.push(a, c, b, b, c, d); }
  // end caps
  for (const [ring, flip] of [[0, true], [n, false]]) { const P = cv.getPointAt(ring / n), ci = pos.length / 3; pos.push(P.x, P.y, P.z); for (let k = 0; k < rad; k++) { const a = ring * rad + k, b = ring * rad + (k + 1) % rad; if (flip) idx.push(ci, b, a); else idx.push(ci, a, b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// A surface following a path in plan (x, z points), rising from y0 to y1, pushed out
// along the path's normal by `off`. uv in metres (along the path, up). `side` = +1 faces
// outward, -1 inward. Used for tub walls, iron bands and the like.
export function ribbon(path, y0, y1, off = 0, side = 1, rows = 2) {
  const n = path.length, pos = [], uv = [], idx = [];
  const nor = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; });
  let len = 0;
  for (let i = 0; i < n; i++) {
    if (i) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    for (let j = 0; j <= rows; j++) { const y = typeof y0 === 'function' ? y0(path[i], j / rows, y1) : y0 + (y1 - y0) * (j / rows); pos.push(path[i][0] + nor[i][0] * off, y, path[i][1] + nor[i][1] * off); uv.push(len, y); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + 1, c = a + rows + 1, d = c + 1; if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // make sure the face points the way asked: compare with the path normal at the middle
  const mid = (n >> 1) * (rows + 1), nm = nor[n >> 1]; const nn = g.attributes.normal; const dot = nn.getX(mid) * nm[0] * side + nn.getZ(mid) * nm[1] * side;
  if (dot < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  return g;
}
// a flat strap with thickness on a path: outer face, top and bottom edges
export function band(K, path, y0, y1, off, thick, color, o = {}) {
  K.add(ribbon(path, y0, y1, off + thick, 1, 1), color, { ...o, uvm: true });
  for (const y of [y0, y1]) {
    // top and bottom edges: a narrow ribbon laid flat, built from the two offsets
    const n = path.length, nor = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; });
    const pos = [], idx = [], uv = []; let len = 0;
    for (let i = 0; i < n; i++) { if (i) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); for (const f of [off, off + thick]) { pos.push(path[i][0] + nor[i][0] * f, y, path[i][1] + nor[i][1] * f); uv.push(len, f); } }
    for (let i = 0; i < n - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; if (y === y1) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const nn = g.attributes.normal; if ((y === y1 ? 1 : -1) * nn.getY(0) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
    K.add(g, color, { ...o, uvm: true });
  }
}
// a gable roof: two thick slopes with a ridge, overhang and gable boards. Centred on x/z,
// the eaves at y = 0, ridge along x. kind: 'shingle' | 'thatch'
export function gableRoof(K, w, d, rise, o = {}) {
  const kind = o.kind || 'shingle', col = o.color || '#5a4a40', th = o.thick ?? (kind === 'thatch' ? 0.34 : 0.14), ov = o.over ?? 0.8;
  const run = d / 2 + ov, len = Math.hypot(run, rise), ang = Math.atan2(rise, run);
  for (const s of [-1, 1]) {
    const c = new T.Vector3(0, rise / 2 + th * 0.5 * Math.cos(ang), s * run / 2);
    K.add(rbox(w + ov * 2, th, len + 0.1, kind === 'thatch' ? 0.14 : 0.04, 2), col, { tex: kind, at: [c.x, c.y, c.z], rot: [s * ang, 0, 0], grad: 0.15, tile: kind === 'thatch' ? 1.6 : 1.2 });
  }
  // ridge cap
  K.add(pipe([[-(w / 2 + ov), rise + th * 0.7, 0], [w / 2 + ov, rise + th * 0.7, 0]], th * 0.55, th * 0.55, 2, 8), o.ridge || shadeHex(col, 0.8), { tex: kind === 'thatch' ? 'thatch' : 'wood', tile: 1 });
  // barge boards on both gable ends, and the board-filled gable wall below
  for (const sx of [-1, 1]) for (const s of [-1, 1]) {
    K.add(rbox(0.12, 0.22, len + 0.2, 0.03, 1), '#4a3220', { tex: 'wood', tile: 1.2, at: [sx * (w / 2 + ov), rise / 2 + th, s * run / 2], rot: [s * ang, 0, 0] });
  }
  return { run, ang, len };
}
export const shadeHex = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();
export const mixHex = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
// a triangular gable wall filling the end of a roof (ridge along x), at x = sx, facing outward
export function gableEnd(K, d, rise, x, sx, color, tex = 'wood') {
  const sh = new T.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, rise); sh.closePath();
  const g = new T.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }); g.translate(0, 0, -0.1);
  g.rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2);
  K.add(g, color, { tex, tile: 2, at: [x, 0, 0] });
}
