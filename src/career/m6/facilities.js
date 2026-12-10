// Facilities v2 (Stage 2a, Staff and Facilities handoff v1.2 R1, docs 13 to 16).
// Six live buildings (Bunk House, Barn, Workshop, Training Yard, Infirmary, Recruitment Hall) at
// 5/5/5/4/3/5 levels, plus the Alchemy Laboratory and Enchanting Chamber kept in the data but not
// buildable yet (they need Consumables and Fittings). Prices are per level. Upkeep is the current
// level's upkeep plus installed improvements, invoiced per facility when a Series closes:
// - paid: the facility gives its closure care once;
// - unpaid: the facility is suspended (no care, discounts, survival odds or Hall bonuses) but keeps
//   its capacity; paying the one missed charge between Series recommissions it.
// Facilities never act inside a Series: the operational levels a Series starts with are frozen
// into it (x.m6.facilities). A closure ID stops care or upkeep from ever applying twice.
// Assignment slots and Specialist rooms are stored and shown now; Staff (Stage 3) fills them.
import {INJURIES3} from '../economy/catalog.js';
import {integrityStatus} from '../assets.js';
import {exact} from '../legacy-state.js';
import {add, decimal} from '../economy/arithmetic.js';
import {tuneGroup} from '../../config/tuning.js';
import {buildCut, upkeepCut, cut} from './upgrades.js';
import {staffUpkeepCut, staffBuildCut, staffOffers, autoTrainingRoom, chargeAutoTraining} from './staff.js';

export const FACILITY_RULES = 'bnt-facilities-v2';
// FAC01 to FAC08 order: invoices, reports and cards follow it.
export const ALL_FACILITY_IDS = Object.freeze(['bunkhouse', 'barn', 'workshop', 'yard', 'infirmary', 'hall', 'lab', 'chamber']);
// Built and run now. The Enchanting Chamber opened with Chariot Fittings (Stage 4); the Alchemy Lab
// waits for Consumables. Careers saved before Stage 4 have no 'chamber' key in their levels (level 0).
export const FACILITY_IDS = Object.freeze(['bunkhouse', 'barn', 'workshop', 'yard', 'infirmary', 'hall', 'chamber']);
const CODE = {bunkhouse: 'FAC01', barn: 'FAC02', workshop: 'FAC03', yard: 'FAC04', infirmary: 'FAC05', hall: 'FAC06', lab: 'FAC07', chamber: 'FAC08'};

// Specialist rooms are totals (doc 14): 1 room before the Bunk House is built.
export const ROOMS = Object.freeze([1, 3, 5, 7, 9, 12]);
const L = (cost, upkeep, slots, extra = {}) => ({cost, upkeep, slots, ...extra});
const TABLES = {
  bunkhouse: [L(300, 10, 0, {beds: 1, fatigue: 20, condition: 10, heal: 0}), L(500, 20, 0, {beds: 2, fatigue: 30, condition: 15, heal: 0}), L(850, 35, 0, {beds: 3, fatigue: 35, condition: 20, heal: 1}), L(1200, 50, 0, {beds: 4, fatigue: 45, condition: 25, heal: 1}), L(1700, 70, 0, {beds: 5, fatigue: 50, condition: 30, heal: 2})],
  barn: [L(300, 10, 1, {stalls: 2, fatigue: 20, condition: 10, heal: 0}), L(500, 20, 1, {stalls: 3, fatigue: 28, condition: 15, heal: 0}), L(700, 25, 2, {stalls: 4, fatigue: 35, condition: 20, heal: 1}), L(1100, 40, 3, {stalls: 5, fatigue: 42, condition: 25, heal: 1}), L(1500, 50, 4, {stalls: 6, fatigue: 50, condition: 30, heal: 2})],
  workshop: [L(350, 10, 1, {wear: 10, restore: 10, discount: 10, bays: 0}), L(550, 20, 1, {wear: 15, restore: 15, discount: 15, bays: 0}), L(800, 25, 2, {wear: 20, restore: 20, discount: 20, bays: 0}), L(1200, 40, 3, {wear: 25, restore: 25, discount: 25, bays: 0}), L(1600, 50, 4, {wear: 30, restore: 30, discount: 30, bays: 1})],
  yard: [L(400, 15, 1, {driver: 1, beasts: 0}), L(900, 30, 2, {driver: 1, beasts: 1}), L(1300, 45, 3, {driver: 1, beasts: 1}), L(1800, 60, 4, {driver: 2, beasts: 2})],
  infirmary: [L(400, 15, 1, {survive: 20, discount: 10}), L(900, 30, 2, {survive: 35, discount: 20}), L(1800, 60, 3, {survive: 50, discount: 30})],
  hall: [L(250, 10, 0, {specialists: 1, drivers: 0, quality: 5, exceptional: 0}), L(450, 15, 0, {specialists: 1, drivers: 1, quality: 10, exceptional: 0}), L(750, 25, 0, {specialists: 2, drivers: 1, quality: 15, exceptional: 0}), L(1100, 40, 0, {specialists: 2, drivers: 2, quality: 20, exceptional: 5}), L(1600, 55, 0, {specialists: 3, drivers: 2, quality: 25, exceptional: 10})],
  lab: [L(500, 15, 1), L(1000, 30, 2), L(1900, 60, 3)],
  chamber: [L(550, 15, 1), L(1100, 35, 2), L(2000, 65, 3)],
};
const NAMES = {bunkhouse: 'Bunk House', barn: 'Barn', workshop: 'Workshop', yard: 'Training Yard', infirmary: 'Infirmary', hall: 'Recruitment Hall', lab: 'Alchemy Laboratory', chamber: 'Enchanting Chamber'};
// Dev Tools > Economy: prices, upkeep and care numbers (capacities stay fixed: saves store them).
const TUNED = {bunkhouse: ['fatigue', 'condition'], barn: ['fatigue', 'condition'], workshop: ['wear', 'restore', 'discount'], yard: ['driver', 'beasts'], infirmary: ['survive', 'discount'], hall: ['specialists', 'drivers', 'quality', 'exceptional'], chamber: []};
for (const id of FACILITY_IDS) tuneGroup('economy', 'fac-' + id, 'Facilities: ' + NAMES[id], TABLES[id], TABLES[id].flatMap((l, i) => ['cost', 'upkeep', ...TUNED[id]].map(k => [`${i}.${k}`, `Level ${i + 1} ${k}`])));

