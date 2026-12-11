// Chariot Fittings v1 (Stage 4a, Chariot Fittings handoff v1.1 R1, CF01 to CF12).
//
// Rules in short:
// - A stock chariot is complete and legal. Each of the 10 component slots takes one optional upgrade;
//   hardware uses 1 to 3 capacity points (Speed 4, Basic 6, Combat 8 by the chariot's model, fixed
//   from its ratings when it was acquired) and one exclusive mount group, with symmetric conflicts.
// - Fittings are owned instances (s.m6.fittings.items), on one chariot or in the store, never both.
//   Fitting and removing is free and immediate between Series; installing over an occupied slot or
//   mount group swaps atomically and the old part goes back to the store. Removing everything gives
//   the exact stock chariot.
// - Combat-only fittings (or a combat-only enhancement on any fitting) block entry to an Honors Series
//   (every race Honors; HONORS_ONLY false makes any Honors race block). Nothing is removed automatically.
// - Resolver: stock ratings once; per race parameter the equipment group sums its signed effects,
//   beneficial magnitudes scaled first by the strongest staff fitting amplifier and Master
//   Craftsmanship (+6%); then equipment and staff (another source group) multiply and the R1 cap
//   clips the beneficial total; drawbacks apply after the cap. Triggers (absorb, emergency repair)
//   take the strongest single source and are never scaled. The result is frozen into the Series with
//   the staff effects (x.m6.staff) and read by the arcade race.
// - Sale: floor(50% of the lower of the price actually paid and the base price); enhancement costs
//   are not recovered. A chariot that is destroyed loses its installed fittings; a chariot that
//   leaves the stable any other way drops them back into the store.
// - Fabrication, enhancement, removal, transfer and reforging are Specialist work (staff.js hooks
//   fabricate / enhance / unenchant and project outs fitting / enhance / transfer / reforge); the
//   rules for each live here (fittingWork, applyFittingWork, finishFittingProject).
import {FITTINGS, FITTING_IDS, LIVE_FITTINGS, ENHANCEMENTS, COMPONENT_SLOTS, MODEL_CAPACITY, CHANNELS, CHANNEL_KEYS, OFFENSIVE, mountConflict, channelOf, enhanceFits, SLOT_NAMES, MOUNT_NAMES, effectText} from './fittings-catalog.js';
import {exact} from '../legacy-state.js';
import {seedInteger, marketStream, integerDraw} from '../economy/market.js';
import {masteryEffects} from '../mastery/career.js';
import {purchaseDiscount, purchasePrice} from '../renown/effects.js';
import {marketCut} from './upgrades.js';
import {tuneGroup} from '../../config/tuning.js';
import {enchantCut} from './facilities.js';
import {staffOf, staffEffects, staffCut, fitAmps} from './staff.js';

export const FITTING_RULES = 'bnt-fittings-v1';
// Dev Tools > Economy: market stock and the sale share (provisional, for the balance audit).
export const FITTING_TUNE = tuneGroup('economy', 'fittings', 'Chariot fittings', {budget: 3, standard: 3, premiumBase: 10, premiumPerGrade: 15, salePct: 50}, [
  ['budget', 'Budget fittings per market renewal', 0, 6, 1], ['standard', 'Standard fittings per market renewal', 0, 6, 1],
  ['premiumBase', 'Chance of one Premium fitting (%)', 0, 100, 1], ['premiumPerGrade', 'Premium chance per market grade (%)', 0, 50, 1], ['salePct', 'Sale value (% of the lower of paid and base price)', 0, 50, 1],
]);
export const newFittings = () => ({version: 1, rules: FITTING_RULES, seq: 0, items: {}, market: {epoch: -1, sold: []}, log: []});
export const fittingsOf = s => s?.m6?.fittings?.version === 1 ? s.m6.fittings : null;
const between = s => { if (s.championshipFoundation.activeId) throw Error('Fittings can only be changed between Series'); };
const reg = s => s.management.registries;
const note = (f, line) => { f.log.push(String(line).slice(0, 200)); if (f.log.length > 30) f.log.splice(0, f.log.length - 30); };
const need = s => { const f = fittingsOf(s); if (!f) throw Error('Chariot fittings arrive with a new career'); return f; };

