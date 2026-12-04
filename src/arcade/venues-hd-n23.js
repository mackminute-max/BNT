// Frosthall (N2) and Greenvale (N3) buildings and props, HD (Mack 2026-12-03, from the
// venue reference art and the world canon). Frosthall: cream-plastered half-timber
// houses with jettied upper floors, blue slate roofs, crowned banners, round-towered
// gates, gothic halls and a domed rotunda. Greenvale: thatch and shingle cottages with
// round windows and flowers, an inn with a green roof, a living tree-hall, a stone arch
// bridge, carved standing stones and a windmill.
import * as T from 'three';
import {rbox,spin,pipe,gableRoof,gableEnd,shadeHex,mixHex,footing,frame,windowAt,doorAt,chimney,torch,banner,PI,TIMBER,BOARD,STONE,IRON,IRON_D,
  stoneBlock,crenel,hipRoof,roundTower,column,colonnade,archWall,stall,fence,lampPost,waterWheel,dome,clutter,archWindow,buttress,flag,steps} from './parts-hd.js';

const PLASTER = '#ebe4d2', SLATE = '#4c5a7a', DARK = '#3a2a22';
const cream = (o = {}) => ({ infillTex: 'plaster', infill: PLASTER, t: 0.26, color: DARK, ...o });
const blossom = (K, x, y, z, cols, n, r) => { for (let i = 0; i < n; i++) K.add(new T.SphereGeometry(0.16 + r() * 0.1, 6, 5), cols[i % cols.length], { at: [x + (r() - 0.5) * 1.4, y + r() * 0.5, z + (r() - 0.5) * 0.4], noAo: true }); };
const flowerBox = (K, x, y, z, face, r, cols = ['#e07a9a', '#f0d050', '#8a6ad0']) => { K.add(rbox(1.2, 0.3, 0.4, 0.04, 1), '#6a4a2a', { tex: 'wood', tile: 1, at: [x, y, z + face * 0.3] }); K.add(new T.SphereGeometry(0.34, 7, 5).scale(1.6, 0.5, 0.7), '#4f7d33', { at: [x, y + 0.2, z + face * 0.3] }); blossom(K, x, y + 0.25, z + face * 0.3, cols, 7, r); };

