// Venue settings: every nation has a wilderness course, a rural one (farmland: fields,
// farmsteads, barns and hay; Mack 2026-12-02) and an urban one, dressed from
// the Vaern Eight Nations canon. A setting picks the land (biome), the trees, the
// buildings that line the track in town, the landmarks set further back and the small
// props. Three settings are special: Ironhold's urban course runs through a mountain
// hall over rivers of lava, Velmora's wilderness is a sea coast, and Sundaran's urban
// course runs along the docks. Buildings are painted models (vertex colour) so a whole
// street merges into a few meshes.
import * as T from 'three';
import {makeKit,lathe,blob,slab,horn,shade,mix} from './paint.js';
import {buildArchHD,buildPropHD} from './venues-hd.js';

// c* = Ironhold's caverns, p* = Sundaran prestige races; every other nation maps them to its own base sets
export const SETTING_IDS = ['wild', 'rural', 'urban', 'cwild', 'crural', 'curban', 'pwild', 'prural', 'purban'];
export const SETTING_LABELS = { wild: 'Wilderness', rural: 'Rural', urban: 'Urban', cwild: 'Caverns: wilderness', crural: 'Caverns: rural', curban: 'Caverns: urban', pwild: 'Prestige: wilderness', prural: 'Prestige: rural', purban: 'Prestige: urban' };

// biome: land and sky (see BIOMES in tracks.js); trees and how dense; street: buildings
// along the track (urban); marks: landmarks further out; props: small things by the track
export const SETTINGS = {
  classic: {
    wild: { label: 'Imperial Circus', biome: 'plains', trees: 'cypress', treeK: 1, marks: ['temple', 'arch'] },
    rural: { label: 'Imperial farmland', biome: 'plains', trees: 'cypress', treeK: 0.5, marks: ['temple', 'windmill'], props: ['hay', 'cart', 'trough'], farm: { home: 'sd_villa', barn: 'barn', crops: ['#d2b45a', '#7a9a3a', '#a8743a'] } },
    urban: { label: 'Imperial Circus', biome: 'plains', trees: 'cypress', treeK: 0.5, marks: ['temple', 'arch'], street: ['sd_villa', 'sd_colonnade'] },
  },
  N1: {
    wild: { label: 'Northreach highlands', biome: 'highland', trees: 'pine', treeK: 1.4, marks: ['nr_tower', 'standing', 'nr_hall', 'rocks'], props: ['rock', 'heather', 'stump', 'logs'] },
    rural: { label: 'Northreach crofts', biome: 'highland', trees: 'pine', treeK: 0.6, marks: ['standing', 'nr_tower', 'nr_hall'], props: ['hay', 'stump', 'cart', 'logs', 'fenceRun'], farm: { home: 'nr_cottage', barn: 'barn', crops: ['#8a9a50', '#b8a860', '#6a7a3a'] } },
    urban: { label: 'Northreach hold-town', biome: 'highland', trees: 'pine', treeK: 0.5, paved: '#7a7466', street: ['nr_cottage', 'nr_cottage', 'nr_hall', 'nr_store', 'nr_stall', 'nr_gate'], marks: ['nr_tower', 'nr_keep'], props: ['barrel', 'crates', 'cart', 'logs', 'banner'] },
  },
  N2: {
    wild: { label: 'Frosthall wilds', biome: 'frost', trees: 'snowpine', treeK: 1.3, marks: ['cairn', 'icelake', 'fh_tower', 'rocks'], props: ['drift', 'rock', 'icerock', 'firewood'] },
    rural: { label: 'Frosthall farmsteads', biome: 'frost', trees: 'snowpine', treeK: 0.5, marks: ['cairn', 'fh_tower', 'fh_cottage'], props: ['drift', 'hay', 'barrel', 'sled', 'firewood'], farm: { home: 'fh_cottage', barn: 'barn', crops: ['#d8dcd8', '#b8bca8', '#c8ccc0'] } },
    urban: { label: 'Frosthall city', biome: 'frost', trees: 'snowpine', treeK: 0.4, paved: '#a8acb0', street: ['fh_house', 'fh_house', 'fh_wall', 'fh_hall', 'fh_stall', 'fh_rotunda'], marks: ['fh_keep', 'fh_tower', 'fh_rotunda'], props: ['drift', 'barrel', 'banner', 'statue', 'sled'] },
  },
  N3: {
    wild: { label: 'Greenvale woods', biome: 'meadow', trees: 'oak', treeK: 1.6, marks: ['gv_elfhall', 'gv_menhir', 'gv_bridge', 'windmill'], props: ['flowers', 'bush', 'hedge', 'mushrooms'] },
    rural: { label: 'Greenvale farms', biome: 'meadow', trees: 'oak', treeK: 0.7, marks: ['windmill', 'haybales', 'gv_bridge'], props: ['hay', 'flowers', 'trough', 'cart', 'well'], farm: { home: 'gv_cottage', barn: 'barn', crops: ['#c8b040', '#6a9a3a', '#e0c860', '#8aa848'] } },
    urban: { label: 'Greenvale market town', biome: 'meadow', trees: 'oak', treeK: 0.5, paved: '#8a8270', street: ['gv_house', 'gv_house', 'gv_inn', 'gv_cottage', 'gv_stall'], marks: ['windmill', 'gv_bridge', 'gv_elfhall'], props: ['flowers', 'well', 'cart', 'barrel'] },
  },
  N4: {
    wild: { label: 'Ironhold peaks', biome: 'mountain', trees: 'pine', treeK: 0.8, marks: ['ih_gate', 'ih_foundry', 'ih_statue', 'ih_viaduct', 'rocks'], props: ['boulder', 'rock', 'ore', 'orecart'] },
    rural: { label: 'Ironhold terraces', biome: 'mountain', trees: 'pine', treeK: 0.5, marks: ['ih_foundry', 'ih_mine', 'ih_quarry', 'rocks'], props: ['boulder', 'orecart', 'hay', 'anvil', 'gear'], farm: { home: 'ih_house', barn: 'barn', crops: ['#7a8a4a', '#9a9a5a'] } },
    urban: { label: 'Ironhold forge-city', biome: 'mountain', trees: 'pine', treeK: 0.2, paved: '#8a867e', street: ['ih_house', 'ih_foundry', 'ih_house', 'ih_mine', 'ih_house', 'ih_gate'], marks: ['ih_statue', 'ih_viaduct', 'ih_quarry'], props: ['anvil', 'orecart', 'barrel', 'gear', 'banner'] },
    // the caverns: a full second set under the mountain (setting ids cwild, crural, curban)
    cwild: { label: 'Ironhold lava caverns', biome: 'cavern', trees: null, treeK: 0, marks: ['cv_town', 'cv_bridge', 'ih_lava', 'cv_crystals'], props: ['ore', 'crystal', 'boulder', 'cvmush'], cavern: true },
    crural: { label: 'Ironhold cavern farms', biome: 'cavern', trees: null, treeK: 0, marks: ['cv_town', 'cv_bridge', 'cv_lodge'], props: ['ramhay', 'cvmush', 'cvcrystals', 'hay'], farm: { home: 'cv_lodge', barn: 'barn', crops: ['#3a4a6a', '#4a3a6a', '#2a5a5a'] }, cavern: true },
    curban: { label: 'Ironhold deep hall', biome: 'cavern', trees: null, treeK: 0, street: ['cv_lodge', 'ih_pillar', 'cv_town', 'ih_lava', 'cv_market', 'ih_house'], marks: ['ih_statue', 'ih_gate', 'cv_bridge'], props: ['boulder', 'ore', 'crystal', 'orecart', 'anvil'], cavern: true },
  },
  N5: {
    wild: { label: 'Sundaran coast', biome: 'coast', trees: 'olive', treeK: 1.2, marks: ['sd_villa', 'lighthouse', 'sd_temple', 'sd_arch'], props: ['dunegrass', 'rock', 'amphora', 'planter'] },
    rural: { label: 'Sundaran groves', biome: 'coast', trees: 'olive', treeK: 1.4, marks: ['sd_villa', 'sd_temple', 'sd_vineyard'], props: ['amphora', 'cart', 'trough', 'planter', 'vine'], farm: { home: 'sd_villa', barn: 'barn', crops: ['#5a7a3a', '#a89a50', '#6a8a40'] } },
    urban: { label: 'Sundaran docks', biome: 'coast', trees: 'palm', treeK: 0.3, paved: '#b8ab92', seaNear: true, street: ['sd_warehouse', 'sd_crane', 'sd_colonnade', 'sd_warehouse', 'sd_stall', 'sd_villa'], marks: ['sd_ship', 'sd_ship', 'lighthouse', 'sd_pier'], props: ['crates', 'barrel', 'amphora', 'nets', 'planter'] },
    // prestige races: the racing palace and its grandstands (setting ids pwild, prural, purban)
    pwild: { label: 'Sundaran cliff circuit', biome: 'coast', trees: 'olive', treeK: 1.0, marks: ['sp_castle', 'lighthouse', 'sd_arch', 'sp_gate'], props: ['sunflag', 'sunflag', 'rock', 'dunegrass', 'planter'] },
    prural: { label: 'Sundaran vineyard circuit', biome: 'coast', trees: 'olive', treeK: 1.0, marks: ['sp_stand', 'sp_castle', 'sd_vineyard'], props: ['sunflag', 'rail', 'planter', 'amphora', 'hay'], farm: { home: 'sd_villa', barn: 'sp_stand', crops: ['#5a7a3a', '#a89a50', '#6a8a40'] } },
    purban: { label: 'Sundaran racing palace', biome: 'coast', trees: 'palm', treeK: 0.3, paved: '#e0d4ba', seaNear: true, street: ['sp_grand', 'sd_colonnade', 'sp_gate', 'sd_stall', 'sd_villa'], marks: ['sp_castle', 'lighthouse', 'sp_stand', 'sd_ship'], props: ['sunflag', 'rearing', 'planter', 'amphora', 'banner'] },
  },
  N6: {
    wild: { label: 'Karthen steppe', biome: 'steppe', trees: 'shrub', treeK: 1, marks: ['kt_yurt', 'kt_stones', 'kt_wagon', 'kt_totem', 'kt_tower'], props: ['tuft', 'rock', 'skull', 'tusk', 'bonefire'] },
    rural: { label: 'Karthen pastures', biome: 'steppe', trees: 'shrub', treeK: 0.6, marks: ['kt_yurt', 'kt_stones', 'kt_tower'], props: ['tuft', 'hay', 'cart', 'tusk', 'bonefire'], farm: { home: 'kt_yurt', barn: 'kt_pen', crops: ['#a8a060', '#8a9a50'] } },
    urban: { label: 'Karthen great camp', biome: 'steppe', trees: 'shrub', treeK: 0.3, paved: '#9a8460', street: ['kt_yurt', 'kt_yurt', 'kt_wagon', 'kt_hall', 'kt_totem', 'kt_tower', 'kt_roast'], marks: ['kt_hall', 'kt_totem', 'kt_tower'], props: ['tuft', 'barrel', 'banner', 'bonefire', 'tusk'] },
  },
  N7: {
    wild: { label: 'Velmora coast', biome: 'coast', biomeOver: { ground: '#a8a070', sea: '#2a5a7e' }, trees: 'cypress', treeK: 0.8, seaNear: true, marks: ['vm_cliff', 'vm_dragon', 'lighthouse', 'vm_watch'], props: ['dunegrass', 'rock', 'rock', 'urn'] },
    rural: { label: 'Velmora estates', biome: 'plains', trees: 'cypress', treeK: 0.6, marks: ['vm_aqueduct', 'vm_dragon', 'vm_watch'], props: ['urn', 'hay', 'trough', 'vine', 'obeliskSmall'], farm: { home: 'vm_villa', barn: 'barn', crops: ['#c8b45a', '#6a8a3a', '#b89a4a'] } },
    urban: { label: 'Velmora forum city', biome: 'plains', trees: 'cypress', treeK: 0.4, paved: '#c8bc9e', street: ['vm_block', 'vm_colonnade', 'vm_block', 'vm_obelisk', 'vm_stall', 'vm_gate'], marks: ['vm_ziggurat', 'vm_dragon', 'vm_forum', 'vm_aqueduct'], props: ['urn', 'banner', 'obeliskSmall', 'planter'] },
  },
  N8: {
    wild: { label: 'Zarashi dunes', biome: 'desert', trees: 'palm', treeK: 0.5, marks: ['zs_oasis', 'tent', 'dune', 'zs_ruin'], props: ['rock', 'dunegrass', 'skull', 'pot'] },
    rural: { label: 'Zarashi oasis farms', biome: 'desert', trees: 'palm', treeK: 0.9, marks: ['zs_oasis', 'zs_ruin', 'zs_pergola'], props: ['urn', 'rug', 'trough', 'pot', 'vine'], farm: { home: 'zs_house', barn: 'zs_dome', crops: ['#7a9a3a', '#5a8a30', '#9aa848'] } },
    urban: { label: 'Zarashi city', biome: 'desert', trees: 'palm', treeK: 0.4, paved: '#cdb08a', street: ['zs_house', 'zs_dome', 'zs_house', 'zs_tower', 'zs_stall', 'zs_pergola'], marks: ['zs_palace', 'zs_court', 'zs_tower', 'zs_dome'], props: ['urn', 'amphora', 'rug', 'pot'] },
  },
};
export function settingFor(venue, setting) {
  const v = SETTINGS[venue] || SETTINGS.classic;
  return v[setting] || v[String(setting || '').replace(/^[cp]/, '')] || v.wild;
}