// ---- chariots -----------------------------------------------------------------------------------
// The model as the game draws it (portraits buildVariant), read from the ratings the chariot came
// with, so training it later never changes its hardware capacity.
export function chariotModel(c) {
  const a = c?.economics?.baseAttributes ?? c?.attributes ?? {}, n = k => Number(a[k]) || 0;
  const d = n('rollingEfficiency') + n('maneuverability') - n('protection') - n('durability');
  return d >= 6 ? 'speed' : d <= -6 ? 'combat' : 'basic';
}
export const hardwareCapacity = c => MODEL_CAPACITY[chariotModel(c)];
const chariotOf = (s, id) => { const c = reg(s).chariots?.[id]; if (!c) throw Error('Choose one of your chariots'); if (c.status === 'Destroyed') throw Error('That chariot is destroyed'); return c; };
export const itemsOn = (s, chariotId) => Object.entries(fittingsOf(s)?.items ?? {}).filter(([, it]) => it.chariot === chariotId).map(([id]) => id).sort();
const defOf = it => FITTINGS[it.def];
// Staff projects reserve the fittings they work on (enhance, reforge, and both ends of a transfer).
export function reservedBy(s, itemId) {
  const st = staffOf(s); if (!st) return null;
  for (const [id, p] of Object.entries(st.people)) if (p.project && ['enhance', 'transfer', 'reforge'].includes(p.project.out) && (p.project.target === itemId || (p.project.out === 'transfer' && p.project.option === itemId))) return id;
  return null;
}
const illegal = it => defOf(it).combatOnly || !!(it.enh && ENHANCEMENTS[it.enh].combatOnly);
// What a chariot carries: component slots, hardware, capacity, and the combat-only parts.
export function chariotFit(s, chariotId) {
  const f = fittingsOf(s), c = reg(s).chariots?.[chariotId];
  if (!f || !c) return null;
  const ids = itemsOn(s, chariotId), components = Object.fromEntries(COMPONENT_SLOTS.map(k => [k, null])), hardware = [];
  for (const id of ids) { const it = f.items[id], d = defOf(it); if (d.kind === 'component') components[d.slot] = id; else hardware.push(id); }
  const used = hardware.reduce((n, id) => n + defOf(f.items[id]).capacity, 0);
  return {chariotId, model: chariotModel(c), capacity: hardwareCapacity(c), used, free: hardwareCapacity(c) - used, components, hardware, combatOnly: ids.filter(id => illegal(f.items[id]))};
}

