// Ironhold (N4, mountainside and caverns) and Sundaran (N5, general and prestige)
// buildings and props, HD (Mack 2026-12-03, from the venue reference art).
// Ironhold mountain: carved dwarf-giant gates, foundries with water wheels, stone-and-timber
// houses, mine mouths with ore carts, quarry cranes, stone arch viaducts.
// Ironhold caverns (cv_): terraced lamp-lit towns, bridges over lava, lava falls, glowing
// crystals and mushrooms, timber lodges. Sundaran general: white-stone arcaded villas under
// terracotta, crane-and-warehouse docks, ships under sun sails, vineyards, a lighthouse.
// Sundaran prestige (sp_): a vast triple-tiered arcaded racing palace with horse statues,
// a timber grandstand with a horn tower, bannered gates and flag lines.
import * as T from 'three';
import {rbox,spin,pipe,gableRoof,gableEnd,shadeHex,mixHex,footing,frame,windowAt,doorAt,chimney,torch,banner,PI,TIMBER,BOARD,STONE,IRON,IRON_D,
  stoneBlock,crenel,hipRoof,roundTower,column,colonnade,archWall,stall,fence,lampPost,waterWheel,dome,clutter,archWindow,buttress,flag,steps} from './parts-hd.js';

const DWARF_STONE = '#8a8780', SLATE_D = '#4a4e5a', NAVY = '#2a3a78', GOLD = '#d8b04a';
const hammers = (K, x, y, z, s = 1) => { for (const sg of [-1, 1]) { K.add(rbox(0.16 * s, 1.5 * s, 0.05, 0.02, 1), GOLD, { at: [x, y, z], rot: [0, 0, sg * 0.7], noAo: true }); K.add(rbox(0.6 * s, 0.34 * s, 0.05, 0.03, 1), GOLD, { at: [x + sg * 0.42 * s, y + 0.5 * s, z], rot: [0, 0, sg * 0.7], noAo: true }); } };
const dwarfBanner = (K, x, y, z, w, h, face = 1) => { banner(K, x, y, z, w, h, NAVY, face, { trim: GOLD }); hammers(K, x, y + h * 0.55, z + face * 0.06, w * 0.55); };
const glow = (K, geo, col, o = {}) => K.add(geo, col, { tex: 'glow', grad: 0, noAo: true, ...o });
const seated = (K, s = 1) => {
  // a seated dwarf giant: throne block, torso, head, beard, folded arms on a hammer
  K.add(rbox(7 * s, 2.4 * s, 6 * s, 0.3, 1), DWARF_STONE, { tex: 'stone', tile: 2, at: [0, 1.2 * s, 0] });
  K.add(rbox(6 * s, 9 * s, 2 * s, 0.4, 2), '#7e7b74', { tex: 'stone', tile: 2, at: [0, 6.8 * s, -2.4 * s] });
  K.add(rbox(4.6 * s, 3.2 * s, 4.2 * s, 0.5, 2), '#9a978e', { tex: 'stone', tile: 2, at: [0, 4.0 * s, 0] });
  K.add(new T.CapsuleGeometry(1.5 * s, 3.6 * s, 4, 10), '#a29f96', { tex: 'stone', tile: 2, at: [0, 6.2 * s, 0.2 * s] });
  K.add(new T.SphereGeometry(1.1 * s, 10, 8), '#aaa79e', { tex: 'stone', at: [0, 9.1 * s, 0.4 * s] });
  K.add(new T.ConeGeometry(1.0 * s, 3.4 * s, 8).rotateX(PI), '#9a978e', { tex: 'stone', at: [0, 7.4 * s, 1.3 * s] });
  K.add(new T.CylinderGeometry(1.15 * s, 1.15 * s, 0.7 * s, 10), '#8a877e', { tex: 'stone', at: [0, 10.0 * s, 0.4 * s] });
  K.add(rbox(1.0 * s, 0.7 * s, 2.4 * s, 0.2, 1), '#a29f96', { tex: 'stone', at: [0, 5.6 * s, 2.0 * s] });
  K.add(rbox(1.2 * s, 2.6 * s, 1.0 * s, 0.3, 1), '#80796e', { tex: 'stone', at: [0, 3.9 * s, 3.2 * s] }); K.add(rbox(2.4 * s, 1.0 * s, 1.1 * s, 0.3, 1), '#8a847a', { tex: 'stone', at: [0, 5.4 * s, 3.2 * s] });
};

