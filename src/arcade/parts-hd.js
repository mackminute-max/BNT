// Shared building parts for the HD venues (Mack 2026-12-03): footings with a buried skirt
// (so nothing floats on a slope), timber frames, windows, doors, roofs, towers, columns,
// arches, market stalls, fences and wheels. Every part adds to a scenery kit K with the
// front toward +z and the base at y = 0.
import * as T from 'three';
import {rbox,spin,pipe,gableRoof,gableEnd,shadeHex,mixHex} from './scenery-hd.js';
export {rbox,spin,pipe,gableRoof,gableEnd,shadeHex,mixHex};
export const PI = Math.PI;
export const TIMBER = '#4e3020', BOARD = '#8a5a38', STONE = '#8e887c', IRON = '#8a8684', IRON_D = '#3e3a38';
// ---------------------------------------------------------------- parts
export function footing(K, w, d, h) {
  K.add(rbox(w - 0.2, 2.4, d - 0.2, 0.1, 1), shadeHex(STONE, 0.8), { tex: 'stone', tile: 2, at: [0, -1.2, 0], noAo: true });
  K.add(rbox(w, h, d, 0.12, 2), STONE, { tex: 'stone', tile: 2, at: [0, h / 2, 0], grad: 0.12 });
  K.add(rbox(w + 0.3, 0.2, d + 0.3, 0.06, 1), shadeHex(STONE, 1.08), { tex: 'stone', tile: 2, at: [0, h + 0.02, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(0.7, h, 0.7, 0.08, 1), shadeHex(STONE, 1.1), { tex: 'stone', tile: 1.2, at: [sx * (w / 2 - 0.1), h / 2, sz * (d / 2 - 0.1)] });
}
// the timber frame round a boarded wall, y0..y0+h
export function frame(K, w, h, d, y0, o = {}) {
  const t = o.t ?? 0.3, col = o.color || TIMBER;
  K.add(rbox(w - 0.2, h, d - 0.2, 0.05, 1), o.infill || BOARD, { tex: o.infillTex || 'wood', tile: 2, at: [0, y0 + h / 2, 0], grad: 0.08 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(t, h + 0.1, t, 0.06, 1), col, { tex: 'wood', tile: 1, at: [sx * w / 2, y0 + h / 2, sz * d / 2] });
  for (const sz of [-1, 1]) for (const [y, hh] of [[y0 + 0.15, 0.3], [y0 + h * 0.52, 0.2], [y0 + h - 0.15, 0.3]]) K.add(rbox(w, hh, t * 0.8, 0.05, 1), col, { tex: 'wood', tile: 1.2, at: [0, y, sz * d / 2] });
  for (const sx of [-1, 1]) for (const [y, hh] of [[y0 + 0.15, 0.3], [y0 + h * 0.52, 0.2], [y0 + h - 0.15, 0.3]]) K.add(rbox(t * 0.8, hh, d, 0.05, 1), col, { tex: 'wood', tile: 1.2, at: [sx * w / 2, y, 0] });
  const n = Math.max(1, Math.round(w / 3) - 1);
  for (const sz of [-1, 1]) for (let i = 1; i <= n; i++) K.add(rbox(0.2, h, 0.2, 0.05, 1), col, { tex: 'wood', tile: 1, at: [-w / 2 + w * i / (n + 1), y0 + h / 2, sz * (d / 2 + 0.01)] });
  // corner braces
  const bl = Math.hypot(h * 0.42, 1.1), ba = Math.atan2(1.1, h * 0.42);
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) K.add(rbox(0.16, bl, 0.18, 0.04, 1), col, { tex: 'wood', tile: 1, at: [sx * (w / 2 - 0.65), y0 + h * 0.74 - 0.05, sz * (d / 2 + 0.02)], rot: [0, 0, sx * ba] });
}
export function windowAt(K, x, y, z, face, o = {}) {
  const ww = o.w ?? 1.0, wh = o.h ?? 1.2;
  K.add(rbox(ww + 0.3, wh + 0.3, 0.14, 0.04, 1), TIMBER, { tex: 'wood', tile: 1, at: [x, y, z + face * 0.04], rot: [0, face > 0 ? 0 : PI, 0] });
  K.add(new T.PlaneGeometry(ww, wh), '#242a34', { at: [x, y, z + face * 0.13], rot: [0, face > 0 ? 0 : PI, 0], noAo: true });
  K.add(rbox(0.07, wh, 0.08, 0.02, 1), TIMBER, { at: [x, y, z + face * 0.15] }); K.add(rbox(ww, 0.07, 0.08, 0.02, 1), TIMBER, { at: [x, y, z + face * 0.15] });
  K.add(rbox(ww + 0.5, 0.12, 0.34, 0.04, 1), shadeHex(STONE, 1.05), { tex: 'stone', tile: 1, at: [x, y - wh / 2 - 0.2, z + face * 0.14] });
  for (const sx of [-1, 1]) K.add(rbox(ww / 2 - 0.02, wh, 0.07, 0.02, 1), o.shutter || '#5a6a50', { tex: 'wood', tile: 1.2, at: [x + sx * (ww / 2 + 0.2), y, z + face * (0.3)], rot: [0, face * sx * -0.95, 0] });
}
export function doorAt(K, x, z, face, w = 1.5, h = 2.4, y0 = 1.2, o = {}) {
  const r = face > 0 ? 0 : PI;
  K.add(rbox(w + 0.5, h + 0.35, 0.22, 0.05, 1), TIMBER, { tex: 'wood', tile: 1, at: [x, y0 + h / 2 + 0.1, z + face * 0.05], rot: [0, r, 0] });
  K.add(rbox(w, h, 0.12, 0.03, 1), o.door || '#6a4428', { tex: 'wood', tile: w * 1.2, uoff: 0, at: [x, y0 + h / 2, z + face * 0.14], rot: [0, r, 0] });
  for (const y of [0.25, 0.75]) K.add(rbox(w * 0.96, 0.13, 0.04, 0.015, 1), IRON, { tex: 'metal', tile: 0.8, at: [x, y0 + h * y, z + face * 0.22], rot: [0, r, 0] });
  K.add(new T.TorusGeometry(0.1, 0.025, 6, 10), IRON_D, { at: [x + (w * 0.32), y0 + h * 0.5, z + face * 0.24] });
  K.add(rbox(w + 1.4, 0.18, 1.1, 0.04, 1), shadeHex(STONE, 1.1), { tex: 'stone', tile: 1.2, at: [x, y0 - 0.2 + 0.1, z + face * 0.6] });
}
export function chimney(K, x, z, y0, h) {
  K.add(rbox(1.3, h, 1.3, 0.08, 1), STONE, { tex: 'stone', tile: 1.6, at: [x, y0 + h / 2, z] });
  K.add(rbox(1.7, 0.22, 1.7, 0.05, 1), shadeHex(STONE, 1.1), { tex: 'stone', tile: 1.6, at: [x, y0 + h + 0.11, z] });
  K.add(rbox(0.8, 0.12, 0.8, 0.03, 1), '#22201e', { at: [x, y0 + h + 0.25, z], noAo: true });
}
export function torch(K, x, y, z) {
  K.add(rbox(0.1, 0.9, 0.1, 0.02, 1), IRON_D, { tex: 'metal', tile: 0.5, at: [x, y, z] });
  K.add(spin([[0.001, 0], [0.12, 0.05], [0.14, 0.2], [0.001, 0.2]], 8), '#5a3a20', { at: [x, y + 0.45, z] });
  K.add(new T.ConeGeometry(0.11, 0.34, 6), '#ff9a3a', { at: [x, y + 0.77, z], noAo: true, grad: 0.5 });
}
export const banner = (K, x, y, z, w, h, col, face = 1, o = {}) => {
  K.add(rbox(w + 0.3, 0.1, 0.1, 0.03, 1), TIMBER, { tex: 'wood', tile: 1, at: [x, y + h + 0.05, z] });
  const seg = 6, g = new T.PlaneGeometry(w, h, seg, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, v = p.getY(i) / h + 0.5; p.setZ(i, Math.sin(u * PI * 2) * 0.05 * (1 - v)); if (v < 0.04 && Math.abs(u - 0.5) < 0.25 + 0.0) p.setY(i, p.getY(i) + h * 0.14 * (1 - Math.abs(u - 0.5) * 3.2)); }
  g.computeVertexNormals();
  K.add(g, col, { tex: 'cloth', tile: 1, at: [x, y + h / 2, z + face * 0.02], rot: [0, face > 0 ? 0 : PI, 0], grad: 0.05, ...o });
  K.add(new T.PlaneGeometry(w * 0.8, 0.08), o.trim || '#d8b050', { at: [x, y + h - 0.12, z + face * 0.06], rot: [0, face > 0 ? 0 : PI, 0], noAo: true });
};


// ---------------------------------------------------------------- new parts
// a stone block (walls, plinths, towers' bodies) with a plinth and a string course
export function stoneBlock(K, w, h, d, y0 = 0, o = {}) {
  const c = o.color || STONE;
  K.add(rbox(w, h, d, o.r ?? 0.1, 1), c, { tex: o.tex || 'stone', tile: o.tile || 2, at: [0, y0 + h / 2, 0], grad: 0.12 });
  if (o.plinth !== false) K.add(rbox(w + 0.3, 0.5, d + 0.3, 0.08, 1), shadeHex(c, 0.9), { tex: 'stone', tile: 2, at: [0, y0 + 0.25, 0] });
  if (o.string !== false) K.add(rbox(w + 0.25, 0.22, d + 0.25, 0.06, 1), shadeHex(c, 1.1), { tex: 'stone', tile: 2, at: [0, y0 + h - 0.11, 0] });
  if (o.corners) for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(0.5, h, 0.5, 0.06, 1), shadeHex(c, 1.08), { tex: 'stone', tile: 1.2, at: [sx * (w / 2), y0 + h / 2, sz * (d / 2)] });
}
// merlons along the top edge of a w x d block at height y
export function crenel(K, w, d, y, o = {}) {
  const c = o.color || STONE, m = o.size || 0.9, g = o.gap || 0.7;
  const row = (len, fx) => { const n = Math.max(2, Math.floor(len / (m + g))); for (let i = 0; i < n; i++) { const t = -len / 2 + (i + 0.5) * len / n; K.add(rbox(fx ? 0.55 : m, 0.8, fx ? m : 0.55, 0.05, 1), c, { tex: 'stone', tile: 1.2, at: fx ? [fx, y + 0.4, t] : [t, y + 0.4, 0], noAo: true }); } };
  for (const sz of [-1, 1]) { const n = Math.max(2, Math.floor(w / (m + g))); for (let i = 0; i < n; i++) K.add(rbox(m, 0.8, 0.55, 0.05, 1), c, { tex: 'stone', tile: 1.2, at: [-w / 2 + (i + 0.5) * w / n, y + 0.4, sz * (d / 2 - 0.2)], noAo: true }); }
  for (const sx of [-1, 1]) { const n = Math.max(2, Math.floor(d / (m + g))); for (let i = 0; i < n; i++) K.add(rbox(0.55, 0.8, m, 0.05, 1), c, { tex: 'stone', tile: 1.2, at: [sx * (w / 2 - 0.2), y + 0.4, -d / 2 + (i + 0.5) * d / n], noAo: true }); }
  void row;
}
// a four-sided hip roof (pyramid) with an overhang; base at y = 0
export function hipRoof(K, w, d, rise, o = {}) {
  const ov = o.over ?? 0.7, col = o.color || '#7a4a3a', kind = o.kind || 'tile';
  const g = new T.ConeGeometry(1, rise, 4).rotateY(PI / 4); g.scale((w / 2 + ov) * Math.SQRT2, 1, (d / 2 + ov) * Math.SQRT2);
  K.add(g, col, { tex: kind, tile: o.tile || 1.6, at: [0, rise / 2, 0], grad: 0.15 });
  K.add(rbox(w + ov * 2, 0.16, d + ov * 2, 0.04, 1), shadeHex(col, 0.7), { tex: 'wood', tile: 1.5, at: [0, 0.04, 0] });
  if (o.finial) K.add(new T.ConeGeometry(0.12, 0.7, 6), o.finial, { at: [0, rise + 0.3, 0] });
}
// a round tower body with a cone roof; r radius, h height
export function roundTower(K, r, h, y0 = 0, o = {}) {
  const c = o.color || STONE;
  K.add(new T.CylinderGeometry(r * 0.94, r, h, 18), c, { tex: o.tex || 'stone', tile: o.tile || 2, at: [0, y0 + h / 2, 0], grad: 0.12 });
  K.add(new T.CylinderGeometry(r + 0.2, r + 0.2, 0.3, 18), shadeHex(c, 1.1), { tex: 'stone', tile: 2, at: [0, y0 + h - 0.1, 0] });
  if (o.roof !== false) {
    const rr = o.roofH ?? r * 1.7;
    K.add(new T.ConeGeometry(r + 0.7, rr, 14), o.roofColor || '#4a4e5e', { tex: o.roofTex || 'slate', tile: 1.4, at: [0, y0 + h + rr / 2, 0], grad: 0.15 });
    K.add(pipe([[0, y0 + h + rr - 0.1, 0], [0, y0 + h + rr + 1.8, 0]], 0.07, 0.04, 2, 5), TIMBER, { tex: 'wood', tile: 0.5 });
  }
}
// a fluted column with base and capital
export function column(K, x, z, y0, h, r = 0.38, o = {}) {
  const c = o.color || '#e6dcc4';
  K.add(spin([[0.001, 0], [r * 1.5, 0], [r * 1.5, 0.22], [r * 1.12, 0.3], [r * 0.92, 0.5], [r * 0.82, h - 0.5], [r * 1.0, h - 0.3], [r * 1.35, h - 0.22], [r * 1.35, h], [0.001, h]], 14), c, { tex: 'stone', tile: 2, at: [x, y0, z], grad: 0.1 });
}
// a run of columns along x with a lintel (a loggia or colonnade front)
export function colonnade(K, w, h, z, y0 = 0, o = {}) {
  const n = o.n || Math.max(3, Math.round(w / 2.6)), c = o.color || '#e6dcc4';
  for (let i = 0; i < n; i++) column(K, -w / 2 + i * w / (n - 1), z, y0, h, o.r || 0.36, { color: c });
  K.add(rbox(w + 1, 0.5, 1.0, 0.06, 1), shadeHex(c, 0.95), { tex: 'stone', tile: 2, at: [0, y0 + h + 0.25, z] });
  K.add(rbox(w + 1.2, 0.3, 1.2, 0.05, 1), shadeHex(c, 1.06), { tex: 'stone', tile: 2, at: [0, y0 + h + 0.65, z] });
}
// a wall slab of width w, height h, thickness t with an arched opening (opening width ow, height oh)
export function archWall(K, w, h, t, ow, oh, color, o = {}) {
  const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  const hole = new T.Path(); hole.moveTo(-ow / 2, 0); hole.lineTo(ow / 2, 0); hole.lineTo(ow / 2, oh - ow / 2); hole.absarc(0, oh - ow / 2, ow / 2, 0, PI, false); hole.lineTo(-ow / 2, 0); s.holes.push(hole);
  const g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -t / 2);
  K.add(g, color, { tex: o.tex || 'stone', tile: o.tile || 2, at: o.at || [0, 0, 0], rot: o.rot, grad: 0.1 });
}
// a market stall: four posts, a counter, a striped awning, goods and a lantern
export function stall(K, w, d, cols, o = {}) {
  const h = 2.9, a = cols[0], b = cols[1] || '#f2ead8';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(0.16, h + (sz > 0 ? -0.3 : 0.2), 0.16, 0.03, 1), TIMBER, { tex: 'wood', tile: 1, at: [sx * w / 2, (h + (sz > 0 ? -0.3 : 0.2)) / 2, sz * d / 2] });
  K.add(rbox(w, 0.12, 0.7, 0.03, 1), BOARD, { tex: 'wood', tile: 1.2, at: [0, 0.95, d / 2 - 0.1] });
  K.add(rbox(w - 0.1, 0.9, 0.7, 0.04, 1), shadeHex(BOARD, 0.85), { tex: 'wood', tile: 1.4, at: [0, 0.45, d / 2 - 0.1] });
  const aw = new T.PlaneGeometry(w + 0.5, Math.hypot(d + 0.6, 0.5), 8, 1), p = aw.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / Math.hypot(d + 0.6, 0.5) + 0.5; if (v < 0.04) p.setZ(i, p.getZ(i) - 0.0); }
  aw.rotateX(-PI / 2 + 0.24);
  K.add(aw, a, { tex: 'cloth', tile: 1, at: [0, h - 0.1, 0.1], paint: (c, x) => { if (Math.floor((x + 50) / 0.7) % 2) c.set(b); }, noAo: true, grad: 0 });
  const aw2 = aw.clone(); aw2.rotateY(PI);
  K.add(new T.PlaneGeometry(w + 0.5, 0.32), a, { tex: 'cloth', at: [0, h - 0.32, d / 2 + 0.55], paint: (c, x) => { if (Math.floor((x + 50) / 0.7) % 2) c.set(b); }, noAo: true, grad: 0 });
  for (let i = 0; i < Math.round(w / 0.6); i++) K.add(new T.SphereGeometry(0.2, 8, 6), o.goods?.[i % o.goods.length] || '#c0402a', { at: [-w / 2 + 0.4 + i * 0.6, 1.2, d / 2 - 0.1] });
  K.add(rbox(0.5, 0.5, 0.5, 0.04, 1), '#8a5a34', { tex: 'wood', at: [w / 2 - 0.3, 0.25, d / 2 + 0.6] });
  K.add(new T.SphereGeometry(0.13, 8, 6), '#ffc060', { at: [0, h - 0.5, d / 2 + 0.3], noAo: true });
}
// post-and-rail fence along x, length len
export function fence(K, len, o = {}) {
  const n = Math.max(2, Math.round(len / 2)), h = o.h || 1.2, col = o.color || '#6a4a2a';
  for (let i = 0; i <= n; i++) K.add(rbox(0.2, h + 0.1, 0.2, 0.04, 1), shadeHex(col, 0.85), { tex: 'wood', tile: 0.8, at: [-len / 2 + i * len / n, (h + 0.1) / 2, 0] });
  for (const y of o.rails || [h * 0.42, h * 0.85]) K.add(rbox(len, 0.14, 0.1, 0.03, 1), col, { tex: 'wood', tile: 1.6, at: [0, y, 0.08] });
}
// a lantern post
export function lampPost(K, x, z, h = 3.2, col = '#ffc060') {
  K.add(pipe([[x, 0, z], [x, h, z]], 0.1, 0.07, 3, 6), IRON_D, { tex: 'metal', tile: 0.6 });
  K.add(rbox(0.34, 0.44, 0.34, 0.05, 1), IRON_D, { at: [x, h + 0.25, z] });
  K.add(new T.SphereGeometry(0.15, 8, 6), col, { at: [x, h + 0.25, z], noAo: true });
}
// a spoked water wheel in the x-y plane (axle along z), paddles round the rim
export function waterWheel(K, x, y, z, r, wd = 1.2) {
  K.add(new T.TorusGeometry(r, 0.12, 6, 28), '#5a3a22', { tex: 'wood', tile: 1, at: [x, y, z - wd / 2] });
  K.add(new T.TorusGeometry(r, 0.12, 6, 28), '#5a3a22', { tex: 'wood', tile: 1, at: [x, y, z + wd / 2] });
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; K.add(rbox(0.1, r * 2 - 0.2, 0.1, 0.02, 1), '#6a4428', { tex: 'wood', tile: 1, at: [x, y, z - wd / 2], rot: [0, 0, a] }); K.add(rbox(0.1, r * 2 - 0.2, 0.1, 0.02, 1), '#6a4428', { tex: 'wood', tile: 1, at: [x, y, z + wd / 2], rot: [0, 0, a] }); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; K.add(rbox(0.12, 0.6, wd, 0.02, 1), '#7a5232', { tex: 'wood', tile: 1, at: [x + Math.cos(a) * r, y + Math.sin(a) * r, z], rot: [0, 0, a - PI / 2 + 0.3] }); }
  K.add(spin([[0.001, 0], [0.34, 0], [0.34, wd + 0.5], [0.001, wd + 0.5]], 10).rotateX(PI / 2), IRON, { tex: 'metal', tile: 0.6, at: [x, y, z - wd / 2 - 0.25] });
}
// stone steps climbing toward +z, n risers
export function steps(K, w, n, z0, o = {}) {
  for (let i = 0; i < n; i++) K.add(rbox(w - i * 0.15, 0.26, 0.9, 0.04, 1), o.color || shadeHex(STONE, 1.08), { tex: 'stone', tile: 1.5, at: [0, 0.13 + (n - 1 - i) * 0.26 * 0 + (n - 1 - i) * 0.0, z0 + i * 0.9] });
}
// a dome (hemisphere) of radius r sitting at y
export function dome(K, r, y, color, o = {}) {
  const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI / 2; pts.push([Math.cos(a) * r, y + Math.sin(a) * r * (o.squash || 0.9)]); }
  K.add(spin(pts, 20), color, { tex: o.tex || 'tile', tile: o.tile || 1.6, grad: 0.15, ...(o.opt || {}) });
  K.add(new T.TorusGeometry(r, 0.14, 6, 24).rotateX(PI / 2), shadeHex(color, 0.7), { tex: 'stone', at: [0, y, 0] });
  if (o.finial) { K.add(pipe([[0, y + r * (o.squash || 0.9) - 0.1, 0], [0, y + r * (o.squash || 0.9) + 1.2, 0]], 0.1, 0.03, 2, 6), o.finial, { tex: 'metal' }); K.add(new T.SphereGeometry(0.22, 8, 6), o.finial, { at: [0, y + r * (o.squash || 0.9) + 0.9, 0] }); }
}
// a row of small barrels and sacks, to dress a corner of a yard
export function clutter(K, x, z, r) {
  K.add(spin([[0.001, 0], [0.34, 0], [0.4, 0.4], [0.34, 0.8], [0.001, 0.8]], 10), '#7a5232', { tex: 'wood', tile: 0.8, at: [x, 0, z] });
  K.add(new T.SphereGeometry(0.4, 8, 6).scale(1, 0.8, 0.8), '#c0a870', { tex: 'cloth', tile: 0.8, at: [x + 0.8, 0.3, z + 0.2 * (r() - 0.5)] });
  K.add(new T.SphereGeometry(0.36, 8, 6).scale(1, 0.8, 0.8), '#b89860', { tex: 'cloth', tile: 0.8, at: [x + 0.4, 0.3, z + 0.7] });
}

