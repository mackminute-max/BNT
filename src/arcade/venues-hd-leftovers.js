// The last old-style pieces, rebuilt with the HD kit (detail upgrade leftovers, 2026-12-05): the farm field and
// paddock, the cairn, ice lake and cliff, the tent, longhouse, hay bale and rock landmarks, and the small props
// that were still plain boxes (tack, ore, crystals, amphora, nets, skull, urn, rug). Same footprints as the pieces
// they replace; front toward +z, base at y = 0.
import * as T from 'three';
import {rbox,spin,pipe,gableRoof,gableEnd,shadeHex,mixHex,footing,frame,doorAt,chimney,flag,PI,TIMBER,BOARD,STONE,IRON,IRON_D} from './parts-hd.js';
import {lump,rockGeo,rockPaint} from './nature-hd.js';

const post = (K, x, z, h = 1.5, col = '#4a3020') => K.add(rbox(0.26, h, 0.26, 0.05, 1), col, { tex: 'wood', tile: 0.8, at: [x, h / 2, z] });
// a rail fence run along one side of a rectangle
const railRun = (K, x0, z0, x1, z1, h = 1.5, col = '#8a6038') => {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.2)), ang = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i <= n; i++) post(K, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, h);
  for (const y of [h * 0.45, h * 0.85]) K.add(rbox(len, 0.14, 0.1, 0.03, 1), col, { tex: 'wood', tile: 1.6, at: [(x0 + x1) / 2, y, (z0 + z1) / 2], rot: [0, ang, 0] });
};