// ---- installing ------------------------------------------------------------------------------------------
// Why this fitting cannot go on this chariot ('' when it can), and what it would replace.
export function installCheck(s, itemId, chariotId) {
  const f = fittingsOf(s), it = f?.items[itemId], no = block => ({block, replaces: []});
  if (!f) return no('Chariot fittings arrive with a new career');
  if (s.championshipFoundation.activeId) return no('Fittings can only be changed between Series');
  if (!it) return no('Choose one of your fittings');
  let c; try { c = chariotOf(s, chariotId); } catch (e) { return no(e.message); }
  if (it.chariot === chariotId) return no('Already fitted to this chariot');
  if (reservedBy(s, itemId)) return no('A Specialist is working on this fitting');
  const d = defOf(it), on = itemsOn(s, chariotId).filter(id => id !== itemId).map(id => [id, f.items[id], defOf(f.items[id])]);
  const replaces = on.filter(([, , o]) => o.kind === d.kind && o.slot === d.slot).map(([id]) => id);
  if (replaces.some(id => reservedBy(s, id))) return no('A Specialist is working on the part it would replace');
  if (d.kind === 'hardware') {
    const clash = on.find(([, , o]) => o.kind === 'hardware' && mountConflict(o.slot, d.slot));
    if (clash) return no(`Conflicts with ${clash[2].name} (${MOUNT_NAMES[clash[2].slot]})`);
    const used = on.filter(([id, , o]) => o.kind === 'hardware' && !replaces.includes(id)).reduce((n, [, , o]) => n + o.capacity, 0);
    if (used + d.capacity > hardwareCapacity(c)) return no(`Needs ${d.capacity} hardware capacity: ${hardwareCapacity(c) - used} of ${hardwareCapacity(c)} free`);
  }
  return {block: '', replaces, from: it.chariot};
}
// m6.fittingInstall: fit one owned fitting (moving it from another chariot if needed).
export function fittingInstall(s, {itemId, chariotId}) {
  between(s);
  const f = need(s), q = installCheck(s, itemId, chariotId);
  if (q.block) throw Error(q.block);
  for (const id of q.replaces) f.items[id].chariot = null;
  f.items[itemId].chariot = chariotId;
  note(f, `${defOf(f.items[itemId]).name} fitted to ${reg(s).chariots[chariotId].name}.`);
  return {itemId, chariotId, replaced: q.replaces};
}
// m6.fittingRemove: back to the store; the stock component takes its place.
export function fittingRemove(s, {itemId}) {
  between(s);
  const f = need(s), it = f.items[itemId];
  if (!it) throw Error('Choose one of your fittings');
  if (!it.chariot) throw Error('That fitting is already in the store');
  if (reservedBy(s, itemId)) throw Error('A Specialist is working on this fitting');
  it.chariot = null;
  return {itemId};
}
// m6.fittingStock: remove every fitting from one chariot (exact return to stock).
export function fittingStock(s, {chariotId}) {
  between(s);
  const f = need(s); chariotOf(s, chariotId);
  const ids = itemsOn(s, chariotId);
  if (ids.some(id => reservedBy(s, id))) throw Error('A Specialist is working on one of its fittings');
  for (const id of ids) f.items[id].chariot = null;
  return {chariotId, removed: ids};
}

