// Building blocks for the arcade's hand-made models: organic shapes (lathe profiles,
// faceted blobs, tapered limbs) whose colour is painted into the vertices, so a whole
// figure merges into one mesh. Painting adds a soft top-to-bottom gradient, darker
// creases near the bottom of each part and a little per-facet variation, like the
// hand-painted texture work in For the King.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const hash = (x, y, z, k) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.3) * 43758.5453; return n - Math.floor(n) - 0.5; };
// nudge corners by an amount keyed to position, so shared corners stay shared
export function facet(geo, amt = 0.06) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const sz = new T.Vector3(); g.boundingBox.getSize(sz);
  const k = Math.max(0.004, Math.min(sz.x, sz.y, sz.z)) * amt;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rx = Math.round(x * 1e3), ry = Math.round(y * 1e3), rz = Math.round(z * 1e3);
    p.setXYZ(i, x + hash(rx, ry, rz, 1) * k, y + hash(rx, ry, rz, 2) * k, z + hash(rx, ry, rz, 3) * k);
  }
  return g;
}
// a box that tapers: bottom (wB x dB) at y=0, top (wT x dT) at y=h, top shifted by oz
export function slab(wB, dB, wT, dT, h, oz = 0, segs = 1) {
  const g = new T.BoxGeometry(1, 1, 1, segs, segs, segs), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    p.setXYZ(i, p.getX(i) * (wB + (wT - wB) * t), t * h, p.getZ(i) * (dB + (dT - dB) * t) + oz * t);
  }
  return g;
}
// a turned shape around the y axis from [radius, y] pairs (bottom to top)
export function lathe(profile, seg = 8) {
  return new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(Math.max(0.001, r), y)), seg);
}
// a rounded faceted lump
export const blob = (rx, ry, rz, detail = 1) => new T.IcosahedronGeometry(1, detail).scale(rx, ry, rz);
// a tapered limb from y=0 down to y=-len, rounded at both ends
export function limb(r0, r1, len, seg = 7) {
  return lathe([[0.001, -len - r1 * 0.6], [r1 * 0.8, -len - r1 * 0.3], [r1, -len], [(r0 + r1) / 2 * 1.04, -len / 2], [r0, 0], [r0 * 0.75, r0 * 0.5], [0.001, r0 * 0.7]], seg);
}
// a curved horn or tusk: a tapering tube along a list of points
export function horn(points, r0, r1, seg = 5) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const g = new T.TubeGeometry(curve, Math.max(4, points.length * 3), 1, seg, false), p = g.attributes.position, n = g.parameters.tubularSegments;
  // taper by rebuilding radius along the tube
  const tmp = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, r = r0 + (r1 - r0) * t; curve.getPointAt(t, c);
    for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; tmp.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, tmp.x, tmp.y, tmp.z); }
  }
  return g;
}

const _c = new T.Color(), _d = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(), _p = new T.Vector3();
// A kit collects painted parts and merges them. add(geo, colour, options):
//   at [x,y,z], rot [x,y,z], scale (number or [x,y,z]), facet (amount),
//   grad (top lighter / bottom darker), jit (per-facet variation), under (a second
//   colour painted below a height, for socks, bellies and boot soles), under at y.
export function makeKit() {
  const parts = [];
  function add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (o.facet) g = facet(g, o.facet);
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, span = Math.max(1e-4, y1 - y0);
    const p = g.attributes.position, cols = new Float32Array(p.count * 3);
    const grad = o.grad ?? 0.22, jit = o.jit ?? 0.05, base = new T.Color(color), low = o.under ? new T.Color(o.under) : null;
    const cut = o.underY ?? y0 + span * 0.3, soft = o.underSoft ?? span * 0.08;
    for (let i = 0; i < p.count; i += 3) {
      const fj = 1 + hash(p.getX(i) * 31, p.getY(i) * 17, p.getZ(i) * 23, 7) * jit * 2;
      for (let v = i; v < i + 3 && v < p.count; v++) {
        const y = p.getY(v), t = (y - y0) / span;
        _c.copy(base);
        if (low) { const w = Math.min(1, Math.max(0, (cut - y) / soft + 0.5)); _c.lerp(low, w); }
        if (o.paint) o.paint(_c, p.getX(v), y, p.getZ(v), t);
        const sh = (1 + grad * (t - 0.6)) * fj * (o.dark ?? 1);
        cols[v * 3] = _c.r * sh; cols[v * 3 + 1] = _c.g * sh; cols[v * 3 + 2] = _c.b * sh;
      }
    }
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    const sc = o.scale == null ? [1, 1, 1] : typeof o.scale === 'number' ? [o.scale, o.scale, o.scale] : o.scale;
    _m.compose(_p.set(...(o.at || [0, 0, 0])), _q.setFromEuler(_e.set(...(o.rot || [0, 0, 0]))), _s.set(...sc));
    g.applyMatrix4(_m);
    if (o.mirror) { const m2 = g.clone(); m2.scale(-1, 1, 1); flip(m2); parts.push(m2); }
    parts.push(g);
    return g;
  }
  // a mirrored copy turns the triangles inside out; swap two corners of each
  function flip(g) {
    const p = g.attributes.position, c = g.attributes.color;
    for (let i = 0; i < p.count; i += 3) for (const a of [p, c]) { for (let k = 0; k < 3; k++) { const t = a.array[(i + 1) * 3 + k]; a.array[(i + 1) * 3 + k] = a.array[(i + 2) * 3 + k]; a.array[(i + 2) * 3 + k] = t; } }
  }
  function build(mat) {
    const g = mergeGeometries(parts); parts.length = 0;
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = false;
    return m;
  }
  return { add, build, get count() { return parts.length; } };
}
export const shade = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();
export const mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