const injuryText = h => h >= 2 ? ' Major and minor injuries ease one step.' : h === 1 ? ' Minor injuries heal.' : '';
const TEXT = {
  bunkhouse: (l, n) => `${l.beds} driver bed${l.beds > 1 ? 's' : ''} and ${ROOMS[n]} Specialist rooms. After each Series, drivers shed ${l.fatigue} fatigue and strain and regain ${l.condition} condition.${injuryText(l.heal)}`,
  barn: l => `${l.stalls} beast stalls, ${l.slots} staff post${l.slots > 1 ? 's' : ''}. After each Series, beasts shed ${l.fatigue} fatigue and regain ${l.condition} condition.${injuryText(l.heal)}`,
  workshop: l => `${l.slots} staff post${l.slots > 1 ? 's' : ''}${l.bays ? ', +1 chariot bay' : ''}. Repairs ${l.discount}% cheaper. After each Series, chariots lose ${l.wear} wear and regain ${l.restore} condition and integrity.`,
  yard: l => `${l.slots} staff post${l.slots > 1 ? 's' : ''}. After each Series, the driver who raced gains +${l.driver} to their weakest rating${l.beasts ? `, and both beasts +${l.beasts}` : ''}.`,
  infirmary: l => `${l.slots} staff post${l.slots > 1 ? 's' : ''}. Your driver and beasts are ${l.survive}% less likely to die in a wreck. Treatments ${l.discount}% cheaper.`,
  hall: l => `At each market renewal: +${l.specialists} Specialist offer${l.specialists > 1 ? 's' : ''}${l.drivers ? `, +${l.drivers} driver offer${l.drivers > 1 ? 's' : ''}` : ''}, better odds of higher quality (+${l.quality}%${l.exceptional ? `, Exceptional +${l.exceptional}%` : ''}).`,
  lab: l => `${l.slots} staff post${l.slots > 1 ? 's' : ''}. Alchemical work (arrives with Consumables).`,
  chamber: l => `${l.slots} staff post${l.slots > 1 ? 's' : ''} for Enchanters and Mages: enchantments for chariot fittings and magical race preparations.`,
};
const JOB = {bunkhouse: 'Driver beds, Specialist rooms and rest for your drivers.', barn: 'Houses and restores beasts.', workshop: 'Maintains chariots; cheaper repairs.', yard: 'The Turnout that raced improves each Series.', infirmary: 'Better wreck survival and cheaper treatment.', hall: 'More and better recruits at each market renewal.', lab: 'Alchemical production.', chamber: 'Equipment enchantment.'};
const ICON = {bunkhouse: 'driver', barn: 'beast', workshop: 'chariot', yard: 'yard', infirmary: 'infirmary', hall: 'users', lab: 'flask', chamber: 'gem'};
// Professions that can hold a staff post here (Stage 3 assigns them).
export const POSTS = Object.freeze({bunkhouse: [], barn: ['Beast Handler', 'Beastmaster'], workshop: ['Mechanic', 'Chariot Engineer', 'Weaponsmith'], yard: ['Driver Coach', 'Beast Trainer'], infirmary: ['Physician', 'Beast Healer', 'Apothecary'], hall: [], lab: ['Alchemist'], chamber: ['Enchanter', 'Mage']});
export const FACILITIES = Object.freeze(Object.fromEntries(ALL_FACILITY_IDS.map(id => [id, Object.freeze({
  id, code: CODE[id], name: NAMES[id], icon: ICON[id], job: JOB[id], posts: POSTS[id], live: FACILITY_IDS.includes(id),
  requires: id === 'lab' ? {workshop: 2} : id === 'chamber' ? {workshop: 3} : null,
  levels: Object.freeze(TABLES[id].map((l, i) => Object.freeze({...l, effect: TEXT[id](l, i + 1)}))),
})])));
export const maxLevel = id => FACILITIES[id].levels.length;