// ---------------------------------------------------------------- shapes
// a gable roof: ridge along x, width w (x), depth d (z), height h, base at y = 0
const gable = (w, d, h) => new T.CylinderGeometry(1, 1, w, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, h / 1.5, d / Math.sqrt(3)).translate(0, h / 3, 0);
const pyramid = (r, h, n = 4) => new T.ConeGeometry(r, h, n).rotateY(Math.PI / n).translate(0, h / 2, 0);
const boxAt = (w, h, d) => new T.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const cyl = (r0, r1, h, n = 8) => new T.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0);
const tris = (pts) => { const g = new T.BufferGeometry().setFromPoints(pts); g.computeVertexNormals(); return g; };
const dome = (r, n = 10) => new T.SphereGeometry(r, n, 6, 0, Math.PI * 2, 0, Math.PI / 2);
// timber framing painted onto a wall: dark beams on a grid with diagonals
const framing = (beam, cell = 2.2) => (c, x, y, z) => {
  const u = (x + z) / cell, v = y / cell, fu = u - Math.floor(u), fv = v - Math.floor(v);
  if (fu < 0.1 || fv < 0.08 || Math.abs(fu - fv) < 0.06) c.set(beam);
};
const planks = (k = 0.85) => (c, x, y, z) => { if (Math.floor((x + z) * 2.2) % 2) c.multiplyScalar(k); };
const courses = (k = 0.86) => (c, x, y, z) => { const r = Math.floor(y * 1.4); if ((Math.floor((x + z) * 0.9 + r * 0.5)) % 2 === 0) c.multiplyScalar(k); };

