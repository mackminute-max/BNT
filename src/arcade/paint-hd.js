// Building blocks for the detailed ("HD") cartoon models (Mack 2026-12-03): smooth sculpted
// shapes lofted through cross-sections, painted with vertex colours for the broad colour
// and with a small per-model texture atlas for the fine detail (rivets, stitching, cloth
// patterns, faces). Parts keep smooth normals so the toon bands fall in soft curves and
// the screen pass inks the silhouettes, like a drawn cel.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _c = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(), _p = new T.Vector3();
const lerp = (a, b, t) => a + (b - a) * t;

// Catmull-Rom through a list of numbers or arrays
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
const KEYS = ['x', 'y', 'z', 'a', 'b', 'sq', 'ox', 'oy'];
function smoothRings(rings, sub) {
  if (sub <= 1 || rings.length < 3) return rings;
  const out = [], n = rings.length;
  for (let i = 0; i < n - 1; i++) {
    const r0 = rings[Math.max(0, i - 1)], r1 = rings[i], r2 = rings[i + 1], r3 = rings[Math.min(n - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, o = { ...r1 };
      for (const key of KEYS) if (r1[key] != null) o[key] = cr(r0[key] ?? r1[key], r1[key], r2[key] ?? r1[key], r3[key] ?? r2[key] ?? r1[key], t);
      o.a = Math.max(0.0005, o.a); o.b = Math.max(0.0005, o.b);
      out.push(o);
    }
  }
  out.push({ ...rings[n - 1] });
  return out;
}

// A loft: a smooth tube through rings. Each ring is {x,y,z} (its centre), a (half width
// along the side axis), b (half height along the ring's up axis), sq (2 = ellipse, higher
// is boxier), ox/oy (shift of the outline within the ring) and an optional bump(theta)
// that scales the radius at an angle (theta 0 = side +x, PI/2 = up). The path's
// direction sets each ring's plane; `up` gives the ring's up axis (projected flat).
// Caps close both ends unless open is set. uv: u around (0 at the back), v along.
export function loft(rings, o = {}) {
  if (rings.length < 2) return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([], 3)).setAttribute('normal', new T.Float32BufferAttribute([], 3)).setAttribute('uv', new T.Float32BufferAttribute([], 2));
  const seg = o.seg ?? 14, R = smoothRings(rings.map((r) => ({ sq: 2, ox: 0, oy: 0, ...r })), o.sub ?? 2);
  const n = R.length, up0 = new T.Vector3(...(o.up || [0, 1, 0])), side0 = new T.Vector3(...(o.side || [1, 0, 0]));
  const pos = [], uv = [], idx = [];
  const P = R.map((r) => new T.Vector3(r.x, r.y, r.z));
  let len = 0; const L = [0]; for (let i = 1; i < n; i++) { len += P[i].distanceTo(P[i - 1]); L.push(len); }
  const tan = new T.Vector3(), upv = new T.Vector3(), sidev = new T.Vector3();
  for (let i = 0; i < n; i++) {
    tan.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
    // the ring's side axis stays as close to the given side axis as the path allows
    sidev.copy(side0).addScaledVector(tan, -side0.dot(tan));
    if (sidev.lengthSq() < 1e-6) sidev.crossVectors(up0, tan);
    sidev.normalize(); upv.crossVectors(tan, sidev).normalize();
    if (upv.dot(up0) < 0 && Math.abs(tan.dot(up0)) < 0.98) { upv.negate(); }
    const r = R[i];
    for (let j = 0; j <= seg; j++) {
      const th = o.arc ? o.arc[0] + (j / seg) * (o.arc[1] - o.arc[0]) : (j / seg) * Math.PI * 2 - Math.PI / 2; // from the bottom round (PI/2 = the up side)
      const c = Math.cos(th), s = Math.sin(th), e = 2 / r.sq;
      let px = Math.sign(c) * Math.pow(Math.abs(c), e) * r.a, py = Math.sign(s) * Math.pow(Math.abs(s), e) * r.b;
      if (r.bump || o.bump) { const k = (r.bump ? r.bump(th) : 1) * (o.bump ? o.bump(th, i / (n - 1)) : 1); px *= k; py *= k; }
      px += r.ox; py += r.oy;
      pos.push(P[i].x + sidev.x * px + upv.x * py, P[i].y + sidev.y * px + upv.y * py, P[i].z + sidev.z * px + upv.z * py);
      uv.push(j / seg, len ? L[i] / len : 0);
    }
  }
  const w = seg + 1;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * w + j, b = a + 1, c2 = a + w, d = c2 + 1;
    idx.push(a, c2, b, b, c2, d);
  }
  if (!o.open && !o.arc) {
    // caps: a pole slightly beyond each end ring, so the ends dome
    for (const end of [0, n - 1]) {
      const r = R[end], dir = end ? 1 : -1, t2 = new T.Vector3().subVectors(P[end], P[end ? end - 1 : 1]).normalize();
      const dome = o.dome ?? 0.5, pole = P[end].clone().addScaledVector(t2, Math.min(r.a, r.b) * dome);
      const pi = pos.length / 3; pos.push(pole.x, pole.y, pole.z); uv.push(0.5, end ? 1 : 0);
      for (let j = 0; j < seg; j++) { const a = end * w + j, b = a + 1; if (dir > 0) idx.push(a, pi, b); else idx.push(a, b, pi); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // the ring's handedness depends on the path, so check the normals point outwards and turn
  // the faces round if they do not
  { const mid = Math.floor(n / 2), nr = g.attributes.normal; let dot = 0;
    for (let j = 0; j < seg; j++) { const k = mid * w + j; dot += (pos[k * 3] - P[mid].x) * nr.getX(k) + (pos[k * 3 + 1] - P[mid].y) * nr.getY(k) + (pos[k * 3 + 2] - P[mid].z) * nr.getZ(k); }
    if (dot < 0) o = { ...o, flipFaces: !o.flipFaces }; }
  if (o.flipFaces) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  return g;
}
// rings along y (a standing part): [y, a, b, extras] with x/z centre offsets via extras
export const ringsY = (list, x = 0, z = 0) => list.map(([y, a, b, ex = {}]) => ({ x: x + (ex.dx || 0), y, z: z + (ex.dz || 0), a, b, ...ex }));
// rings along z (a lying part, like a beast's body): [z, a, b, y, extras]
export const ringsZ = (list, x = 0) => list.map(([z, a, b, y = 0, ex = {}]) => ({ x: x + (ex.dx || 0), y, z, a, b, ...ex }));
// rings along any path of points [[x,y,z,a,b,extras]...]
export const ringsP = (list) => list.map(([x, y, z, a, b, ex = {}]) => ({ x, y, z, a, b, ...ex }));

export const sphere = (rx, ry, rz, ws = 12, hs = 8) => new T.SphereGeometry(1, ws, hs).scale(rx, ry, rz);
export const disc = (r, h, seg = 16) => new T.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2);
export function tube(points, r0, r1, seg = 8, tubular) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const n = tubular || Math.max(6, points.length * 4);
  const pts = curve.getSpacedPoints(n);
  return loft(pts.map((p, i) => ({ x: p.x, y: p.y, z: p.z, a: lerp(r0, r1, i / n), b: lerp(r0, r1, i / n) })), { seg, sub: 1, dome: 0.6, up: [0, 0, 1], side: [1, 0, 0] });
}

