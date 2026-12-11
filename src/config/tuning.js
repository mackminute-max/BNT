// Dev Tools tuning registry (pending item 46, Mack 2026-12-05).
// Every tunable number in the game registers here with its default, a range and a label, so the
// Options > Dev Tools pages can list it, change it and export it. A tune is a flat map of
// id -> number. It is read once, when a page or race loads, from globalThis.__BNT_TUNE__, which the
// game's HTML fills from browser storage before any game code runs (the race viewer reloads every
// race, the career worker gets a copy when it starts). This file stays storage-free like the rest
// of the engine folders.
//
// Changing a value never edits the defaults in the code: the Dev Tools save the tune and it is
// applied to a fresh copy of each table as the code loads. Without a saved tune nothing changes.
export const TUNE_KEY = 'bnt-tuning';
export const TUNE_SCHEMA = 1;

// The pages, in menu order. race: values that change race conditions (any of them set makes the
// difficulty read "Custom"). applies: when a change takes effect.
export const TUNE_PAGES = Object.freeze([
  {id: 'audio', name: 'Audio', race: false, applies: 'race', blurb: 'In-race sound effects: master level and each sound’s volume, pitch, pitch variation and minimum gap.'},
  {id: 'turnout', name: 'Turnouts', race: true, applies: 'race', blurb: 'How ratings become speed, acceleration and grip, and extra modifiers for your turnout and for the rivals.'},
  {id: 'racing', name: 'Racing', race: true, applies: 'race', blurb: 'Rival difficulty and driving, speed, whip and stamina, Endurance, Nerve and Wear, weather, track surfaces and Strategies.'},
  {id: 'combat', name: 'Combat', race: true, applies: 'race', blurb: 'Rams, weapons, lances, beast bites and kicks, and race supplies.'},
  {id: 'abilities', name: 'Abilities and Boons', race: true, applies: 'race', blurb: 'Active Ability lengths and effects, Boon (Endowment) strengths, limits and style bonuses.'},
  {id: 'economy', name: 'Economy', race: false, applies: 'reload', blurb: 'Prices, wages, exchange rates and rewards. New prices and rewards only: Gold already earned or spent stays as it is.'},
  {id: 'progression', name: 'Progression', race: false, applies: 'reload', blurb: 'Renown Levels: the Overall Renown each level needs, the level each system opens at, and Mastery Points from levels, the 9-race Series win and Goals. Focus for the next balance pass: Mastery Point pace (Renown per level after Level 10).'},
  {id: 'den', name: 'Gambling Den', race: false, applies: 'reload', blurb: 'Bookmaker margins, odds limits, stake caps, and the simulation that runs the Den’s spectator races.'},
  {id: 'other', name: 'Other', race: true, applies: 'race', blurb: 'Jousts, Arena Death Matches and the race radio.'},
]);
export const TUNE_PAGE = Object.freeze(Object.fromEntries(TUNE_PAGES.map((p) => [p.id, p])));

const REG = new Map();      // id -> entry
const GROUPS = new Map();   // page.group -> {page, group, title, ids}
const bad = (k) => !k || k === '__proto__' || k === 'prototype' || k === 'constructor';