// ---- buying and selling ----------------------------------------------------------------------------------------
// This renewal's stock, generated from the career and market epoch (same offers until the next renewal).
function stockFor(s, epoch) {
  const next = marketStream(seedInteger(`BNT|fittings-v1|${s.career.id}|${epoch}`)), draw = n => integerDraw(next, 0, n - 1);
  const pick = (tier, n, out) => { const pool = LIVE_FITTINGS.filter(id => FITTINGS[id].tier === tier); for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(draw(pool.length), 1)[0]); };
  const out = [], T = FITTING_TUNE, grade = s.m6.market?.gradeIndex ?? 0;
  pick('Budget', T.budget, out); pick('Standard', T.standard, out);
  if (draw(100) < Math.min(90, T.premiumBase + T.premiumPerGrade * grade)) pick('Premium', 1, out);
  return out.map((def, i) => ({id: `fit-offer-${epoch}-${i}`, def}));
}
// The price the stable pays: Market Connections, factions (combat / noncombat equipment), Mastery and
// the strongest staff discount (Chariot Engineer contacts, Logistics), capped at 40%, rounded up once.
export function buyPrice(s, defId) {
  const d = FITTINGS[defId];
  return purchasePrice(d.price, purchaseDiscount(s, {category: 'equipment', template: {combat: d.combatOnly ? 1 : 0}}, {tree: marketCut(s), staff: staffCut(s, ['fitting', 'market'])}));
}
export function fittingOffers(s) {
  const f = fittingsOf(s); if (!f) return [];
  const epoch = s.m6.market.epoch, sold = f.market.epoch === epoch ? f.market.sold : [];
  return stockFor(s, epoch).map(o => ({...o, name: FITTINGS[o.def].name, base: FITTINGS[o.def].price, price: buyPrice(s, o.def), sold: sold.includes(o.id)}));
}
// m6.fittingBuy: one offer from this renewal's stock, into the store.
export function fittingBuy(s, {offerId}) {
  between(s);
  const f = need(s), o = fittingOffers(s).find(x => x.id === offerId);
  if (!o) throw Error('That fitting is no longer on offer');
  if (o.sold) throw Error('Already sold');
  if (s.career.treasury < o.price) throw Error(`${o.name} costs ${o.price} Gold`);
  if (f.market.epoch !== s.m6.market.epoch) f.market = {epoch: s.m6.market.epoch, sold: []};
  s.career.treasury -= o.price;
  f.market.sold.push(offerId);
  const itemId = addItem(f, o.def, o.price, 'market');
  note(f, `Bought ${o.name} for ${o.price} Gold.`);
  return {offerId, itemId, cost: o.price};
}
// Trackside Events (item effect): a fitting given, not bought (paid 0, so it sells for nothing).
export function grantFitting(s, defId, src = 'event') { return addItem(need(s), defId, 0, src); }
function addItem(f, def, paid, src) { const id = 'fit-' + (++f.seq); f.items[id] = {def, chariot: null, enh: null, paid, src}; return id; }
export const saleValue = (s, itemId) => { const it = fittingsOf(s)?.items[itemId]; return it ? Math.floor(FITTING_TUNE.salePct / 100 * Math.min(it.paid, defOf(it).price)) : 0; };
// Why a fitting cannot be sold ('' when it can).
export function saleBlock(s, itemId) {
  const it = fittingsOf(s)?.items[itemId];
  if (!it) return 'Choose one of your fittings';
  if (s.championshipFoundation.activeId) return 'Sell between Series';
  if (it.chariot) return 'Remove it from the chariot first';
  if (reservedBy(s, itemId)) return 'A Specialist is working on this fitting';
  return '';
}
// m6.fittingSell
export function fittingSell(s, {itemId}) {
  between(s);
  const f = need(s), why = saleBlock(s, itemId);
  if (why) throw Error(why);
  const value = saleValue(s, itemId), name = defOf(f.items[itemId]).name;
  delete f.items[itemId];
  s.career.treasury += value;
  note(f, `Sold ${name} for ${value} Gold.`);
  return {itemId, value};
}