// Supplemental improvements (doc 15). live: they work now. Builder-only ones are raised by a Master
// Builder project (Stage 3, staff.js); Lab/Chamber ones wait for their building. IMP13 adds its point
// inside the Stage 3 shared training budget.
const I = (id, facility, min, cost, upkeep, name, text, effect, extra = {}) => ({id, facility, min, cost, upkeep, name, text, effect, builder: null, live: true, ...extra});
const IMPS = [
  I('IMP01', 'bunkhouse', 1, 350, 5, 'Driver Quarters', '+1 driver bed.', {drivers: 1}, {legacy: 'driver-quarters'}),
  I('IMP02', 'bunkhouse', 2, 500, 10, 'Extended Sleeping Wing', '+2 Specialist rooms.', {specialists: 2}, {legacy: 'staff-quarters'}),
  I('IMP03', 'bunkhouse', 4, 950, 15, 'Residential Annex', '+2 Specialist rooms.', {specialists: 2}, {builder: 'BLD-A08', cycles: 2}),
  I('IMP04', 'bunkhouse', 3, 450, 5, 'Restful Quarters', '+5 driver strain recovery after each Series.', {strain: 5}),
  I('IMP05', 'barn', 1, 400, 5, 'Expanded Stables', '+2 beast stalls.', {beasts: 2}, {legacy: 'expanded-stables'}),
  I('IMP06', 'barn', 2, 450, 5, 'Grooming Station', '+5 beast condition recovery after each Series.', {beastCondition: 5}),
  I('IMP07', 'barn', 3, 650, 10, 'Auxiliary Handling Area', '+1 staff post.', {slots: 1}, {builder: 'BLD-A07', cycles: 2}),
  I('IMP08', 'barn', 4, 850, 10, 'Reinforced Stalls', '+2 beast stalls.', {beasts: 2}, {builder: 'BLD-A06', cycles: 1}),
  I('IMP09', 'workshop', 1, 450, 5, 'Additional Chariot Bay', '+1 chariot bay.', {chariots: 1}, {legacy: 'chariot-bay'}),
  I('IMP10', 'workshop', 2, 500, 5, 'Improved Tools', '+5 chariot integrity recovery after each Series.', {integrity: 5}),
  I('IMP11', 'workshop', 3, 650, 10, 'Additional Workbench', '+1 staff post.', {slots: 1}, {builder: 'BLD-A07', cycles: 2}),
  I('IMP12', 'workshop', 5, 1100, 15, 'Precision Forge', '+10% directed fabrication and repair effectiveness.', {}, {builder: 'BLD-A09', cycles: 2}),
  I('IMP13', 'yard', 1, 400, 5, 'Practice Ring', '+1 directed training point when it fits the training budget.', {trainPoint: 1}),
  I('IMP14', 'yard', 2, 650, 10, 'Auxiliary Training Ring', '+1 staff post.', {slots: 1}, {builder: 'BLD-A07', cycles: 2}),
  I('IMP15', 'yard', 3, 700, 10, 'Conditioning Course', '+5 fatigue recovery for the driver and beasts who raced, after each Series.', {racedFatigue: 5}),
  I('IMP16', 'infirmary', 1, 450, 5, 'Treatment Ward', '+5% off treatments (35% at most from the Infirmary).', {treatment: 5}, {legacy: 'treatment-ward'}),
  I('IMP17', 'infirmary', 2, 650, 10, 'Treatment Annex', '+1 staff post.', {slots: 1}, {builder: 'BLD-A07', cycles: 2}),
  I('IMP18', 'infirmary', 3, 900, 10, 'Recovery Ward', '+10% directed medical recovery.', {}, {builder: 'BLD-A09', cycles: 2}),
  I('IMP19', 'hall', 1, 300, 5, 'Interview Office', '+1 Specialist offer at each market renewal.', {hallSpecialists: 1}),
  I('IMP20', 'hall', 2, 450, 5, 'Driver Liaison Desk', '+1 driver offer at each market renewal.', {hallDrivers: 1}),
  I('IMP21', 'hall', 4, 800, 10, 'Talent Office', '+5% Exceptional odds at each market renewal.', {hallExceptional: 5}, {builder: 'BLD-A09', cycles: 2}),
  I('IMP22', 'lab', 1, 400, 5, 'Supply Cabinet', '-5% alchemical production costs.', {}, {live: false}),
  I('IMP23', 'lab', 2, 650, 10, 'Auxiliary Laboratory', '+1 staff post.', {slots: 1}, {builder: 'BLD-A07', cycles: 2, live: false}),
  I('IMP24', 'lab', 3, 1000, 15, 'Precision Apparatus', '-10% experimental production expense.', {}, {builder: 'BLD-A09', cycles: 2, live: false}),
  I('IMP25', 'chamber', 1, 450, 5, 'Rune Workbench', '-5% enchantment expense.', {enchant: 5}),
  I('IMP26', 'chamber', 2, 700, 10, 'Ritual Annex', '+1 staff post.', {slots: 1}, {builder: 'BLD-A07', cycles: 2}),
  I('IMP27', 'chamber', 3, 1100, 15, 'Arcane Tools', '-10% advanced enchantment expense.', {enchantAdvanced: 10}, {builder: 'BLD-A09', cycles: 2}),
];
const IMP_TABLE = Object.fromEntries(IMPS.map(i => [i.id, i]));
tuneGroup('economy', 'fac-improvements', 'Facilities: improvements', IMP_TABLE, IMPS.filter(i => i.live).flatMap(i => [[`${i.id}.cost`, `${i.name} cost`], [`${i.id}.upkeep`, `${i.name} upkeep`]]));
export const IMPROVEMENTS = Object.freeze(Object.fromEntries(IMPS.map(i => [i.id, Object.freeze({...i, effect: Object.freeze(i.effect)})])));
export const IMPROVEMENT_IDS = Object.freeze(IMPS.map(i => i.id));
export const improvementsFor = id => IMPROVEMENT_IDS.filter(k => IMPROVEMENTS[k].facility === id).map(k => IMPROVEMENTS[k]);