// ---------------------------------------------------------------- buildings
// Each builder fills a kit around the origin, front facing +z, base at y = 0. Sizes are
// in metres-ish (a driver is about 2). V is the venue (banners, stone), r is random.
export const ARCH = {
  // Northreach: timber over stone footings, steep roofs
  nr_cottage(K, V, r) {
    const w = 8 + r() * 4, d = 7, h = 4;
    K.add(boxAt(w, 1.2, d), '#8a8478', { facet: 0.2, paint: courses() });
    K.add(boxAt(w - 0.4, h, d - 0.4).translate(0, 1.2, 0), '#7a5232', { paint: planks() });
    K.add(gable(w + 1.2, d + 1.4, 5.5).translate(0, h + 1.2, 0), '#4a3a30', { facet: 0.05, jit: 0.08 });
    K.add(boxAt(1.4, 2.2, 0.2).translate(-w * 0.2, 1.2, d / 2), '#3a2414');
    K.add(boxAt(1, 3.5, 1).translate(w * 0.3, h + 3, -1), '#6a6458', { paint: courses() });
  },
  nr_hall(K, V, r) {
    const w = 18, d = 9, h = 5;
    K.add(boxAt(w, 1.4, d), '#8a8478', { paint: courses() });
    K.add(boxAt(w - 0.4, h, d - 0.4).translate(0, 1.4, 0), '#6a4428', { paint: planks() });
    K.add(gable(w + 2, d + 2, 8).translate(0, h + 1.4, 0), '#3e3028', { jit: 0.08 });
    for (const sx of [-1, 1]) K.add(horn([[sx * (w / 2 + 1), h + 1.4, 0], [sx * (w / 2 + 1.4), h + 7, 0], [sx * (w / 2 + 0.6), h + 10, 0]], 0.3, 0.1, 4), '#5a3a20');
    K.add(boxAt(3, 3.4, 0.3).translate(0, 1.4, d / 2), '#3a2414');
    K.add(slab(2.6, 0.1, 2.6, 0.1, 3).translate(0, h + 1.4, d / 2 + 0.3), V.banners[0]);
  },
  nr_store(K, V, r) { K.add(boxAt(6, 4, 6), '#7a5232', { paint: planks() }); K.add(gable(7, 7.2, 3.6).translate(0, 4, 0), '#4a3a30'); K.add(boxAt(2.5, 2.5, 0.2).translate(0, 0, 3), '#3a2414'); },
  nr_tower(K, V, r) {
    for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) K.add(boxAt(0.6, 14, 0.6).translate(x, 0, z), '#5a3a20');
    for (const y of [4, 9]) { K.add(boxAt(4.6, 0.3, 0.3).translate(0, y, 2), '#5a3a20'); K.add(boxAt(4.6, 0.3, 0.3).translate(0, y, -2), '#5a3a20'); }
    K.add(boxAt(6, 2, 6).translate(0, 14, 0), '#7a5232', { paint: planks() });
    K.add(pyramid(4.6, 5).translate(0, 16, 0), '#3e3028');
    K.add(slab(0.1, 1.8, 0.1, 1.8, 3).translate(3.1, 13, 0), V.banners[0]);
  },
  nr_keep(K, V, r) {
    K.add(boxAt(14, 16, 14), '#8a8478', { paint: courses(), facet: 0.04 });
    for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) { const a = i * Math.PI / 2; K.add(boxAt(1.6, 1.6, 1.2).translate(j * 2.8, 16, 7).applyMatrix4(new T.Matrix4().makeRotationY(a)), '#7a746a'); }
    K.add(pyramid(9, 9).translate(0, 16, 0), '#3e3028');
    K.add(slab(0.1, 3, 0.1, 3, 6).translate(0, 8, 7.1), V.banners[0]);
  },
  standing(K, V, r) {
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, h = 4 + r() * 3; K.add(slab(1.6, 1, 1.2, 0.8, h).rotateY(a), '#7a7a72', { at: [Math.cos(a) * 9, 0, Math.sin(a) * 9], facet: 0.25, jit: 0.1 }); }
    K.add(slab(6, 1.2, 6, 1.2, 1.2), '#6a6a62', { at: [0, 6, 0], facet: 0.2 }); K.add(slab(1.4, 1, 1.4, 1, 6), '#7a7a72', { at: [-2.4, 0, 0], facet: 0.2 }); K.add(slab(1.4, 1, 1.4, 1, 6), '#7a7a72', { at: [2.4, 0, 0], facet: 0.2 });
  },
  // Frosthall: unified dressed stone, slate, heraldry
  fh_house(K, V, r) {
    const w = 9 + r() * 3, h = 6 + r() * 3;
    K.add(boxAt(w, h, 8), '#b8bcc0', { paint: courses(0.92) });
    K.add(gable(w + 0.8, 8.8, 4.5).translate(0, h, 0), '#3e4a5a', { jit: 0.06 });
    K.add(gable(w + 0.9, 3, 0.6).translate(0, h + 3.6, 0), '#f2f4f6');
    for (const x of [-w / 4, w / 4]) K.add(boxAt(1.2, 1.8, 0.2).translate(x, h * 0.55, 4), '#2a3444');
    K.add(boxAt(1.6, 2.6, 0.2).translate(0, 0, 4), '#3a2a20');
    K.add(slab(1.8, 0.08, 1.6, 0.08, 2.6).translate(w / 2 - 1.2, h - 3, 4.1), V.banners[0]);
  },
  fh_hall(K, V, r) {
    K.add(boxAt(20, 10, 10), '#c2c6ca', { paint: courses(0.92) });
    K.add(gable(21, 11, 6).translate(0, 10, 0), '#3e4a5a');
    for (let i = -3; i <= 3; i++) K.add(boxAt(1, 4, 0.2).translate(i * 2.6, 3, 5), '#2a3444');
    for (const x of [-7.5, 7.5]) K.add(slab(2.4, 0.1, 2.2, 0.1, 5).translate(x, 4, 5.1), V.banners[0], { under: V.banners[3] || V.banners[1], underY: 4.6 });
  },
  fh_wall(K, V, r) {
    K.add(boxAt(22, 7, 3), '#b0b4b8', { paint: courses(0.9) });
    for (let i = -5; i <= 5; i++) K.add(boxAt(1.2, 1.4, 3).translate(i * 2, 7, 0), '#a8acb0');
    K.add(cyl(3.4, 3.4, 11, 10).translate(-11, 0, 0), '#b8bcc0', { paint: courses(0.9) });
    K.add(new T.ConeGeometry(4, 5, 10).translate(-11, 13.5, 0), '#3e4a5a');
  },
  fh_tower(K, V, r) { K.add(cyl(4, 3.4, 20, 10), '#b8bcc0', { paint: courses(0.9) }); K.add(new T.ConeGeometry(4.4, 7, 10).translate(0, 23.5, 0), '#3e4a5a'); K.add(slab(0.1, 2.6, 0.1, 2.6, 4).translate(0, 26, 1.3), V.banners[0]); },
  fh_keep(K, V, r) {
    K.add(boxAt(22, 18, 16), '#c2c6ca', { paint: courses(0.9) });
    for (const [x, z] of [[-11, -8], [11, -8], [-11, 8], [11, 8]]) { K.add(cyl(3.2, 3, 26, 10).translate(x, 0, z), '#b8bcc0', { paint: courses(0.9) }); K.add(new T.ConeGeometry(3.8, 8, 10).translate(x, 30, z), '#3e4a5a'); }
    K.add(gable(22, 17, 8).translate(0, 18, 0), '#3e4a5a');
    for (const x of [-5, 0, 5]) K.add(slab(3, 0.1, 2.6, 0.1, 9).translate(x, 6, 8.1), V.banners[x === 0 ? 3 : 0] || V.banners[0]);
  },
  cairn(K, V, r) { for (let i = 0; i < 6; i++) K.add(blob(1.6 - i * 0.2, 0.6, 1.4 - i * 0.18, 0), '#8a949c', { at: [r() * 0.3, 0.5 + i * 0.95, r() * 0.3], rot: [0, r() * 3, 0], facet: 0.3 }); },
  icelake(K, V, r) { K.add(new T.CylinderGeometry(20, 20, 0.2, 16).scale(1.6, 1, 1), '#bcd8e6', { at: [0, 0.15, 0], grad: 0, paint: (c, x, y, z) => { if (Math.abs(Math.sin(x * 0.3 + z * 0.2)) < 0.05) c.set('#f2f8fa'); } }); for (let i = 0; i < 6; i++) { const a = i; K.add(blob(2.4, 0.8, 2, 0), '#f2f4f6', { at: [Math.cos(a) * 30, 0.2, Math.sin(a) * 19], facet: 0.3 }); } },
  // Greenvale: colourful timber framing, thatch, river bridges
  gv_house(K, V, r) {
    const w = 8 + r() * 3, h = 5 + r() * 2.5, wall = ['#efe2c0', '#f2d890', '#e8b8a8', '#c8dce8', '#e6efd2'][Math.floor(r() * 5)];
    K.add(boxAt(w, 1, 7), '#8a7a62');
    K.add(boxAt(w, h, 7).translate(0, 1, 0), wall, { paint: framing('#4a3020') });
    K.add(gable(w + 1.4, 8.4, 4.5).translate(0, h + 1, 0), '#c8a858', { facet: 0.12, jit: 0.12 });
    K.add(boxAt(1.4, 2.2, 0.2).translate(-w * 0.2, 1, 3.5), V.banners[0]);
    for (const x of [w * 0.15, w * 0.35]) K.add(boxAt(1, 1.2, 0.2).translate(x, h * 0.6, 3.5), '#3a4a5a');
    K.add(boxAt(w * 0.5, 0.4, 0.6).translate(w * 0.25, h * 0.45, 3.7), mix(V.banners[2] || '#b8562e', '#ffffff', 0.1));
  },
  gv_inn(K, V, r) {
    K.add(boxAt(14, 1, 9), '#8a7a62');
    K.add(boxAt(14, 4, 9).translate(0, 1, 0), '#efe2c0', { paint: framing('#4a3020') });
    K.add(boxAt(15, 4, 10).translate(0, 5, 0), '#f2d890', { paint: framing('#4a3020') });
    K.add(gable(16, 11.4, 6).translate(0, 9, 0), '#c8a858', { facet: 0.12, jit: 0.12 });
    K.add(boxAt(0.3, 0.3, 2).translate(5, 6, 5.5), '#3a2414'); K.add(boxAt(1.6, 1.2, 0.1).translate(5, 4.6, 6.4), V.banners[0]);
  },
  gv_cottage(K, V, r) { K.add(boxAt(7, 4, 6), '#efe2c0', { paint: framing('#4a3020') }); K.add(gable(8, 7.2, 3.8).translate(0, 4, 0), '#c8a858', { facet: 0.14, jit: 0.12 }); K.add(boxAt(1.2, 2.2, 0.2).translate(0, 0, 3), '#5a3a1e'); },
  gv_bridge(K, V, r) {
    K.add(new T.BoxGeometry(60, 0.2, 9), '#3e7aa0', { at: [0, 0.1, 0], grad: 0, paint: (c, x, y, z) => { if (Math.abs(Math.sin(x * 0.4 + z)) < 0.08) c.set('#a8d0e0'); } });
    const arc = new T.TorusGeometry(6, 1.2, 4, 12, Math.PI).scale(1.4, 0.7, 1).rotateY(Math.PI / 2);
    K.add(arc, '#9a9080', { facet: 0.2, jit: 0.1 });
    K.add(new T.BoxGeometry(4, 0.6, 18), '#a8a090', { at: [0, 4.4, 0] });
    for (const sx of [-1, 1]) K.add(new T.BoxGeometry(0.5, 1, 18), '#8a8070', { at: [sx * 2, 5.1, 0] });
  },
  // Ironhold: monumental carved stone, foundries, tunnels; the deep hall has lava
  ih_gate(K, V, r) {
    K.add(slab(34, 14, 26, 10, 30), '#5a5650', { facet: 0.15, jit: 0.1 });
    K.add(boxAt(10, 14, 1).translate(0, 0, 7.2), '#141210');
    for (const sx of [-1, 1]) {
      K.add(boxAt(3, 18, 3).translate(sx * 7, 0, 7.6), '#6f6a64', { paint: courses(0.9) });
      K.add(blob(2.2, 2.6, 2, 1), '#6f6a64', { at: [sx * 7, 20.5, 7.6], facet: 0.2 });
    }
    K.add(boxAt(17, 3, 3).translate(0, 18, 7.6), '#6f6a64'); K.add(boxAt(8, 1.4, 0.2).translate(0, 18.8, 9.2), '#d8b865');
  },
  ih_foundry(K, V, r) {
    K.add(boxAt(16, 8, 12), '#5e5a54', { paint: courses() });
    K.add(gable(17, 13, 4).translate(0, 8, 0), '#3a3634');
    for (const x of [-4, 4]) K.add(cyl(1.6, 1.2, 18).translate(x, 0, -3), '#3a3a3a');
    K.add(boxAt(4, 3.4, 0.3).translate(0, 0, 6), '#ff8a2a', { grad: 0 });
  },
  ih_statue(K, V, r) {
    K.add(boxAt(8, 3, 8), '#5e5a54', { paint: courses() });
    K.add(slab(5, 3.4, 6, 4, 9).translate(0, 3, 0), '#7a7268', { facet: 0.08 }); // robe
    K.add(blob(2, 2.2, 2, 1), '#7a7268', { at: [0, 13.2, 0.2] });
    K.add(slab(3.4, 1.8, 1.8, 1, 5).rotateX(Math.PI).translate(0, 13, 1.2), '#6a6258', { facet: 0.2 }); // beard
    K.add(boxAt(4.2, 1.2, 4).translate(0, 14.2, 0), '#d8b865');
    K.add(boxAt(0.6, 14, 0.6).translate(3.4, 3, 1.6), '#4a4440'); K.add(slab(3, 0.4, 3, 0.4, 2.6).translate(3.4, 14, 1.6), '#9a9ea4');
  },
  ih_house(K, V, r) {
    const h = 8 + r() * 8;
    K.add(slab(10, 9, 8, 7, h), '#6f6a64', { paint: courses(0.88), facet: 0.04 });
    K.add(boxAt(2, 3.2, 0.3).translate(0, 0, 4.5), '#1a1210');
    for (const y of [h * 0.5, h * 0.8]) K.add(boxAt(1.4, 1.2, 0.3).translate(-2.4, y - 1, 4), '#ffb040', { grad: 0 });
    K.add(boxAt(8, 0.8, 0.4).translate(0, h * 0.35, 4.4), '#d8b865');
  },
  ih_pillar(K, V, r) {
    K.add(boxAt(9, 2.4, 9), '#4e4a46');
    K.add(lathe([[4, 0], [3.4, 6], [3.4, 120], [5, 140], [9, 170]], 8).translate(0, 2.4, 0), '#5e5a54', { paint: (c, x, y) => { if (y % 18 < 1.6) c.set('#d8b865'); else if (y % 18 < 3) c.multiplyScalar(0.75); } });
  },
  ih_lava(K, V, r) {
    const n = 14, pts = [];
    K.add(new T.CylinderGeometry(9, 9, 0.3, n).scale(1.6, 1, 0.8), '#ff7a1a', { at: [0, 0.18, 0], grad: 0, jit: 0, paint: (c, x, y, z) => { if (Math.abs(Math.sin(x * 0.5) * Math.cos(z * 0.6)) > 0.6) c.set('#ffd040'); } });
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; K.add(blob(2.4 + r() * 1.6, 1.2 + r(), 2.2, 0), '#2e2a28', { at: [Math.cos(a) * 14.6, 0.4, Math.sin(a) * 7.4], rot: [0, r() * 3, 0], facet: 0.3 }); }
  },
  // Sundaran: whitewash, colonnades, harbours, ships
  sd_villa(K, V, r) {
    const w = 9 + r() * 4, h = 5 + r() * 3;
    K.add(boxAt(w, h, 8), '#f2ece0', { grad: 0.12 });
    K.add(slab(w + 0.8, 8.8, w * 0.6, 3, 2.4).translate(0, h, 0), '#c2643a', { jit: 0.08 });
    K.add(boxAt(1.4, 2.4, 0.2).translate(0, 0, 4), '#1d5e78');
    for (const x of [-w / 3, w / 3]) K.add(boxAt(1.2, 1.4, 0.2).translate(x, h * 0.55, 4), '#1d5e78');
    K.add(boxAt(w * 0.6, 0.3, 1.4).translate(w * 0.15, h * 0.62, 4.6), '#f2ece0');
  },
  sd_colonnade(K, V, r) {
    K.add(boxAt(22, 1, 7), '#e6dcc4');
    for (let i = 0; i < 8; i++) K.add(cyl(0.6, 0.5, 7, 8).translate(-9.6 + i * 2.75, 1, 2.4), '#f2ece0');
    K.add(boxAt(22, 6.5, 0.8).translate(0, 1, -3), '#efe6d2');
    K.add(boxAt(23, 1.2, 7.4).translate(0, 8, 0), '#e6dcc4'); K.add(boxAt(23, 0.4, 0.3).translate(0, 8.3, 3.8), V.banners[0]);
    K.add(slab(23, 7.4, 22, 1, 1.8).translate(0, 9.2, 0), '#c2643a');
  },
  sd_temple(K, V, r) {
    K.add(boxAt(22, 2, 14), '#e6dcc4');
    for (let i = 0; i < 6; i++) for (const z of [-5.5, 5.5]) K.add(cyl(0.8, 0.7, 9, 8).translate(-8.75 + i * 3.5, 2, z), '#f2ece0');
    K.add(boxAt(22, 1.4, 14).translate(0, 11, 0), '#e6dcc4'); K.add(gable(22, 14.6, 4).translate(0, 12.4, 0).rotateY(Math.PI / 2).rotateY(-Math.PI / 2), '#c2643a');
  },
  sd_warehouse(K, V, r) {
    const w = 18 + r() * 6;
    K.add(boxAt(w, 8, 10), '#d8c8a8', { paint: courses(0.93) });
    K.add(gable(w + 1, 11, 3.6).translate(0, 8, 0), '#b8582e', { jit: 0.08 });
    for (const x of [-w / 4, w / 4]) K.add(boxAt(4, 5, 0.3).translate(x, 0, 5), '#5a3a20', { paint: planks() });
    K.add(boxAt(w * 0.8, 1.2, 0.2).translate(0, 6.2, 5.1), V.banners[0]);
    for (let i = 0; i < 4; i++) K.add(boxAt(1.4, 1.4, 1.4).translate(-w / 2 + 2 + i * 1.6, 0, 7), '#8a5a2a', { paint: planks() });
  },
  sd_crane(K, V, r) {
    K.add(boxAt(5, 1, 5), '#6a4a2a');
    K.add(boxAt(1, 14, 1).translate(0, 1, 0), '#7a5232');
    K.add(boxAt(1, 1, 12).translate(0, 14, 3), '#7a5232');
    K.add(horn([[0, 14, 8.6], [0, 9, 8.6], [0, 5, 8.6]], 0.08, 0.08, 3), '#2a2018');
    K.add(boxAt(2, 1.6, 2).translate(0, 3.4, 8.6), '#8a5a2a', { paint: planks() });
  },
  sd_pier(K, V, r) {
    K.add(boxAt(8, 0.5, 46).translate(0, 1.2, 0), '#8a6a42', { paint: planks(0.88) });
    for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) K.add(cyl(0.35, 0.35, 3).translate(sx * 3.6, -1.4, -21 + i * 5.2), '#5a3a20');
  },
  sd_ship(K, V, r) {
    const L = 26;
    K.add(lathe([[0.001, -L / 2], [2.2, -L / 2 + 2], [4.2, -L / 4], [4.6, 0], [4.2, L / 4], [2.4, L / 2 - 2], [0.001, L / 2]], 10).rotateX(Math.PI / 2).scale(1, 0.75, 1).translate(0, 2.4, 0), '#6a4a2a', { paint: (c, x, y) => { if (y > 3.6) c.set(V.banners[0]); if (y > 4.4) c.set('#4a3020'); } });
    K.add(boxAt(7.6, 0.4, L * 0.7).translate(0, 4.6, 0), '#9a7a52', { paint: planks() });
    for (const [z, h] of [[-4, 20], [6, 16]]) {
      K.add(cyl(0.35, 0.25, h).translate(0, 4.6, z), '#5a3a20');
      K.add(new T.BoxGeometry(0.2, h * 0.5, 10).translate(0, 4.6 + h * 0.6, z).rotateY(Math.PI / 2).translate(0, 0, 0), '#f2ece0', { paint: (c, x, y) => { if (Math.floor(y / 2.4) % 2) c.set(V.banners[0]); } });
    }
  },
  // Karthen: tents, wagons, painted halls and symbols
  kt_yurt(K, V, r) {
    const rr = 5 + r() * 2;
    K.add(cyl(rr, rr, 3.6, 12), '#e6d6b2', { paint: (c, x, y) => { if (y > 1.4 && y < 2.2) c.set(V.banners[0]); if (Math.abs(y - 1.8) < 0.15) c.set(V.banners[1]); } });
    K.add(new T.ConeGeometry(rr * 1.08, 3.4, 12).translate(0, 5.3, 0), V.banners[0], { paint: (c, x, y, z) => { if (Math.sin(Math.atan2(x, z) * 6) > 0.6) c.set(V.banners[1]); } });
    K.add(boxAt(1.6, 2.4, 0.3).translate(0, 0, rr), '#8a3b1e');
  },
  kt_wagon(K, V, r) {
    K.add(boxAt(3.4, 1.4, 7).translate(0, 1.2, 0), '#6a4426', { paint: planks() });
    K.add(new T.CylinderGeometry(1.9, 1.9, 6.6, 10, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 2.6, 0), '#e6d6b2', { paint: (c, x, y, z) => { if (Math.abs(Math.sin(z * 1.2)) < 0.25) c.set(V.banners[0]); } });
    for (const sx of [-1, 1]) for (const z of [-2.4, 2.4]) K.add(new T.TorusGeometry(1, 0.15, 4, 10).rotateY(Math.PI / 2).translate(sx * 1.9, 1, z), '#3a2414');
  },
  kt_hall(K, V, r) {
    K.add(boxAt(24, 5, 10), '#6a4426', { paint: (c, x, y, z) => { planks()(c, x, y, z); const u = ((x % 4) + 4) % 4; if (y > 1.8 && y < 3.6 && Math.abs(u - 2) < 0.9 && Math.abs(y - 2.7) < 0.9 - Math.abs(u - 2) * 0.5) c.set(V.banners[1]); } });
    K.add(gable(25, 12, 7).translate(0, 5, 0), '#8a7a4a', { facet: 0.12, jit: 0.12 });
    for (const sx of [-1, 1]) K.add(horn([[sx * 12.5, 5, 0], [sx * 13, 11, 0], [sx * 12, 14, 0]], 0.35, 0.1, 4), '#5a3a20');
    K.add(boxAt(3, 3.6, 0.3).translate(0, 0, 5), '#2a1a10');
  },
  kt_totem(K, V, r) {
    K.add(cyl(0.6, 0.5, 11), '#6a4426', { paint: (c, x, y) => { const b = Math.floor(y / 1.6) % 3; if (b === 1) c.set(V.banners[0]); else if (b === 2) c.set(V.banners[1]); } });
    for (const sx of [-1, 1]) K.add(horn([[0, 10, 0], [sx * 1.2, 10.8, 0], [sx * 1.6, 12.2, 0]], 0.2, 0.05, 4), '#efe6d2');
    K.add(slab(0.1, 2.4, 0.1, 1.6, 4).translate(0.6, 5, 0.8), V.banners[0]);
  },
  kt_stones(K, V, r) { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; K.add(slab(1.6, 0.8, 1.1, 0.6, 5 + r() * 2), '#9a8a6a', { at: [Math.cos(a) * 6, 0, Math.sin(a) * 6], rot: [0, a, 0], facet: 0.2, paint: (c, x, y) => { if (y > 2 && y < 3) c.set(V.banners[0]); } }); } },
  // Velmora: monumental geometry, bronze, dragons, forums
  vm_block(K, V, r) {
    const w = 12 + r() * 4, h = 9 + r() * 5;
    K.add(boxAt(w, h, 10), '#d6c8a6', { paint: courses(0.94) });
    K.add(boxAt(w + 1, 1.2, 11).translate(0, h, 0), '#b8a888');
    K.add(boxAt(w + 1, 0.5, 11).translate(0, h * 0.5, 0), '#c99751');
    for (let i = -2; i <= 2; i++) K.add(boxAt(1, h * 0.35, 0.2).translate(i * w / 6, h * 0.58, 5), '#493e5d');
    K.add(boxAt(2.6, 3.6, 0.3).translate(0, 0, 5), '#3a2e44');
  },
  vm_colonnade(K, V, r) {
    K.add(boxAt(24, 1.6, 8), '#c8bc9e');
    for (let i = 0; i < 7; i++) K.add(boxAt(1.4, 9, 1.4).translate(-10.2 + i * 3.4, 1.6, 2.6), '#e2d6b6');
    K.add(boxAt(25, 2, 8.4).translate(0, 10.6, 0), '#d6c8a6'); K.add(boxAt(25, 0.6, 0.4).translate(0, 11.4, 4.3), '#c99751');
    K.add(boxAt(24, 9, 0.8).translate(0, 1.6, -3.4), '#b8a888');
  },
  vm_obelisk(K, V, r) { K.add(boxAt(5, 2.4, 5), '#b8a888'); K.add(slab(2.4, 2.4, 1.2, 1.2, 20).translate(0, 2.4, 0), '#d6c8a6'); K.add(pyramid(1, 2.4).translate(0, 22.4, 0), '#c99751'); },
  vm_dragon(K, V, r) {
    const B = '#a8743a';
    K.add(boxAt(10, 4, 14), '#b8a888', { paint: courses(0.92) });
    K.add(blob(2.4, 2.2, 4.2, 1), B, { at: [0, 7.4, 0], facet: 0.08 });
    K.add(horn([[0, 8, 3], [0, 11, 4.6], [0, 13.6, 4.4]], 1.2, 0.8, 6), B, {});
    K.add(slab(1.8, 2.4, 1, 1.2, 3.4).rotateX(1.8), B, { at: [0, 14, 4.2] });
    K.add(horn([[0, 7, -3.6], [1.6, 5.6, -6], [3.2, 4.6, -5.8], [4.4, 4.8, -3.6]], 1.1, 0.2, 6), B, {});
    for (const sx of [-1, 1]) {
      K.add(horn([[sx * 1.6, 8.6, 0.6], [sx * 5, 12.4, -1], [sx * 7.4, 14.6, -2.6]], 0.35, 0.15, 4), B, {});
      K.add(tris([new T.Vector3(sx * 1.6, 8.6, 0.6), new T.Vector3(sx * 7.4, 14.6, -2.6), new T.Vector3(sx * 6, 8.6, -4), new T.Vector3(sx * 1.6, 8.6, 0.6), new T.Vector3(sx * 6, 8.6, -4), new T.Vector3(sx * 7.4, 14.6, -2.6)]), mix(B, '#3a6a5a', 0.35), {});
      for (const z of [-2.4, 2.4]) K.add(slab(0.9, 0.9, 0.7, 0.7, 3.2).rotateX(Math.PI), B, { at: [sx * 1.6, 7.2, z] });
      K.add(horn([[sx * 0.6, 15, 3.6], [sx * 1.1, 16.6, 2.6], [sx * 1.2, 17.2, 1.8]], 0.25, 0.05, 4), '#d8b058', {});
    }
  },
  vm_ziggurat(K, V, r) { for (let i = 0; i < 5; i++) K.add(boxAt(34 - i * 6, 6, 34 - i * 6).translate(0, i * 6, 0), i % 2 ? '#d6c8a6' : '#c8bc9e', { paint: courses(0.94) }); K.add(boxAt(4, 4, 4).translate(0, 30, 0), '#c99751'); K.add(boxAt(6, 30, 0.3).translate(0, 0, 17.1), '#493e5d'); },
  vm_forum(K, V, r) {
    K.add(boxAt(40, 0.6, 30), '#d6c8a6', { paint: (c, x, y, z) => { if ((Math.floor(x / 4) + Math.floor(z / 4)) % 2) c.multiplyScalar(0.92); } });
    for (let i = 0; i < 10; i++) for (const z of [-13, 13]) K.add(cyl(0.7, 0.6, 9, 8).translate(-18 + i * 4, 0.6, z), '#e2d6b6');
    for (const z of [-13, 13]) K.add(boxAt(41, 1.4, 2.4).translate(0, 9.6, z), '#c99751');
    ARCH.vm_obelisk(K, V, r);
  },
  vm_cliff(K, V, r) { for (let i = 0; i < 6; i++) K.add(blob(10 + r() * 8, 14 + r() * 16, 9 + r() * 6, 0), i % 2 ? '#8a8270' : '#9a9280', { at: [(i - 2.5) * 12, 4, r() * 6], rot: [0, r() * 3, 0], facet: 0.2, under: '#5a6a5a', underY: -4 }); },
  // Zarashi: sandstone, shaded courts, slender towers, pools
  zs_house(K, V, r) {
    const w = 9 + r() * 4, h = 6 + r() * 4;
    K.add(boxAt(w, h, 9), '#d9bd8a', { grad: 0.14 });
    K.add(boxAt(w + 0.4, 0.8, 9.4).translate(0, h, 0), '#c9aa7c');
    for (let i = -2; i <= 2; i++) K.add(boxAt(0.8, 0.8, 0.8).translate(i * w / 5, h + 0.8, 4.2), '#c9aa7c');
    K.add(boxAt(1.6, 3, 0.2).translate(0, 0, 4.5), '#438f91');
    K.add(slab(w * 0.7, 0.1, w * 0.7, 1.8, 0.2).rotateX(-0.3).translate(0, 3.4, 4.6), r() < 0.5 ? '#438f91' : '#56506f', { paint: (c, x) => { if (Math.floor(x) % 2) c.set('#eee0c4'); } });
  },
  zs_dome(K, V, r) {
    K.add(boxAt(14, 8, 14), '#d9bd8a');
    K.add(cyl(5.6, 5.6, 2, 12).translate(0, 8, 0), '#eee0c4');
    K.add(dome(5.6, 12).translate(0, 10, 0), '#438f91', { paint: (c, x, y, z) => { if (Math.sin(Math.atan2(x, z) * 6) > 0.85) c.set('#b89a54'); } });
    K.add(new T.ConeGeometry(0.3, 2.4, 6).translate(0, 16.8, 0), '#b89a54');
    for (const x of [-4.4, 0, 4.4]) K.add(boxAt(2.6, 4.6, 0.3).translate(x, 0, 7), '#56506f');
  },
  zs_tower(K, V, r) {
    K.add(boxAt(5, 3, 5), '#c9aa7c');
    K.add(cyl(1.8, 1.5, 26, 10).translate(0, 3, 0), '#eee0c4', { paint: (c, x, y) => { if (y % 7 < 0.6) c.set('#438f91'); } });
    K.add(cyl(2.6, 2.6, 0.8, 10).translate(0, 22, 0), '#b89a54');
    K.add(cyl(1.4, 1.4, 3, 10).translate(0, 29, 0), '#eee0c4');
    K.add(dome(1.6, 10).scale(1, 1.4, 1).translate(0, 32, 0), '#438f91');
    K.add(new T.ConeGeometry(0.2, 2, 6).translate(0, 35.2, 0), '#b89a54');
  },
  zs_court(K, V, r) {
    K.add(boxAt(34, 0.5, 26), '#eee0c4');
    K.add(boxAt(20, 0.6, 6).translate(0, 0.2, 0), '#438f91', { grad: 0 });
    for (let i = 0; i < 9; i++) for (const z of [-11, 11]) K.add(cyl(0.5, 0.45, 6).translate(-14 + i * 3.5, 0.5, z), '#eee0c4');
    for (const z of [-11, 11]) K.add(boxAt(34, 1, 3).translate(0, 6.5, z), '#c9aa7c');
    for (const z of [-11, 11]) K.add(slab(34, 3, 34, 0.4, 0.6).translate(0, 7.5, z), '#56506f');
    ARCH.zs_tower(K, V, r);
  },
  zs_oasis(K, V, r) { K.add(new T.CylinderGeometry(12, 12, 0.3, 14).scale(1.4, 1, 1), '#438f91', { at: [0, 0.15, 0], grad: 0 }); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; K.add(blob(1.6, 0.5, 1.6, 0), '#7a8a3a', { at: [Math.cos(a) * 17, 0.2, Math.sin(a) * 12.5] }); } },
  zs_ruin(K, V, r) { for (let i = 0; i < 5; i++) K.add(cyl(0.9, 0.8, 2 + r() * 8, 8), '#d9bd8a', { at: [i * 3.6 - 7, 0, 0] }); K.add(boxAt(8, 1, 2.4).translate(-5.2, 9, 0), '#c9aa7c'); for (let i = 0; i < 4; i++) K.add(blob(1.4, 0.8, 1.2, 0), '#c9aa7c', { at: [r() * 14 - 7, 0.4, 3 + r() * 3], facet: 0.3 }); },
};