// ---- Specialist work (called from staff.js) --------------------------------------------------------------------
const ceil = (base, cuts) => Math.max(1, Math.ceil(cuts.reduce((p, c) => p * (1 - c / 100), base) - 1e-9));
export const fabricatePrice = (s, defId) => ceil(FITTINGS[defId].productionGold, [staffCut(s, ['fabricate'])]);
// Enchantments: staff (Reagent Conservation) and the Chamber improvements are separate groups and multiply.
export const enhancePrice = (s, enhId, advanced = false) => { const e = ENHANCEMENTS[enhId]; return e.kind === 'enchantment' ? ceil(e.price, [staffCut(s, ['enchant']), enchantCut(s, advanced)]) : e.price; };
const freeItem = (s, f, itemId) => { const it = f.items[itemId]; if (!it) throw Error('Choose one of your fittings'); if (reservedBy(s, itemId)) throw Error('A Specialist is already working on this fitting'); return it; };
// What one fitting capability would do: {gold, target, option} or throws with the reason.
// hook: fabricate / enhance / unenchant (Work Capacity) or the project outs fitting / enhance / transfer / reforge.
export function fittingWork(s, cap, targetId, option) {
  const f = need(s), kind = cap.hook === 'project' ? cap.spec.out : cap.hook, project = cap.hook === 'project';
  if (kind === 'fabricate' || kind === 'fitting') {
    const d = FITTINGS[option];
    if (!d || d.producer !== cap.id) throw Error('Choose a fitting this Specialist can make');
    if (!d.live) throw Error('That fitting is not in this build');
    if (Object.keys(f.items).length >= 99) throw Error('The store is full (99 fittings)');
    return {gold: fabricatePrice(s, option), target: null, option};
  }
  const it = freeItem(s, f, targetId), d = defOf(it);
  if (kind === 'enhance') {
    const e = ENHANCEMENTS[option];
    if (!e || e.capability !== cap.id) throw Error('Choose an enhancement this Specialist can apply');
    if (!enhanceFits(e, d)) throw Error(`${e.name} does not fit ${d.name}`);
    if (it.enh) throw Error('This fitting already has an enhancement');
    return {gold: enhancePrice(s, option, project), target: targetId, option};
  }
  if (kind === 'unenchant') {
    if (!it.enh || ENHANCEMENTS[it.enh].kind !== 'enchantment') throw Error('Choose an enchanted fitting');
    return {gold: 0, target: targetId, option: null};
  }
  if (kind === 'transfer') {
    if (!it.enh || ENHANCEMENTS[it.enh].kind !== 'enchantment') throw Error('Choose an enchanted fitting to move it from');
    const to = f.items[option];
    if (!to || option === targetId) throw Error('Choose another fitting to move it to');
    if (reservedBy(s, option)) throw Error('A Specialist is already working on that fitting');
    if (to.enh) throw Error('That fitting already has an enhancement');
    if (!enhanceFits(ENHANCEMENTS[it.enh], defOf(to))) throw Error(`${ENHANCEMENTS[it.enh].name} does not fit ${defOf(to).name}`);
    return {gold: ceil(cap.gold, [staffCut(s, ['enchant']), enchantCut(s, true)]), target: targetId, option};
  }
  if (kind === 'reforge') {
    const e = ENHANCEMENTS[option];
    if (!it.enh || ENHANCEMENTS[it.enh].kind !== 'enchantment') throw Error('Choose an enchanted fitting');
    if (!e || e.kind !== 'enchantment' || option === it.enh) throw Error('Choose a different enchantment');
    if (!enhanceFits(e, d)) throw Error(`${e.name} does not fit ${d.name}`);
    return {gold: enhancePrice(s, option, true), target: targetId, option};
  }
  throw Error('Not available yet');
}
// Immediate (Work Capacity) work, after staff.js has charged Gold and WC.
export function applyFittingWork(s, cap, q) {
  const f = need(s);
  if (cap.hook === 'fabricate') { const id = addItem(f, q.option, q.gold, 'made'); note(f, `Made ${FITTINGS[q.option].name}.`); return id; }
  if (cap.hook === 'enhance') { f.items[q.target].enh = q.option; note(f, `${ENHANCEMENTS[q.option].name} applied to ${defOf(f.items[q.target]).name}.`); return q.target; }
  if (cap.hook === 'unenchant') { const it = f.items[q.target]; note(f, `${ENHANCEMENTS[it.enh].name} removed from ${defOf(it).name}.`); it.enh = null; return q.target; }
  throw Error('Not a fitting service');
}
// A project starting: both fittings of a transfer stay reserved until it finishes (the enchantment
// moves once, at the end; cancelling leaves it where it was). Returns the project's {target, option}.
export const startFittingProject = (s, cap, q) => ({target: q.target, option: q.option});
// A finished project, applied once at a legal boundary. Lost items (destroyed chariot) are not replaced.
export function finishFittingProject(s, pr, paid) {
  const f = fittingsOf(s); if (!f) return;
  if (pr.out === 'fitting') { if (FITTINGS[pr.option]) addItem(f, pr.option, paid, 'made'); note(f, `Made ${FITTINGS[pr.option]?.name}.`); return; }
  const it = f.items[pr.target];
  if (!it) return;
  if (pr.out === 'transfer') {
    const to = f.items[pr.option], enh = it.enh;
    if (!to || !enh || to.enh || !enhanceFits(ENHANCEMENTS[enh], defOf(to))) return;
    to.enh = enh; it.enh = null; note(f, `${ENHANCEMENTS[enh].name} moved to ${defOf(to).name}.`); return;
  }
  if (pr.out === 'enhance') { if (it.enh || !enhanceFits(ENHANCEMENTS[pr.option], defOf(it))) return; it.enh = pr.option; }
  else if (pr.out === 'reforge') { if (!enhanceFits(ENHANCEMENTS[pr.option], defOf(it))) return; it.enh = pr.option; }
  note(f, `${ENHANCEMENTS[pr.option]?.name} on ${defOf(it).name}.`);
}