// ---- state ------------------------------------------------------------------------------------
const zero = ids => Object.fromEntries(ids.map(k => [k, 0]));
const ZERO = Object.freeze(zero(FACILITY_IDS));
const POSTED = ALL_FACILITY_IDS.filter(id => FACILITIES[id].levels.some(l => l.slots > 0));
export const newFacilities = () => ({version: 2, rules: FACILITY_RULES, levels: {...ZERO}, improvements: [], assigned: Object.fromEntries(POSTED.map(id => [id, []])), owed: {}, closure: null, hall: null, report: null});
export const facilitiesOf = s => s?.m6?.facilities?.version === 2 ? s.m6.facilities : null;
export const facilityLevels = s => facilitiesOf(s)?.levels ?? ZERO;
export const levelOf = (levels, id) => levels?.[id] ?? 0;
export const levelInfo = (id, level) => level > 0 ? FACILITIES[id].levels[level - 1] : null;
export const installed = s => facilitiesOf(s)?.improvements ?? [];
export const hasImprovement = (s, id) => installed(s).includes(id);
export const isSuspended = (s, id) => Object.hasOwn(facilitiesOf(s)?.owed ?? {}, id);
// Levels that work right now: a suspended facility counts as level 0 for every service.
export const operationalLevels = s => Object.fromEntries(FACILITY_IDS.map(id => [id, isSuspended(s, id) ? 0 : levelOf(facilityLevels(s), id)]));
const on = (s, impId) => hasImprovement(s, impId) && !isSuspended(s, IMPROVEMENTS[impId].facility);
const impSum = (s, key, facility = null) => installed(s).map(k => IMPROVEMENTS[k]).filter(i => (!facility || i.facility === facility)).reduce((n, i) => n + (i.effect[key] ?? 0), 0);