export const LEFTOVER_ARCH = {
  // a planted field: a timber-edged bed, raised rows of crop with furrows between, a scarecrow in one corner
  field(K, V, r) {
    const w = 34 + r() * 14, d = 24 + r() * 10, c = V?.crop || '#c8b040', rows = Math.floor(d / 1.7);
    K.add(rbox(w, 0.3, d, 0.1, 1), '#5a4430', { tex: 'plain', at: [0, 0.1, 0], grad: 0 });
    for (let i = 0; i < rows; i++) {
      const z = -d / 2 + 1.1 + i * 1.7;
      K.add(rbox(w - 1.6, 0.5, 0.95, 0.2, 1), mixHex(c, '#3a5a2a', 0.15 + (i % 3) * 0.08), { tex: 'plain', at: [0, 0.4, z], grad: 0.25 });
      for (let k = 0; k < 10; k++) K.add(new T.ConeGeometry(0.22, 0.7 + r() * 0.3, 5), c, { at: [-w / 2 + 1.6 + (k + r() * 0.6) * (w - 3.2) / 10, 0.9, z], rot: [r() * 0.2 - 0.1, r() * 3, 0], grad: 0.3 });
    }
    for (const sz of [-1, 1]) K.add(rbox(w + 0.4, 0.34, 0.3, 0.05, 1), '#6a4a2a', { tex: 'wood', tile: 2, at: [0, 0.28, sz * (d / 2 + 0.05)] });
    for (const sx of [-1, 1]) K.add(rbox(0.3, 0.34, d + 0.4, 0.05, 1), '#6a4a2a', { tex: 'wood', tile: 2, at: [sx * (w / 2 + 0.05), 0.28, 0] });
    const sx = w / 2 - 2, sz = d / 2 - 1.6;
    K.add(rbox(0.16, 2.8, 0.16, 0.03, 1), TIMBER, { tex: 'wood', at: [sx, 1.5, sz] }); K.add(rbox(2.0, 0.14, 0.14, 0.03, 1), TIMBER, { tex: 'wood', at: [sx, 2.2, sz] });
    K.add(new T.ConeGeometry(0.5, 1.0, 6), '#7a6a44', { tex: 'cloth', at: [sx, 1.7, sz], noAo: true }); K.add(new T.SphereGeometry(0.28, 8, 6), '#d8c890', { tex: 'cloth', at: [sx, 3.0, sz] });
    K.add(new T.ConeGeometry(0.36, 0.34, 8), '#5a4a30', { tex: 'cloth', at: [sx, 3.35, sz] });
  },
  // a paddock: a rail fence on all four sides with a gate, a water trough and a bale
  paddock(K, V, r) {
    const w = 22, d = 16;
    railRun(K, -w / 2, -d / 2, w / 2, -d / 2); railRun(K, -w / 2, d / 2, -3, d / 2); railRun(K, 3, d / 2, w / 2, d / 2);
    railRun(K, -w / 2, -d / 2, -w / 2, d / 2); railRun(K, w / 2, -d / 2, w / 2, d / 2);
    for (const sx of [-3, 3]) K.add(rbox(0.36, 1.9, 0.36, 0.06, 1), '#3a2618', { tex: 'wood', at: [sx, 0.95, d / 2] });
    K.add(rbox(5.6, 0.14, 0.12, 0.03, 1), '#8a6038', { tex: 'wood', at: [0, 1.5, d / 2 + 0.05] }); K.add(rbox(5.6, 0.14, 0.12, 0.03, 1), '#8a6038', { tex: 'wood', at: [0, 0.8, d / 2 + 0.05] }); K.add(rbox(0.12, 1.1, 0.1, 0.03, 1), '#8a6038', { tex: 'wood', at: [0, 1.15, d / 2 + 0.05], rot: [0, 0, 0.7] });
    K.add(rbox(3.0, 0.6, 0.9, 0.06, 1), '#6a4a2a', { tex: 'wood', tile: 1.4, at: [-w / 2 + 3, 0.3, -d / 2 + 1.6] }); K.add(new T.PlaneGeometry(2.6, 0.5).rotateX(-PI / 2), '#6a98b0', { at: [-w / 2 + 3, 0.6, -d / 2 + 1.6], noAo: true, grad: 0 });
    K.add(new T.CylinderGeometry(0.7, 0.7, 0.9, 12).rotateZ(PI / 2), '#c2a458', { tex: 'thatch', tile: 1.2, at: [w / 2 - 3, 0.7, -d / 2 + 2] });
    for (let i = 0; i < 9; i++) K.add(new T.ConeGeometry(0.14, 0.4, 4), '#6a8a3a', { at: [(r() - 0.5) * (w - 2), 0.2, (r() - 0.5) * (d - 2)], grad: 0.3 });
  },
  // a cairn: a stack of weathered stones with a pennant
  cairn(K, V, r) {
    for (let i = 0; i < 6; i++) K.add(rockGeo(1.5 - i * 0.2, i + 2, 0.75), mixHex('#8a949c', '#6a6660', 0.2 + (i % 2) * 0.2), { tex: 'stone', tile: 1.6, at: [(r() - 0.5) * 0.3, 0.55 + i * 0.95, (r() - 0.5) * 0.3], rot: [0, r() * 3, 0], paint: rockPaint('#8a949c') });
    for (let i = 0; i < 5; i++) K.add(rockGeo(0.55 + r() * 0.3, i + 12, 0.7), '#7a8088', { tex: 'stone', tile: 1.4, at: [Math.cos(i * 1.3) * 1.9, 0.3, Math.sin(i * 1.3) * 1.9], rot: [0, r() * 3, 0] });
    flag(K, 0.2, 5.6, 0, '#b8383a', 1.8, 0.8);
  },
  // a frozen lake: a thick cracked sheet, a snow bank round the shore, ice shards at the edge
  icelake(K, V, r) {
    K.add(new T.CylinderGeometry(20, 20, 0.3, 24).scale(1.6, 1, 1), '#a8d0e2', { at: [0, 0.14, 0], grad: 0, noAo: true, paint: (c, x, y, z) => { if (Math.abs(Math.sin(x * 0.3 + z * 0.2)) < 0.05 || Math.abs(Math.sin(x * 0.17 - z * 0.33)) < 0.035) c.set('#eef8fb'); } });
    K.add(new T.CylinderGeometry(14, 14, 0.34, 20).scale(1.5, 1, 0.9), '#bfe0ee', { at: [3, 0.16, 1], grad: 0, noAo: true });
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; K.add(new T.SphereGeometry(1, 8, 6).scale(2.6 + r() * 1.6, 0.8 + r() * 0.5, 2.0 + r()), '#f2f6f8', { at: [Math.cos(a) * 31, 0.2, Math.sin(a) * 19.5], rot: [0, -a, 0], grad: 0.1 }); }
    for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = 0.45 + r() * 0.45; K.add(new T.ConeGeometry(0.5 + r() * 0.4, 1.8 + r() * 1.6, 5), '#d0ecf8', { at: [Math.cos(a) * 32 * d, 0.9, Math.sin(a) * 20 * d], rot: [r() * 0.5 - 0.25, r() * 3, r() * 0.5 - 0.25], grad: 0.4 }); }
  },
  // a rock face: tall layered stone, grass on the top
  vm_cliff(K, V, r) {
    for (let i = 0; i < 6; i++) { const big = 10 + r() * 8; K.add(rockGeo(big, i + 20, 1.35), mixHex(i % 2 ? '#8a8270' : '#9a9280', '#6a6660', r() * 0.3), { tex: 'stone', tile: 3, at: [(i - 2.5) * 12, 6 + r() * 3, r() * 6], rot: [0, r() * 3, 0], paint: rockPaint('#8a8270') }); }
    for (let i = 0; i < 4; i++) K.add(rockGeo(2 + r() * 2, i + 40, 0.6), '#7a7568', { tex: 'stone', tile: 2, at: [(i - 1.5) * 15 + r() * 4, 1, 9 + r() * 3] });
  },
  // a canvas tent: a pyramid of cloth with a door flap, stripe, guy ropes and a pole banner
  tent(K, V, r) {
    const c1 = V?.banners?.[0] || '#a8321e', c2 = V?.banners?.[1] || '#e8d8b0';
    K.add(new T.ConeGeometry(7.4, 7.4, 4, 1, true), c1, { tex: 'cloth', tile: 1, at: [0, 3.9, 0], rot: [0, PI / 4, 0], noAo: true, grad: 0.1, paint: (c, x, y, z, t) => { if (t < 0.18) c.set(c2); } });
    K.add(new T.ConeGeometry(5.3, 3.4, 4, 1, true), shadeHex(c1, 0.8), { tex: 'cloth', tile: 1, at: [0, 6.2, 0], rot: [0, PI / 4, 0], noAo: true, grad: 0.1 });
    K.add(new T.PlaneGeometry(2.6, 4.2), '#241812', { at: [0, 2.2, 3.55], rot: [0.29, 0, 0], noAo: true });
    for (const sx of [-1, 1]) K.add(new T.PlaneGeometry(1.5, 4.4), c2, { tex: 'cloth', at: [sx * 1.7, 2.2, 3.6], rot: [0.29, sx * -0.2, 0], noAo: true, grad: 0 });
    K.add(pipe([[0, 0, 0], [0, 10.4, 0]], 0.14, 0.08, 3, 6), TIMBER, { tex: 'wood', tile: 0.6 });
    flag(K, 0, 8.6, 0, c2, 2.2, 1.0);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, px = Math.cos(a) * 9.6, pz = Math.sin(a) * 9.6; K.add(pipe([[Math.cos(a) * 3.8, 1.0, Math.sin(a) * 3.8], [px, 0.3, pz]], 0.04, 0.04, 2, 4), '#cdbb94', { tex: 'cloth', tile: 1 }); K.add(rbox(0.16, 0.5, 0.16, 0.03, 1), TIMBER, { tex: 'wood', at: [px, 0.25, pz], rot: [0, 0, 0.3] }); }
  },
  // a longhouse: a log hall under a snow-heavy roof, a smoke chimney and a carved door
  longhouse(K, V, r) {
    const w = 24, d = 10, h = 5, f = 0.8;
    footing(K, w, d, f);
    K.add(rbox(w - 0.5, h, d - 0.5, 0.06, 1), '#6b4a2b', { tex: 'wood', tile: 1.4, at: [0, f + h / 2, 0], grad: 0.1 });
    for (let i = 0; i < 5; i++) for (const sz of [-1, 1]) K.add(new T.CylinderGeometry(0.17, 0.17, w - 0.3, 6).rotateZ(PI / 2), i % 2 ? '#5a3a22' : '#7a5232', { tex: 'wood', tile: 0.6, at: [0, f + 0.5 + i * 1.0, sz * (d / 2 - 0.15)] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(0.5, h + 0.2, 0.5, 0.06, 1), TIMBER, { tex: 'wood', at: [sx * (w / 2 - 0.3), f + h / 2, sz * (d / 2 - 0.3)] });
    doorAt(K, 0, d / 2 - 0.2, 1, 2.0, 3.0, f, { door: '#5a3a22' });
    K.shift(0, f + h, 0); gableRoof(K, w - 0.3, d - 0.3, 4.4, { kind: 'shingle', color: '#e6edf2', over: 1.0, thick: 0.5 }); for (const sx of [-1, 1]) gableEnd(K, d - 0.2, 3.9, sx * (w / 2 - 0.15), sx, '#6b4a2b'); K.shift(0, 0, 0);
    for (const sx of [-1, 1]) K.add(rbox(0.22, 1.6, 0.22, 0.04, 1), '#3a2618', { tex: 'wood', at: [sx * 11.7, f + h + 4.4, 0], rot: [0, 0, sx * 0.5] });
    chimney(K, 4, 0, f + h + 2.6, 2.6);
  },
  // round hay bales stacked in a pyramid, with a tarp over one
  haybales(K, V, r) {
    const bale = (x, y, z, rot) => { K.add(new T.CylinderGeometry(1.4, 1.4, 2, 12).rotateZ(PI / 2), '#d2b45a', { tex: 'thatch', tile: 1.4, at: [x, y, z], rot: [0, rot, 0] }); for (const dx of [-0.6, 0.6]) K.add(new T.TorusGeometry(1.42, 0.06, 5, 16).rotateY(PI / 2), '#7a5a30', { tex: 'cloth', tile: 0.4, at: [x, y, z], rot: [0, rot, 0] }); };
    const pos = [[-3, 1.4, 0], [0, 1.4, 0], [3, 1.4, 0], [-1.5, 3.9, 0], [1.5, 3.9, 0]]; pos.forEach(([x, y, z], i) => bale(x + (r() - 0.5) * 0.3, y, z + (r() - 0.5) * 0.4, (r() - 0.5) * 0.2));
    bale(7, 1.4, 3.5, 1.2); bale(-6.5, 1.4, 4, 0.4);
    K.add(new T.PlaneGeometry(5, 3.4, 4, 2), '#4a6a8a', { tex: 'cloth', at: [-1.5, 5.4, 0.2], rot: [-1.0, 0, 0], noAo: true, grad: 0 });
  },
  // a rock outcrop
  rocks(K, V, r) {
    const base = V?.stone || '#8a8478';
    for (let i = 0; i < 4; i++) K.add(rockGeo(3 + r() * 4, i + 30, 0.8), mixHex(base, '#6a6660', 0.2 + r() * 0.4), { tex: 'stone', tile: 2.4, at: [(r() - 0.5) * 12, 1.5 + r() * 1.5, (r() - 0.5) * 12], rot: [r() * 0.4, r() * 6, r() * 0.4], paint: rockPaint(base) });
    for (let i = 0; i < 5; i++) K.add(rockGeo(0.7 + r() * 0.8, i + 50, 0.7), '#7a766c', { tex: 'stone', tile: 1.6, at: [(r() - 0.5) * 16, 0.3, (r() - 0.5) * 16], rot: [0, r() * 6, 0] });
  },
};