// The saved tune this load uses: {id: number}
export function activeTune() {
  const t = globalThis.__BNT_TUNE__;
  const v = t && typeof t === 'object' ? (t.values && typeof t.values === 'object' ? t.values : t) : null;
  return v && !Array.isArray(v) ? v : {};
}
const read = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
function write(obj, path, value) {
  const keys = path.split('.');
  if (keys.some(bad)) return;
  let o = obj;
  for (const k of keys.slice(0, -1)) { if (!o || typeof o[k] !== 'object') return; o = o[k]; }
  const last = keys.at(-1);
  if (o && typeof o[last] === 'number') o[last] = value;
}
const pow10 = (x) => Math.pow(10, Math.floor(Math.log10(x)));
// a default range when none is given: 0 to three times the default (mirrored for negatives)
export function autoRange(def) {
  if (!def) return [0, 1, 0.01];
  const a = Math.abs(def), hi = Math.ceil((a * 3) / pow10(a)) * pow10(a);
  const step = Number.isInteger(def) && a >= 2 ? Math.max(1, pow10(hi) / 100) : pow10(hi) / 100;
  return def < 0 ? [-hi, 0, step] : [0, hi, step];
}
// Spec: [path, label, min?, max?, step?, unit?]. Applies the tune to target (in place) and returns it.
// Register tables before anything copies them, and freeze them afterwards if they should be frozen.
export function tuneGroup(page, group, title, target, specs) {
  if (!TUNE_PAGE[page]) throw Error('Unknown tuning page ' + page);
  const key = page + '.' + group, tune = activeTune(), g = GROUPS.get(key) ?? {page, group, title, ids: []};
  GROUPS.set(key, g);
  for (const s of specs) {
    const [path, label, min, max, step, unit] = Array.isArray(s) ? s : [s.path, s.label, s.min, s.max, s.step, s.unit];
    const def = read(target, path);
    if (typeof def !== 'number' || !Number.isFinite(def)) throw Error('Not a tunable number: ' + key + '.' + path);
    const [a0, b0, s0] = autoRange(def);
    const lo = Math.min(min ?? a0, def), hi = Math.max(max ?? b0, def), id = key + '.' + path; // a range always holds the default
    const entry = {id, page, group, title, path, label, def, min: lo, max: hi, step: step ?? (s0 || 0.01), unit: unit ?? '', integer: Number.isInteger(def) && Number.isInteger(step ?? s0)};
    if (!REG.has(id)) g.ids.push(id);
    REG.set(id, entry);
    const v = Number(tune[id]);
    if (Object.hasOwn(tune, id) && Number.isFinite(v)) write(target, path, clampEntry(entry, v));
  }
  return target;
}
// One number on its own (a module-level constant): returns the tuned value.
export function tuneValue(page, group, title, path, def, label, min, max, step, unit) {
  return tuneGroup(page, group, title, {[path]: def}, [[path, label, min, max, step, unit]])[path];
}
export const clampEntry = (e, v) => Math.min(e.max, Math.max(e.min, e.integer ? Math.round(v) : v));
export const tuneEntries = () => [...REG.values()];
export const tuneEntry = (id) => REG.get(id);
export const tuneGroups = (page) => [...GROUPS.values()].filter((g) => !page || g.page === page);

// Base values that depend on a setting (the rival difficulty knobs start at the current level):
// a resolver can replace an entry's default when the Dev Tools draw it.
const BASES = new Map();
export function tuneBase(prefix, resolve) { BASES.set(prefix, resolve); }
export function defaultOf(entry, ctx = {}) {
  for (const [prefix, resolve] of BASES) if (entry.id.startsWith(prefix)) { const v = resolve(entry, ctx); if (Number.isFinite(v)) return v; }
  return entry.def;
}

// The changed values of a tune (against the defaults), dropping unknown ids and bad numbers.
export function cleanTune(values, ctx = {}) {
  const out = {};
  for (const [id, v] of Object.entries(values || {})) {
    const e = REG.get(id), n = Number(v);
    if (!e || !Number.isFinite(n)) continue;
    const c = clampEntry(e, n);
    if (Math.abs(c - defaultOf(e, ctx)) > 1e-9) out[id] = c;
  }
  return out;
}
// Custom difficulty: any changed value on a page that changes race conditions.
export function tuneIsCustom(values, ctx = {}) {
  return Object.entries(values || {}).some(([id, v]) => { const e = REG.get(id); return e && TUNE_PAGE[e.page].race && Math.abs(clampEntry(e, Number(v)) - defaultOf(e, ctx)) > 1e-9; });
}
// The export file: the changed values, plus labels and defaults so a person can read it.
export function tuneDocument(values, {version = 'dev', difficulty = 'easy', ctx = {}} = {}) {
  const v = cleanTune(values, ctx);
  return {
    kind: 'BNT-tune', schema: TUNE_SCHEMA, version, difficulty, custom: tuneIsCustom(v, ctx), values: v,
    changes: Object.entries(v).map(([id, value]) => { const e = REG.get(id); return {id, page: TUNE_PAGE[e.page].name, group: e.title, label: e.label, default: defaultOf(e, ctx), value}; }),
  };
}
export function parseTune(text) {
  let doc;
  try { doc = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw Error('That file is not a tune (it is not JSON).'); }
  if (!doc || doc.kind !== 'BNT-tune' || doc.schema !== TUNE_SCHEMA || !doc.values || typeof doc.values !== 'object') throw Error('That file is not a Blood and Thunder tune.');
  const known = Object.keys(doc.values).filter((id) => REG.has(id));
  return {values: Object.fromEntries(known.map((id) => [id, Number(doc.values[id])]).filter(([, n]) => Number.isFinite(n))), skipped: Object.keys(doc.values).length - known.length};
}
