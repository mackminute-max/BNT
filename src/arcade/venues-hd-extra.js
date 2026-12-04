// Shared and Northreach extras for the HD venues (Mack 2026-12-03): the nation market stalls,
// the Northreach gate and keep, a barn and stable that dress themselves in the host nation's
// roof and colours, log piles and fence runs.
import * as T from 'three';
import {rbox,spin,pipe,gableRoof,gableEnd,shadeHex,mixHex,footing,frame,windowAt,doorAt,chimney,torch,banner,PI,TIMBER,BOARD,STONE,IRON,IRON_D,
  stoneBlock,crenel,hipRoof,roundTower,archWall,stall,fence,archWindow,flag,steps} from './parts-hd.js';

// roof and wall dress for each nation's barn and stable
const DRESS = {
  N1: { kind: 'shingle', roof: '#6a5a4c', wall: '#8a5a38', frameC: '#4e3020' },
  N2: { kind: 'slate', roof: '#4c5a7a', wall: '#ebe4d2', frameC: '#3a2a22', tex: 'plaster' },
  N3: { kind: 'thatch', roof: '#c2a85a', wall: '#e8dcb8', frameC: '#5a4030', tex: 'plaster' },
  N4: { kind: 'slate', roof: '#4a4e5a', wall: '#8a8680', frameC: '#4e3020' },
  N5: { kind: 'tile', roof: '#c8683a', wall: '#f0e6d2', frameC: '#6a4a2a', tex: 'plaster' },
  N6: { kind: 'hide', roof: '#cdbb94', wall: '#6a4a2c', frameC: '#4e3020' },
  N7: { kind: 'tile', roof: '#c0643a', wall: '#d6c8a6', frameC: '#6a4a2a', tex: 'plaster' },
  N8: { kind: 'tile', roof: '#2a8a8e', wall: '#e0c9a0', frameC: '#6a4a2a', tex: 'plaster' },
  classic: { kind: 'tile', roof: '#c0643a', wall: '#d6c8a6', frameC: '#6a4a2a', tex: 'plaster' },
};
const dress = (V) => DRESS[V?.id] || DRESS.N1;

const stallOf = (cols, goods) => (K, V, r) => { stall(K, 5.4, 3.2, cols, { goods }); for (const sx of [-1, 1]) K.add(rbox(0.4, 0.4, 0.4, 0.04, 1), '#8a5a34', { tex: 'wood', at: [sx * 3.2, 0.2, 1.2] }); };
const logs = (K, r) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - j; i++) K.add(new T.CylinderGeometry(0.34, 0.34, 3.4, 8).rotateZ(PI / 2), i % 2 ? '#8a6a44' : '#6a4a2c', { tex: 'wood', tile: 0.8, at: [0, 0.34 + j * 0.58, -1.3 + i * 0.7 + j * 0.35] }); for (const sx of [-1, 1]) for (const z of [-1.7, 1.7]) K.add(rbox(0.16, 1.6, 0.16, 0.02, 1), TIMBER, { at: [sx * 1.8, 0.8, z] }); };