export const LEFTOVER_PROPS = {
  // a saddle rack: two posts, a rail, two saddles and a hanging bridle
  tack(K) {
    for (const sx of [-1, 1]) K.add(rbox(0.22, 1.8, 0.22, 0.04, 1), '#4a3020', { tex: 'wood', at: [sx * 1.1, 0.9, 0] });
    K.add(rbox(2.5, 0.18, 0.18, 0.03, 1), '#4a3020', { tex: 'wood', at: [0, 1.4, 0] });
    for (const x of [-0.5, 0.5]) { K.add(new T.SphereGeometry(0.4, 8, 6).scale(1.2, 0.5, 0.8), x < 0 ? '#6a3a1c' : '#3a2a1a', { tex: 'hide', tile: 1, at: [x, 1.62, 0] }); K.add(rbox(0.16, 0.5, 0.06, 0.02, 1), '#2a1a10', { at: [x, 1.2, 0.18] }); }
    K.add(new T.TorusGeometry(0.2, 0.025, 5, 12), IRON, { tex: 'metal', at: [1.0, 1.0, 0.16] });
  },
  // ore: dark rock lumps veined with gold
  ore(K, r) { for (let i = 0; i < 3; i++) K.add(rockGeo(0.55 + r() * 0.3, i + 3, 0.75), '#4a4440', { tex: 'stone', tile: 1.2, at: [(r() - 0.5) * 1.6, 0.3, (r() - 0.5) * 1.6], rot: [0, r() * 6, 0], paint: (c, x, y, z) => { if (Math.sin(x * 9 + z * 7 + y * 5) > 0.65) c.set('#d8b865'); } }); },
  // a cluster of fire crystals
  crystal(K, r) {
    K.add(rockGeo(0.7, 5, 0.6), '#3a2c28', { tex: 'stone', tile: 1, at: [0, 0.2, 0] });
    for (let i = 0; i < 5; i++) { const h = 1.2 + r() * 1.0; K.add(new T.ConeGeometry(0.28 + r() * 0.12, h, 6), i % 2 ? '#ff9a3a' : '#ffc060', { tex: 'glow', at: [(r() - 0.5) * 0.9, 0.5 + h / 2 * 0.8, (r() - 0.5) * 0.9], rot: [r() * 0.7 - 0.35, r() * 3, r() * 0.7 - 0.35], grad: 0.5, noAo: true }); }
  },
  // an amphora with two handles and a painted band
  amphora(K) {
    K.add(spin([[0.001, 0], [0.22, 0.04], [0.48, 0.5], [0.4, 1.0], [0.16, 1.3], [0.2, 1.48], [0.001, 1.5]], 10), '#c2643a', { tex: 'plaster', tile: 1, grad: 0.2, paint: (c, x, y) => { if (Math.abs(y - 0.7) < 0.09) c.set('#2a1a10'); } });
    for (const sx of [-1, 1]) K.add(new T.TorusGeometry(0.2, 0.04, 5, 10, PI), '#b0562e', { at: [sx * 0.2, 1.2, 0], rot: [0, 0, sx > 0 ? -PI / 2 : PI / 2] });
  },
  // a heap of net with floats and a catch
  nets(K, r) {
    K.add(new T.SphereGeometry(1, 10, 6).scale(1.1, 0.3, 0.8), '#8a8a6a', { tex: 'cloth', tile: 0.5, at: [0, 0.25, 0], paint: (c, x, y, z) => { if (Math.sin(x * 14) * Math.sin(z * 14) > 0.5) c.multiplyScalar(0.7); } });
    for (let i = 0; i < 4; i++) K.add(new T.SphereGeometry(0.16, 6, 5), '#e8d040', { at: [-0.8 + i * 0.5, 0.45, (r() - 0.5) * 0.6] });
    K.add(new T.SphereGeometry(0.3, 8, 6).scale(1.6, 0.5, 0.6), '#7a9aaa', { at: [0.9, 0.3, 0.45], rot: [0, 0.5, 0] });
  },
  // a horned skull on the ground
  skull(K) {
    K.add(new T.SphereGeometry(0.45, 10, 8).scale(0.9, 0.8, 1.2), '#efe6d2', { tex: 'plaster', tile: 1, at: [0, 0.35, 0] });
    K.add(new T.ConeGeometry(0.2, 0.55, 6).rotateX(PI / 2), '#efe6d2', { at: [0, 0.25, 0.6] });
    for (const sx of [-1, 1]) { K.add(new T.SphereGeometry(0.1, 6, 5), '#1a1210', { at: [sx * 0.22, 0.48, 0.38], noAo: true }); K.add(pipe([[sx * 0.3, 0.55, -0.15], [sx * 0.85, 0.8, -0.35], [sx * 1.1, 1.35, -0.2]], 0.1, 0.025, 5, 6), '#efe6d2', { tex: 'plaster', tile: 1 }); }
  },
  // a tall urn with a lid, rim bands and handles
  urn(K) {
    K.add(spin([[0.001, 0], [0.5, 0.02], [0.42, 0.4], [0.72, 0.9], [0.8, 1.35], [0.62, 1.6], [0.001, 1.62]], 12), '#a8743a', { tex: 'plaster', tile: 1, grad: 0.3 });
    K.add(spin([[0.001, 0], [0.6, 0], [0.5, 0.18], [0.001, 0.3]], 12), '#8a5a2a', { at: [0, 1.58, 0] });
    for (const sx of [-1, 1]) K.add(new T.TorusGeometry(0.3, 0.05, 5, 10, PI), '#8a5a2a', { at: [sx * 0.7, 1.2, 0], rot: [0, 0, sx > 0 ? -PI / 2 : PI / 2] });
  },
  // a woven rug with a patterned centre and tasselled ends
  rug(K, r, V) {
    K.add(rbox(2, 0.06, 3, 0.02, 1), '#56506f', { tex: 'cloth', tile: 0.8, at: [0, 0.04, 0], paint: (c, x, y, z) => { if (Math.abs(x) > 0.75 || Math.abs(z) > 1.25) c.set('#b89a54'); else if (Math.abs(Math.abs(x) - Math.abs(z) * 0.5) < 0.15) c.set('#438f91'); } });
    for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) K.add(rbox(0.06, 0.04, 0.2, 0.01, 1), '#e8d8a8', { at: [-0.9 + i * 0.225, 0.04, sz * 1.6] });
  },
};
