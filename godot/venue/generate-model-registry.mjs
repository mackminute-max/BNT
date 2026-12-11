import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const directory = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, directory), 'utf8');
const output = (path, contents) => writeFileSync(new URL(path, directory), contents);

function csv(path) {
  const [header, ...rows] = read(path).trim().split(/\r?\n/).filter(Boolean).map(line =>
    [...line.matchAll(/(?:^|,)(?:"((?:""|[^"])*)"|([^,]*))/g)].map(match =>
      match[1]?.replaceAll('""', '"') ?? match[2]));
  return rows.map(row => Object.fromEntries(header.map((key, i) => [key, row[i]])));
}

// These inventory IDs describe families or differ from the source kind.
const aliases = {
  ts_barrier: ['fenceRun', 'rail', 'railZ', 'wallZ'],
  ts_paddock: ['paddock'],
  ts_banner_pole: ['banner'],
  cb_flags_sun: ['sunflag'],
  ts_bridge_stone: ['gv_bridge', 'ih_viaduct', 'vm_aqueduct'],
  vg_bushes: ['bush', 'hedge', 'flowers', 'mushrooms', 'heather'],
  vg_grass: ['tuft', 'dunegrass', 'heather', 'flowers'],
  vg_vine: ['vine'],
  vg_crops: ['field'],
  vg_cavfungi: ['cvmush', 'cv_mushrooms'],
  vg_snow_cover: ['drift'],
  rk_rocks: ['rocks', 'rock', 'boulder'],
  rk_icerock: ['icerock'],
  rk_cliff: ['vm_cliff'],
  rk_stalag: ['crystal', 'cv_crystals', 'ih_pillar'],
  rk_ore: ['ore'],
  rk_standing: ['standing', 'gv_menhir', 'cairn', 'kt_stones'],
  cv_crystals: ['cvcrystals'],
  sd_statue: ['rearing'],
  tm_water: ['icelake'],
  pr_obelisk: ['obeliskSmall'],
  pr_stump: ['logs', 'firewood'],
  pr_cart: ['orecart'],
  pr_anvil: ['gear'],
  pr_hay: ['ramhay'],
  pr_amphora: ['pot', 'urn'],
  pr_boneshrine: ['tusk', 'bonefire'],
};
const fitting = {
  vm_cliff: { scale: 0.55 },
  icelake: { scale: 0.65 },
  railZ: { yaw: 90 },
  wallZ: { yaw: 90 },
};
const assetDir = 'assets/venue-glb/';
const exportsByKind = new Map(csv(assetDir + 'index.csv').map(row => [row.kind, row]));
const registry = {};
for (const { id, code_reference } of csv('data/inventory/venue-asset-inventory-assets.csv')) {
  const reference = /^(?:ARCH|PROPS)\.(\w+)$/.exec(code_reference)?.[1];
  const candidates = new Set([id, reference, id.replace(/^vg_(?=tree_)/, ''), ...(aliases[id] ?? [])]);
  if (id === 'ts_vergepost') candidates.add(code_reference);
  const models = [...candidates].filter(kind => exportsByKind.has(kind)).map(kind => {
    const row = exportsByKind.get(kind);
    return {
      scene: 'res://' + assetDir + row.file,
      settings: row.nation_setting === '(unreferenced)' ? [] : row.nation_setting.split(' '),
      ...fitting[kind],
    };
  });
  if (models.length) registry[id] = models;
}
output('venue/exported-models.json', JSON.stringify(registry, null, 2) + '\n');

// Godot creates the sidecars during the first import. Update only the setting we own.
const hook = 'import_script/path="res://venue/import_venue_model.gd"';
for (const { file } of exportsByKind.values()) {
  const sidecar = assetDir + file + '.import';
  if (!existsSync(new URL(assetDir + file, directory))) throw new Error('Missing export ' + file);
  if (!existsSync(new URL(sidecar, directory))) throw new Error('Run Godot --headless --import first');
  const previous = read(sidecar);
  if (!/^import_script\/path=/m.test(previous)) throw new Error('Missing import setting in ' + sidecar);
  const updated = previous.replace(/^import_script\/path="[^"]*"/m, hook);
  if (previous !== updated) output(sidecar, updated);
}