// farm buildings (Rural settings and the Practice Track)
Object.assign(ARCH, {
  barn(K, V, r) {
    const w = 16 + r() * 4, d = 11, h = 6, wall = ['#8a3a2a', '#7a5232', '#6a4428'][Math.floor(r() * 3)];
    K.add(boxAt(w, 0.8, d), '#7a7468', { paint: courses() });
    K.add(boxAt(w - 0.3, h, d - 0.3).translate(0, 0.8, 0), wall, { paint: planks(0.88) });
    K.add(gable(w + 1, d + 1.6, 5).translate(0, h + 0.8, 0), '#4a3a30', { jit: 0.06 });
    K.add(boxAt(4.4, 4.6, 0.25).translate(0, 0.8, d / 2), '#3a2414');
    for (const sx of [-1, 1]) K.add(boxAt(0.25, 4.4, 0.3).translate(sx * 1.1, 0.9, d / 2 + 0.1), '#e8dcc0');
    K.add(boxAt(1.8, 1.6, 0.25).translate(0, h + 1.6, d / 2), '#3a2414');
    K.add(slab(2, 0.08, 2, 0.08, 0.6).translate(0, h + 3.3, d / 2 + 0.2), V.banners[0]);
  },
  // a stable block: a long low row of stalls with half doors, under one roof
  stable(K, V, r) {
    const n = 6, w = n * 3.4 + 1, d = 7, h = 3.6;
    K.add(boxAt(w, h, d), '#7a5232', { paint: planks() });
    K.add(gable(w + 1, d + 3, 2.6).translate(0, h, -0.6), '#4a3a30', { jit: 0.05 });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 3.4;
      K.add(boxAt(1.8, 1.3, 0.3).translate(x, 0, d / 2), '#5a3a22', { paint: planks(0.8) });
      K.add(boxAt(1.8, 1.2, 0.1).translate(x, 1.3, d / 2 - 0.05), '#1a120c');
      K.add(boxAt(2.1, 0.2, 0.4).translate(x, 2.55, d / 2), V.banners[i % 2] || '#c9a23c');
    }
    for (let i = 0; i < 3; i++) K.add(boxAt(0.3, h, 0.3).translate(-w / 2 + 0.2 + i * w / 2 - (i === 2 ? 0.4 : 0), 0, d / 2 + 1.4), '#4a3020');
    K.add(boxAt(w, 0.2, 0.3).translate(0, h - 0.2, d / 2 + 1.4), '#4a3020');
  },
  // a planted field: rows of a crop, with a low earth border
  field(K, V, r) {
    const w = 34 + r() * 14, d = 24 + r() * 10, c = V.crop || '#c8b040', rows = Math.floor(d / 1.6);
    K.add(new T.BoxGeometry(w, 0.2, d).translate(0, 0.1, 0), '#6a5238');
    for (let i = 0; i < rows; i++) K.add(new T.BoxGeometry(w - 1.2, 0.55, 0.9).translate(0, 0.35, -d / 2 + 0.9 + i * 1.6), c, { jit: 0.04 });
  },
  paddock(K, V, r) {
    const w = 22, d = 16;
    for (let i = 0; i <= 10; i++) for (const [x, z] of [[-w / 2 + i * w / 10, -d / 2], [-w / 2 + i * w / 10, d / 2]]) K.add(boxAt(0.3, 1.6, 0.3).translate(x, 0, z), '#4a3020');
    for (let i = 1; i < 8; i++) for (const x of [-w / 2, w / 2]) K.add(boxAt(0.3, 1.6, 0.3).translate(x, 0, -d / 2 + i * d / 8), '#4a3020');
    for (const y of [0.7, 1.35]) { for (const z of [-d / 2, d / 2]) K.add(boxAt(w, 0.16, 0.12).translate(0, y, z), '#8a6038'); for (const x of [-w / 2, w / 2]) K.add(boxAt(0.12, 0.16, d).translate(x, y, 0), '#8a6038'); }
  },
});

