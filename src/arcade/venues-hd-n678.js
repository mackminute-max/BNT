// Karthen (N6), Velmora (N7) and Zarashi (N8) buildings and props, HD (Mack 2026-12-03).
// Karthen: hide yurts on bone frames, palisade gates hung with horned skulls and tusks,
// watchtowers with fire baskets, totems, bone-ringed stones, spit-roast stalls.
// Velmora: stone block houses under terracotta, colonnades, a temple front, stepped
// ziggurat, dragon statues, obelisks, crenellated fort gates, aqueduct arches.
// Zarashi: mud-brick houses with turquoise tile, domed halls, minarets, a pool court,
// a cliff palace of domes, vine pergolas, purple awnings.
import * as T from 'three';
import {rbox,spin,pipe,gableRoof,gableEnd,shadeHex,mixHex,footing,frame,windowAt,doorAt,chimney,torch,banner,PI,TIMBER,BOARD,STONE,IRON,IRON_D,
  stoneBlock,crenel,hipRoof,roundTower,column,colonnade,archWall,stall,fence,lampPost,dome,clutter,archWindow,buttress,flag,steps} from './parts-hd.js';

const BONE = '#e8dfc8', HIDE = '#d8c8a4', RED = '#a8321e';
const tusk = (K, x, y, z, len, rot, flip = 1) => { const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([x + flip * Math.sin(t * 1.5) * len * 0.6, y + t * len, z + Math.cos(t * 1.5 + 2.2) * 0.0]); } K.add(pipe(pts, 0.2, 0.03, 6, 6), BONE, { tex: 'plain', at: [0, 0, 0], rot: [0, rot || 0, 0] }); };
const skull = (K, x, y, z, s = 1) => { K.add(new T.SphereGeometry(0.5 * s, 8, 6).scale(1, 0.85, 1.3), BONE, { at: [x, y, z] }); K.add(rbox(0.45 * s, 0.35 * s, 0.7 * s, 0.1, 1), BONE, { at: [x, y - 0.25 * s, z + 0.55 * s] }); for (const sx of [-1, 1]) { K.add(pipe([[x + sx * 0.4 * s, y + 0.1 * s, z], [x + sx * 1.1 * s, y + 0.2 * s, z - 0.1], [x + sx * 1.5 * s, y + 0.9 * s, z - 0.1]], 0.16 * s, 0.03, 5, 6), BONE); K.add(new T.SphereGeometry(0.12 * s, 6, 5), '#3a1a10', { at: [x + sx * 0.25 * s, y + 0.1 * s, z + 0.55 * s], noAo: true }); } };
const bannerRed = (K, x, y, z, w, h, face = 1) => banner(K, x, y, z, w, h, RED, face, { trim: '#d8a24a' });
const brazier = (K, x, y, z, s = 1) => { K.add(spin([[0.001, 0], [0.3 * s, 0], [0.5 * s, 0.4 * s], [0.45 * s, 0.5 * s], [0.001, 0.5 * s]], 8), IRON_D, { tex: 'metal', at: [x, y, z] }); K.add(new T.ConeGeometry(0.4 * s, 0.9 * s, 6), '#ff8a30', { at: [x, y + 0.9 * s, z], noAo: true, grad: 0.5 }); K.add(new T.ConeGeometry(0.22 * s, 0.7 * s, 6), '#ffd060', { at: [x, y + 0.8 * s, z], noAo: true }); };

const PERGOLA_VINE = '#5a8a38';
const pergola = (K, w, d, h, vine = PERGOLA_VINE, posts = '#c8b890') => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(0.3, h, 0.3, 0.05, 1), posts, { tex: 'stone', tile: 1, at: [sx * w / 2, h / 2, sz * d / 2] });
  for (let i = 0; i <= 6; i++) K.add(rbox(0.16, 0.2, d + 0.8, 0.03, 1), '#7a5a3a', { tex: 'wood', at: [-w / 2 + i * w / 6, h + 0.1, 0] });
  for (let i = 0; i < 14; i++) K.add(new T.SphereGeometry(0.5, 6, 5).scale(1.2, 0.45, 1), vine, { at: [(Math.sin(i * 12.9) * 0.5) * w, h + 0.4, (Math.cos(i * 7.3) * 0.5) * d] });
  for (let i = 0; i < 8; i++) K.add(new T.SphereGeometry(0.16, 6, 5), '#7a3a8a', { at: [(Math.sin(i * 5.1) * 0.45) * w, h - 0.2, (Math.cos(i * 3.7) * 0.45) * d], noAo: true });
};