// Enchanting Chamber improvements: % off enchantment work (Rune Workbench all; Arcane Tools adds to the
// advanced ones, which run as projects).
export const enchantCut = (s, advanced = false) => (on(s, 'IMP25') ? IMPROVEMENTS.IMP25.effect.enchant : 0) + (advanced && on(s, 'IMP27') ? IMPROVEMENTS.IMP27.effect.enchantAdvanced : 0);

// Structural capacity on top of the property and the legacy one-time purchases. Kept through
// suspension. Only careers with v2 facility state get the base room (added when it is created).
export function facilityCapacity(s) {
  const f = facilitiesOf(s);
  if (!f) return {drivers: 0, specialists: 0, beasts: 0, chariots: 0};
  const lv = f.levels, b = levelInfo('bunkhouse', lv.bunkhouse), barn = levelInfo('barn', lv.barn), w = levelInfo('workshop', lv.workshop);
  return {drivers: (b?.beds ?? 0) + impSum(s, 'drivers'), specialists: ROOMS[lv.bunkhouse] + impSum(s, 'specialists'), beasts: (barn?.stalls ?? 0) + impSum(s, 'beasts'), chariots: (w?.bays ?? 0) + impSum(s, 'chariots')};
}
// Staff posts per facility (doc 14 totals + improvements), and Bunk House beds and rooms.
export const assignmentSlots = (s, id) => (levelInfo(id, levelOf(facilitiesOf(s)?.levels, id))?.slots ?? 0) + impSum(s, 'slots', id);
export const assignedTo = (s, id) => {
  const ids = facilitiesOf(s)?.assigned?.[id] ?? [], r = s.management.registries.specialists ?? {};
  return ids.filter(k => r[k]);
};
export function bunkHouse(s) {
  const c = facilityCapacity(s), r = s.management.registries;
  return {beds: c.drivers, rooms: c.specialists, drivers: Object.keys(r.personnel ?? {}).length, specialists: Object.keys(r.specialists ?? {}).length};
}

// ---- prices -------------------------------------------------------------------------------------
// Staff cuts are their own source group: they multiply with the tree/Mastery cut, 60% at most.
const both = (a, b) => Math.min(60, Math.round(100 - (100 - a) * (100 - b) / 100));
export const buildPrice = (s, id, level) => cut(FACILITIES[id].levels[level].cost, both(buildCut(s), staffBuildCut(s, level ? 'upgrade' : 'build')));
export const improvementPrice = (s, impId) => cut(IMPROVEMENTS[impId].cost, both(buildCut(s), staffBuildCut(s, 'improvement')));
// One facility's charge per Series: its level upkeep plus its improvements' upkeep, after discounts.
export function facilityUpkeep(s, id) {
  const base = (levelInfo(id, levelOf(facilityLevels(s), id))?.upkeep ?? 0) + installed(s).filter(k => IMPROVEMENTS[k].facility === id).reduce((n, k) => n + IMPROVEMENTS[k].upkeep, 0);
  return base ? cut(base, both(upkeepCut(s), staffUpkeepCut(s, id))) : 0;
}
export const upkeepFor = s => FACILITY_IDS.reduce((n, id) => n + facilityUpkeep(s, id), 0);
export const upkeepOf = levels => FACILITY_IDS.reduce((n, id) => n + (levelInfo(id, levelOf(levels, id))?.upkeep ?? 0), 0);
export const owedTotal = s => Object.values(facilitiesOf(s)?.owed ?? {}).reduce((n, v) => n + v, 0);

// Discounts and odds. The level maps here are operational levels (live) or a Series snapshot.
export const repairDiscount = levels => levelInfo('workshop', levelOf(levels, 'workshop'))?.discount ?? 0;
export const careDiscount = levels => {
  const base = levelInfo('infirmary', levelOf(levels, 'infirmary'))?.discount ?? 0;
  return base && levels?.ward ? Math.max(base, Math.min(35, base + IMPROVEMENTS.IMP16.effect.treatment)) : base;
};
export const survivalBonus = levels => levelInfo('infirmary', levelOf(levels, 'infirmary'))?.survive ?? 0;
export const seriesLevels = x => x?.m6?.facilities ?? ZERO;
// Live discount inputs for Town services: operational levels plus the Treatment Ward flag.
export const liveLevels = s => ({...operationalLevels(s), ...(on(s, 'IMP16') ? {ward: 1} : {})});
// The frozen copy a Series keeps (current.js freezeField).
export const seriesSnapshot = liveLevels;