// ---- resolver -------------------------------------------------------------------------------------------------
export const loadoutOf = (s, chariotId) => itemsOn(s, chariotId).map(id => ({item: id, def: fittingsOf(s).items[id].def, enh: fittingsOf(s).items[id].enh}));
// The loadout after installing one item (for the compare view): same swap rules as the command.
export function proposedLoadout(s, chariotId, itemId) {
  const q = installCheck(s, itemId, chariotId), it = fittingsOf(s)?.items[itemId];
  if (q.block) return null;
  return [...loadoutOf(s, chariotId).filter(l => !q.replaces.includes(l.item)), {item: itemId, def: it.def, enh: it.enh}];
}
// The equipment source group: summed per channel (beneficial parts amplified), strongest trigger points.
export function equipmentEffects(s, loadout) {
  const amps = fitAmps(s), craft = 1 + (masteryEffects(s?.m6?.mastery)['race.equipment.effect.pct'] ?? 0);
  const sum = {}, pts = {}; let beast = 0;
  for (const l of loadout) {
    const rows = [...FITTINGS[l.def].effects.map(r => [r, null]), ...(l.enh ? ENHANCEMENTS[l.enh].effects.map(r => [r, ENHANCEMENTS[l.enh]]) : [])];
    for (const [row, enh] of rows) {
      const c = channelOf(row); if (!c) continue;
      if (c.points) { pts[c.channel] = Math.max(pts[c.channel] ?? 0, c.benefit); continue; }
      let b = c.benefit;
      if (b > 0) b *= (1 + Math.max(amps.all ?? 0, OFFENSIVE.includes(c.channel) ? amps.offense ?? 0 : 0, enh?.family ? amps[enh.family] ?? 0 : 0) / 100) * craft;
      if (c.channel === 'surviveBeast') beast += b; else sum[c.channel] = (sum[c.channel] ?? 0) + b;
    }
  }
  return {sum, pts, surviveBeast: Math.round(beast * 1000) / 10};
}
// Equipment and staff (each already one group) multiply, then the cap clips the beneficial total;
// an equipment drawback applies after the cap. Points: the strongest single source.
export function combineRace(equip, staffRace = {}) {
  const race = {}, capped = [];
  for (const k of CHANNEL_KEYS) {
    const ch = CHANNELS[k], st = Math.max(0, staffRace[k] ?? 0);
    let v;
    if (ch.kind === 'pts') v = Math.min(ch.cap, Math.max(equip.pts[k] ?? 0, st));
    else {
      const e = equip.sum[k] ?? 0, s0 = Math.min(ch.cap, st);
      if (e >= 0) { const raw = (1 + s0) * (1 + e) - 1; v = Math.min(ch.cap, raw); if (raw > ch.cap + 1e-9) capped.push(k); }
      else v = Math.max(-0.5, (1 + s0) * (1 + e) - 1);
    }
    if (Math.abs(v) > 1e-9) race[k] = +v.toFixed(4);
  }
  return {race, capped};
}
const combineSurvive = (a, b) => Math.min(70, Math.round(100 - (100 - a) * (100 - b) / 100));
// Resolved values for a chariot with a loadout (stock = []), with staff passives for the compare view.
export function resolveLoadout(s, loadout, staffRace = null) {
  const e = equipmentEffects(s, loadout), st = staffRace ?? staffEffects(s, {driver: null, chariot: null, beasts: []}).race;
  const {race, capped} = combineRace(e, st), lines = [];
  for (const [k, v] of Object.entries(race)) { const ch = CHANNELS[k]; lines.push(ch.kind === 'pts' ? `${ch.label}: ${v}` : `${ch.label}: ${ch.kind === 'cut' ? (v > 0 ? '-' : '+') : (v > 0 ? '+' : '-')}${Math.round(Math.abs(v) * 1000) / 10}%${capped.includes(k) ? ' (capped)' : ''}`); }
  if (e.surviveBeast) lines.push(`Beasts ${e.surviveBeast}% less likely to die in a wreck`);
  return {race, capped, surviveBeast: e.surviveBeast, lines};
}
// Stock, current and (optionally) proposed values for one chariot.
export function compareFit(s, chariotId, itemId = null) {
  const proposed = itemId ? proposedLoadout(s, chariotId, itemId) : null;
  return {stock: resolveLoadout(s, []), current: resolveLoadout(s, loadoutOf(s, chariotId)), proposed: proposed && resolveLoadout(s, proposed), block: itemId ? installCheck(s, itemId, chariotId).block : ''};
}
// Series entry: why this chariot cannot enter ('' when it can). An Honors Series (every race Honors)
// rejects combat-only parts. In a mixed Series they are allowed: ramming and weapons only work in
// Combat races, so their offensive effects are idle in the Honors races (drawbacks still apply).
export const HONORS_ONLY = true;
export function entryBlock(s, chariotId, formats) {
  const f = fittingsOf(s); if (!f || !formats.length || (HONORS_ONLY ? formats.some(x => x !== 'Pure') : !formats.includes('Pure'))) return '';
  const bad = itemsOn(s, chariotId).filter(id => illegal(f.items[id])).map(id => defOf(f.items[id]).name);
  return bad.length ? `Combat-only fittings cannot race in an Honors Series: remove ${bad.join(', ')} from the chariot first (Workshop or Barn).` : '';
}
// Called by freezeField after freezeStaff: checks legality and returns the merged frozen snapshot.
export function freezeFittings(s, x, assetIds, staffSnap) {
  const f = fittingsOf(s); if (!f) return staffSnap;
  const formats = (x.offer?.value?.schedule ?? []).map(e => e.format), why = entryBlock(s, assetIds.chariot, formats);
  if (why) throw Error(why);
  const loadout = loadoutOf(s, assetIds.chariot), e = equipmentEffects(s, loadout), base = staffSnap ?? {version: 1, race: {}, award: {reputation: 0, gold: 0}, survive: {driver: 0, beast: 0}};
  const {race} = combineRace(e, base.race);
  return {...base, race, survive: {...base.survive, beast: combineSurvive(base.survive.beast, e.surviveBeast)}, fittings: loadout.map(l => l.enh ? `${l.def}+${l.enh}` : l.def)};
}