export const N23_ARCH = {
  // ------------------------------------------------------------ Frosthall
  fh_house(K, V, r) {
    const w = 8 + r() * 3, d = 7, f = 0.9, h1 = 3.2, h2 = 3.0, o = 0.6;
    footing(K, w, d, f); frame(K, w - 0.3, h1, d - 0.3, f, cream());
    // jettied upper floor with a row of corbels
    for (let i = 0; i < 5; i++) K.add(rbox(0.3, 0.35, 0.9, 0.04, 1), DARK, { tex: 'wood', tile: 1, at: [-w / 2 + 0.8 + i * (w - 1.6) / 4, f + h1 - 0.1, d / 2 + 0.05] });
    K.shift(0, 0, 0.3);
    frame(K, w + 0.4, h2, d - 0.3 + o, f + h1, cream());
    K.shift(0, 0, 0);
    doorAt(K, -w * 0.22, d / 2 - 0.2, 1, 1.3, 2.3, f, { door: '#4a3a5a' });
    windowAt(K, w * 0.2, f + 1.9, d / 2 - 0.2, 1, { w: 1.1, h: 1.1, shutter: V.banners[0] });
    for (const x of [-w * 0.28, w * 0.04, w * 0.3]) windowAt(K, x, f + h1 + 1.6, d / 2 + 0.1 + 0.3, 1, { w: 0.9, h: 1.1, shutter: V.banners[0] });
    windowAt(K, 0, f + 1.9, -d / 2 + 0.2, -1, { w: 1.0, h: 1.0 });
    K.shift(0, f + h1 + h2, 0.0);
    gableRoof(K, w + 0.4, d + 0.4, 4.4, { kind: 'slate', color: SLATE, over: 0.9 });
    for (const sx of [-1, 1]) gableEnd(K, d + 0.5, 4.4 * 0.9, sx * (w / 2 + 0.2), sx, PLASTER, 'plaster');
    K.shift(0, 0, 0);
    chimney(K, w * 0.3, -1, f + h1 + h2 - 0.5, 5.4);
    banner(K, w / 2 + 0.6, f + 2.0, d / 2 - 0.5, 0.9, 2.4, V.banners[0], 1, { trim: '#e0b040' });
    flowerBox(K, -w * 0.28, f + h1 + 0.9, d / 2 + 0.3, 1, r);
  },
  fh_hall(K, V, r) {
    const w = 20, d = 11, f = 0.9, h = 8;
    stoneBlock(K, w, h, d, 0, { color: '#bcc0c4', corners: true });
    footing(K, w - 0.4, d - 0.4, f);
    archWall(K, 3.4, 4.2, 0.6, 2.4, 3.8, shadeHex('#bcc0c4', 0.9), { at: [0, f, d / 2 + 0.05] });
    K.add(rbox(2.5, 3.8, 0.1, 0.03, 1), '#5a3a2a', { tex: 'wood', tile: 1.3, at: [0, f + 1.9, d / 2 + 0.1] });
    for (const x of [-8, -5, -2.4, 2.4, 5, 8]) archWindow(K, x, f + 5.6, d / 2 + 0.02, 1, 1.2, 3.2, { glass: '#3a4a78' });
    for (const x of [-6.5, 6.5]) buttress(K, x, d / 2, 7.2, 1);
    for (const x of [-6, 0, 6]) archWindow(K, x, f + 5.6, -d / 2 - 0.02, -1, 1.2, 3.2, { glass: '#3a4a78' });
    K.shift(0, h, 0);
    gableRoof(K, w + 0.2, d + 0.2, 6.6, { kind: 'slate', color: SLATE, over: 0.8, ridge: '#d0b050' });
    for (const sx of [-1, 1]) gableEnd(K, d + 0.1, 6.6 * 0.9, sx * (w / 2 + 0.05), sx, '#bcc0c4', 'stone');
    K.shift(0, 0, 0);
    // a turret with a spire at each front corner and a gilded ridge finial
    for (const sx of [-1, 1]) { K.shift(sx * (w / 2 + 0.2), 0, d / 2 - 0.3); roundTower(K, 1.5, h + 3, 0, { color: '#c4c8cc', roofColor: SLATE, roofH: 5 }); } K.shift(0, 0, 0);
    banner(K, 0, f + 7.4, d / 2 + 0.05, 2.0, 3.6, V.banners[0], 1, { trim: '#e0b040' });
    steps(K, 5, 3, d / 2 + 0.5);
  },
  fh_wall(K, V, r) {
    // a gate between two round towers: arched opening, portcullis grille, crowned banners
    const w = 22, f = 0.0;
    archWall(K, w - 8, 7.5, 3.0, 5.0, 5.6, shadeHex('#b8bcc0', 0.96), { at: [0, 0, 0] });
    for (const sx of [-1, 1]) { K.shift(sx * (w / 2 - 3.2), 0, 0); roundTower(K, 3.2, 12, 0, { color: '#c2c6ca', roofColor: SLATE, roofH: 6 }); }
    K.shift(0, 0, 0);
    for (let i = 0; i < 6; i++) K.add(rbox(0.12, 5.2, 0.12, 0.02, 1), IRON_D, { tex: 'metal', tile: 0.5, at: [-2 + i * 0.8, 2.9, 1.0] });
    for (let i = 0; i < 4; i++) K.add(rbox(4.2, 0.12, 0.12, 0.02, 1), IRON_D, { tex: 'metal', tile: 0.5, at: [0, 1.0 + i * 1.3, 1.0] });
    crenel(K, w - 8, 3.2, 7.5, { color: '#b8bcc0' });
    banner(K, -5.4, 4.0, 1.7, 1.5, 3.4, V.banners[0], 1, { trim: '#e0b040' });
    banner(K, 5.4, 4.0, 1.7, 1.5, 3.4, V.banners[0], 1, { trim: '#e0b040' });
  },
  fh_tower(K, V, r) {
    roundTower(K, 3.0, 15, 0, { color: '#bec2c6', roofColor: SLATE, roofH: 7 });
    K.add(rbox(3.2, 1.0, 0.4, 0.04, 1), '#6a5a48', { tex: 'wood', at: [0, 11.5, 3.0], noAo: true });
    for (const a of [0.4, 2.0, 3.6, 5.2]) archWindow(K, Math.sin(a) * 3.0, 9, Math.cos(a) * 3.0, 1, 0.8, 2.2, { glass: '#2a3448' });
    flag(K, 0, 22.5, 0, V.banners[0], 2.4, 1.1);
  },
  fh_keep(K, V, r) {
    stoneBlock(K, 14, 13, 14, 0, { color: '#b4b8bc', corners: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      K.shift(sx * 7, 0, sz * 7); roundTower(K, 2.5, 17, 0, { color: '#c0c4c8', roofColor: SLATE, roofH: 6 }); K.shift(0, 0, 0);
    }
    crenel(K, 14, 14, 13, { color: '#b4b8bc' });
    archWall(K, 5, 5.2, 0.8, 3.4, 4.6, shadeHex('#b4b8bc', 0.9), { at: [0, 0, 7.05] });
    for (const x of [-4.5, 4.5]) archWindow(K, x, 8, 7.02, 1, 1.0, 3.0, { glass: '#3a4a78' });
    hipRoof(K, 10, 10, 6, { kind: 'slate', color: SLATE, over: 0.5, tile: 1.4 });
    banner(K, 0, 6.8, 7.1, 2.6, 4.2, V.banners[0], 1, { trim: '#e0b040' });
  },
  fh_cottage(K, V, r) {
    // a stone farm cottage: heavy chimney, slate roof, timber lintels
    const w = 9, d = 6.5, f = 0.5, h = 3.4;
    stoneBlock(K, w, h, d, 0, { color: '#a8a49a', plinth: true, string: false, tile: 1.6 });
    footing(K, w - 0.2, d - 0.2, f);
    doorAt(K, -w * 0.18, d / 2 + 0.05, 1, 1.2, 2.2, 0.4, { door: '#5a4a6a' });
    windowAt(K, w * 0.22, 2.0, d / 2 + 0.05, 1, { w: 0.9, h: 1.0, shutter: V.banners[0] });
    windowAt(K, -w * 0.4, 2.0, d / 2 + 0.05, 1, { w: 0.7, h: 0.9, shutter: V.banners[0] });
    K.shift(0, h, 0);
    gableRoof(K, w, d, 3.8, { kind: 'slate', color: SLATE, over: 0.7 });
    for (const sx of [-1, 1]) gableEnd(K, d + 0.1, 3.8 * 0.9, sx * (w / 2), sx, '#a8a49a', 'stone');
    K.shift(0, 0, 0);
    K.add(rbox(2.2, 7.4, 2.0, 0.1, 1), '#aaa69c', { tex: 'stone', tile: 1.4, at: [w / 2 + 0.6, 3.7, 0] });
    K.add(rbox(2.6, 0.25, 2.4, 0.06, 1), '#bcb8ae', { tex: 'stone', at: [w / 2 + 0.6, 7.4, 0] });
    for (const dz of [-0.45, 0.45]) K.add(rbox(0.7, 0.7, 0.7, 0.05, 1), '#2a2622', { at: [w / 2 + 0.6, 7.75, dz], noAo: true });
    flowerBox(K, w * 0.22, 1.2, d / 2 + 0.1, 1, r);
  },
  fh_rotunda(K, V, r) {
    // a domed hall: ring of arched windows, blue and gold dome, a stair and a statue plinth
    const R = 6.5;
    K.add(new T.CylinderGeometry(R, R + 0.3, 7, 20), '#c6c8cc', { tex: 'stone', tile: 2, at: [0, 3.5, 0], grad: 0.1 });
    K.add(new T.CylinderGeometry(R + 0.5, R + 0.5, 0.5, 20), '#d0d2d6', { tex: 'stone', at: [0, 7.1, 0] });
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + 0.2; K.add(rbox(0.55, 7, 0.55, 0.05, 1), '#d4d6da', { tex: 'stone', tile: 1, at: [Math.sin(a) * (R + 0.1), 3.5, Math.cos(a) * (R + 0.1)], rot: [0, a, 0] }); }
    for (const a of [-0.5, 0.0, 0.5, 2.6, 3.7, -2.6]) { const fx = Math.sin(a) * R, fz = Math.cos(a) * R; archWindow(K, fx, 5.4, fz, 1, 1.3, 3.6, { glass: '#3a5a98' }); void fx; }
    dome(K, R + 0.4, 7.4, '#3a5a98', { tex: 'slate', finial: '#e0b040', squash: 0.85 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; K.add(rbox(0.1, 0.1, R * 0.9, 0.02, 1), '#e0b040', { at: [Math.sin(a) * R * 0.45, 7.4 + R * 0.55, Math.cos(a) * R * 0.45], rot: [0, a, 0.0] }); }
    steps(K, 8, 5, R + 0.5);
    // a plinth with a pair of carved figures
    K.add(rbox(3.4, 1.4, 3.4, 0.1, 1), '#c6c8cc', { tex: 'stone', at: [R + 4.4, 0.7, 5] });
    for (const dx of [-0.6, 0.6]) { K.add(new T.CapsuleGeometry(0.45, 1.4, 4, 8), '#a8a8a2', { tex: 'stone', at: [R + 4.4 + dx, 2.3, 5] }); K.add(new T.SphereGeometry(0.4, 8, 6), '#b4b4ae', { at: [R + 4.4 + dx, 3.55, 5] }); }
  },
  // ------------------------------------------------------------ Greenvale
  gv_house(K, V, r) {
    const w = 8 + r() * 3, d = 7, f = 0.8, h = 4.2;
    footing(K, w, d, f);
    frame(K, w - 0.3, h, d - 0.3, f, { t: 0.3, infillTex: 'plaster', infill: '#e8e0c8', color: '#5a4030' });
    doorAt(K, -w * 0.2, d / 2 - 0.2, 1, 1.3, 2.3, f, { door: '#4a7a4a' });
    windowAt(K, w * 0.2, f + 2.2, d / 2 - 0.2, 1, { w: 1.1, h: 1.1, shutter: '#3f6b2a' });
    windowAt(K, -w * 0.4, f + 2.2, d / 2 - 0.2, 1, { w: 0.8, h: 0.9, shutter: '#3f6b2a' });
    // round attic window in the gable
    K.shift(0, f + h, 0);
    gableRoof(K, w - 0.3, d - 0.3, 4.4, { kind: 'shingle', color: '#3f6b4a', over: 0.9, ridge: '#d8c070' });
    for (const sx of [-1, 1]) gableEnd(K, d - 0.2, 4.4 * 0.88, sx * (w / 2 - 0.15), sx, '#e8e0c8', 'plaster');
    K.shift(0, 0, 0);
    K.add(new T.CylinderGeometry(0.6, 0.6, 0.14, 14).rotateX(PI / 2), '#5a4030', { tex: 'wood', at: [0, f + h + 1.6, d / 2 - 0.05] });
    K.add(new T.CircleGeometry(0.46, 12), '#2a3a50', { at: [0, f + h + 1.6, d / 2 + 0.05], noAo: true });
    chimney(K, -w * 0.3, -1, f + h - 0.5, 6.0);
    flowerBox(K, w * 0.2, f + 1.3, d / 2 + 0.05, 1, r);
    banner(K, w / 2 + 0.5, f + 1.8, d / 2 - 0.5, 0.8, 2.2, V.banners[0], 1, { trim: '#e1b653' });
  },
  gv_inn(K, V, r) {
    const w = 14, d = 8, f = 0.9, h1 = 3.4, h2 = 3.0;
    footing(K, w, d, f);
    frame(K, w - 0.3, h1, d - 0.3, f, { t: 0.3, infillTex: 'plaster', infill: '#e8e0c8', color: '#5a4030' });
    frame(K, w - 0.1, h2, d - 0.1, f + h1, { t: 0.3, infillTex: 'plaster', infill: '#e8e0c8', color: '#5a4030' });
    doorAt(K, 0, d / 2 - 0.2, 1, 1.8, 2.5, f, { door: '#6a4428' });
    for (const x of [-4.8, 4.8]) windowAt(K, x, f + 2.0, d / 2 - 0.2, 1, { w: 1.2, h: 1.2, shutter: '#3f6b2a' });
    for (const x of [-4.8, -1.6, 1.6, 4.8]) windowAt(K, x, f + h1 + 1.6, d / 2 - 0.1, 1, { w: 0.9, h: 1.1, shutter: '#3f6b2a' });
    K.shift(0, f + h1 + h2, 0);
    gableRoof(K, w - 0.1, d - 0.1, 5.0, { kind: 'shingle', color: '#3f6b4a', over: 1.0, ridge: '#d8c070' });
    for (const sx of [-1, 1]) gableEnd(K, d - 0.1, 5.0 * 0.88, sx * (w / 2 - 0.05), sx, '#e8e0c8', 'plaster');
    K.shift(0, 0, 0);
    chimney(K, 4.2, -1.2, f + h1 + h2 - 0.5, 5.4);
    // hanging sign on an iron bracket, lanterns and a porch bench
    K.add(rbox(1.8, 0.1, 0.1, 0.02, 1), IRON_D, { at: [-w / 2 - 0.2, f + 4.6, d / 2 + 0.6] });
    K.add(rbox(1.0, 1.0, 0.1, 0.04, 1), '#6a4428', { tex: 'wood', at: [-w / 2 - 0.2, f + 3.9, d / 2 + 0.6] });
    K.add(new T.CircleGeometry(0.3, 8), '#e1b653', { at: [-w / 2 - 0.2, f + 3.9, d / 2 + 0.7], noAo: true });
    for (const x of [-1.6, 1.6]) { K.add(new T.SphereGeometry(0.17, 8, 6), '#ffc060', { at: [x, f + 3.2, d / 2 + 0.3], noAo: true }); }
    K.add(rbox(2.4, 0.18, 0.6, 0.03, 1), '#6a4a2a', { tex: 'wood', at: [4.6, 0.6, d / 2 + 0.7] });
    clutter(K, -5.8, d / 2 + 0.9, r);
  },
  gv_cottage(K, V, r) {
    const w = 9, d = 7, f = 0.5, h = 3.6;
    footing(K, w, d, f);
    frame(K, w - 0.3, h, d - 0.3, f, { t: 0.26, infillTex: 'plaster', infill: '#e8dcb8', color: '#5a4030' });
    doorAt(K, -w * 0.2, d / 2 - 0.2, 1, 1.2, 2.2, f, { door: '#7a4a28' });
    windowAt(K, w * 0.2, f + 1.8, d / 2 - 0.2, 1, { w: 1.0, h: 1.0, shutter: '#3f6b2a' });
    K.shift(0, f + h, 0);
    gableRoof(K, w - 0.3, d - 0.3, 4.6, { kind: 'thatch', color: '#c2a85a', over: 1.0, thick: 0.5 });
    for (const sx of [-1, 1]) gableEnd(K, d - 0.1, 4.6 * 0.84, sx * (w / 2 - 0.15), sx, '#e8dcb8', 'plaster');
    K.shift(0, 0, 0);
    // a rounded eyebrow dormer in the thatch and a stone chimney
    K.add(new T.SphereGeometry(1.0, 10, 6, 0, PI * 2, 0, PI / 2).scale(1.3, 0.7, 1), '#c2a85a', { tex: 'thatch', tile: 1.4, at: [-1.4, f + h + 2.5, d / 4 - 0.6], rot: [0.55, 0, 0] });
    K.add(new T.CircleGeometry(0.42, 10), '#2a3a50', { at: [-1.4, f + h + 2.2, d / 4 + 0.35], rot: [0.55, 0, 0], noAo: true });
    chimney(K, w * 0.32, 0, f + h - 0.5, 5.2);
    flowerBox(K, w * 0.2, f + 1.1, d / 2 + 0.05, 1, r);
    for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) K.add(new T.SphereGeometry(0.55, 7, 5), '#4f7d33', { at: [x, 0.7, d / 2 + 0.2] });
  },
  gv_bridge(K, V, r) {
    // a stone arch bridge with parapets over a stream
    const L = 18, W = 6;
    const sh = new T.Shape(); sh.moveTo(-L / 2, 0); sh.lineTo(L / 2, 0); sh.lineTo(L / 2, 4.6); sh.lineTo(L * 0.34, 5.6); sh.lineTo(-L * 0.34, 5.6); sh.lineTo(-L / 2, 4.6); sh.closePath();
    const hole = new T.Path(); hole.moveTo(-4.6, 0.05); hole.lineTo(4.6, 0.05); hole.absarc(0, 0.05, 4.6, 0, PI, false); hole.lineTo(-4.6, 0.05); sh.holes.push(hole);
    const g = new T.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false, curveSegments: 16 }); g.translate(0, 0, -W / 2);
    K.add(g, '#a8a090', { tex: 'stone', tile: 2, at: [0, 0.3, 0], grad: 0.12 });
    K.add(rbox(L * 0.7, 0.3, W - 0.2, 0.08, 1), '#9a9282', { tex: 'stone', tile: 1.5, at: [0, 6.0, 0] });
    for (const sz of [-1, 1]) { K.add(rbox(L * 0.74, 0.9, 0.5, 0.1, 1), '#b0a898', { tex: 'stone', tile: 1.6, at: [0, 6.6, sz * (W / 2 - 0.25)] }); for (const x of [-L * 0.37, L * 0.37]) K.add(rbox(0.8, 1.5, 0.8, 0.1, 1), '#b8b0a0', { tex: 'stone', at: [x, 6.9, sz * (W / 2 - 0.25)] }); }
    K.add(new T.PlaneGeometry(L * 1.3, W + 4).rotateX(-PI / 2), '#4a8aa8', { at: [0, 0.55, 0], noAo: true, grad: 0 });
  },
  gv_elfhall(K, V, r) {
    // the living hall: a great trunk pair holding a carved gold-and-glass arch, a stair of roots and hanging lamps
    const col = '#6a4a2a';
    for (const sx of [-1, 1]) { K.add(pipe([[sx * 5.5, 0, 0], [sx * 4.4, 5, 0.4], [sx * 2.2, 11, 0], [0, 13.5, 0]], 1.6, 0.6, 12, 10), col, { tex: 'wood', tile: 1.4 }); K.add(new T.SphereGeometry(2.4, 8, 6).scale(1.2, 0.5, 1), '#5a3a22', { at: [sx * 5.8, 0.4, 0], tex: 'wood' }); }
    const s = new T.Shape(); s.moveTo(-3.2, 0); s.lineTo(3.2, 0); s.lineTo(3.2, 4.8); s.absarc(0, 4.8, 3.2, 0, PI, false); s.lineTo(-3.2, 0);
    K.add(new T.ShapeGeometry(s, 12), '#e8c860', { at: [0, 0.4, -0.6], noAo: true, grad: 0 });
    K.add(new T.ShapeGeometry(s, 12).scale(0.8, 0.8, 1), '#f8e7a0', { at: [0, 0.8, -0.5], noAo: true, grad: 0 });
    for (let i = 0; i < 6; i++) { const a = -PI / 2 + i / 5 * PI; K.add(rbox(0.12, 3.4, 0.12, 0.02, 1), '#d8b040', { at: [Math.cos(a) * 1.4, 4.2, -0.4], rot: [0, 0, a - PI / 2 + PI / 2], noAo: true }); }
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 2.2; K.add(pipe([[x, 12.2 - Math.abs(i - 2) * 0.8, 0], [x, 9.4 - Math.abs(i - 2) * 0.5, 0]], 0.03, 0.03, 2, 4), IRON_D); K.add(new T.SphereGeometry(0.32, 8, 6), '#ffe08a', { at: [x, 9.2 - Math.abs(i - 2) * 0.5, 0], noAo: true }); }
    steps(K, 8, 4, 1.4);
    for (let i = 0; i < 6; i++) K.add(new T.ConeGeometry(0.35, 1.2 + r(), 5), '#a0e0c0', { at: [(r() - 0.5) * 12, 0.5, -2 + r() * 2], noAo: true });
  },
  gv_menhir(K, V, r) {
    // carved standing stones with spirals and a lichened cap, set in a ring
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * PI * 2, rad = 4.2, h = 3.2 + r() * 2.2;
      K.add(rbox(1.3, h, 0.9, 0.3, 2), '#8a8c82', { tex: 'stone', tile: 1.8, at: [Math.sin(a) * rad, h / 2 - 0.2, Math.cos(a) * rad], rot: [0.05 * (r() - 0.5) * 2, a, 0.08 * (r() - 0.5) * 2] });
      K.add(new T.TorusGeometry(0.34, 0.05, 5, 14), '#c8d8e8', { at: [Math.sin(a) * (rad - 0.5), h * 0.55, Math.cos(a) * (rad - 0.5)], rot: [0, a + PI, 0], noAo: true });
      K.add(new T.SphereGeometry(0.7, 7, 5).scale(1.2, 0.4, 1), '#5f8a3c', { at: [Math.sin(a) * rad, h - 0.1, Math.cos(a) * rad] });
    }
    K.add(rbox(2.4, 0.5, 2.4, 0.1, 2), '#7e8076', { tex: 'stone', at: [0, 0.2, 0] });
  },
  windmill(K, V, r) {
    // a tapering brick-and-plaster tower mill with a boat-shaped cap and four lattice sails
    K.add(new T.CylinderGeometry(3.0, 4.6, 12, 12), '#e0d8c0', { tex: 'plaster', tile: 2, at: [0, 6, 0], grad: 0.1 });
    K.add(new T.CylinderGeometry(4.8, 5.0, 0.8, 12), '#9a9484', { tex: 'stone', at: [0, 0.4, 0] });
    K.add(new T.ConeGeometry(3.6, 4.4, 12), '#7a4a3a', { tex: 'shingle', tile: 1.3, at: [0, 14.2, 0] });
    doorAt(K, 0, 4.0, 1, 1.5, 2.4, 0.4, { door: '#5a3a22' });
    archWindow(K, 0, 8.4, 3.7, 1, 0.8, 1.8, {});
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + 0.35, dx = -Math.sin(a), dy = Math.cos(a), px = Math.cos(a), py = Math.sin(a);
      K.add(rbox(0.3, 13, 0.3, 0.04, 1), '#5a3a22', { tex: 'wood', at: [dx * 6.5, 12.8 + dy * 6.5, 4.0], rot: [0, 0, a] });
      for (let k = 0; k < 5; k++) { const t = 3.2 + k * 2.2; K.add(rbox(1.7, 0.1, 0.1, 0.02, 1), '#7a5232', { tex: 'wood', at: [dx * t + px * 0.9, 12.8 + dy * t + py * 0.9, 4.0], rot: [0, 0, a] }); }
      K.add(rbox(1.7, 8.6, 0.06, 0.02, 1), '#efe4c4', { tex: 'cloth', at: [dx * 7.6 + px * 1.0, 12.8 + dy * 7.6 + py * 1.0, 4.04], rot: [0, 0, a] });
    }
    K.add(new T.SphereGeometry(0.5, 8, 6), IRON_D, { at: [0, 12.8, 3.5] });
  },
  haybales(K, V, r) {
    for (let i = 0; i < 4; i++) K.add(new T.CylinderGeometry(0.9, 0.9, 1.4, 14).rotateZ(PI / 2), '#c2a458', { tex: 'thatch', tile: 1.4, at: [-3 + i * 2.1, 0.88, (r() - 0.5) * 2], rot: [0, r() * 0.4, 0] });
  },
};