// Recruitment Hall inputs for the next market renewal (nothing when suspended or unbuilt).
export function hallBonus(s) {
  // Recruiters (staff.js) add up to 2 offers per category and better odds, with or without a Hall.
  const n = operationalLevels(s).hall, l = levelInfo('hall', n), st = staffOffers(s);
  if (!l) return {specialists: st.specialists, drivers: st.drivers, quality: st.quality, exceptional: 0};
  const imp = k => installed(s).filter(i => IMPROVEMENTS[i].live).reduce((t, i) => t + (IMPROVEMENTS[i].effect[k] ?? 0), 0);
  // At most 9 Specialist offers per renewal including the 3 base ones (R1).
  return {specialists: Math.min(6, l.specialists + imp('hallSpecialists') + st.specialists), drivers: l.drivers + imp('hallDrivers') + st.drivers, quality: l.quality + st.quality, exceptional: l.exceptional + imp('hallExceptional')};
}
// Taken when a market renewal starts; the renewal's offers are generated (and re-checked) from it.
export function snapHall(s) { const f = facilitiesOf(s); if (f) f.hall = hallBonus(s); }
export const hallSnapshot = s => facilitiesOf(s)?.hall ?? {specialists: 0, drivers: 0, quality: 0, exceptional: 0};
// Relative grade weights (doc 16): every allowed grade weighs 1; the Hall multiplies grades above
// Affordable by (1 + quality%) and Exceptional by a further (1 + exceptional%). Normalized by caller.
export const hallWeights = (limitIndex, bonus) => Array.from({length: limitIndex + 1}, (_, i) => (i ? 1 + bonus.quality / 100 : 1) * (i === 4 ? 1 + bonus.exceptional / 100 : 1));

// ---- validation ---------------------------------------------------------------------------------
export function validateFacilities(s) {
  const f = s.m6.facilities;
  if (f === undefined) return;
  if (f.version !== 2) throw Error('This career was made before the new Facilities. Start a new career to play this build.');
  exact(f, ['version', 'rules', 'levels', 'improvements', 'assigned', 'owed', 'closure', 'hall', 'report']);
  if (f.hall !== null) { exact(f.hall, ['specialists', 'drivers', 'quality', 'exceptional']); if (Object.values(f.hall).some(v => !Number.isSafeInteger(v) || v < 0 || v > 1000)) throw Error('Invalid Recruitment Hall snapshot'); }
  const ids = Object.hasOwn(f.levels, 'chamber') ? FACILITY_IDS : FACILITY_IDS.filter(k => k !== 'chamber');
  exact(f.levels, ids);
  exact(f.assigned, POSTED);
  if (f.rules !== FACILITY_RULES || ids.some(k => !Number.isInteger(f.levels[k]) || f.levels[k] < 0 || f.levels[k] > maxLevel(k))) throw Error('Invalid facility levels');
  if (!Array.isArray(f.improvements) || new Set(f.improvements).size !== f.improvements.length || f.improvements.some(k => !IMPROVEMENTS[k] || !FACILITY_IDS.includes(IMPROVEMENTS[k].facility) || levelOf(f.levels, IMPROVEMENTS[k].facility) < IMPROVEMENTS[k].min)) throw Error('Invalid facility improvements');
  for (const id of POSTED) { const a = f.assigned[id]; if (!Array.isArray(a) || new Set(a).size !== a.length || a.some(k => typeof k !== 'string') || a.length > assignmentSlots(s, id)) throw Error('Invalid facility assignments'); }
  if (!f.owed || typeof f.owed !== 'object' || Array.isArray(f.owed) || Object.entries(f.owed).some(([k, v]) => !FACILITY_IDS.includes(k) || !f.levels[k] || !Number.isSafeInteger(v) || v < 1)) throw Error('Invalid facility invoices');
  if (f.closure !== null && (typeof f.closure !== 'string' || f.closure.length > 40)) throw Error('Invalid facility closure');
  if (f.report !== null) {
    exact(f.report, ['sequence', 'series', 'upkeep', 'paid', 'lines']);
    if (!Number.isSafeInteger(f.report.upkeep) || !Number.isSafeInteger(f.report.paid) || f.report.paid > f.report.upkeep || !Array.isArray(f.report.lines) || f.report.lines.length > 40 || f.report.lines.some(l => typeof l !== 'string' || l.length > 200)) throw Error('Invalid facility report');
  }
}