// small painted props by the track
export const PROPS = {
  hay(K, r) { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) K.add(new T.CylinderGeometry(0.8, 0.8, 1.2, 9).rotateZ(Math.PI / 2), '#d8b85a', { at: [i * 1.4 - (n - 1) * 0.7, 0.8, r() * 0.6], jit: 0.05, paint: (c, x) => { if (Math.abs(x) > 0.55) c.multiplyScalar(0.85); } }); },
  trough(K) { K.add(boxAt(2.4, 0.7, 0.9), '#6a4a2a', { paint: planks() }); K.add(new T.BoxGeometry(2.1, 0.05, 0.6).translate(0, 0.62, 0), '#5a7a90'); },
  tack(K) { K.add(boxAt(0.2, 1.6, 0.2).translate(-1, 0, 0), '#4a3020'); K.add(boxAt(0.2, 1.6, 0.2).translate(1, 0, 0), '#4a3020'); K.add(boxAt(2.2, 0.15, 0.2).translate(0, 1.3, 0), '#4a3020'); K.add(slab(0.5, 0.3, 0.5, 0.3, 0.45).translate(-0.4, 0.9, 0), '#6a3a1c'); K.add(slab(0.5, 0.3, 0.5, 0.3, 0.45).translate(0.5, 0.9, 0), '#3a2a1a'); },
  barrel(K) { K.add(lathe([[0.45, 0], [0.55, 0.5], [0.45, 1.1], [0.001, 1.1]], 8), '#7a5232', { paint: (c, x, y) => { if (Math.abs(y - 0.25) < 0.06 || Math.abs(y - 0.85) < 0.06) c.set('#3a3632'); } }); },
  crates(K, r) { for (let i = 0; i < 3; i++) K.add(boxAt(1.1, 1.1, 1.1), '#9a6a3a', { at: [i * 1.2 - 1.2, i === 2 ? 1.1 : 0, 0], rot: [0, r() * 0.4, 0], paint: planks() }); },
  cart(K) { K.add(boxAt(2, 0.8, 3.2).translate(0, 0.8, 0), '#7a5232', { paint: planks() }); for (const sx of [-1, 1]) K.add(new T.TorusGeometry(0.6, 0.1, 4, 8).rotateY(Math.PI / 2).translate(sx * 1.1, 0.6, 0), '#3a2414'); K.add(horn([[0, 0.9, 1.6], [0, 0.6, 3.4]], 0.07, 0.07, 3), '#5a3a20'); },
  stump(K) { K.add(cyl(0.6, 0.5, 0.7, 7), '#6a4a2a', { paint: (c, x, y) => { if (y > 0.65) c.set('#c8a070'); } }); },
  ore(K, r) { for (let i = 0; i < 3; i++) K.add(blob(0.6, 0.5, 0.6, 0), '#4a4440', { at: [r() * 1.6 - 0.8, 0.2, r() * 1.6 - 0.8], facet: 0.3, paint: (c, x, y, z) => { if (Math.sin(x * 9 + z * 7) > 0.7) c.set('#d8b865'); } }); },
  crystal(K, r) { for (let i = 0; i < 4; i++) K.add(new T.ConeGeometry(0.3, 1.6 + r(), 5), '#ff9a3a', { at: [r() - 0.5, 0.6, r() - 0.5], rot: [r() * 0.6 - 0.3, 0, r() * 0.6 - 0.3], grad: 0.5 }); },
  icerock(K, r) { K.add(blob(1.2, 1.6, 1, 0), '#bcd8e6', { at: [0, 0.6, 0], facet: 0.3, grad: 0.4 }); },
  amphora(K) { K.add(lathe([[0.001, 0], [0.25, 0.1], [0.5, 0.6], [0.4, 1.1], [0.15, 1.35], [0.2, 1.5], [0.001, 1.5]], 8), '#c2643a', { paint: (c, x, y) => { if (Math.abs(y - 0.7) < 0.08) c.set('#2a1a10'); } }); },
  nets(K) { K.add(slab(2, 0.3, 1.4, 0.2, 0.4), '#8a8a6a', { facet: 0.4, jit: 0.15 }); K.add(blob(0.3, 0.3, 0.3, 0), '#e8d040', { at: [0.9, 0.3, 0.3] }); },
  skull(K) { K.add(blob(0.5, 0.4, 0.7, 0), '#efe6d2', { at: [0, 0.3, 0], facet: 0.2 }); K.add(horn([[0.3, 0.5, -0.2], [0.9, 0.8, -0.4], [1.1, 1.3, -0.2]], 0.1, 0.03, 4), '#efe6d2'); K.add(horn([[-0.3, 0.5, -0.2], [-0.9, 0.8, -0.4], [-1.1, 1.3, -0.2]], 0.1, 0.03, 4), '#efe6d2'); },
  urn(K) { K.add(lathe([[0.6, 0], [0.4, 0.4], [0.7, 0.9], [0.8, 1.4], [0.6, 1.6], [0.001, 1.6]], 8), '#a8743a', { grad: 0.4 }); },
  rug(K, r, V) { K.add(new T.BoxGeometry(2, 0.05, 3), '#56506f', { paint: (c, x, y, z) => { if (Math.abs(x) > 0.75 || Math.abs(z) > 1.25) c.set('#b89a54'); else if (Math.abs(Math.abs(x) - Math.abs(z) * 0.5) < 0.15) c.set('#438f91'); } }); },
  banner(K, r, V) { K.add(boxAt(0.25, 6, 0.25), '#3b2416'); K.add(slab(0.1, 1.4, 0.1, 1.2, 3).translate(0.2, 2.8, 0.7), V.banners[Math.floor(r() * 2)]); },
  hedge(K) { K.add(slab(1.4, 5, 1.2, 4.8, 1.6), '#3e6a2c', { facet: 0.3, jit: 0.12 }); },
};