export const EXTRA_ARCH = {
  nr_stall: stallOf(['#8e2b22', '#e8dcc0'], ['#c0402a', '#d8b04a', '#8a6a3a']),
  fh_stall: stallOf(['#2b4f7a', '#f0ead8'], ['#c0402a', '#e0c070', '#a8442a']),
  gv_stall: stallOf(['#3f6b2a', '#efe6c8'], ['#c82a2a', '#e0c030', '#4f8a33']),
  sd_stall: stallOf(['#a8321e', '#f2ead8'], ['#e0a030', '#c0402a', '#8a3aa8']),
  vm_stall: stallOf(['#a8321e', '#d8b04a'], ['#c0402a', '#6a2a7a', '#d8b04a']),
  nr_gate(K, V, r) {
    // a fortified timber-and-stone gate: two shingled towers, a wide arch, antler banners, fire bowls
    const w = 22;
    archWall(K, w - 8, 8, 3.2, 5.4, 6.0, '#8e887c', { at: [0, 0, 0] });
    for (let i = 0; i < 6; i++) K.add(rbox(0.14, 5.6, 0.14, 0.02, 1), IRON_D, { tex: 'metal', tile: 0.5, at: [-2.2 + i * 0.88, 3.0, 1.0] });
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - 2.8);
      K.shift(x, 0, 0);
      K.add(rbox(5.6, 9, 5.6, 0.1, 1), '#8e887c', { tex: 'stone', tile: 2, at: [0, 4.5, 0] }); K.add(rbox(6.2, 0.5, 6.2, 0.08, 1), '#a09a8e', { tex: 'stone', at: [0, 9.2, 0] });
      frame(K, 5.0, 2.8, 5.0, 9.4, { t: 0.3, color: '#4e3020' }); K.shift(x, 12.2, 0); hipRoof(K, 5.4, 5.4, 3.4, { kind: 'shingle', color: '#6a5a4c', over: 0.8 }); K.shift(0, 0, 0);
      archWindow(K, x, 5, 2.82, 1, 0.7, 1.8, {}); torch(K, x + sx * 0.0, 2.6, 3.2);
    }
    crenel(K, w - 8, 3.2, 8, { color: '#8e887c' });
    for (const sx of [-1, 1]) { banner(K, sx * 6.0, 4.6, 1.8, 1.6, 3.4, '#7a1f1f', 1, { trim: '#d8b050' }); K.add(new T.ConeGeometry(0.1, 0.9, 5), '#efe6d0', { at: [sx * 6.0 - 0.3, 6.2, 1.9], rot: [0, 0, 0.5], noAo: true }); K.add(new T.ConeGeometry(0.1, 0.9, 5), '#efe6d0', { at: [sx * 6.0 + 0.3, 6.2, 1.9], rot: [0, 0, -0.5], noAo: true }); }
    K.add(rbox(7.0, 0.8, 1.0, 0.08, 1), '#5a3a22', { tex: 'wood', at: [0, 6.3, 1.0] });
  },
  nr_keep(K, V, r) {
    // a stone keep with a timbered hall storey, four corner turrets under shingle caps and a banner
    stoneBlock(K, 14, 8, 11, 0, { color: '#8e887c', corners: true });
    footing(K, 13.8, 10.8, 0.8);
    frame(K, 13.4, 4.2, 10.4, 8, { t: 0.4, color: '#4e3020' });
    archWall(K, 4.4, 5.0, 0.6, 3.0, 4.4, '#7a746a', { at: [0, 0, 5.55] });
    for (const x of [-4.6, 4.6]) windowAt(K, x, 4.4, 5.55, 1, { w: 0.9, h: 1.1 });
    for (const x of [-4, 0, 4]) windowAt(K, x, 10.2, 5.1, 1, { w: 1.0, h: 1.2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.shift(sx * 7, 0, sz * 5.5); roundTower(K, 1.9, 13, 0, { color: '#948e82', roofTex: 'shingle', roofColor: '#6a5a4c', roofH: 4 }); K.shift(0, 0, 0); }
    K.shift(0, 12.2, 0); gableRoof(K, 13.4, 10.4, 5.2, { kind: 'shingle', color: '#6a5a4c', over: 0.9 }); for (const sx of [-1, 1]) gableEnd(K, 10.4, 4.7, sx * 6.7, sx, '#8a5a38'); K.shift(0, 0, 0);
    banner(K, 0, 7.0, 5.6, 2.2, 4.0, V.banners[0], 1, { trim: '#d8b050' });
    steps(K, 5, 3, 6.2);
  },
  barn(K, V, r) {
    const D = dress(V), w = 12, d = 8, h = 4.4, f = 0.6;
    footing(K, w, d, f); frame(K, w - 0.3, h, d - 0.3, f, { t: 0.3, color: D.frameC, infill: D.wall, infillTex: D.tex || 'wood' });
    for (const sx of [-1, 1]) { K.add(rbox(2.1, 3.7, 0.14, 0.03, 1), '#6a4428', { tex: 'wood', at: [sx * 1.1, f + 1.95, d / 2 - 0.1] }); K.add(rbox(0.2, 4.4, 0.08, 0.02, 1), D.frameC, { at: [sx * 1.1, f + 1.95, d / 2 - 0.02], rot: [0, 0, sx * 0.62] }); K.add(rbox(0.2, 4.4, 0.08, 0.02, 1), D.frameC, { at: [sx * 1.1, f + 1.95, d / 2 - 0.02], rot: [0, 0, -sx * 0.62] }); }
    K.add(rbox(2.0, 1.6, 0.14, 0.03, 1), '#5a3a22', { tex: 'wood', at: [0, f + h - 0.4, d / 2 - 0.1] });
    K.shift(0, f + h, 0); gableRoof(K, w - 0.3, d - 0.3, 3.8, { kind: D.kind === 'hide' ? 'thatch' : D.kind, color: D.roof, over: 1.0 }); for (const sx of [-1, 1]) gableEnd(K, d - 0.2, 3.3, sx * (w / 2 - 0.15), sx, D.wall, D.tex || 'wood'); K.shift(0, 0, 0);
    K.add(rbox(0.2, 0.2, 1.8, 0.03, 1), D.frameC, { at: [0, f + h + 3.2, d / 2 + 0.6] });
    for (let i = 0; i < 3; i++) K.add(new T.SphereGeometry(0.34, 6, 5).scale(1, 0.8, 0.8), '#c2a458', { at: [-w / 2 + 1 + i * 0.7, 0.3, d / 2 + 0.9] });
  },
  stable(K, V, r) {
    const D = dress(V), w = 16, d = 7, h = 3.4, f = 0.5;
    footing(K, w, d, f); frame(K, w - 0.3, h, d - 0.3, f, { t: 0.3, color: D.frameC, infill: D.wall, infillTex: D.tex || 'wood' });
    for (let i = 0; i < 4; i++) { const x = -5.6 + i * 3.7; K.add(rbox(1.5, 1.4, 0.14, 0.03, 1), '#6a4428', { tex: 'wood', at: [x, f + 0.7, d / 2 - 0.1] }); K.add(rbox(1.5, 1.0, 0.14, 0.03, 1), '#5a3a22', { tex: 'wood', at: [x, f + 1.9, d / 2 - 0.1] }); K.add(rbox(1.7, 0.1, 0.16, 0.02, 1), IRON_D, { at: [x, f + 1.4, d / 2 - 0.02] }); }
    K.shift(0, f + h, 0); gableRoof(K, w - 0.3, d - 0.3, 2.6, { kind: D.kind === 'hide' ? 'thatch' : D.kind, color: D.roof, over: 0.9 }); for (const sx of [-1, 1]) gableEnd(K, d - 0.2, 2.3, sx * (w / 2 - 0.15), sx, D.wall, D.tex || 'wood'); K.shift(0, 0, 0);
  },
};
EXTRA_ARCH.standing = null; // filled by the registry (the Greenvale menhir ring)

export const EXTRA_PROPS = {
  logs,
  fenceRun(K, r) { fence(K, 8); },
  rail(K, r) { fence(K, 8, { color: '#7a5a3a' }); },
};
