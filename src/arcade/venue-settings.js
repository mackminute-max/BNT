// Venue settings as data (no 3D): which land, trees, buildings and props each nation's
// wilderness, rural and urban course uses. venues.js builds the models; the race rules and
// the Godot track snapshot only need this table (weather in the caverns, snow in the north).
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