// build a building or prop as one painted mesh
export function buildArch(kind, V, VC, rnd = Math.random, old = false) {
  const hd = old ? null : buildArchHD(kind, V, rnd); if (hd) return hd;
  const f = ARCH[kind] || null; if (!f) return null;
  const K = makeKit(); f(K, V, rnd); const g = new T.Group(); g.add(K.build(VC)); return g;
}
export function buildProp(kind, V, VC, rnd = Math.random, old = false) {
  const hd = old ? null : buildPropHD(kind, V, rnd); if (hd) return hd;
  const f = PROPS[kind] || null; if (!f) return null;
  const K = makeKit(); f(K, rnd, V); const g = new T.Group(); g.add(K.build(VC)); return g;
}
// footprint radius of each building, for spacing along the street
export const FOOT = { barn: 10, stable: 12, field: 22, paddock: 13, nr_hall: 11, fh_hall: 12, fh_wall: 14, fh_keep: 16, kt_hall: 14, sd_warehouse: 13, sd_colonnade: 12, vm_colonnade: 13, vm_forum: 22, vm_ziggurat: 20, zs_court: 18, sd_temple: 12, ih_lava: 15, ih_gate: 18, gv_inn: 9, ih_pillar: 6 , fh_house: 9, fh_cottage: 9, fh_rotunda: 14, fh_stall: 5, fh_tower: 6, gv_house: 9, gv_cottage: 9, gv_elfhall: 14, gv_menhir: 8, windmill: 7, nr_gate: 16, nr_stall: 5, nr_keep: 12, gv_stall: 5, sd_stall: 5, vm_stall: 5, kt_yurt: 8, kt_tower: 6, kt_pen: 11, kt_roast: 5, vm_block: 9, vm_gate: 16, vm_aqueduct: 11, vm_villa: 12, vm_watch: 5, zs_house: 8, zs_dome: 9, zs_palace: 20, zs_pergola: 6, zs_stall: 5, zs_tower: 5, ih_foundry: 13, ih_mine: 10, ih_quarry: 12, ih_viaduct: 10, cv_town: 14, cv_lodge: 10, cv_market: 5, cv_bridge: 10, sp_grand: 28, sp_stand: 18, sp_gate: 10, sp_castle: 20, sd_vineyard: 8, ih_house: 8 };