export const N45_ARCH = {
  // ------------------------------------------------------------ Ironhold mountainside
  ih_statue(K, V, r) { seated(K, 1); torch(K, -3.6, 1.0, 3.4); torch(K, 3.6, 1.0, 3.4); },
  ih_gate(K, V, r) {
    // a carved gate hall between two seated dwarf giants, crossed-hammer banners and fire bowls
    const w = 26;
    archWall(K, w - 12, 12, 6.8, 6.4, 8.4, '#7e7b74', { at: [0, 0, 0.1] });
    K.add(rbox(10, 1.0, 7.6, 0.1, 1), '#9a978e', { tex: 'stone', at: [0, 12.3, 0] });
    for (let i = 0; i < 5; i++) K.add(rbox(1.2, 0.8, 0.3, 0.05, 1), GOLD, { at: [-3.2 + i * 1.6, 11.0, 3.6], noAo: true });
    for (const sx of [-1, 1]) { K.shift(sx * 8.8, 0, -0.5); seated(K, 0.9); K.shift(0, 0, 0); }
    dwarfBanner(K, -2.2, 6.0, 3.6, 1.5, 4.2); dwarfBanner(K, 2.2, 6.0, 3.6, 1.5, 4.2);
    for (const sx of [-1, 1]) { K.add(rbox(1.2, 1.4, 1.2, 0.1, 1), '#7e7b74', { tex: 'stone', at: [sx * 5.0, 0.7, 4.4] }); K.add(new T.ConeGeometry(0.5, 1.2, 6), '#ff8a30', { at: [sx * 5.0, 2.0, 4.4], noAo: true, grad: 0.5 }); K.add(new T.ConeGeometry(0.28, 0.9, 6), '#ffd060', { at: [sx * 5.0, 1.9, 4.4], noAo: true }); }
    K.add(rbox(5.4, 0.2, 0.2, 0.04, 1), IRON_D, { at: [0, 8.7, 3.4] });
  },
  ih_foundry(K, V, r) {
    // a stone-and-timber works: slate roofs, three tall chimneys, a water wheel and a loading shed
    const w = 14, d = 9, h = 5, f = 0.8;
    stoneBlock(K, w, h, d, 0, { color: '#8e8a82', corners: true, tile: 2.2 }); footing(K, w - 0.2, d - 0.2, f);
    frame(K, w - 0.4, 2.2, d - 0.4, h, { t: 0.3, color: '#4e3020', infill: '#a8a498', infillTex: 'plaster' });
    doorAt(K, 0, d / 2 + 0.05, 1, 3, 3.6, f, { door: '#5a3a22' }); for (const x of [-4.4, 4.4]) windowAt(K, x, 3.0, d / 2 + 0.05, 1, { w: 1.1, h: 1.3, shutter: '#2a3a78' });
    for (const x of [-3, 3]) windowAt(K, x, h + 1.3, d / 2 - 0.2, 1, { w: 0.8, h: 0.9 });
    K.shift(0, h + 2.2, 0); gableRoof(K, w - 0.4, d - 0.4, 4.0, { kind: 'slate', color: SLATE_D, over: 0.9 }); for (const sx of [-1, 1]) gableEnd(K, d, 3.6, sx * (w / 2 - 0.2), sx, '#a8a498', 'plaster'); K.shift(0, 0, 0);
    for (const [x, z, hh] of [[-3.6, -1, 7.5], [0.4, -1.4, 9.4], [3.8, -1, 8.2]]) { K.add(rbox(1.5, hh, 1.5, 0.1, 1), '#8a847a', { tex: 'stone', tile: 1.4, at: [x, h + hh / 2 + 1.0, z] }); K.add(rbox(2.0, 0.3, 2.0, 0.06, 1), '#9a948a', { tex: 'stone', at: [x, h + hh + 1.0, z] }); }
    waterWheel(K, w / 2 + 2.3, 3.2, 0.5, 3.0, 1.6);
    K.add(rbox(1.4, 0.7, 6.2, 0.06, 1), '#6a4a2a', { tex: 'wood', at: [w / 2 + 2.3, 0.7, 0.5] });
    K.add(rbox(4.5, 0.2, 3.2, 0.04, 1), '#5a3a22', { tex: 'wood', at: [-w / 2 - 2.8, 2.9, 1.5], rot: [0, 0, 0.1] }); for (const sz of [-1, 1]) K.add(rbox(0.2, 3, 0.2, 0.03, 1), '#4e3020', { at: [-w / 2 - 4.7, 1.5, 1.5 + sz * 1.4] });
    dwarfBanner(K, 0, 4.6, d / 2 + 0.5, 1.4, 2.6);
  },
  ih_house(K, V, r) {
    const w = 8 + r() * 2, d = 6.5, f = 0.7, h = 3.6;
    stoneBlock(K, w, h, d, 0, { color: '#908c84', plinth: true, string: false, tile: 1.8 }); footing(K, w - 0.2, d - 0.2, f);
    frame(K, w - 0.6, 1.8, d - 0.6, h, { t: 0.26, color: '#4e3020', infill: '#b8b2a0', infillTex: 'plaster' });
    doorAt(K, -w * 0.2, d / 2 + 0.05, 1, 1.3, 2.3, f, { door: '#3a4a7a' }); windowAt(K, w * 0.2, 2.1, d / 2 + 0.05, 1, { w: 1.0, h: 1.0, shutter: '#2a3a78' });
    K.shift(0, h + 1.8, 0); gableRoof(K, w - 0.5, d - 0.5, 3.6, { kind: 'slate', color: SLATE_D, over: 0.8 }); for (const sx of [-1, 1]) gableEnd(K, d - 0.4, 3.2, sx * (w / 2 - 0.25), sx, '#b8b2a0', 'plaster'); K.shift(0, 0, 0);
    chimney(K, w * 0.3, -1, h + 1.4, 3.6);
    K.add(new T.SphereGeometry(0.16, 8, 6), '#ffc060', { at: [w / 2 - 0.8, 2.6, d / 2 + 0.4], noAo: true });
  },
  ih_mine(K, V, r) {
    // a mine mouth: timber portal in a rock face, lanterns, ore cart on rails
    K.add(rbox(16, 9, 5, 1.2, 2), '#6e6a64', { tex: 'stone', tile: 2.4, at: [0, 4.5, -1.5] });
    for (let i = 0; i < 5; i++) K.add(rbox(2.4 + r(), 1.6 + r(), 2, 0.5, 1), '#7a766e', { tex: 'stone', at: [-6 + i * 3, 9 - r(), -2 + r()], rot: [r() * 0.3, r(), r() * 0.3] });
    for (const sx of [-1, 1]) K.add(rbox(0.7, 5.4, 0.7, 0.08, 1), '#5a3a22', { tex: 'wood', at: [sx * 2.4, 2.7, 1.0] });
    K.add(rbox(6, 0.8, 0.9, 0.08, 1), '#5a3a22', { tex: 'wood', at: [0, 5.6, 1.0] });
    for (const sx of [-1, 1]) K.add(rbox(0.4, 2.4, 0.4, 0.05, 1), '#4e3020', { tex: 'wood', at: [sx * 2.1, 4.4, 1.0], rot: [0, 0, sx * 0.7] });
    K.add(new T.PlaneGeometry(4.2, 5.2), '#14100e', { at: [0, 2.6, 0.7], noAo: true, grad: 0 });
    for (const sx of [-1, 1]) { K.add(new T.SphereGeometry(0.2, 8, 6), '#ffc060', { at: [sx * 2.4, 4.2, 1.5], noAo: true }); }
    dwarfBanner(K, 0, 6.2, 1.2, 1.6, 2.6);
    for (const sx of [-0.8, 0.8]) K.add(rbox(0.1, 0.1, 8, 0.02, 1), IRON_D, { tex: 'metal', at: [sx, 0.1, 5] }); for (let i = 0; i < 8; i++) K.add(rbox(2, 0.08, 0.2, 0.02, 1), '#4e3020', { at: [0, 0.04, 1.4 + i], tex: 'wood' });
    K.add(rbox(1.8, 1.0, 2.2, 0.1, 1), '#4a5060', { tex: 'metal', at: [0, 0.9, 3.4] }); for (let i = 0; i < 6; i++) K.add(new T.IcosahedronGeometry(0.34, 0), '#2a2824', { at: [(r() - 0.5) * 1.2, 1.5, 3.4 + (r() - 0.5) * 1.4], noAo: true }); hammers(K, 0, 0.9, 4.52, 0.6);
    for (const sx of [-1, 1]) K.add(new T.CylinderGeometry(0.2, 0.2, 0.18, 8).rotateX(PI / 2), IRON_D, { at: [sx * 0.95, 0.4, 3.4 + 1.1] });
  },
  ih_quarry(K, V, r) {
    // stepped rock terraces with timber cranes and scaffold ladders
    for (let i = 0; i < 4; i++) K.add(rbox(18 - i * 3, 2.4, 9 - i * 1.4, 0.4, 1), shadeHex('#8a8680', 1 - i * 0.04), { tex: 'stone', tile: 2.6, at: [0, 1.2 + i * 2.4, -i * 0.8] });
    for (const [x, y] of [[-4, 4.8], [4.5, 7.2]]) {
      K.add(rbox(0.45, 6, 0.45, 0.06, 1), '#5a3a22', { tex: 'wood', at: [x, y + 3, 1.5] });
      K.add(rbox(0.35, 6.6, 0.35, 0.05, 1), '#5a3a22', { tex: 'wood', at: [x + 2.6, y + 4, 1.5], rot: [0, 0, 0.92] });
      K.add(rbox(0.3, 4.4, 0.3, 0.05, 1), '#4e3020', { tex: 'wood', at: [x + 1.0, y + 1.8, 1.5], rot: [0, 0, -0.5] });
      K.add(pipe([[x + 4.6, y + 6.3, 1.5], [x + 4.6, y + 3.0, 1.5]], 0.03, 0.03, 2, 4), '#c8b080'); K.add(rbox(1.2, 1.0, 1.2, 0.08, 1), '#8a867e', { tex: 'stone', at: [x + 4.6, y + 2.4, 1.5] });
    }
    for (let i = 0; i < 3; i++) { K.add(rbox(0.3, 5, 0.3, 0.04, 1), '#5a3a22', { at: [6.6 + i * 0.1, 2.6, 2.6 + i * 0.2] }); for (let k = 0; k < 7; k++) K.add(rbox(1.4, 0.1, 0.1, 0.02, 1), '#6a4a2a', { at: [7.3, 0.6 + k * 0.7, 2.8] }); }
    K.add(rbox(6, 0.3, 2.4, 0.05, 1), '#6a4a2a', { tex: 'wood', at: [-6.6, 3.4, 2.4] }); for (const sx of [-1, 1]) K.add(rbox(0.3, 3.4, 0.3, 0.04, 1), '#4e3020', { at: [-6.6 + sx * 2.6, 1.7, 2.4] });
  },
  ih_viaduct(K, V, r) {
    for (let i = 0; i < 3; i++) archWall(K, 5.4, 9, 3.4, 3.8, 7.0, '#8e8a82', { at: [-5.4 + i * 5.4, 0, 0] });
    K.add(rbox(16.4, 1.0, 4.2, 0.12, 1), '#9a968c', { tex: 'stone', at: [0, 9.5, 0] }); for (const sz of [-1, 1]) { K.add(rbox(16.4, 1.2, 0.5, 0.08, 1), '#8e8a82', { tex: 'stone', at: [0, 10.6, sz * 1.8] }); for (let i = 0; i < 9; i++) K.add(rbox(0.5, 0.5, 0.6, 0.05, 1), '#a29e94', { at: [-7.6 + i * 1.9, 11.4, sz * 1.8] }); }
    for (let i = 0; i < 3; i++) K.add(new T.SphereGeometry(0.12, 8, 6), '#ffc060', { at: [-5.4 + i * 5.4, 10.5, 2.2], noAo: true });
  },
  ih_pillar(K, V, r) {
    // a huge carved stone column: fluted shaft, banded with gold and fire bowls at the foot
    K.add(rbox(4.2, 1.2, 4.2, 0.15, 1), DWARF_STONE, { tex: 'stone', at: [0, 0.6, 0] }); K.add(new T.CylinderGeometry(1.6, 1.9, 14, 12), '#908c84', { tex: 'stone', tile: 2.2, at: [0, 8.2, 0] });
    for (const y of [3.4, 14.0]) K.add(new T.TorusGeometry(1.75, 0.2, 6, 18).rotateX(PI / 2), GOLD, { at: [0, y, 0], noAo: true });
    K.add(rbox(4.6, 1.4, 4.6, 0.2, 1), '#9a968c', { tex: 'stone', at: [0, 15.6, 0] });
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; K.add(rbox(0.3, 8, 0.3, 0.05, 1), '#a29e94', { tex: 'stone', at: [Math.sin(a) * 1.7, 7.4, Math.cos(a) * 1.7], rot: [0, a, 0] }); }
    hammers(K, 0, 8.6, 1.9, 0.9);
    for (const sx of [-1, 1]) { K.add(new T.ConeGeometry(0.4, 1.0, 6), '#ff8a30', { at: [sx * 2.2, 1.7, 1.8], noAo: true, grad: 0.5 }); K.add(new T.CylinderGeometry(0.4, 0.3, 0.8, 8), IRON_D, { tex: 'metal', at: [sx * 2.2, 0.8, 1.8] }); }
  },
  ih_lava(K, V, r) {
    // a lava fall pouring from a cavern ledge into a glowing pool, crusted dark stone round it
    K.add(rbox(14, 7, 6, 1.0, 2), '#3a2c28', { tex: 'stone', tile: 2.4, at: [0, 3.5, -3] });
    glow(K, rbox(4.0, 8.4, 0.5, 0.2, 1), '#ff8a20', { at: [0, 4.6, 0.3] }); glow(K, rbox(2.2, 8.4, 0.3, 0.1, 1), '#ffd040', { at: [0, 4.6, 0.55] });
    glow(K, new T.CylinderGeometry(6.4, 6.8, 0.5, 20), '#ff6a18', { at: [0, 0.2, 4.2] }); glow(K, new T.CylinderGeometry(4.4, 4.6, 0.3, 16), '#ffb030', { at: [0, 0.4, 4.4] });
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; K.add(rbox(1.5 + r(), 1.0 + r(), 1.5, 0.3, 1), '#2c2220', { tex: 'stone', at: [Math.sin(a) * 6.8, 0.5, 4.2 + Math.cos(a) * 6.8], rot: [0, r() * 3, 0] }); }
    for (let i = 0; i < 5; i++) glow(K, new T.SphereGeometry(0.2 + r() * 0.2, 6, 5), '#ffe080', { at: [(r() - 0.5) * 8, 0.8 + r() * 0.6, 3 + r() * 3] });
  },
  // ------------------------------------------------------------ Ironhold caverns
  cv_town(K, V, r) {
    // terraced lamp-lit stone houses climbing a ledge, many small lit windows
    const col = '#6a6058';
    for (let t = 0; t < 3; t++) { K.add(rbox(20 - t * 3, 1.4, 9 - t * 0.8, 0.2, 1), '#4a423c', { tex: 'stone', tile: 2.4, at: [0, 0.7 + t * 4.9, -t * 2.2] }); for (let i = 0; i < 4 - t; i++) {
      const bx = -7 + i * 4.6 + t * 1.5, by = 1.4 + t * 4.9, bz = -t * 2.2, bh = 2.6 + (i % 2) * 0.6;
      K.add(rbox(3.8, bh, 3.6, 0.15, 1), col, { tex: 'stone', tile: 1.8, at: [bx, by + bh / 2, bz] });
      const rf = new T.ConeGeometry(2.9, 1.8, 4).rotateY(PI / 4).scale(1, 1, 0.95); K.add(rf, '#4a4e5a', { tex: 'slate', at: [bx, by + bh + 0.9, bz] });
      for (const wx of [-0.9, 0.9]) glow(K, new T.PlaneGeometry(0.6, 0.8), '#ffc060', { at: [bx + wx, by + bh * 0.55, bz + 1.82] });
      glow(K, new T.PlaneGeometry(0.7, 1.3), '#ffa040', { at: [bx, by + 0.65, bz + 1.82] });
    } }
    for (const sx of [-1, 1]) K.add(new T.SphereGeometry(0.2, 8, 6), '#ffc060', { at: [sx * 9, 1.9, 4.2], noAo: true });
  },
  cv_bridge(K, V, r) {
    // a lamp-lit stone arch bridge crossing lava
    for (let i = 0; i < 3; i++) archWall(K, 5.4, 6.4, 3.0, 3.8, 5.2, '#5a524c', { at: [-5.4 + i * 5.4, 0, 0] });
    K.add(rbox(16.6, 0.8, 3.8, 0.1, 1), '#6a625a', { tex: 'stone', at: [0, 6.8, 0] });
    for (const sz of [-1, 1]) { K.add(rbox(16.6, 0.9, 0.4, 0.06, 1), '#5a524c', { tex: 'stone', at: [0, 7.7, sz * 1.7] }); for (let i = 0; i < 6; i++) { glow(K, new T.SphereGeometry(0.2, 8, 6), '#ffc060', { at: [-7.5 + i * 3, 8.4, sz * 1.7] }); } }
    for (let i = 0; i < 2; i++) glow(K, new T.PlaneGeometry(3.4, 4.4), '#ff7a20', { at: [-2.7 + i * 5.4, 1.8, 0.01] });
  },
  cv_lodge(K, V, r) {
    // a timber lodge with slate roof, fire bowls and a banner
    const w = 12, d = 8, f = 0.7, h = 3.6;
    footing(K, w, d, f); frame(K, w - 0.3, h, d - 0.3, f, { t: 0.34, color: '#6a4220', infill: '#4a3a32' });
    doorAt(K, 0, d / 2 - 0.2, 1, 2.0, 2.6, f, { door: '#5a3a22' }); for (const x of [-3.8, 3.8]) { windowAt(K, x, f + 2.0, d / 2 - 0.2, 1, { w: 1.1, h: 1.1 }); glow(K, new T.PlaneGeometry(0.9, 0.9), '#ffb050', { at: [x, f + 2.0, d / 2 - 0.05] }); }
    K.shift(0, f + h, 0); gableRoof(K, w - 0.3, d - 0.3, 4.2, { kind: 'slate', color: '#585c68', over: 1.0 }); for (const sx of [-1, 1]) gableEnd(K, d - 0.2, 3.7, sx * (w / 2 - 0.15), sx, '#4a3a32'); K.shift(0, 0, 0);
    for (const sx of [-1, 1]) { K.add(new T.CylinderGeometry(0.4, 0.3, 0.8, 8), IRON_D, { tex: 'metal', at: [sx * 2.4, 0.8, d / 2 + 0.8] }); K.add(new T.ConeGeometry(0.4, 1.0, 6), '#ff8a30', { at: [sx * 2.4, 1.7, d / 2 + 0.8], noAo: true, grad: 0.5 }); }
    dwarfBanner(K, 0, f + h + 1.4, d / 2 + 0.05, 1.6, 2.6, 1);
    for (let i = 0; i < 4; i++) K.add(new T.ConeGeometry(0.25, 1.2, 5), '#7ac8ff', { at: [-6 + i * 0.3, 0.6, -d / 2 - 0.5 + i * 0.2], noAo: true });
  },
  cv_market(K, V, r) { stall(K, 5.4, 3.2, ['#2a3a78', '#e8d4a0'], { goods: ['#d8b04a', '#8a8a92', '#c07a3a'] }); lampPost(K, -3.4, 0.5, 3.4); lampPost(K, 3.4, 0.5, 3.4); },
  cv_crystals(K, V, r) {
    for (let i = 0; i < 7; i++) { const h = 1.4 + r() * 3.2, a = i * 0.9, rd = 0.5 + r() * 1.2; glow(K, new T.ConeGeometry(0.4 + r() * 0.25, h, 6), i % 3 ? '#5ab8ff' : '#a090ff', { at: [Math.sin(a) * rd, h / 2 - 0.1, Math.cos(a) * rd], rot: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] }); }
    K.add(new T.SphereGeometry(1.6, 7, 5).scale(1, 0.4, 1), '#3a302c', { tex: 'stone', at: [0, 0, 0] });
  },
  cv_mushrooms(K, V, r) {
    for (let i = 0; i < 5; i++) { const s = 0.8 + r() * 1.2, x = (r() - 0.5) * 3.4, z = (r() - 0.5) * 3.4; K.add(new T.CylinderGeometry(0.18 * s, 0.26 * s, 1.6 * s, 7), '#c8c0e0', { at: [x, 0.8 * s, z], noAo: true }); glow(K, new T.SphereGeometry(0.9 * s, 10, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.55, 1), i % 2 ? '#6a9aff' : '#9a7aff', { at: [x, 1.6 * s, z] }); }
  },
  // ------------------------------------------------------------ Sundaran general
  sd_villa(K, V, r) {
    const w = 13, d = 8, h = 5, f = 0.6, c = '#f0e6d2';
    stoneBlock(K, w, h, d, 0, { color: c, corners: true, tile: 2.4 }); footing(K, w - 0.2, d - 0.2, f);
    for (let i = 0; i < 3; i++) archWall(K, 3.6, 3.8, 0.5, 2.6, 3.4, '#d8cdb4', { at: [-w * 0.28 + i * 3.6, f, d / 2 + 0.05] });
    for (const x of [-w * 0.28, -w * 0.28 + 3.6, -w * 0.28 + 7.2]) K.add(new T.PlaneGeometry(2.4, 3.0), '#2a2e3a', { at: [x, f + 1.6, d / 2 - 0.05], noAo: true });
    for (const x of [-4.4, -1.5, 1.5, 4.4]) windowAt(K, x, 4.2, d / 2 + 0.02, 1, { w: 0.9, h: 1.2, shutter: '#135963' });
    K.shift(0, h, 0); hipRoof(K, w, d, 3.2, { kind: 'tile', color: '#c8683a', over: 0.9, tile: 1.8 }); K.shift(0, 0, 0);
    chimney(K, w * 0.28, 0, h + 1.2, 2.6);
    K.add(rbox(w * 0.7, 0.2, 1.4, 0.05, 1), '#5a3a22', { tex: 'wood', at: [0, 3.4, d / 2 + 0.8] }); for (let i = 0; i < 14; i++) K.add(new T.SphereGeometry(0.28, 6, 5), i % 2 ? '#8a3aa8' : '#a05ac0', { at: [-w * 0.32 + i * 0.9, 3.0 - (i % 3) * 0.2, d / 2 + 0.4], noAo: true });
    banner(K, w / 2 + 0.4, 3.0, d / 2 + 0.1, 1.0, 2.6, V.banners[0], 1, { trim: '#e1b653' });
    for (const sx of [-1, 1]) { K.add(spin([[0.001, 0], [0.5, 0], [0.6, 0.5], [0.5, 0.9], [0.001, 0.9]], 10), '#b8663a', { at: [sx * (w / 2 - 0.4), 0, d / 2 + 1.3] }); K.add(new T.SphereGeometry(0.5, 7, 5), '#4f7d33', { at: [sx * (w / 2 - 0.4), 1.1, d / 2 + 1.3] }); }
  },
  sd_colonnade(K, V, r) {
    const w = 12; colonnade(K, w, 5.0, 2.2, 0, { n: 6, r: 0.4 });
    K.add(rbox(w + 1, 5.2, 0.8, 0.08, 1), '#f0e6d2', { tex: 'stone', tile: 2.4, at: [0, 2.6, -0.4] }); K.add(rbox(w + 2, 0.4, 5.2, 0.06, 1), '#e0d4ba', { tex: 'stone', at: [0, 0.1, 0.6] });
    for (let i = 0; i < 5; i++) archWall(K, 2.2, 4.2, 0.3, 1.5, 3.4, '#d8cdb4', { at: [-5 + i * 2.5, 0.3, -0.2] });
    K.shift(0, 6.0, 0.2); gableRoof(K, w, 4.6, 1.6, { kind: 'tile', color: '#c8683a', over: 0.6 }); K.shift(0, 0, 0);
    banner(K, 0, 1.8, 2.7, 1.3, 2.8, V.banners[0], 1, { trim: '#e1b653' });
  },
  sd_temple(K, V, r) {
    // a round temple: ring of columns, tiled dome, steps, a statue
    const R = 5.2;
    K.add(new T.CylinderGeometry(R + 0.8, R + 1.2, 1.2, 18), '#e0d4ba', { tex: 'stone', at: [0, 0.6, 0] }); steps(K, 5, 4, R + 1.4);
    K.add(new T.CylinderGeometry(R - 1.0, R - 1.0, 5.4, 16), '#f0e6d2', { tex: 'plaster', at: [0, 3.9, 0] });
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; column(K, Math.sin(a) * R, Math.cos(a) * R, 1.2, 5.4, 0.4); }
    K.add(new T.CylinderGeometry(R + 0.3, R + 0.3, 0.7, 18), '#e8dcc2', { tex: 'stone', at: [0, 7.0, 0] });
    dome(K, R - 0.4, 7.3, '#d8b04a', { tex: 'tile', finial: '#f0e6d2', squash: 0.8 });
  },
  sd_warehouse(K, V, r) {
    const w = 16, d = 9, h = 4.6, f = 0.6;
    footing(K, w, d, f); frame(K, w - 0.3, h, d - 0.3, f, { t: 0.34, color: '#4a3a2a', infill: '#9a7a52' });
    for (const sx of [-1, 1]) { K.add(rbox(2.0, 3.6, 0.14, 0.03, 1), '#6a4428', { tex: 'wood', at: [sx * 1.05, f + 1.9, d / 2 - 0.1] }); K.add(rbox(0.16, 3.8, 0.06, 0.02, 1), IRON_D, { at: [sx * 1.05, f + 1.9, d / 2 - 0.02] }); }
    for (const x of [-5.4, 5.4]) windowAt(K, x, f + 2.6, d / 2 - 0.2, 1, { w: 1.0, h: 1.2, shutter: '#135963' });
    K.shift(0, f + h, 0); gableRoof(K, w - 0.3, d - 0.3, 3.4, { kind: 'tile', color: '#c8683a', over: 0.9 }); for (const sx of [-1, 1]) gableEnd(K, d - 0.2, 3.0, sx * (w / 2 - 0.15), sx, '#9a7a52'); K.shift(0, 0, 0);
    K.add(rbox(0.3, 0.3, 3.2, 0.04, 1), '#4e3020', { tex: 'wood', at: [0, f + h + 2.6, d / 2 + 1.4] }); K.add(pipe([[0, f + h + 2.5, d / 2 + 2.6], [0, f + 3.0, d / 2 + 2.6]], 0.03, 0.03, 2, 4), '#c8b080'); K.add(rbox(1.0, 0.9, 1.0, 0.06, 1), '#8a5a34', { tex: 'wood', at: [0, f + 2.5, d / 2 + 2.6] });
    for (const [x, z] of [[-6.4, d / 2 + 1.0], [-5.2, d / 2 + 1.4], [-5.8, d / 2 + 1.0]]) K.add(rbox(1.0, 1.0, 1.0, 0.06, 1), '#8a5a34', { tex: 'wood', at: [x, 0.5 + (x > -6 ? 1.0 : 0), z] });
  },
  sd_crane(K, V, r) {
    K.add(rbox(7, 0.9, 5, 0.1, 1), '#6a4a2a', { tex: 'wood', at: [0, 0.45, 0] });
    for (const sx of [-1, 1]) K.add(rbox(0.5, 11, 0.5, 0.06, 1), '#5a3a22', { tex: 'wood', at: [sx * 1.4, 6.4, 0], rot: [0, 0, -sx * 0.06] });
    K.add(rbox(4, 0.4, 0.5, 0.06, 1), '#5a3a22', { tex: 'wood', at: [0, 11.6, 0] }); K.add(rbox(0.5, 0.5, 11, 0.06, 1), '#5a3a22', { tex: 'wood', at: [0, 11.4, 4.2] });
    K.add(rbox(0.22, 7, 0.22, 0.04, 1), '#4e3020', { at: [0, 8.2, 2.2], rot: [0.78, 0, 0] });
    K.add(new T.CylinderGeometry(0.9, 0.9, 1.2, 10).rotateZ(PI / 2), '#4e3020', { tex: 'wood', at: [0, 4.2, -2.4] });
    K.add(pipe([[0, 11.2, 8.4], [0, 5.2, 8.4]], 0.04, 0.04, 2, 4), '#c8b080'); K.add(rbox(1.5, 1.2, 1.5, 0.08, 1), '#8a5a34', { tex: 'wood', at: [0, 4.4, 8.4] });
    for (const x of [-1.4, 1.4]) K.add(rbox(0.1, 0.1, 6, 0.02, 1), IRON_D, { at: [x, 1.0, 3] });
    K.add(new T.SphereGeometry(0.2, 8, 6), '#e1b653', { at: [0, 12.0, 9], noAo: true });
  },
  sd_pier(K, V, r) {
    K.add(rbox(5, 0.5, 34, 0.08, 1), '#7a5a3a', { tex: 'wood', tile: 1.6, at: [0, 1.6, 0] });
    for (let i = 0; i < 10; i++) for (const sx of [-1, 1]) K.add(rbox(0.5, 4, 0.5, 0.06, 1), '#4e3020', { tex: 'wood', at: [sx * 2.2, 0, -15 + i * 3.4] });
    for (let i = 0; i < 6; i++) K.add(rbox(0.3, 0.7, 0.3, 0.05, 1), '#3a2a1a', { at: [2.4, 2.2, -12 + i * 5.2] });
    for (const sz of [-8, 4, 10]) K.add(rbox(1.0, 1.0, 1.0, 0.06, 1), '#8a5a34', { tex: 'wood', at: [-1.2, 2.3, sz] });
  },
  sd_ship(K, V, r) {
    // a carrack: planked hull, three masts, billowing sun-blazoned sails
    const hull = [[0, 0], [1.6, 0.0], [3.4, 1.0], [3.6, 2.6], [3.0, 3.8], [0.001, 3.8]];
    K.add(spin(hull.map(([a, b]) => [a, b]), 14).scale(1, 1, 3.4), '#6a4428', { tex: 'wood', tile: 2, at: [0, 0, 0], grad: 0.1 });
    K.add(rbox(7, 0.3, 24, 0.1, 1), '#8a6a42', { tex: 'wood', tile: 2, at: [0, 3.9, 0] });
    for (const [z, h, s] of [[-5, 17, 1.0], [2, 21, 1.25], [9, 14, 0.9]]) {
      K.add(pipe([[0, 3.8, z], [0, 3.8 + h, z]], 0.3, 0.16, 6, 7), '#5a3a22', { tex: 'wood' }); K.add(rbox(8 * s, 0.3, 0.3, 0.05, 1), '#5a3a22', { tex: 'wood', at: [0, 3.8 + h * 0.86, z + 0.1] });
      const sail = new T.PlaneGeometry(7.4 * s, h * 0.6, 8, 4), p = sail.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / (7.4 * s) + 0.5) * PI) * 1.1 * s);
      K.add(sail, '#f4efe2', { tex: 'cloth', at: [0, 3.8 + h * 0.54, z + 0.6], noAo: true, grad: 0.05 });
      K.add(new T.CircleGeometry(1.3 * s, 14), '#e8a838', { at: [0, 3.8 + h * 0.58, z + 1.75 * s], noAo: true });
      for (let k = 0; k < 6; k++) K.add(new T.PlaneGeometry(0.2 * s, 1.0 * s), '#e8a838', { at: [Math.sin(k * 1.05 + 0.5) * 1.5 * s, 3.8 + h * 0.58 + Math.cos(k * 1.05 + 0.5) * 1.5 * s, z + 1.75 * s], rot: [0, 0, -(k * 1.05 + 0.5)], noAo: true });
    }
    K.add(rbox(6, 0.3, 6, 0.1, 1), '#7a5232', { tex: 'wood', at: [0, 5.0, 10] }); K.add(rbox(6, 1.4, 0.3, 0.06, 1), '#6a4428', { tex: 'wood', at: [0, 4.6, 12.6] });
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) K.add(rbox(0.18, 0.5, 0.5, 0.03, 1), IRON_D, { at: [sx * 3.6, 2.4, -7 + i * 3] });
    K.add(pipe([[0, 3.8, -11], [0, 4.6, -15]], 0.2, 0.12, 4, 6), '#5a3a22', { tex: 'wood' });
  },
  lighthouse(K, V, r) {
    K.add(new T.CylinderGeometry(3.4, 4.6, 16, 14), '#f0e6d2', { tex: 'plaster', tile: 2.2, at: [0, 8, 0] }); for (const y of [4, 10]) K.add(new T.CylinderGeometry(3.7 - y * 0.05, 3.7 - y * 0.05, 1.4, 14), '#d27747', { tex: 'plain', at: [0, y, 0] });
    K.add(new T.CylinderGeometry(4.4, 3.6, 0.8, 14), '#e0d4ba', { tex: 'stone', at: [0, 16.2, 0] }); K.add(new T.CylinderGeometry(2.2, 2.2, 2.4, 10), '#ffe090', { at: [0, 17.8, 0], noAo: true }); K.add(new T.CylinderGeometry(2.4, 2.4, 0.2, 10), IRON_D, { at: [0, 19.1, 0] });
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; K.add(rbox(0.16, 2.4, 0.16, 0.02, 1), IRON_D, { at: [Math.sin(a) * 2.2, 17.8, Math.cos(a) * 2.2] }); }
    K.add(new T.ConeGeometry(2.7, 2.2, 10), '#c8683a', { tex: 'tile', at: [0, 20.3, 0] }); archWindow(K, 0, 6, 3.7, 1, 0.9, 2.2, {}); archWall(K, 2.4, 3.2, 0.5, 1.6, 2.7, '#d0c4a8', { at: [0, 0, 4.4] });
    K.add(rbox(10, 1.2, 10, 0.3, 1), '#b8ac92', { tex: 'stone', at: [0, 0.4, 0] });
  },
  sd_vineyard(K, V, r) {
    for (let row = 0; row < 5; row++) { const z = -4 + row * 2.2; for (let i = 0; i <= 8; i++) K.add(rbox(0.14, 1.5, 0.14, 0.02, 1), '#6a4a2a', { tex: 'wood', at: [-6 + i * 1.5, 0.7, z] }); K.add(pipe([[-6, 1.2, z], [6, 1.2, z]], 0.03, 0.03, 2, 4), '#3a2a1a'); K.add(pipe([[-6, 0.7, z], [6, 0.7, z]], 0.03, 0.03, 2, 4), '#3a2a1a'); for (let i = 0; i < 12; i++) { K.add(new T.SphereGeometry(0.45, 6, 5).scale(1, 0.9, 0.7), '#5a8a38', { at: [-5.6 + i * 1.0, 0.95, z] }); if (i % 3 === 0) K.add(new T.SphereGeometry(0.15, 6, 5), '#6a2a8a', { at: [-5.5 + i * 1.0, 0.45, z + 0.2], noAo: true }); } }
  },
  sd_arch(K, V, r) {
    // a natural sea arch: a pink-grey rock span with a hole through it and surf at its feet
    const g = new T.Shape(); g.moveTo(-9, 0); g.lineTo(9, 0); g.lineTo(8, 5); g.lineTo(5, 9); g.lineTo(-2, 10); g.lineTo(-7, 7); g.closePath(); const h = new T.Path(); h.moveTo(-3.6, 0); h.lineTo(3.6, 0); h.absarc(0, 3.4, 3.6, 0, PI, false); g.holes.push(h);
    K.add(new T.ExtrudeGeometry(g, { depth: 6, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 1, curveSegments: 12 }), '#b09a90', { tex: 'stone', tile: 3, at: [0, -0.3, -3], grad: 0.2 });
    for (let i = 0; i < 6; i++) K.add(new T.SphereGeometry(1.2, 6, 5).scale(1.4, 0.5, 1), '#f4f8fa', { at: [-8 + i * 3.2, 0.1, 4 + (i % 2)], noAo: true });
  },
  // ------------------------------------------------------------ Sundaran prestige
  sp_grand(K, V, r) {
    // a racing palace front: three tiers of arches, a central triumphal arch with a horse relief, statues, banners
    const w = 34, c = '#f0e6d2';
    K.add(rbox(w, 6.4, 6, 0.2, 1), c, { tex: 'stone', tile: 2.6, at: [0, 3.2, 0] }); K.add(rbox(w - 2, 5.2, 5, 0.2, 1), '#ebe0cb', { tex: 'stone', tile: 2.6, at: [0, 9.0, -0.2] }); K.add(rbox(w - 5, 4.4, 4.6, 0.2, 1), '#e6dbc4', { tex: 'stone', tile: 2.6, at: [0, 13.8, -0.4] });
    for (let t = 0; t < 3; t++) { const n = 9 - t, wid = w - 2 - t * 3, y = t === 0 ? 0.2 : t === 1 ? 6.4 : 11.6, hh = t === 0 ? 5.6 : 4.4; for (let i = 0; i < n; i++) { if (t === 0 && Math.abs(i - (n - 1) / 2) < 1.1) continue; const x = -wid / 2 + (i + 0.5) * wid / n; archWall(K, wid / n - 0.1, hh, 0.7, wid / n - 0.9, hh - 0.6, '#d8cdb4', { at: [x, y, 3.05] }); K.add(new T.PlaneGeometry(wid / n - 0.9, hh - 1), t ? '#8a3a58' : '#2a2430', { at: [x, y + (hh - 0.6) / 2, 2.6], noAo: true, grad: 0 }); } }
    archWall(K, 8, 7, 1.4, 5.6, 6.0, '#e8dcc0', { at: [0, 0, 3.2] }); K.add(rbox(8.6, 1.2, 1.8, 0.1, 1), '#d8cdb4', { tex: 'stone', at: [0, 7.5, 3.2] });
    K.add(new T.CircleGeometry(2.6, 20), NAVY, { at: [0, 9.2, 4.1], noAo: true });
    for (const sx of [-1, 1]) K.add(new T.SphereGeometry(0.8, 8, 6).scale(1.6, 0.7, 1), GOLD, { at: [sx * 1.1, 9.1, 4.2], noAo: true });
    K.add(new T.CircleGeometry(1.3, 14), '#f0b030', { at: [0, 9.9, 4.15], noAo: true });
    for (const sx of [-1, 1]) { K.add(rbox(2.0, 2.2, 2.0, 0.15, 1), '#e0d4ba', { tex: 'stone', at: [sx * 6.6, 1.1, 5.4] }); K.add(new T.CapsuleGeometry(0.55, 1.6, 4, 8).scale(1, 1, 1.4), '#f4eee0', { tex: 'stone', at: [sx * 6.6, 3.4, 5.4], rot: [0.5, 0, 0] }); K.add(new T.SphereGeometry(0.4, 8, 6), '#f4eee0', { at: [sx * 6.6, 4.5, 5.9] }); K.add(pipe([[sx * 6.6, 3.2, 5.0], [sx * 6.6, 5.2, 4.6], [sx * 6.6, 6.0, 5.0]], 0.3, 0.1, 5, 6), '#f4eee0', { tex: 'stone' }); }
    for (const x of [-12.5, -6, 6, 12.5]) { banner(K, x, 7.4, 3.5, 1.4, 5.6, NAVY, 1, { trim: GOLD }); K.add(new T.CircleGeometry(0.42, 12), '#f0b030', { at: [x, 11.0, 3.57], noAo: true }); }
    K.shift(0, 16.0, -0.4); hipRoof(K, w - 5, 4.6, 2.0, { kind: 'tile', color: '#c8683a', over: 0.7 }); K.shift(0, 0, 0);
    for (let i = 0; i < 9; i++) flag(K, -14 + i * 3.5, 16.0, 0.4, i % 2 ? '#c83a28' : '#f0b030', 1.8, 0.9);
    for (const sx of [-1, 1]) { K.add(rbox(5, 0.8, 5, 0.1, 1), '#e0d4ba', { tex: 'stone', at: [sx * 21, 0.4, 2] }); K.add(new T.CylinderGeometry(2.0, 2.2, 14, 12), '#ebe0cb', { tex: 'stone', at: [sx * 21, 7.4, 2] }); dome(K, 2.4, 14.4, '#d8b04a', { tex: 'tile', squash: 0.9, finial: '#f0e6d2', at: [0, 0, 0] }); }
  },
  sp_stand(K, V, r) {
    // a timber grandstand: raked tiers of benches, a red-tiled roof, banners and a horn tower
    const w = 24, d = 10;
    for (const x of [-w / 2, -w / 4, 0, w / 4, w / 2]) { K.add(rbox(0.5, 9.4, 0.5, 0.06, 1), '#6a4a2a', { tex: 'wood', at: [x, 4.7, -d / 2 + 0.4] }); K.add(rbox(0.5, 4.4, 0.5, 0.06, 1), '#6a4a2a', { tex: 'wood', at: [x, 2.2, d / 2 - 0.3] }); }
    for (let t = 0; t < 4; t++) { K.add(rbox(w, 0.3, 2.4, 0.04, 1), '#a07a48', { tex: 'wood', tile: 1.6, at: [0, 1.4 + t * 1.5, d / 2 - 1.4 - t * 1.9] }); K.add(rbox(w, 0.5, 0.2, 0.03, 1), '#8a6638', { tex: 'wood', at: [0, 1.0 + t * 1.5, d / 2 - 0.3 - t * 1.9] }); for (let k = 0; k < 14; k++) K.add(new T.SphereGeometry(0.28, 6, 5), ['#a8321e', '#2a4a8a', '#d8b04a', '#8a4a9a', '#4a8a5a'][(k + t) % 5], { at: [-10.8 + k * 1.65 + (t % 2) * 0.4, 2.2 + t * 1.5, d / 2 - 1.2 - t * 1.9], noAo: true }); }
    for (const y of [3.4, 7.4]) K.add(rbox(w + 0.4, 0.3, 0.3, 0.05, 1), '#5a3a22', { tex: 'wood', at: [0, y, d / 2 - 0.3] });
    K.add(rbox(w, 0.3, 0.3, 0.05, 1), '#5a3a22', { at: [0, 9.2, -d / 2 + 0.4] }); K.shift(0, 8.6, -0.6); gableRoof(K, w + 1, d - 0.5, 2.6, { kind: 'tile', color: '#c8683a', over: 0.7 }); K.shift(0, 0, 0);
    K.shift(w / 2 + 3, 0, 0); for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) K.add(rbox(0.4, 11, 0.4, 0.05, 1), '#6a4a2a', { tex: 'wood', at: [x, 5.5, z] }); K.add(rbox(3.6, 0.3, 3.6, 0.05, 1), '#7a5a3a', { tex: 'wood', at: [0, 9.2, 0] }); for (const s of [-1, 1]) { K.add(rbox(3.6, 1.0, 0.2, 0.04, 1), '#6a4a2a', { tex: 'wood', at: [0, 9.8, s * 1.7] }); K.add(rbox(0.2, 1.0, 3.6, 0.04, 1), '#6a4a2a', { tex: 'wood', at: [s * 1.7, 9.8, 0] }); } K.add(new T.ConeGeometry(3.0, 1.8, 4).rotateY(PI / 4), '#c8683a', { tex: 'tile', at: [0, 12.4, 0] });
    K.add(new T.ConeGeometry(0.5, 1.8, 10).rotateZ(-PI / 2), '#d8b04a', { at: [1.2, 10.4, 0.2], noAo: true }); K.add(pipe([[-0.2, 10.4, 0.2], [0.4, 10.4, 0.2]], 0.1, 0.16, 2, 8), '#d8b04a'); K.shift(0, 0, 0);
    for (const x of [-9, -3, 3, 9]) banner(K, x, 4.2, d / 2 + 0.3, 1.5, 3.0, NAVY, 1, { trim: GOLD });
    for (const x of [-10, 10]) flag(K, x, 9.5, -d / 2 + 0.4, '#c83a28', 2.4, 1.1);
  },
  sp_gate(K, V, r) {
    for (const sx of [-1, 1]) { K.add(rbox(2.2, 11, 2.2, 0.15, 1), '#ebe0cb', { tex: 'stone', tile: 2, at: [sx * 6.0, 5.5, 0] }); K.add(rbox(3.0, 0.8, 3.0, 0.1, 1), '#e0d4ba', { tex: 'stone', at: [sx * 6.0, 11.4, 0] }); K.add(new T.CylinderGeometry(0.4, 0.5, 1.0, 8), '#ff8a30', { at: [sx * 6.0, 12.3, 0], noAo: true }); }
    K.add(rbox(14.2, 1.8, 1.8, 0.14, 1), '#ebe0cb', { tex: 'stone', at: [0, 10.2, 0] }); K.add(new T.CircleGeometry(1.2, 16), NAVY, { at: [0, 10.2, 0.92], noAo: true }); K.add(new T.CircleGeometry(0.7, 14), '#f0b030', { at: [0, 10.2, 0.95], noAo: true });
    for (const sx of [-1, 1]) { K.add(new T.SphereGeometry(0.6, 8, 6).scale(1.6, 0.8, 1), '#f4eee0', { tex: 'stone', at: [sx * 3.4, 11.7, 0] }); }
    for (let i = 0; i < 8; i++) flag(K, -5.6 + i * 1.6, 11.1, 0.0, i % 2 ? '#c83a28' : '#f0b030', 1.2, 0.6);
    banner(K, -3.0, 4.6, 1.2, 1.3, 4.2, NAVY, 1, { trim: GOLD }); banner(K, 3.0, 4.6, 1.2, 1.3, 4.2, NAVY, 1, { trim: GOLD });
  },
  sp_castle(K, V, r) {
    // a hilltop palace: white keep, square towers with red roofs, a curtain wall of crenels
    K.add(rbox(32, 3, 12, 0.4, 1), '#ebe0cb', { tex: 'stone', tile: 2.6, at: [0, 1.5, 0] }); crenel(K, 32, 12, 3, { color: '#ebe0cb' });
    K.add(rbox(14, 9, 8, 0.3, 1), '#f0e6d2', { tex: 'stone', tile: 2.6, at: [0, 7.5, -0.5] }); crenel(K, 14, 8, 12, { color: '#f0e6d2' }); K.shift(0, 12, -0.5); hipRoof(K, 9, 5, 3.6, { kind: 'tile', color: '#c8683a', over: 0.5 }); K.shift(0, 0, 0);
    for (const sx of [-1, 1]) for (const [x, h] of [[11, 10], [15, 7]]) { K.add(rbox(3.8, h, 3.8, 0.2, 1), '#f0e6d2', { tex: 'stone', at: [sx * x, 3 + h / 2, 1.5] }); K.shift(sx * x, 3 + h, 1.5); hipRoof(K, 3.8, 3.8, 3.0, { kind: 'tile', color: '#c8683a', over: 0.4 }); K.shift(0, 0, 0); archWindow(K, sx * x, 3 + h * 0.6, 3.42, 1, 0.7, 1.7, {}); }
    for (let i = 0; i < 6; i++) archWindow(K, -4.5 + i * 1.8, 8.4, 3.55, 1, 0.8, 2.2, {}); flag(K, 0, 17.2, -0.5, '#c83a28', 2.6, 1.2);
  },
};