export const N23_PROPS = {
  flowers(K, r) {
    const cols = ['#e07a9a', '#f0d050', '#8a6ad0', '#f8f4e8', '#e0623a'];
    for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 3.6, z = (r() - 0.5) * 3.0, c = cols[i % cols.length], h = 0.5 + r() * 0.5; K.add(pipe([[x, -0.1, z], [x + (r() - 0.5) * 0.2, h * 0.5, z], [x, h, z]], 0.025, 0.02, 3, 4), '#4f7d33', { noAo: true }); K.add(new T.SphereGeometry(0.15, 7, 5).scale(1, 0.55, 1), c, { at: [x, h + 0.02, z], noAo: true }); }
    K.add(new T.SphereGeometry(1.5, 8, 5).scale(1, 0.18, 1), '#4f7d33', { at: [0, 0, 0], noAo: true });
  },
  bush(K, r) { for (let i = 0; i < 4; i++) K.add(new T.IcosahedronGeometry(0.8 + r() * 0.5, 1), ['#3f7a2e', '#4f8a36', '#5e9a3c'][i % 3], { at: [(r() - 0.5) * 2, 0.7, (r() - 0.5) * 1.6], tex: 'plain' }); },
  hedge(K) { K.add(rbox(5, 1.5, 1.4, 0.5, 2), '#3e6a2c', { at: [0, 0.65, 0] }); for (let i = 0; i < 8; i++) K.add(new T.SphereGeometry(0.4, 6, 5), '#4a7a30', { at: [-2.2 + i * 0.63, 1.4, 0.1 * (i % 2 ? 1 : -1)] }); },
  mushrooms(K, r) { for (let i = 0; i < 5; i++) { const x = (r() - 0.5) * 1.6, z = (r() - 0.5) * 1.6, s = 0.5 + r() * 0.6; K.add(new T.CylinderGeometry(0.1 * s, 0.14 * s, 0.7 * s, 7), '#efe6d0', { at: [x, 0.3 * s, z], noAo: true }); K.add(new T.SphereGeometry(0.42 * s, 9, 6, 0, PI * 2, 0, PI / 2), i % 2 ? '#d8402a' : '#c07040', { at: [x, 0.6 * s, z] }); } },
  well(K) {
    K.add(new T.CylinderGeometry(1.0, 1.1, 1.0, 14), '#a8a498', { tex: 'stone', tile: 1.4, at: [0, 0.5, 0] });
    K.add(new T.CylinderGeometry(0.8, 0.8, 0.05, 12), '#2a4a60', { at: [0, 0.98, 0], noAo: true });
    for (const sx of [-1, 1]) K.add(rbox(0.14, 2.4, 0.14, 0.03, 1), TIMBER, { tex: 'wood', at: [sx * 1.0, 1.7, 0] });
    K.add(rbox(2.4, 0.14, 0.14, 0.03, 1), TIMBER, { tex: 'wood', at: [0, 2.8, 0] });
    K.add(new T.ConeGeometry(1.6, 0.9, 4).rotateY(PI / 4).scale(1, 1, 0.8), '#7a4a3a', { tex: 'shingle', at: [0, 3.2, 0] });
    K.add(pipe([[0, 2.7, 0], [0, 1.6, 0]], 0.02, 0.02, 2, 4), '#c8b080', { tex: 'cloth' });
    K.add(new T.CylinderGeometry(0.2, 0.17, 0.3, 8), '#7a5232', { tex: 'wood', at: [0, 1.5, 0] });
  },
  // Frosthall props
  sled(K) {
    for (const sz of [-1, 1]) K.add(pipe([[-1.6, 0.4, sz * 0.5], [-1.2, 0.1, sz * 0.5], [1.4, 0.1, sz * 0.5], [1.9, 0.5, sz * 0.5]], 0.06, 0.06, 6, 5), IRON_D, { tex: 'metal' });
    K.add(rbox(3.0, 0.14, 1.3, 0.03, 1), '#7a5232', { tex: 'wood', tile: 1.5, at: [0, 0.5, 0] });
    for (const x of [-1.0, 1.0]) for (const sz of [-1, 1]) K.add(rbox(0.1, 0.4, 0.1, 0.02, 1), TIMBER, { at: [x, 0.3, sz * 0.5] });
    K.add(new T.SphereGeometry(0.5, 8, 6).scale(1.3, 0.8, 1), '#c8b890', { tex: 'cloth', at: [-0.3, 0.9, 0] });
    K.add(rbox(0.9, 0.6, 0.7, 0.05, 1), '#8a5a34', { tex: 'wood', at: [0.9, 0.9, 0] });
  },
  firewood(K, r) { for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j; i++) K.add(new T.CylinderGeometry(0.2, 0.2, 2.2, 7).rotateZ(PI / 2), i % 2 ? '#8a6a44' : '#6a4a2c', { tex: 'wood', tile: 0.6, at: [0, 0.2 + j * 0.34, -1.0 + i * 0.4 + j * 0.2] }); for (const z of [-1.1, 1.3]) K.add(rbox(0.12, 1.2, 0.12, 0.02, 1), TIMBER, { at: [1.2, 0.6, z] }); },
  statue(K) {
    K.add(rbox(2.4, 1.2, 2.4, 0.1, 1), '#c6c8cc', { tex: 'stone', at: [0, 0.6, 0] });
    K.add(new T.CapsuleGeometry(0.5, 1.6, 4, 8), '#b0b2b2', { tex: 'stone', at: [0, 2.2, 0] });
    K.add(new T.SphereGeometry(0.42, 8, 6), '#bcbebe', { tex: 'stone', at: [0, 3.55, 0] });
    K.add(rbox(0.22, 1.3, 0.22, 0.04, 1), '#a0a2a2', { tex: 'stone', at: [0.7, 2.3, 0.2], rot: [0.4, 0, -0.3] });
  },
};