export const N678_ARCH = {
  // ------------------------------------------------------------ Karthen
  kt_yurt(K, V, r) {
    const R = 5.2;
    K.add(new T.CylinderGeometry(R, R, 2.4, 16), HIDE, { tex: 'hide', tile: 2, at: [0, 1.2, 0], grad: 0.1 });
    const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; pts.push([Math.cos(a) * (R + 0.35) + 0.001, 2.4 + Math.sin(a) * 2.8]); }
    K.add(spin(pts, 18), '#cdbb94', { tex: 'hide', tile: 2, grad: 0.15 });
    for (let i = 0; i < 6; i++) K.add(new T.TorusGeometry(R + 0.05 - i * 0.55, 0.08, 4, 20).rotateX(PI / 2), '#3a2a1c', { at: [0, 2.45 + i * 0.4, 0], noAo: true });
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; K.add(pipe([[Math.sin(a) * R, 2.3, Math.cos(a) * R], [Math.sin(a) * R * 0.5, 4.6, Math.cos(a) * R * 0.5], [Math.sin(a) * 0.4, 5.3, Math.cos(a) * 0.4]], 0.07, 0.05, 4, 4), '#6a4a2a', { tex: 'wood' }); }
    K.add(new T.CylinderGeometry(0.7, 0.9, 0.5, 8), '#7a5a3a', { tex: 'hide', at: [0, 5.3, 0] });
    doorAt(K, 0, R - 0.1, 1, 1.7, 2.1, 0, { door: '#5a3a22' });
    for (const sx of [-1, 1]) tusk(K, sx * 1.4, 2.1, R + 0.3, 2.0, 0, sx);
    bannerRed(K, 0, 0.6, R + 0.35, 1.5, 1.6, 1);
    K.add(pipe([[1.6, 5.2, 0], [1.6, 6.8, 0]], 0.18, 0.14, 2, 6), IRON_D, { tex: 'metal' });
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 0.3; K.add(rbox(0.35, 0.8, 0.35, 0.05, 1), '#6a4a2a', { tex: 'wood', at: [Math.sin(a) * (R + 1.2), 0.4, Math.cos(a) * (R + 1.2)] }); }
  },
  kt_wagon(K, V, r) {
    // a heavy hide-covered wagon: two big spoked wheels, a bowed canopy, a long draw pole
    K.add(rbox(2.6, 0.3, 5, 0.06, 1), '#6a4a2a', { tex: 'wood', tile: 1.6, at: [0, 1.2, 0] });
    for (const sx of [-1, 1]) K.add(rbox(0.2, 1.2, 5, 0.04, 1), '#5a3a22', { tex: 'wood', at: [sx * 1.25, 1.9, 0] });
    for (let i = 0; i < 6; i++) { const z = -2.2 + i * 0.88; K.add(pipe([[-1.3, 2.3, z], [0, 4.4, z], [1.3, 2.3, z]], 0.07, 0.07, 6, 5), '#6a4a2a', { tex: 'wood' }); }
    K.add(pipe([[0, 4.4, -2.5], [0, 4.4, 2.5]], 0.09, 0.09, 2, 5), '#6a4a2a');
    const roof = new T.CylinderGeometry(1.5, 1.5, 5, 12).rotateX(PI / 2).scale(1, 1.15, 1); K.add(roof, HIDE, { tex: 'hide', tile: 2, at: [0, 2.4, 0], grad: 0.2 });
    K.add(pipe([[0, 1.0, 2.5], [0, 0.9, 5.5], [0, 0.6, 7.2]], 0.1, 0.09, 6, 6), '#5a3a22', { tex: 'wood' });
    for (const sx of [-1, 1]) { const wk = new T.TorusGeometry(1.15, 0.13, 6, 20).rotateY(PI / 2); K.add(wk, '#5a3a22', { tex: 'wood', at: [sx * 1.55, 1.15, 0.2] }); for (let i = 0; i < 8; i++) K.add(rbox(0.1, 2.2, 0.1, 0.02, 1), '#6a4a2a', { tex: 'wood', at: [sx * 1.55, 1.15, 0.2], rot: [i / 8 * PI, 0, 0] }); K.add(spin([[0.001, -0.2], [0.34, -0.2], [0.34, 0.2], [0.001, 0.2]], 8).rotateZ(PI / 2), IRON_D, { tex: 'metal', at: [sx * 1.55, 1.15, 0.2] }); }
    skull(K, 0, 3.6, 2.7, 0.8);
  },
  kt_hall(K, V, r) {
    // a palisade gate: two timber towers with fire baskets, a great gate under a horned skull
    const w = 20;
    for (let i = 0; i < 14; i++) { const x = -w / 2 + 0.7 + i * (w - 1.4) / 13; if (Math.abs(x) < 3.4) continue; const h = 7.5 + Math.sin(i * 12.3) * 0.8; K.add(new T.CylinderGeometry(0.36, 0.42, h, 7), '#6a4a2c', { tex: 'wood', tile: 1, at: [x, h / 2, 0] }); K.add(new T.ConeGeometry(0.38, 0.9, 7), '#5a3a22', { tex: 'wood', at: [x, h + 0.35, 0] }); }
    K.add(rbox(w - 7, 0.35, 0.5, 0.05, 1), '#4e3020', { tex: 'wood', at: [0, 3.0, 0.4] }); K.add(rbox(w - 7, 0.35, 0.5, 0.05, 1), '#4e3020', { tex: 'wood', at: [0, 6.0, 0.4] });
    for (const sx of [-1, 1]) {
      const x = sx * 5.6;
      for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) K.add(rbox(0.5, 11, 0.5, 0.06, 1), '#5a3a22', { tex: 'wood', at: [x + dx, 5.5, dz] });
      K.add(rbox(3.2, 0.4, 3.2, 0.05, 1), '#6a4a2c', { tex: 'wood', tile: 1.6, at: [x, 8.4, 0] });
      for (const dz of [-1.4, 1.4]) K.add(rbox(3.0, 1.0, 0.2, 0.04, 1), '#5a3a22', { tex: 'wood', at: [x, 9.0, dz] });
      K.add(new T.ConeGeometry(2.6, 2.0, 4).rotateY(PI / 4), '#8a3a24', { tex: 'hide', tile: 1.6, at: [x, 11.9, 0] });
      for (let i = 0; i < 4; i++) K.add(rbox(0.1, 8.4, 0.1, 0.02, 1), '#6a4a2a', { at: [x + (i < 2 ? -1 : 1) * 1.1, 4.3, (i % 2 ? 1 : -1) * 1.1], rot: [(i % 2 ? 1 : -1) * 0.16, 0, (i < 2 ? 1 : -1) * 0.16] });
      brazier(K, x, 9.2, 0, 1.2);
      for (const sz of [-1, 1]) tusk(K, x + sx * 1.9, 5.5, sz * 1.8, 2.8, 0, sx);
    }
    K.add(rbox(7.2, 0.8, 1.0, 0.1, 1), '#4e3020', { tex: 'wood', at: [0, 6.9, 0.1] });
    for (const sx of [-1, 1]) K.add(rbox(3.2, 6.2, 0.4, 0.06, 1), '#5a3a22', { tex: 'wood', tile: 1.6, at: [sx * 1.7, 3.1, 0.1] });
    skull(K, 0, 8.0, 0.5, 1.7); bannerRed(K, -2.4, 3.6, 0.7, 1.4, 3.0, 1); bannerRed(K, 2.4, 3.6, 0.7, 1.4, 3.0, 1);
  },
  kt_tower(K, V, r) {
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) K.add(rbox(0.5, 15, 0.5, 0.06, 1), '#5a3a22', { tex: 'wood', at: [x * 1.25, 7.4, z * 1.25], rot: [-z * 0.02, 0, x * 0.02] });
    for (const y of [3.5, 7.5, 11.0]) for (const sz of [-1, 1]) { K.add(rbox(3.6, 0.3, 0.3, 0.04, 1), '#4e3020', { tex: 'wood', at: [0, y, sz * 1.9] }); K.add(rbox(0.3, 0.3, 3.6, 0.04, 1), '#4e3020', { tex: 'wood', at: [sz * 1.9, y, 0] }); }
    for (const [y0, y1] of [[0.3, 7.5], [7.5, 14.5]]) for (const s of [-1, 1]) { K.add(rbox(0.2, Math.hypot(3.4, y1 - y0), 0.2, 0.03, 1), '#4e3020', { tex: 'wood', at: [0, (y0 + y1) / 2, s * 2.2], rot: [0, 0, s * Math.atan2(3.4, y1 - y0) * 0.8] }); }
    K.add(rbox(5, 0.4, 5, 0.06, 1), '#6a4a2c', { tex: 'wood', tile: 1.6, at: [0, 12.6, 0] });
    for (const sz of [-1, 1]) { K.add(rbox(5, 1.1, 0.2, 0.04, 1), '#5a3a22', { tex: 'wood', at: [0, 13.4, sz * 2.4] }); K.add(rbox(0.2, 1.1, 5, 0.04, 1), '#5a3a22', { tex: 'wood', at: [sz * 2.4, 13.4, 0] }); }
    K.add(new T.ConeGeometry(3.4, 2.6, 4).rotateY(PI / 4), '#8a3a24', { tex: 'hide', at: [0, 17.2, 0] });
    for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) K.add(rbox(0.2, 3.8, 0.2, 0.03, 1), '#5a3a22', { at: [x, 14.9, z] });
    brazier(K, 3.6, 12.8, 3.6, 1.1); skull(K, 0, 12.2, 2.6, 0.9);
    for (const x of [-0.45, 0.45]) K.add(rbox(0.1, 12.6, 0.1, 0.02, 1), '#7a5232', { tex: 'wood', at: [x, 6.4, 2.7] });
    bannerRed(K, 0, 9.2, 2.2, 1.6, 2.4, 1);
  },
  kt_totem(K, V, r) {
    K.add(pipe([[0, 0, 0], [0, 6, 0], [0, 10, 0]], 0.5, 0.36, 6, 8), '#5a3a22', { tex: 'wood', tile: 1 });
    for (let i = 0; i < 3; i++) skull(K, 0, 2.6 + i * 2.6, 0.5, 1.0 - i * 0.1);
    K.add(rbox(3.4, 0.2, 0.2, 0.04, 1), '#4e3020', { tex: 'wood', at: [0, 9.4, 0] });
    bannerRed(K, 0, 6.8, 0.7, 1.2, 2.3, 1);
    for (const sx of [-1, 1]) tusk(K, sx * 0.8, 9.6, 0, 2.6, 0, sx);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; K.add(rbox(0.5, 0.6, 0.5, 0.1, 1), '#7a7466', { tex: 'stone', at: [Math.sin(a) * 1.4, 0.3, Math.cos(a) * 1.4] }); }
  },
  kt_stones(K, V, r) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2, rad = 5.5, h = 3 + (i % 3) * 1.1; K.add(rbox(1.4, h, 1.0, 0.3, 2), '#9a8e78', { tex: 'stone', tile: 1.8, at: [Math.sin(a) * rad, h / 2 - 0.2, Math.cos(a) * rad], rot: [0, a, (r() - 0.5) * 0.2] }); K.add(new T.BoxGeometry(0.9, 0.12, 0.05), '#c83a28', { at: [Math.sin(a) * (rad - 0.52), h * 0.6, Math.cos(a) * (rad - 0.52)], rot: [0, a + PI, 0], noAo: true }); }
    K.add(rbox(2.4, 1.0, 2.4, 0.2, 2), '#8a7e6a', { tex: 'stone', at: [0, 0.4, 0] }); skull(K, 0, 1.5, 0, 1.0);
    for (let i = 0; i < 4; i++) K.add(new T.CylinderGeometry(0.1, 0.12, 1.0, 5), BONE, { at: [(r() - 0.5) * 3, 0.1, (r() - 0.5) * 3], rot: [r(), r() * 3, 1.3] });
  },
  kt_pen(K, V, r) {
    for (let i = 0; i < 10; i++) { const x = -9 + i * 2; K.add(new T.CylinderGeometry(0.2, 0.24, 2.0, 6), '#6a4a2c', { tex: 'wood', at: [x, 1.0, 0] }); if (i % 3 === 0) tusk(K, x, 2.0, 0.2, 1.5, 0, (i % 2) ? 1 : -1); }
    for (const y of [0.7, 1.4]) K.add(rbox(18.4, 0.14, 0.14, 0.03, 1), '#5a3a22', { tex: 'wood', tile: 1.6, at: [0, y, 0.22] });
    K.add(rbox(3, 0.8, 1.4, 0.05, 1), '#7a5a3a', { tex: 'wood', at: [6, 0.4, -2.4] });
  },
  kt_roast(K, V, r) { stall(K, 5.4, 3.2, ['#a8321e', '#e8d8b0'], { goods: ['#7a3a24', '#c0402a'] }); brazier(K, 0, 0.2, 1.2, 1.3); K.add(pipe([[-2.2, 1.6, 1.2], [2.2, 1.6, 1.2]], 0.07, 0.07, 2, 5), IRON_D); K.add(new T.SphereGeometry(0.5, 8, 6).scale(1.5, 0.8, 0.8), '#8a4a2a', { at: [0, 1.7, 1.2] }); },
  // ------------------------------------------------------------ Velmora
  vm_block(K, V, r) {
    const w = 11, d = 8, h = 6.2, f = 0.7;
    stoneBlock(K, w, h, d, 0, { color: '#d6c8a6', corners: true, tile: 2.4 });
    footing(K, w - 0.2, d - 0.2, f);
    archWall(K, 3.2, 3.6, 0.5, 2.2, 3.2, shadeHex('#d6c8a6', 0.9), { at: [-w * 0.2, f, d / 2 + 0.05] });
    K.add(rbox(2.0, 3.0, 0.1, 0.03, 1), '#5a3a2a', { tex: 'wood', at: [-w * 0.2, f + 1.5, d / 2 + 0.1] });
    for (const x of [w * 0.1, w * 0.3]) windowAt(K, x, 2.7, d / 2 + 0.02, 1, { w: 1.0, h: 1.4, shutter: V.banners[0] });
    for (const x of [-w * 0.3, -w * 0.1, w * 0.1, w * 0.3]) windowAt(K, x, 5.0, d / 2 + 0.02, 1, { w: 0.8, h: 1.1, shutter: V.banners[0] });
    K.shift(0, h, 0); hipRoof(K, w, d, 3.6, { kind: 'tile', color: '#c0643a', over: 0.9, tile: 1.8 }); K.shift(0, 0, 0);
    chimney(K, w * 0.3, -d * 0.2, h + 1.0, 3.2);
    bannerRed(K, w / 2 + 0.2, 3.0, d / 2 - 0.4, 0.9, 2.6, 1);
  },
  vm_colonnade(K, V, r) {
    const w = 11;
    colonnade(K, w, 5.4, 2.6, 0, { n: 5, r: 0.42 });
    K.add(rbox(w + 1, 5.6, 0.7, 0.08, 1), '#d6c8a6', { tex: 'stone', tile: 2, at: [0, 2.8, -0.2] });
    K.add(rbox(w + 2, 0.4, 5.4, 0.06, 1), '#cfc09c', { tex: 'stone', at: [0, 0.1, 0.7] });
    for (let i = 0; i < 4; i++) archWall(K, 2.0, 4.0, 0.4, 1.4, 3.4, '#b8a88a', { at: [-w * 0.375 + i * w * 0.25, 0.3, -0.1] });
    K.shift(0, 6.2, 0.4); hipRoof(K, w, 4.4, 1.8, { kind: 'tile', color: '#c0643a', over: 0.5, tile: 1.8 }); K.shift(0, 0, 0);
    bannerRed(K, 0, 2.2, 3.1, 1.3, 2.6, 1);
  },
  vm_obelisk(K, V, r) {
    K.add(rbox(4.4, 0.7, 4.4, 0.1, 1), '#d0c4a2', { tex: 'stone', at: [0, 0.35, 0] }); K.add(rbox(3.4, 0.7, 3.4, 0.1, 1), '#d8ccaa', { tex: 'stone', at: [0, 1.05, 0] });
    K.add(new T.CylinderGeometry(0.9, 1.5, 12, 4).rotateY(PI / 4), '#e0d4b0', { tex: 'stone', tile: 2.2, at: [0, 7.4, 0], grad: 0.15 });
    K.add(new T.ConeGeometry(0.9, 1.5, 4).rotateY(PI / 4), '#d8b04a', { at: [0, 14.15, 0] });
    for (let i = 0; i < 6; i++) K.add(rbox(0.7, 0.14, 0.04, 0.01, 1), '#8a7a5a', { at: [0, 3 + i * 1.6, 1.28 - i * 0.06], noAo: true });
  },
  vm_dragon(K, V, r) {
    // a winged dragon statue on a stepped plinth, neck arched, jaws open
    K.add(rbox(5.2, 0.8, 5.2, 0.12, 1), '#d0c4a2', { tex: 'stone', at: [0, 0.4, 0] }); K.add(rbox(4.0, 1.0, 4.0, 0.12, 1), '#d8ccaa', { tex: 'stone', at: [0, 1.3, 0] });
    const c = '#c8c4bc';
    K.add(new T.SphereGeometry(1.1, 10, 8).scale(1.5, 0.9, 1), c, { tex: 'stone', at: [0, 2.9, -0.4] });
    K.add(pipe([[0.6, 3.2, 0.3], [1.0, 4.2, 0.9], [0.6, 5.2, 1.4], [0, 5.6, 1.9]], 0.5, 0.3, 8, 8), c, { tex: 'stone' });
    K.add(new T.SphereGeometry(0.45, 8, 6).scale(1, 0.8, 1.4), c, { tex: 'stone', at: [0, 5.6, 2.2] });
    K.add(rbox(0.5, 0.2, 0.9, 0.05, 1), shadeHex(c, 0.9), { at: [0, 5.25, 2.5], rot: [0.3, 0, 0] });
    K.add(pipe([[-0.5, 2.8, -1.4], [-1.0, 2.4, -3.0], [-0.2, 2.0, -4.0]], 0.5, 0.06, 8, 7), c, { tex: 'stone' });
    for (const sx of [-1, 1]) { K.add(pipe([[sx * 0.8, 3.6, -0.4], [sx * 2.6, 5.4, -0.8], [sx * 4.4, 5.0, -1.2]], 0.18, 0.08, 6, 6), c, { tex: 'stone' }); K.add(new T.ShapeGeometry((() => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(3.0, 0.4); s.lineTo(2.4, -1.6); s.lineTo(1.2, -1.2); s.lineTo(0.2, -1.8); s.closePath(); return s; })()), shadeHex(c, 0.92), { at: [sx * 0.9, 4.0, -0.6], rot: [-0.25, sx > 0 ? 0 : PI, 0.2 * sx], noAo: true }); }
    for (const sx of [-1, 1]) K.add(new T.CylinderGeometry(0.28, 0.35, 1.6, 6), c, { tex: 'stone', at: [sx * 0.7, 2.1, 0.4] });
  },
  vm_ziggurat(K, V, r) {
    for (let i = 0; i < 4; i++) { const s = 18 - i * 4.2; K.add(rbox(s, 2.4, s, 0.14, 1), shadeHex('#d6c8a6', 1 - i * 0.04), { tex: 'stone', tile: 2.4, at: [0, 1.2 + i * 2.4, 0] }); }
    steps(K, 3.6, 14, 8.4); K.add(rbox(3.6, 0.1, 0.1, 0.02, 1), '#8a2a1e', { at: [0, 10, 0] });
    K.add(rbox(4.4, 2.4, 4.4, 0.12, 1), '#e0d4b0', { tex: 'stone', at: [0, 10.8, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) column(K, sx * 1.9, sz * 1.9, 12, 3.2, 0.28);
    K.add(new T.ConeGeometry(3.4, 1.6, 4).rotateY(PI / 4), '#c0643a', { tex: 'tile', at: [0, 16.0, 0] }); brazier(K, 0, 12.3, 0, 1.0);
    for (const sx of [-1, 1]) { K.add(rbox(1.0, 1.2, 1.0, 0.1, 1), '#d0c4a2', { tex: 'stone', at: [sx * 2.4, 0.6, 9.4] }); bannerRed(K, sx * 4.2, 3.0, 8.9, 1.3, 3.2, 1); }
  },
  vm_forum(K, V, r) {
    // a temple front: six columns, steps, a pediment with a relief and a tiled roof
    const w = 18, d = 12;
    K.add(rbox(w + 2, 1.4, d + 2, 0.1, 1), '#d0c4a2', { tex: 'stone', at: [0, 0.7, 0] }); steps(K, w - 4, 4, d / 2 + 1.6);
    K.add(rbox(w - 3, 8.2, d - 2, 0.1, 1), '#dccfae', { tex: 'stone', tile: 2.4, at: [0, 5.5, -1] });
    for (let i = 0; i < 6; i++) column(K, -7.4 + i * 2.96, d / 2 - 0.6, 1.4, 8.2, 0.55, { color: '#e8dcc0' });
    K.add(rbox(w - 1, 1.2, 1.6, 0.08, 1), '#d6c8a6', { tex: 'stone', at: [0, 10.2, d / 2 - 0.6] });
    const ped = new T.Shape(); ped.moveTo(-w / 2, 0); ped.lineTo(w / 2, 0); ped.lineTo(0, 3.4); ped.closePath();
    K.add(new T.ExtrudeGeometry(ped, { depth: 1.0, bevelEnabled: false }), '#e0d4b4', { tex: 'stone', tile: 2, at: [0, 10.8, d / 2 - 1.2], grad: 0.1 });
    const rl = new T.Shape(); rl.moveTo(-w / 2 - 0.4, 0); rl.lineTo(w / 2 + 0.4, 0); rl.lineTo(0, 3.6); rl.closePath();
    K.add(new T.ExtrudeGeometry(rl, { depth: d - 1, bevelEnabled: false }), '#c0643a', { tex: 'tile', at: [0, 11.0, -d / 2 + 0.2], rot: [0, 0, 0], grad: 0.15 });
    K.add(new T.CircleGeometry(0.9, 12), '#d8b04a', { at: [0, 12.4, d / 2 - 0.15], noAo: true });
    for (const sx of [-1, 1]) bannerRed(K, sx * 8.6, 3.6, d / 2 + 0.7, 1.4, 4.0, 1);
  },
  vm_gate(K, V, r) {
    // a crenellated fort gate: two square towers, an arch with a portcullis, red banners
    const w = 22;
    K.shift(0, 0, 0); archWall(K, w - 8, 8, 3.4, 5.4, 6.2, '#c8bc9e', { at: [0, 0, 0] });
    for (const sx of [-1, 1]) { K.shift(sx * (w / 2 - 2.6), 0, 0); stoneBlock(K, 5.2, 13, 5.6, 0, { color: '#cfc3a2', corners: true }); crenel(K, 5.2, 5.6, 13, { color: '#cfc3a2' }); K.add(rbox(3.6, 3.6, 3.8, 0.1, 1), '#cfc3a2', { tex: 'stone', at: [0, 14.8, 0] }); hipRoof(K, 3.6, 3.8, 2.4, { kind: 'tile', color: '#c0643a', over: 0.5 }); K.shift(0, 0, 0); }
    K.shift(0, 0, 0);
    for (let i = 0; i < 7; i++) K.add(rbox(0.12, 6.0, 0.12, 0.02, 1), IRON_D, { tex: 'metal', tile: 0.5, at: [-2.4 + i * 0.8, 3.2, 1.0] });
    for (let i = 0; i < 5; i++) K.add(rbox(5.0, 0.12, 0.12, 0.02, 1), IRON_D, { tex: 'metal', tile: 0.5, at: [0, 0.8 + i * 1.2, 1.0] });
    crenel(K, w - 8, 3.4, 8, { color: '#c8bc9e' });
    for (const sx of [-1, 1]) { bannerRed(K, sx * 6.2, 5.5, 3.2, 1.6, 4.4, 1); }
  },
  vm_aqueduct(K, V, r) {
    for (let i = 0; i < 4; i++) archWall(K, 4.4, 8.2, 2.2, 3.4, 6.2, '#d0c4a2', { at: [-6.6 + i * 4.4, 0, 0] });
    K.add(rbox(18.2, 0.9, 2.8, 0.1, 1), '#d8ccaa', { tex: 'stone', at: [0, 8.65, 0] }); K.add(rbox(17.6, 0.4, 1.6, 0.06, 1), '#4a8aa8', { at: [0, 9.2, 0], noAo: true });
    for (const sz of [-1, 1]) K.add(rbox(18.2, 0.7, 0.4, 0.06, 1), '#d0c4a2', { tex: 'stone', at: [0, 9.3, sz * 1.2] });
  },
  vm_villa(K, V, r) {
    // a farm villa: long stone house, tiled roof, vine pergola and wine barrels
    const w = 14, d = 7, h = 4.8;
    stoneBlock(K, w, h, d, 0, { color: '#cfc3a2', corners: true, tile: 2.2 });
    archWall(K, 3.0, 3.8, 0.5, 2.0, 3.2, '#b0a486', { at: [-3, 0, d / 2 + 0.05] }); K.add(rbox(1.8, 3.0, 0.1, 0.03, 1), '#5a3a2a', { tex: 'wood', at: [-3, 1.5, d / 2 + 0.1] });
    for (const x of [1, 3.6, 6.0]) windowAt(K, x, 2.8, d / 2 + 0.02, 1, { w: 1.0, h: 1.3, shutter: '#7a3a2a' });
    K.shift(0, h, 0); gableRoof(K, w, d, 3.2, { kind: 'tile', color: '#c0643a', over: 0.9 }); for (const sx of [-1, 1]) gableEnd(K, d + 0.1, 3.2 * 0.9, sx * (w / 2), sx, '#cfc3a2', 'plaster'); K.shift(0, 0, 0);
    chimney(K, w * 0.32, -0.8, h + 0.5, 3.2);
    K.shift(w / 2 + 3.2, 0, 1.0); pergola(K, 5, 4, 2.8, PERGOLA_VINE); K.shift(0, 0, 0);
    for (let i = 0; i < 3; i++) K.add(spin([[0.001, 0], [0.5, 0], [0.62, 0.55], [0.5, 1.1], [0.001, 1.1]], 10), '#7a5232', { tex: 'wood', tile: 0.8, at: [-w / 2 + 1 + i * 1.3, 0, d / 2 + 1.6] });
  },
  vm_watch(K, V, r) {
    stoneBlock(K, 5, 15, 5, 0, { color: '#cfc3a2', corners: true });
    K.add(rbox(6.4, 0.6, 6.4, 0.08, 1), '#d6c8a6', { tex: 'stone', at: [0, 15.3, 0] }); crenel(K, 6.4, 6.4, 15.6, { color: '#d6c8a6' });
    for (const [x, z] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) K.add(rbox(0.3, 3.2, 0.3, 0.04, 1), '#5a3a22', { tex: 'wood', at: [x, 17.2, z] });
    K.shift(0, 18.6, 0); hipRoof(K, 5.4, 5.4, 2.6, { kind: 'tile', color: '#c0643a', over: 0.7 }); K.shift(0, 0, 0);
    for (const y of [6, 11]) archWindow(K, 0, y, 2.52, 1, 0.8, 2.0, {});
    archWall(K, 2.4, 3.4, 0.5, 1.6, 2.8, '#b0a486', { at: [0, 0, 2.6] });
    flag(K, 0, 19.0, 0, '#a8321e', 2.8, 1.2);
  },
  // ------------------------------------------------------------ Zarashi
  zs_house(K, V, r) {
    const w = 9 + r() * 2, d = 7.5, h = 5.0, c = '#e0c9a0', tq = '#2a8a8e';
    K.add(rbox(w, h, d, 0.5, 2), c, { tex: 'plaster', tile: 2.2, at: [0, h / 2, 0], grad: 0.12 }); K.add(rbox(w + 0.5, 0.5, d + 0.5, 0.2, 2), shadeHex(c, 1.06), { tex: 'plaster', at: [0, h + 0.1, 0] });
    K.add(rbox(w + 0.06, 0.55, d + 0.06, 0.1, 1), tq, { tex: 'tile', tile: 0.9, at: [0, h - 0.9, 0] });
    archWall(K, 3.0, 3.6, 0.4, 2.0, 3.2, '#b09a76', { at: [-w * 0.2, 0, d / 2 + 0.1] }); K.add(rbox(1.7, 3.0, 0.1, 0.03, 1), '#5a3a6a', { tex: 'wood', at: [-w * 0.2, 1.5, d / 2 + 0.12] });
    for (const x of [w * 0.18, w * 0.36]) archWindow(K, x, 3.4, d / 2 + 0.05, 1, 0.9, 1.9, { glass: '#3a2a5a', frame: tq });
    for (const sx of [-1, 1]) K.add(new T.CylinderGeometry(0.4, 0.5, 1.0, 8), c, { tex: 'plaster', at: [sx * (w / 2 - 0.3), h + 0.7, d / 2 - 0.3] });
    dome(K, 1.5, h + 0.2, tq, { tex: 'tile', squash: 0.8, at: [0, 0, 0] });
    K.add(rbox(w * 0.9, 0.12, 1.4, 0.04, 1), '#7a4aa0', { tex: 'cloth', at: [0, h - 1.1, d / 2 + 0.9], rot: [0.28, 0, 0], noAo: true });
  },
  zs_dome(K, V, r) {
    const R = 6.2, tq = '#2a8a8e';
    K.add(new T.CylinderGeometry(R, R + 0.2, 6.5, 18), '#e0c9a0', { tex: 'plaster', tile: 2.2, at: [0, 3.25, 0] });
    K.add(new T.CylinderGeometry(R + 0.4, R + 0.4, 0.5, 18), '#e8d4aa', { tex: 'plaster', at: [0, 6.7, 0] });
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.5; archWindow(K, Math.sin(a) * (R + 0.01), 4.2, Math.cos(a) * (R + 0.01), 1, 1.3, 3.2, { glass: '#3a2a5a', frame: tq }); }
    dome(K, R + 0.3, 6.9, tq, { tex: 'tile', finial: '#d8b04a', squash: 0.82 });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; K.shift(Math.sin(a) * (R + 0.4), 0, Math.cos(a) * (R + 0.4)); K.add(new T.CylinderGeometry(0.55, 0.7, 9, 8), '#e8d4aa', { tex: 'plaster', at: [0, 4.5, 0] }); K.add(new T.ConeGeometry(0.8, 1.6, 8), tq, { tex: 'tile', at: [0, 9.8, 0] }); }
    K.shift(0, 0, 0); steps(K, 6, 4, R + 0.6);
  },
  zs_tower(K, V, r) {
    // a minaret: slim shaft, two balconies, a turquoise onion cap
    const c = '#e8d4aa', tq = '#2a8a8e';
    K.add(new T.CylinderGeometry(1.4, 1.8, 15, 12), c, { tex: 'plaster', tile: 2, at: [0, 7.5, 0] });
    for (const y of [9, 15]) { K.add(new T.CylinderGeometry(2.4, 2.4, 0.4, 12), '#d8c498', { tex: 'plaster', at: [0, y, 0] }); K.add(new T.TorusGeometry(2.3, 0.1, 5, 16).rotateX(PI / 2), tq, { at: [0, y + 0.8, 0] }); }
    K.add(new T.CylinderGeometry(1.2, 1.4, 3.6, 12), c, { tex: 'plaster', at: [0, 16.8, 0] });
    for (const a of [0, PI / 2, PI, -PI / 2]) archWindow(K, Math.sin(a) * 1.25, 15.8, Math.cos(a) * 1.25, 1, 0.7, 1.8, { glass: '#3a2a5a', frame: tq });
    dome(K, 1.7, 18.6, tq, { tex: 'tile', finial: '#d8b04a', squash: 1.5 });
    for (const y of [5, 11]) archWindow(K, 0, y, 1.6, 1, 0.5, 1.4, { glass: '#2a2038' });
  },
  zs_court(K, V, r) {
    // a courtyard: a long reflecting pool between two arcaded sides, a fountain and palms in tubs
    const w = 18, d = 16, tq = '#2a8a8e';
    K.add(rbox(w, 0.3, d, 0.1, 1), '#d8c498', { tex: 'stone', tile: 2, at: [0, 0.1, 0] });
    K.add(rbox(4.2, 0.5, 11, 0.1, 1), '#c8b488', { tex: 'stone', at: [0, 0.4, 0] }); K.add(new T.PlaneGeometry(3.6, 10.4).rotateX(-PI / 2), '#3a9ab8', { at: [0, 0.68, 0], noAo: true, grad: 0 });
    K.add(spin([[0.001, 0], [0.9, 0], [0.7, 0.8], [0.3, 1.3], [0.45, 1.6], [0.001, 1.6]], 12), '#e0d0aa', { tex: 'stone', at: [0, 0.7, 0] }); K.add(new T.SphereGeometry(0.3, 8, 6), '#7ad8f0', { at: [0, 2.4, 0], noAo: true });
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) archWall(K, 3.0, 5.0, 0.8, 2.2, 4.4, '#e0c9a0', { at: [sx * (w / 2 - 0.4), 0.2, -d / 2 + 2 + i * 3.1], rot: [0, sx * PI / 2, 0] });
      K.add(rbox(1.6, 0.6, d, 0.1, 1), '#e8d4aa', { tex: 'plaster', at: [sx * (w / 2 - 0.4), 5.5, 0] }); K.add(rbox(1.7, 0.22, d + 0.2, 0.04, 1), tq, { tex: 'tile', tile: 0.9, at: [sx * (w / 2 - 0.4), 5.1, 0] });
    }
    K.add(rbox(w, 6.4, 1.0, 0.1, 1), '#e0c9a0', { tex: 'plaster', tile: 2.2, at: [0, 3.2, -d / 2] }); archWall(K, 5, 6, 0.8, 3.4, 5.0, '#d0b98e', { at: [0, 0.3, -d / 2 + 0.6] });
    for (const sx of [-1, 1]) { K.add(new T.CylinderGeometry(0.5, 0.4, 0.7, 8), '#a8663a', { tex: 'plain', at: [sx * 5.4, 0.55, d / 2 - 2] }); K.add(pipe([[sx * 5.4, 0.8, d / 2 - 2], [sx * 5.4 + 0.3, 3.0, d / 2 - 2], [sx * 5.4 + 0.1, 4.6, d / 2 - 2]], 0.16, 0.1, 5, 6), '#7a5a3a'); for (let i = 0; i < 5; i++) K.add(new T.ConeGeometry(0.28, 2.2, 5), '#3f7a2e', { at: [sx * 5.4 + Math.cos(i * 1.26) * 1.0, 4.7, d / 2 - 2 + Math.sin(i * 1.26) * 1.0], rot: [Math.sin(i * 1.26) * 1.2, 0, -Math.cos(i * 1.26) * 1.2], noAo: true }); }
    banner(K, 5.4, 2.8, -d / 2 + 1.2, 1.6, 3.6, '#6a3a9a', 1, { trim: '#e8cb79' }); banner(K, -5.4, 2.8, -d / 2 + 1.2, 1.6, 3.6, '#6a3a9a', 1, { trim: '#e8cb79' });
  },
  zs_oasis(K, V, r) {
    K.add(new T.CylinderGeometry(7.0, 7.6, 0.5, 20), '#c8a870', { tex: 'plain', at: [0, 0.1, 0] }); K.add(new T.CylinderGeometry(5.6, 5.6, 0.2, 20), '#3a9ab8', { at: [0, 0.4, 0], noAo: true });
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; K.add(new T.SphereGeometry(0.6 + (i % 3) * 0.2, 6, 5).scale(1, 0.7, 1), '#9a8a6a', { tex: 'stone', at: [Math.sin(a) * 6.1, 0.4, Math.cos(a) * 6.1] }); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + 0.6, x = Math.sin(a) * 6.6, z = Math.cos(a) * 6.6; K.add(pipe([[x, 0, z], [x * 1.05 + 0.5, 4, z * 1.05], [x * 1.1 + 1, 8, z * 1.1]], 0.4, 0.22, 8, 7), '#7a5a3a', { tex: 'wood' }); for (let k = 0; k < 7; k++) { const b = k / 7 * PI * 2; K.add(new T.ConeGeometry(0.35, 4.6, 5), '#3f8a2e', { at: [x * 1.1 + 1 + Math.cos(b) * 1.8, 8.2, z * 1.1 + Math.sin(b) * 1.8], rot: [Math.sin(b) * 1.35, 0, -Math.cos(b) * 1.35], noAo: true }); } }
    for (let i = 0; i < 12; i++) K.add(new T.ConeGeometry(0.1, 1.6, 4), '#6a9a3a', { at: [(r() - 0.5) * 8, 0.9, (r() - 0.5) * 8], noAo: true });
  },
  zs_ruin(K, V, r) {
    for (let i = 0; i < 5; i++) { const h = 3 + r() * 4; column(K, -6 + i * 3, (r() - 0.5) * 2, 0, h, 0.5, { color: '#d0b890' }); if (i % 2 === 0) K.add(rbox(0.9, 0.5, 1.0, 0.1, 1), '#cdb48c', { tex: 'stone', at: [-6 + i * 3 + 0.4, h + 0.3, 0.2], rot: [0, 0, 0.3] }); }
    K.add(rbox(3.6, 0.8, 1.6, 0.14, 1), '#cdb48c', { tex: 'stone', at: [-1.5, 6.3, 0.2], rot: [0, 0, 0.12] }); archWall(K, 4.6, 4.4, 0.9, 2.6, 3.6, '#c8ad84', { at: [6.5, 0, -2] });
    for (let i = 0; i < 6; i++) K.add(rbox(0.9 + r(), 0.6, 0.9, 0.2, 1), '#c8ad84', { tex: 'stone', at: [(r() - 0.5) * 12, 0.2, 2 + r() * 2], rot: [0, r(), r() * 0.3] });
  },
  zs_palace(K, V, r) {
    // a cliff palace: a broad hall of arches under a turquoise dome, with minaret towers and domed side wings
    const tq = '#2a8a8e', c = '#e8d4aa';
    K.add(rbox(26, 6, 10, 0.3, 2), c, { tex: 'plaster', tile: 2.4, at: [0, 3, 0] });
    for (let i = 0; i < 7; i++) archWindow(K, -9 + i * 3, 3.6, 5.05, 1, 1.2, 3.0, { glass: '#3a2a5a', frame: tq });
    for (const sx of [-1, 1]) { K.shift(sx * 10, 0, 0); K.add(new T.CylinderGeometry(3.4, 3.6, 3, 14), c, { tex: 'plaster', at: [0, 7.5, 0] }); dome(K, 3.4, 9, tq, { tex: 'tile', finial: '#d8b04a', squash: 0.85 }); K.shift(0, 0, 0); }
    K.add(new T.CylinderGeometry(5.2, 5.4, 4, 16), c, { tex: 'plaster', at: [0, 8, 0] }); dome(K, 5.3, 10, tq, { tex: 'tile', finial: '#d8b04a', squash: 0.9 });
    for (const sx of [-1, 1]) { K.shift(sx * 13.6, 0, 3.4); K.add(new T.CylinderGeometry(0.9, 1.2, 15, 10), c, { tex: 'plaster', at: [0, 7.5, 0] }); K.add(new T.CylinderGeometry(1.7, 1.7, 0.4, 10), '#d8c498', { at: [0, 12, 0] }); dome(K, 1.3, 15, tq, { tex: 'tile', squash: 1.6 }); K.shift(0, 0, 0); }
    steps(K, 8, 5, 5.8); banner(K, 0, 4.4, 5.2, 2.2, 4.0, '#6a3a9a', 1, { trim: '#e8cb79' });
  },
  zs_pergola(K, V, r) { pergola(K, 6, 4, 3.0, '#6a9a3a', '#d0b98e'); K.add(rbox(3, 0.4, 0.8, 0.05, 1), '#7a5a3a', { tex: 'wood', at: [0, 0.4, 1.2] }); },
  zs_stall(K, V, r) { stall(K, 5.4, 3.2, ['#6a3a9a', '#efe2c0'], { goods: ['#c0402a', '#d8b04a', '#7a3a8a'] }); for (let i = 0; i < 3; i++) K.add(spin([[0.001, 0], [0.3, 0.1], [0.35, 0.5], [0.2, 0.7], [0.001, 0.7]], 8), ['#a8663a', '#c88a3a', '#8a4a2a'][i], { at: [-2.4 + i * 0.7, 0, 2.5], noAo: false }); },
};