// The texture atlas: a canvas split into cells. Each cell is drawn by a function; parts
// map their uv into a cell. Cell 'white' is plain, so untextured parts take only their
// vertex colour.
export function makeAtlas(size, cells) {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const map = {}; let tex = null;
  const cols = Math.ceil(Math.sqrt(cells.length + 1)), cs = size / cols;
  if (c) { c.width = c.height = size; }
  const g = c && c.getContext('2d');
  [['white', (g2, w, h) => { g2.fillStyle = '#fff'; g2.fillRect(0, 0, w, h); }], ...cells].forEach(([name, draw], i) => {
    const cx = (i % cols) * cs, cy = Math.floor(i / cols) * cs;
    // a 2px inset keeps neighbouring cells from bleeding in when the texture is filtered
    const pad = 3;
    map[name] = [(cx + pad) / size, 1 - (cy + cs - pad) / size, (cx + cs - pad) / size, 1 - (cy + pad) / size];
    if (g) { g.save(); g.translate(cx, cy); g.beginPath(); g.rect(0, 0, cs, cs); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, 0, cs, cs); draw(g, cs, cs); g.restore(); }
  });
  if (c) { tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; }
  return { map, tex, canvas: c };
}

// The HD kit: add(geo, colour, options) and build(material). Options as the painted kit
// (at, rot, scale, grad, under/underY/underSoft, paint, mirror) plus:
//   cell: an atlas cell for the part's own uv; uvMap(u,v) => [u,v] reshapes it first
//   front: {cell, x0, x1, y0, y1, minZ} projects the cell onto the part from the front
//          (in the part's own coordinates, before it is placed), on faces turned forward
export function makeKitHD(atlas) {
  const parts = [], white = atlas ? atlas.map.white : [0, 0, 1, 1];
  const wu = (white[0] + white[2]) / 2, wv = (white[1] + white[3]) / 2;
  function add(geo, color, o = {}) {
    let g = geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const p = g.attributes.position, nrm = g.attributes.normal, cnt = p.count;
    // uv into the atlas
    const src = g.attributes.uv, uv = new Float32Array(cnt * 2);
    const cell = o.cell && atlas ? atlas.map[o.cell] : null, fr = o.front && atlas ? o.front : null, fc = fr ? atlas.map[fr.cell] : null;
    for (let i = 0; i < cnt; i += 3) {
      // whole triangles go to the projected cell or not, so no triangle smears across two cells
      let front = false;
      if (fc) {
        front = true;
        for (let v = i; v < i + 3; v++) {
          const x = p.getX(v), y = p.getY(v), nz = nrm.getZ(v);
          if (nz < (fr.minNz ?? 0.25) || x < fr.x0 || x > fr.x1 || y < fr.y0 || y > fr.y1 || (fr.minZ != null && p.getZ(v) < fr.minZ)) { front = false; break; }
        }
      }
      for (let v = i; v < i + 3; v++) {
        let u = wu, w = wv;
        if (front) { const x = p.getX(v), y = p.getY(v); u = lerp(fc[0], fc[2], (x - fr.x0) / (fr.x1 - fr.x0)); w = lerp(fc[1], fc[3], (y - fr.y0) / (fr.y1 - fr.y0)); }
        else if (cell && src) { let su = src.getX(v), sv = src.getY(v); if (o.uvMap) [su, sv] = o.uvMap(su, sv); su = Math.min(1, Math.max(0, su)); sv = Math.min(1, Math.max(0, sv)); u = lerp(cell[0], cell[2], su); w = lerp(cell[1], cell[3], sv); }
        uv[v * 2] = u; uv[v * 2 + 1] = w;
      }
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    // colour
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, span = Math.max(1e-4, y1 - y0);
    const cols = new Float32Array(cnt * 3), base = new T.Color(color), low = o.under ? new T.Color(o.under) : null;
    const cut = o.underY ?? y0 + span * 0.3, soft = o.underSoft ?? span * 0.08, grad = o.grad ?? 0.12;
    for (let v = 0; v < cnt; v++) {
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v), t = (y - y0) / span;
      _c.copy(base);
      if (low) { const k = Math.min(1, Math.max(0, (cut - y) / soft + 0.5)); _c.lerp(low, k); }
      if (o.paint) o.paint(_c, x, y, z, t, nrm.getX(v), nrm.getY(v), nrm.getZ(v));
      const sh = (1 + grad * (t - 0.6)) * (o.dark ?? 1);
      cols[v * 3] = _c.r * sh; cols[v * 3 + 1] = _c.g * sh; cols[v * 3 + 2] = _c.b * sh;
    }
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    const sc = o.scale == null ? [1, 1, 1] : typeof o.scale === 'number' ? [o.scale, o.scale, o.scale] : o.scale;
    _m.compose(_p.set(...(o.at || [0, 0, 0])), _q.setFromEuler(_e.set(...(o.rot || [0, 0, 0]))), _s.set(...sc));
    g.applyMatrix4(_m);
    if (o.mirror) { const m2 = g.clone(); m2.scale(-1, 1, 1); flip(m2); parts.push(m2); }
    parts.push(g);
    return g;
  }
  function flip(g) {
    const a = [g.attributes.position, g.attributes.normal, g.attributes.color, g.attributes.uv];
    for (let i = 0; i < g.attributes.position.count; i += 3) for (const at of a) { const s = at.itemSize; for (let k = 0; k < s; k++) { const t = at.array[(i + 1) * s + k]; at.array[(i + 1) * s + k] = at.array[(i + 2) * s + k]; at.array[(i + 2) * s + k] = t; } }
  }
  function build(mat) {
    const g = mergeGeometries(parts); parts.length = 0;
    const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = false;
    return m;
  }
  return { add, build, get count() { return parts.length; }, get tris() { return parts.reduce((s, g) => s + g.attributes.position.count / 3, 0); } };
}

// A smooth toon material for HD parts, one per atlas for each race's material maker.
const matCache = new WeakMap();
export function hdMaterial(LM, atlas) {
  if (!LM) return new T.MeshToonMaterial({ vertexColors: true, map: atlas?.tex || null });
  let per = matCache.get(LM); if (!per) { per = new Map(); matCache.set(LM, per); }
  const key = atlas?.tex || 'plain';
  if (!per.has(key)) per.set(key, LM({ vertexColors: true, map: atlas?.tex || null, flatShading: false }));
  return per.get(key);
}
