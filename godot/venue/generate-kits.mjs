import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const write = (path, data) => writeFileSync(new URL(path, import.meta.url), JSON.stringify(data, null, 2) + '\n');

function csv(path) {
  const [header, ...rows] = read('data/inventory/' + path).trim().split(/\r?\n/).map(line =>
    [...line.matchAll(/(?:^|,)(?:"((?:""|[^"])*)"|([^,]*))/g)].map(match =>
      match[1]?.replaceAll('""', '"') ?? match[2]));
  return rows.map(row => Object.fromEntries(header.map((key, i) => [key, row[i]])));
}

const assets = Object.fromEntries(csv('venue-asset-inventory-assets.csv').map(({id, category}) => [id, category]));
const styles = csv('venue-asset-inventory-venues.csv').filter(row => /^N[1-8]-[cp]?(wild|rural|urban)$/.test(row.id));
if (styles.length !== 30) throw new Error('Expected 30 venue styles');
const source = read('tools/bnt-src/src/arcade/venues.js');
// The SETTINGS object is literal data. Read just that object, without loading Three or running the arcade.
const settings = runInNewContext('(' + source.split('export const SETTINGS = ')[1].split('\n};')[0] + '\n})');
const palettes = JSON.parse(read('data/venue-palettes.json'));
const aliases = {
  temple: 'sd_temple', arch: 'sd_arch', standing: 'rk_standing', rocks: 'rk_rocks',
  cairn: 'rk_standing', gv_menhir: 'rk_standing', icelake: 'tm_water', dune: 'rk_dune',
  rock: 'rk_rocks', boulder: 'rk_rocks', icerock: 'rk_icerock', ore: 'rk_ore',
  crystal: 'cv_crystals', cvcrystals: 'cv_crystals', cvmush: 'vg_cavfungi',
  mushrooms: 'vg_bushes', bush: 'vg_bushes', hedge: 'vg_bushes', flowers: 'vg_grass',
  heather: 'vg_bushes', drift: 'vg_snow_cover', dunegrass: 'vg_grass', tuft: 'vg_grass',
  stump: 'pr_stump', logs: 'pr_stump', firewood: 'pr_stump', fenceRun: 'ts_barrier',
  orecart: 'pr_cart', gear: 'pr_anvil', statue: 'fh_tower', ramhay: 'pr_hay',
  vine: 'vg_vine', rearing: 'sd_statue', rail: 'ts_barrier', banner: 'ts_banner_pole',
  tusk: 'pr_boneshrine', bonefire: 'pr_boneshrine', urn: 'pr_amphora',
  obeliskSmall: 'pr_obelisk', pot: 'pr_amphora',
};
const ids = names => (names ?? []).map(name => {
  const id = aliases[name] ?? (assets[name] ? name : 'pr_' + name);
  if (!assets[id]) throw new Error('Missing inventory entry for ' + name);
  return id;
});

function kit(key, nation, setting) {
  const legacy = settings[nation][setting];
  const biome = legacy.biome;
  const colors = { ...palettes.biomes[biome], ...legacy.biomeOver };
  const palette = palettes.venues[nation];
  const density = setting.endsWith('urban') ? 'urban' : setting.endsWith('rural') ? 'rural' : 'wild';
  const cavern = Boolean(legacy.cavern);
  const prestige = setting.startsWith('p');
  const grove = legacy.trees ? ['vg_tree_' + legacy.trees] : ['vg_cavfungi'];
  const buildings = ids(legacy.street ?? (legacy.farm ? [legacy.farm.home, legacy.farm.barn] : []));
  const landmarks = ids(legacy.marks);
  if (nation === 'N1') {
    buildings.unshift('nr_small_building');
    landmarks.unshift('nr_stilt');
    if (density === 'rural') buildings.push('stable');
  } else if (density === 'rural') {
    buildings.push('stable');
  }
  // Local substitutes where the legacy set shared a model across unrelated nations.
  const props = ids((legacy.props ?? []).filter(name => !(nation === 'N7' && name === 'urn')
    && !(nation === 'N8' && name === 'skull')));
  if (nation === 'N7') props.push('pr_obelisk');
  if (nation === 'N8') props.push('pr_lantern');
  if (cavern) landmarks.push('rk_stalag', 'ih_lava', 'cv_crystals');
  const localDirt = {
    highland: '#91714e', frost: '#9d8c7a', meadow: '#af784b', mountain: '#8c7563',
    coast: '#c1a173', steppe: '#bc925d', cavern: '#76534a', desert: '#c6a069',
  };
  const roads = Object.fromEntries(Object.entries(palettes.terrain).map(([surface, row]) => [
    surface, { id: ({stone:'tm_road_paved', sand:'tm_ground_desert'})[surface] ?? 'tm_road_' + surface,
      tint: surface === 'stone' && legacy.paved ? legacy.paved
        : surface === 'dirt' ? localDirt[biome] ?? row.road[0] : row.road[0] }
  ]));
  return {
    key, label: key === 'classic' ? 'Neutral venue' : legacy.label, nation, setting, biome, cavern, prestige, density,
    terrain: { ground: 'tm_ground_' + biome, verge: 'tm_road_edge', roads,
      ground_color: colors.ground, verge_color: colors.verge },
    lighting: { sky: 'sk_sky_' + biome, sun: cavern ? 'sk_cavern_light' : 'sk_sunmoon',
      ambient: cavern ? '#d38776' : '#c6d5ee', sky_colors: colors.sky, fog: colors.fog,
      sun_color: cavern ? '#ffb176' : '#fff0d8', sun_energy: cavern ? 0.85 : 1.08,
      ambient_energy: cavern ? 0.64 : 0.66 },
    colors: { banners: palette.banners, stone: palette.stone, awning: palette.awning,
      hills: colors.hills, foliage: colors.verge, crops: legacy.farm?.crops ?? [] },
    trackside: { barrier: 'ts_barrier', post: 'ts_vergepost', banner: 'ts_banner_pole',
      gate: nation === 'N1' ? 'nr_gate' : 'ts_gantry', stand: 'ts_stand_frame', crowd: 'cb_crowd',
      flags: prestige ? 'cb_flags_sun' : 'ts_banner_pole' },
    buildings, vegetation: ids(grove), rocks: ['rk_rocks'], props, landmarks, skyline: 'rk_hill',
    field: legacy.farm ? 'field' : '',
    tree_density: legacy.treeK,
  };
}

for (const {id, nation, base_setting} of styles) write('./kits/' + id + '.json', kit(id, nation, base_setting));
write('./kits/classic.json', kit('classic', 'classic', 'wild'));
write('./inventory.json', assets);