// ---- commands (between Series only) ----------------------------------------------------------------
const property = s => Object.values(s.management.registries.properties)[0];
const between = s => { if (s.championshipFoundation.activeId) throw Error('Facilities can only be changed between Series'); };
// Creates the v2 state for a career that has none, adding the base Specialist room.
export function ensureFacilities(s) {
  if (s.m6.facilities?.version === 2) return s.m6.facilities;
  if (s.m6.facilities) throw Error('This career was made before the new Facilities. Start a new career to play this build.');
  s.m6.facilities = newFacilities();
  property(s).capacities.specialists += ROOMS[0];
  return s.m6.facilities;
}
function withCapacity(s, change) {
  const before = facilityCapacity(s);
  change();
  const after = facilityCapacity(s), p = property(s);
  for (const k of Object.keys(after)) p.capacities[k] += after[k] - before[k];
}
// m6.buildFacility: raise one building by one level.
export function buildFacility(s, {facilityId}) {
  const d = FACILITIES[facilityId];
  if (!d) throw Error('Unknown facility');
  if (!d.live) throw Error(`${d.name} opens in a later update`);
  between(s);
  const f = ensureFacilities(s), now = f.levels[facilityId] ?? 0;
  for (const [need, lv] of Object.entries(d.requires ?? {})) if (levelOf(f.levels, need) < lv) throw Error(`${d.name} needs ${FACILITIES[need].name} level ${lv}`);
  if (now >= maxLevel(facilityId)) throw Error('This facility is already at its top level');
  if (isSuspended(s, facilityId)) throw Error(`${d.name} is suspended for unpaid upkeep. Recommission it first`);
  const price = buildPrice(s, facilityId, now);
  if (s.career.treasury < price) throw Error(`Building ${d.name} level ${now + 1} costs ${price} Gold`);
  withCapacity(s, () => { s.career.treasury -= price; f.levels[facilityId] = now + 1; });
  return {facilityId, level: now + 1, cost: price};
}
// Why an improvement cannot be bought now ('' when it can).
export function improvementBlock(s, impId) {
  const i = IMPROVEMENTS[impId];
  if (!i) return 'Unknown improvement';
  const fac = FACILITIES[i.facility], lv = levelOf(facilityLevels(s), i.facility);
  if (hasImprovement(s, impId)) return 'Already installed';
  if (i.builder) return 'Needs a Master Builder project';
  if (!i.live || !fac.live) return i.waits ? `Arrives with ${i.waits}` : 'Arrives in a later update';
  if (s.championshipFoundation.activeId) return 'Build between Series';
  if (lv < i.min) return `Needs ${fac.name} level ${i.min}`;
  if (isSuspended(s, i.facility)) return `${fac.name} is suspended`;
  if (i.legacy && s.management.registries.facilities && Object.values(s.management.registries.facilities).some(r => r.descriptiveOnly === false && r.upgradeId === i.legacy)) return 'Your earlier purchase already gives this';
  const price = improvementPrice(s, impId);
  if (s.career.treasury < price) return `Needs ${price} Gold`;
  return '';
}
// m6.buildImprovement: one-time, unique, immediate.
export function buildImprovement(s, {improvementId}) {
  between(s);
  const why = improvementBlock(s, improvementId);
  if (why) throw Error(why);
  const f = ensureFacilities(s), price = improvementPrice(s, improvementId);
  withCapacity(s, () => { s.career.treasury -= price; f.improvements.push(improvementId); });
  return {improvementId, cost: price};
}
// m6.recommissionFacility: pay the one missed charge; future service resumes, missed care does not.
export function recommissionFacility(s, {facilityId}) {
  between(s);
  const f = facilitiesOf(s), owed = f?.owed?.[facilityId];
  if (!owed) throw Error('That facility is not suspended');
  if (s.career.treasury < owed) throw Error(`Recommissioning ${FACILITIES[facilityId].name} costs ${owed} Gold`);
  s.career.treasury -= owed;
  delete f.owed[facilityId];
  return {facilityId, cost: owed};
}
// A Master Builder project finishing (staff.js) installs its improvement like a purchase.
export function installBuilderImprovement(s, improvementId) { const f = ensureFacilities(s); withCapacity(s, () => { f.improvements.push(improvementId); }); }
// Legacy one-time purchases (Staff Quarters and the rest) are retired for careers on the new
// Facilities; careers that already own one keep it.
export const legacyPurchaseRetired = s => !!facilitiesOf(s);