// ---- boundaries ----------------------------------------------------------------------------------------------
// After every command: a destroyed chariot's fittings are lost; a chariot that left the stable
// (sold, released) drops them into the store.
export function fittingsAfterCommand(s) {
  const f = fittingsOf(s); if (!f) return;
  const r = reg(s);
  for (const [id, it] of Object.entries(f.items)) {
    if (!it.chariot) continue;
    const c = r.chariots[it.chariot];
    if (!c) it.chariot = null;
    else if (c.status === 'Destroyed') { note(f, `${defOf(it).name} was lost with ${c.name}.`); delete f.items[id]; }
  }
}

// ---- validation ------------------------------------------------------------------------------------------------
export function validateFittings(s) {
  const f = s.m6.fittings;
  if (f === undefined) return;
  exact(f, ['version', 'rules', 'seq', 'items', 'market', 'log'], 'fittings');
  if (f.version !== 1 || f.rules !== FITTING_RULES || !Number.isSafeInteger(f.seq) || f.seq < 0) throw Error('Unsupported fittings rules');
  if (!f.items || typeof f.items !== 'object' || Array.isArray(f.items) || Object.keys(f.items).length > 99) throw Error('Invalid fittings');
  const slots = {}, cap = {};
  for (const [id, it] of Object.entries(f.items)) {
    exact(it, ['def', 'chariot', 'enh', 'paid', 'src'], 'fitting');
    const d = FITTINGS[it.def];
    if (!/^fit-\d+$/.test(id) || Number(id.slice(4)) > f.seq || !d || !Number.isSafeInteger(it.paid) || it.paid < 0 || !['market', 'made', 'event'].includes(it.src)) throw Error('Invalid fitting');
    if (it.enh !== null && !enhanceFits(ENHANCEMENTS[it.enh], d)) throw Error('Invalid fitting enhancement');
    if (it.chariot === null) continue;
    const c = s.management.registries.chariots[it.chariot];
    if (!c || c.status === 'Destroyed') throw Error('Fitting on a missing chariot');
    const key = it.chariot + '|' + d.kind + '|' + d.slot;
    if (slots[key]) throw Error('Two fittings in one slot');
    slots[key] = it.def;
    if (d.kind === 'hardware') cap[it.chariot] = (cap[it.chariot] ?? 0) + d.capacity;
  }
  for (const [cid, n] of Object.entries(cap)) {
    if (n > hardwareCapacity(s.management.registries.chariots[cid])) throw Error('Hardware over capacity');
    const groups = Object.keys(slots).filter(k => k.startsWith(cid + '|hardware|')).map(k => k.split('|')[2]);
    if (groups.some((a, i) => groups.some((b, j) => j > i && mountConflict(a, b)))) throw Error('Conflicting hardware');
  }
  if (!f.market || !Number.isSafeInteger(f.market.epoch) || !Array.isArray(f.market.sold) || f.market.sold.length > 20 || new Set(f.market.sold).size !== f.market.sold.length || f.market.sold.some(x => typeof x !== 'string')) throw Error('Invalid fitting market');
  if (!Array.isArray(f.log) || f.log.length > 30 || f.log.some(l => typeof l !== 'string')) throw Error('Invalid fittings log');
}