// a tall arched window (dark glass, stone surround, mullion): face +1 front, -1 back
export function archWindow(K, x, y, z, face, w = 1.1, h = 2.4, o = {}) {
  const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, PI, false); s.lineTo(-w / 2, 0);
  const rot = [0, face > 0 ? 0 : PI, 0];
  K.add(new T.ShapeGeometry(s, 8), o.glass || '#2a3448', { at: [x, y - h / 2, z + face * 0.1], rot, noAo: true, grad: 0 });
  const f = new T.Shape(); f.moveTo(-w / 2 - 0.2, 0); f.lineTo(w / 2 + 0.2, 0); f.lineTo(w / 2 + 0.2, h - w / 2); f.absarc(0, h - w / 2, w / 2 + 0.2, 0, PI, false); f.lineTo(-w / 2 - 0.2, 0);
  const hole = new T.Path(); hole.moveTo(-w / 2, 0); hole.lineTo(-w / 2, h - w / 2); hole.absarc(0, h - w / 2, w / 2, PI, 0, true); hole.lineTo(w / 2, 0); hole.lineTo(-w / 2, 0); f.holes.push(hole);
  const g = new T.ExtrudeGeometry(f, { depth: 0.18, bevelEnabled: false, curveSegments: 8 });
  K.add(g, o.frame || shadeHex(STONE, 1.12), { tex: 'stone', tile: 1.4, at: [x, y - h / 2, z + (face > 0 ? 0.02 : -0.2)], rot });
  K.add(rbox(0.08, h - 0.2, 0.1, 0.02, 1), o.frame || shadeHex(STONE, 1.12), { at: [x, y - h / 2 + (h - 0.2) / 2, z + face * 0.14] });
  K.add(rbox(w, 0.08, 0.1, 0.02, 1), o.frame || shadeHex(STONE, 1.12), { at: [x, y - h / 2 + h * 0.45, z + face * 0.14] });
}
// a buttress: a leaning stone pier against a wall
export function buttress(K, x, z, h, face = 1, o = {}) {
  K.add(rbox(0.8, h, 1.2, 0.08, 1), o.color || shadeHex(STONE, 1.05), { tex: 'stone', tile: 1.5, at: [x, h / 2, z + face * 0.5] });
  K.add(rbox(0.8, 0.5, 0.8, 0.06, 1), o.color || shadeHex(STONE, 1.12), { tex: 'stone', tile: 1.5, at: [x, h * 0.94, z + face * 0.3], rot: [face * 0.4, 0, 0] });
}
// a pennant on a pole with a swallow tail
export function flag(K, x, y, z, col, len = 2.2, h = 1.0) {
  K.add(pipe([[x, y - 0.5, z], [x, y + 3.2, z]], 0.07, 0.05, 2, 6), TIMBER, { tex: 'wood', tile: 0.5 });
  const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(len, h * 0.25); sh.lineTo(len * 0.8, h * 0.5); sh.lineTo(len, h * 0.75); sh.lineTo(0, h); sh.closePath();
  K.add(new T.ShapeGeometry(sh), col, { tex: 'cloth', tile: 1, at: [x, y + 2.1, z], rot: [0, 0.1, 0], noAo: true, grad: 0 });
  K.add(new T.ShapeGeometry(sh), col, { tex: 'cloth', tile: 1, at: [x, y + 2.1, z], rot: [0, PI + 0.1, 0], noAo: true, grad: 0 });
}