// ---- Series close -------------------------------------------------------------------------------
const clamp = n => Math.max(0, Math.min(100, n));
const ease = (injury, steps) => {
  const i = INJURIES3.indexOf(injury);
  return i <= 0 || i === 3 || i > steps ? injury : INJURIES3[i - 1];
};
const weakest = a => Object.entries(a.attributes).filter(([k, v]) => v < 100 && a.training[k] < 100).sort((p, q) => p[1] - q[1] || p[0].localeCompare(q[0]))[0]?.[0];
function train(a, points, lines, room = Infinity) {
  let gained = 0;
  for (let i = 0; i < Math.min(points, room); i++) {
    const k = weakest(a);
    if (!k) break;
    a.training[k] += 1;
    a.attributes[k] = decimal(add(a.economics.baseAttributes[k], a.training[k]));
    gained++;
  }
  if (gained) lines.push(`${a.name} trained: +${gained} rating.`);
  return gained;
}
// Runs once per closed Series (closure ID 'series-N'): one invoice per built facility in FAC order;
// each paid facility gives its care once, each unpaid one is suspended until recommissioned.
export function facilitiesAfterSeries(s, x, summary) {
  const f = facilitiesOf(s);
  if (!f || FACILITY_IDS.every(k => !f.levels[k])) return;
  const closure = 'series-' + summary.sequence;
  if (f.closure === closure) return;
  f.closure = closure;
  const r = s.management.registries, lines = [], paidIds = [];
  let upkeep = 0, paid = 0;
  for (const id of FACILITY_IDS) {
    if (!f.levels[id]) continue;
    const charge = facilityUpkeep(s, id);
    upkeep += charge;
    if (s.career.treasury >= charge) {
      s.career.treasury -= charge; paid += charge; paidIds.push(id);
      if (f.owed[id]) { delete f.owed[id]; lines.push(`${FACILITIES[id].name}: upkeep paid, back in service.`); }
    } else {
      f.owed[id] = Math.max(1, charge);
      lines.push(`${FACILITIES[id].name}: upkeep of ${charge} Gold unpaid. Suspended until recommissioned.`);
    }
  }
  const ok = id => paidIds.includes(id), info = id => ok(id) ? levelInfo(id, f.levels[id]) : null, imp = id => hasImprovement(s, id) && ok(IMPROVEMENTS[id].facility);
  const live = list => list.filter(a => a.available !== false && a.injury !== 'Critical');
  const barn = info('barn'), bunk = info('bunkhouse'), shop = info('workshop'), yard = info('yard');
  if (barn) { const extra = imp('IMP06') ? IMPROVEMENTS.IMP06.effect.beastCondition : 0; for (const b of live(Object.values(r.beasts))) { b.fatigue = clamp(b.fatigue - barn.fatigue); b.condition = clamp(b.condition + barn.condition + extra); b.injury = ease(b.injury, barn.heal); } lines.push('Barn: beasts rested.'); }
  if (bunk) { const extra = imp('IMP04') ? IMPROVEMENTS.IMP04.effect.strain : 0; for (const d of live(Object.values(r.personnel))) { d.fatigue = clamp(d.fatigue - bunk.fatigue); d.strain = clamp(d.strain - bunk.fatigue - extra); d.condition = clamp(d.condition + bunk.condition); d.injury = ease(d.injury, bunk.heal); } lines.push('Bunk House: drivers rested.'); }
  if (shop) { const extra = imp('IMP10') ? IMPROVEMENTS.IMP10.effect.integrity : 0; for (const c of Object.values(r.chariots).filter(c => c.status !== 'Destroyed' && c.integrity > 0)) { c.wear = clamp(c.wear - shop.wear); c.condition = clamp(c.condition + shop.restore); c.integrity = clamp(c.integrity + shop.restore + extra); c.status = integrityStatus(c.integrity); } lines.push('Workshop: chariots overhauled.'); }
  if (yard && x && summary.starts > 0) {
    const ids = x.entrants.find(e => e.player)?.assetIds, d = ids && r.personnel[ids.driver], rest = imp('IMP15') ? IMPROVEMENTS.IMP15.effect.racedFatigue : 0;
    // Automatic points share the Staff training budget for the Series interval (6 per asset).
    const auto = (a, n) => chargeAutoTraining(s, a.id, summary.sequence, train(a, n, lines, autoTrainingRoom(s, a.id, summary.sequence)));
    if (d && d.available !== false) { auto(d, yard.driver); if (rest) d.fatigue = clamp(d.fatigue - rest); }
    for (const id of ids?.beasts ?? []) { const b = r.beasts[id]; if (b && b.available !== false) { if (yard.beasts) auto(b, yard.beasts); if (rest) b.fatigue = clamp(b.fatigue - rest); } }
  }
  f.report = {sequence: summary.sequence, series: String(summary.name).slice(0, 100), upkeep, paid, lines: lines.slice(0, 40)};
}