export const N678_PROPS = {
  tusk(K, r) { for (let i = 0; i < 3; i++) tusk(K, (i - 1) * 1.2, 0, 0, 2.2 + r(), 0, i % 2 ? 1 : -1); K.add(new T.SphereGeometry(0.8, 7, 5).scale(1.6, 0.4, 1), '#7a7466', { tex: 'stone', at: [0, 0.1, 0] }); },
  bonefire(K) { for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; K.add(new T.CylinderGeometry(0.1, 0.12, 1.8, 5), '#4a3a2a', { tex: 'wood', at: [Math.sin(a) * 0.4, 0.8, Math.cos(a) * 0.4], rot: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5] }); } K.add(new T.ConeGeometry(0.7, 1.4, 6), '#ff8a30', { at: [0, 1.2, 0], noAo: true, grad: 0.5 }); K.add(new T.ConeGeometry(0.4, 1.0, 6), '#ffd060', { at: [0, 1.0, 0], noAo: true }); },
  vine(K, r) { for (let i = 0; i < 6; i++) { K.add(rbox(0.12, 1.4, 0.12, 0.02, 1), '#6a4a2a', { tex: 'wood', at: [-2.5 + i * 1.0, 0.7, 0] }); K.add(new T.SphereGeometry(0.5, 6, 5).scale(1, 0.9, 0.8), '#5a8a38', { at: [-2.5 + i * 1.0, 1.1, 0] }); if (i % 2) K.add(new T.SphereGeometry(0.14, 6, 5), '#6a2a7a', { at: [-2.5 + i * 1.0, 0.6, 0.35], noAo: true }); } K.add(pipe([[-2.5, 1.3, 0], [2.5, 1.3, 0]], 0.04, 0.04, 2, 4), '#4a3a2a'); },
  pot(K, r) { for (let i = 0; i < 3; i++) K.add(spin([[0.001, 0], [0.34, 0.05], [0.5, 0.45], [0.36, 0.85], [0.28, 1.0], [0.001, 1.0]], 10), ['#a8663a', '#c88a3a', '#8a4a2a'][i], { at: [(i - 1) * 0.9, 0, (i % 2) * 0.3], scale: 0.8 + i * 0.12 }); },
  obeliskSmall(K) { K.add(rbox(1.4, 0.4, 1.4, 0.08, 1), '#d0c4a2', { tex: 'stone', at: [0, 0.2, 0] }); K.add(new T.CylinderGeometry(0.28, 0.5, 3.4, 4).rotateY(PI / 4), '#e0d4b0', { tex: 'stone', at: [0, 2.1, 0] }); K.add(new T.ConeGeometry(0.28, 0.5, 4).rotateY(PI / 4), '#d8b04a', { at: [0, 4.05, 0] }); },
};