export const N45_PROPS = {
  anvil(K) { K.add(rbox(1.6, 0.4, 1.0, 0.06, 1), '#4a4c52', { tex: 'metal', at: [0, 1.0, 0] }); K.add(new T.ConeGeometry(0.4, 0.9, 6).rotateZ(-PI / 2), '#4a4c52', { tex: 'metal', at: [1.2, 1.1, 0] }); K.add(rbox(0.7, 0.8, 0.6, 0.08, 1), '#3a3c42', { tex: 'metal', at: [0, 0.5, 0] }); K.add(rbox(1.0, 0.2, 0.7, 0.06, 1), '#3a3c42', { tex: 'metal', at: [0, 0.1, 0] }); },
  orecart(K, r) { K.add(rbox(2.2, 1.1, 1.5, 0.1, 1), '#3a4258', { tex: 'metal', tile: 1.2, at: [0, 0.9, 0] }); K.add(rbox(2.4, 0.2, 1.7, 0.05, 1), GOLD, { at: [0, 1.5, 0] }); for (let i = 0; i < 7; i++) K.add(new T.IcosahedronGeometry(0.3, 0), '#2a2824', { at: [(r() - 0.5) * 1.6, 1.55, (r() - 0.5) * 1.0], noAo: true }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(new T.CylinderGeometry(0.3, 0.3, 0.14, 10).rotateX(PI / 2), IRON_D, { tex: 'metal', at: [sx * 0.8, 0.3, sz * 0.8] }); },
  gear(K) { K.add(new T.TorusGeometry(0.9, 0.2, 6, 10), '#7a7060', { tex: 'metal', at: [0, 1.2, 0] }); for (let i = 0; i < 10; i++) K.add(rbox(0.3, 0.3, 0.3, 0.03, 1), '#7a7060', { tex: 'metal', at: [Math.cos(i * 0.628) * 1.15, 1.2 + Math.sin(i * 0.628) * 1.15, 0], rot: [0, 0, i * 0.628] }); K.add(rbox(0.3, 1.4, 0.3, 0.04, 1), '#4a4c52', { at: [0, 0.7, -0.1] }); },
  sunflag(K, V) { K.add(pipe([[0, 0, 0], [0, 6.4, 0]], 0.12, 0.07, 3, 6), '#5a3a22', { tex: 'wood' }); const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(2.6, 0); sh.lineTo(2.6, 1.8); sh.lineTo(0, 1.8); sh.closePath(); K.add(new T.ShapeGeometry(sh), '#c83a28', { tex: 'cloth', at: [0.1, 4.3, 0], noAo: true, grad: 0 }); K.add(new T.CircleGeometry(0.55, 14), '#f0b030', { at: [1.4, 5.2, 0.02], noAo: true }); K.add(new T.CircleGeometry(0.55, 14), '#f0b030', { at: [1.4, 5.2, -0.02], rot: [0, PI, 0], noAo: true }); K.add(new T.SphereGeometry(0.16, 8, 6), GOLD, { at: [0, 6.5, 0] }); },
  rearing(K) { K.add(rbox(2.4, 1.4, 2.4, 0.12, 1), '#e0d4ba', { tex: 'stone', at: [0, 0.7, 0] }); K.add(new T.CapsuleGeometry(0.55, 1.5, 4, 8), '#f4eee0', { tex: 'stone', at: [0, 2.5, 0], rot: [0.7, 0, 0] }); K.add(pipe([[0, 3.0, 0.5], [0, 3.9, 0.9], [0, 4.1, 1.5]], 0.3, 0.16, 5, 6), '#f4eee0', { tex: 'stone' }); K.add(new T.CylinderGeometry(0.2, 0.3, 1.2, 6), '#f4eee0', { at: [0.3, 1.9, -0.6], rot: [-0.5, 0, 0], tex: 'stone' }); K.add(new T.CylinderGeometry(0.2, 0.3, 1.2, 6), '#f4eee0', { at: [-0.3, 1.9, -0.6], rot: [-0.5, 0, 0], tex: 'stone' }); },
  planter(K, r) { K.add(rbox(1.3, 0.9, 1.3, 0.1, 1), '#c8683a', { tex: 'tile', at: [0, 0.45, 0] }); K.add(new T.SphereGeometry(0.8, 8, 6), '#4f7d33', { at: [0, 1.3, 0] }); for (let i = 0; i < 6; i++) K.add(new T.SphereGeometry(0.14, 6, 5), i % 2 ? '#e8d040' : '#f0f0e0', { at: [(r() - 0.5) * 1.2, 1.5 + r() * 0.4, (r() - 0.5) * 1.2], noAo: true }); },
  ramhay(K, r) { K.add(rbox(3.4, 0.4, 1.4, 0.06, 1), '#6a4a2a', { tex: 'wood', at: [0, 0.5, 0] }); for (const x of [-1.4, 1.4]) K.add(rbox(0.16, 0.7, 1.4, 0.03, 1), TIMBER, { at: [x, 0.35, 0] }); K.add(new T.SphereGeometry(0.9, 8, 6).scale(1.6, 0.6, 0.8), '#c2a458', { tex: 'thatch', at: [0, 0.9, 0] }); },
};