// ---- UI view ----------------------------------------------------------------------------------------------------
// One owned fitting as the screens show it.
export function fittingView(s, itemId) {
  const it = fittingsOf(s)?.items[itemId]; if (!it) return null;
  const d = defOf(it), e = it.enh ? ENHANCEMENTS[it.enh] : null, c = it.chariot ? reg(s).chariots[it.chariot] : null;
  return {id: itemId, def: d.id, name: d.name, kind: d.kind, slot: d.slot, slotName: d.kind === 'component' ? SLOT_NAMES[d.slot] : MOUNT_NAMES[d.slot], tier: d.tier, capacity: d.capacity, mass: d.mass, combatOnly: illegal(it),
    effects: [...d.effects.map(effectText), ...(e ? e.effects.map(effectText) : [])], enhancement: e && {id: e.id, name: e.name, kind: e.kind}, chariot: c && {id: c.id, name: c.name},
    paid: it.paid, saleValue: saleValue(s, itemId), saleBlock: saleBlock(s, itemId), reserved: !!reservedBy(s, itemId)};
}
export const fittingIds = s => Object.keys(fittingsOf(s)?.items ?? {}).sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));
export const definitionView = defId => { const d = FITTINGS[defId]; return d && {...d, slotName: d.kind === 'component' ? SLOT_NAMES[d.slot] : MOUNT_NAMES[d.slot], text: d.effects.map(effectText)}; };
export {FITTING_IDS};
