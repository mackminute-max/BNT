// Staff and Specialists catalog (Stage 3, Staff and Facilities handoff v1.2 R1, docs 02 to 10).
// The 25 professions, and the first-wave capability registry: only rows whose hook works in this
// build are listed here. Every other capability in the handoff (reference/staff_capability_review.json)
// stays disabled: it is never generated on a recruit. Leaf module (no game imports) so validation
// code can read the profession names.
//
// Row fields: id, name, kind ('active'|'passive'), hook, spec (hook data), v (strength per quality
// Budget/Standard/Premium; null where that quality cannot have it), min (lowest quality), level
// (workplace level needed; Field-Based staff ignore it), wc (Work Capacity per use), gold, cycles
// (projects), tag (expertise theme that doubles its draw weight).
//
// Hooks (rules in staff.js):
//  race     passive  race modifier, frozen at Series entry: spec.param one of RACE_PARAMS
//  prep     active   one pending race preparation for a Turnout's next Series (spec.params)
//  care     active   restore fields on one asset (spec.kind, spec.fields: +gain / -reduction)
//  team     active   care on both beasts of a Turnout
//  heal     active   one injury step (spec.kind, spec.from)
//  train    active   +points to one chosen attribute (spec.kind, spec.attrs), shared training budget
//  balanced active   +points to the three lowest attributes, shared training budget
//  project  active   multi-Cycle work: spec.out 'heal' | 'train' | 'improvement'
//  speedup  active   one Cycle off another person's project (once per project, one Cycle minimum)
//  voucher  active   one-off discount on the next invoice of spec.cat
//  upkeepCut active  one-off cut to the next upkeep invoice (spec.facility, or 'select')
//  recover  passive  extra closure recovery (spec.kind, spec.field, spec.facility must be in service)
//  boost    active   extra recovery at the next closure only (as recover)
//  discount passive  strongest per invoice category (spec.cat)
//  upkeep   passive  upkeep cut (spec.facility or 'all')
//  build    passive  construction cut (spec.what 'build' | 'upgrade' | 'improvement')
//  award    passive  Series Reputation or Gold (spec.what), frozen at entry
//  survive  passive  wreck death odds cut (spec.target 'driver' | 'beast')
//  offers   passive  extra offers at each market renewal (spec.cat 'specialist' | 'driver')
//  quality  passive  higher-quality weighting at each market renewal
//  amp      passive  effectiveness of directed work (spec.scope 'self' or a facility id; spec.of)
//  wc       passive  +1 personal Work Capacity
//  give     active   +1 Work Capacity to another person this Cycle (not a Steward, once per Cycle)
// Chariot Fittings (Stage 4, rules in fittings.js):
//  fabricate active  make one fitting whose definition names this capability as its producer (option = fitting id)
//  enhance  active   apply one enhancement whose capability is this one to an owned fitting (target = item, option = enhancement)
//  unenchant active  remove an enchantment, keeping the fitting (target = item)
//  project  out 'fitting' | 'enhance' | 'transfer' | 'reforge': the multi-Cycle versions of the above
//  fitAmp   passive  +% to the beneficial effects of fittings (spec.of 'all' | 'offense' | an enchantment family)

import {CHANNEL_KEYS, CHANNELS} from './fittings-catalog.js';
export const QUALITIES = Object.freeze(['Budget', 'Standard', 'Premium']);
// Race parameters: the shared race channel (fittings-catalog.js CHANNELS). Stage 3 used the first nine.
export const RACE_PARAMS = CHANNEL_KEYS;

const P = (id, name, category, workplace, prefix, themes, wave = true) => ({id, name, category, workplace, prefix, themes, wave});
// workplace: facility id for Facility-Based staff, null for Field-Based (doc 02).
export const PROFESSIONS = Object.freeze([
  P('SP01', 'Mechanic', 'Engineering', 'workshop', 'MEC', ['Wheelwright', 'Restoration', 'Race-day crew']),
  P('SP02', 'Chariot Engineer', 'Engineering', 'workshop', 'ENG', ['Armorer', 'Harness maker']),
  P('SP03', 'Weaponsmith', 'Engineering', 'workshop', 'WPN', ['Bladesmith', 'Bowyer']),
  P('SP04', 'Beast Handler', 'Beast', 'barn', 'HND', ['Farrier', 'Nutritionist', 'Groom']),
  P('SP05', 'Beast Trainer', 'Beast', 'yard', 'BTR', ['Sprint trainer', 'Draft trainer']),
  P('SP06', 'Beast Healer', 'Beast', 'infirmary', 'BHL', ['Field medic', 'Beast surgeon']),
  P('SP07', 'Beastmaster', 'Beast', 'barn', 'BMS', ['Team driller', 'Pack tamer']),
  P('SP08', 'Driver Coach', 'Driver', 'yard', 'DCO', ['Racing instructor', 'Combat instructor']),
  P('SP09', 'Strategist', 'Driver', null, 'STR', ['Race planner', 'Tactician']),
  P('SP10', 'Physician', 'Medical', 'infirmary', 'PHY', ['Rehabilitation', 'Trauma surgeon']),
  P('SP11', 'Apothecary', 'Medical', 'infirmary', 'APO', ['Herbalist'], false),
  P('SP12', 'Alchemist', 'Magical', 'lab', 'ALC', ['Distiller'], false),
  P('SP13', 'Enchanter', 'Magical', 'chamber', 'ENC', ['Runesmith']),
  P('SP14', 'Mage', 'Magical', 'chamber', 'MAG', ['Ward-caster']),
  P('SP15', 'Priest', 'Magical', null, 'PRI', ['Chaplain'], false),
  P('SP16', 'Logistics Specialist', 'Commercial', null, 'LOG', ['Quartermaster', 'Trader']),
  P('SP17', 'Recruiter', 'Commercial', null, 'REC', ['Talent agent', 'International contacts']),
  P('SP18', 'Business Manager', 'Commercial', null, 'BUS', ['Bookkeeper', 'Sponsorship agent']),
  P('SP19', 'Publicist', 'Commercial', null, 'PUB', ['Crier', 'Sponsorship agent']),
  P('SP20', 'Scout', 'Intelligence', null, 'SCT', ['Track surveyor'], false),
  P('SP21', 'Fixer', 'Intelligence', null, 'FIX', ['Gambler'], false),
  P('SP22', 'Security Specialist', 'Intelligence', null, 'SEC', ['Watchman'], false),
  P('SP23', 'Groundskeeper', 'Facilities & Maintenance', null, 'GRD', ['Caretaker', 'Stablewright']),
  P('SP24', 'Master Builder', 'Facilities & Maintenance', null, 'BLD', ['Architect', 'Stonemason']),
  P('SP25', 'Stable Steward', 'Facilities & Maintenance', null, 'STW', ['Quartermaster', 'Head of house']),
].map(p => Object.freeze(p)));
export const PROFESSION_NAMES = Object.freeze(PROFESSIONS.map(p => p.name));
export const professionByName = name => PROFESSIONS.find(p => p.name === name) ?? null;
export const professionByPrefix = prefix => PROFESSIONS.find(p => p.prefix === prefix) ?? null;

const B = [0, 1, 2], S = [1, 2], Pr = [2];
const minOf = v => QUALITIES[v.findIndex(x => x !== null)];
// C(id, name, hook, spec, values, extra): kind is taken from the id (-A active, -P passive).
const C = (id, name, hook, spec, v, extra = {}) => ({id, name, kind: id.split('-')[1][0] === 'A' ? 'active' : 'passive', hook, spec, v, min: minOf(v), level: 1, wc: 0, gold: 0, cycles: 0, tag: null, ...extra});
const A = (wc, extra = {}) => ({wc, ...extra});
const fix = n => [n, n, n];
const std = (a, b) => [null, a, b];
const pre = n => [null, null, n];
const DRIVER_ATTRS = ['driving', 'beastHandling', 'combat', 'awareness', 'nerve'];

const ROWS = [
  // ---- Mechanic (Workshop) -------------------------------------------------------------
  C('MEC-A01', 'Routine Maintenance', 'care', {kind: 'chariot', fields: {wear: -1}}, [20, 35, 50], A(1, {tag: 'Restoration'})),
  C('MEC-A02', 'Chariot Repair', 'care', {kind: 'chariot', fields: {integrity: 1}}, [20, 35, 50], A(1, {tag: 'Wheelwright'})),
  C('MEC-A03', 'Refurbishment', 'care', {kind: 'chariot', fields: {condition: 1}}, std(30, 50), A(2, {level: 3, tag: 'Restoration'})),
  C('MEC-A04', 'Complete Overhaul', 'care', {kind: 'chariot', fields: {condition: 1, integrity: 1, wear: -1}}, pre(40), A(3, {level: 5})),
  C('MEC-A08', 'Race Preparation', 'prep', {params: ['wear']}, std(10, 15), A(1, {level: 3, tag: 'Race-day crew'})),
  C('MEC-P01', 'Preventative Maintenance', 'race', {param: 'wear'}, [5, 10, 15], {tag: 'Race-day crew'}),
  C('MEC-P02', 'Reinforced Repairs', 'race', {param: 'taken'}, [3, 6, 10], {tag: 'Wheelwright'}),
  C('MEC-P03', 'Workshop Efficiency', 'amp', {scope: 'self', of: ['care']}, [10, 20, 30]),
  C('MEC-P05', 'Routine Inspection', 'recover', {kind: 'chariot', field: 'condition', facility: 'workshop'}, [5, 10, 15], {tag: 'Restoration'}),
  C('MEC-P06', 'Experienced Hands', 'recover', {kind: 'chariot', field: 'integrity', facility: 'workshop'}, [5, 10, 15], {tag: 'Wheelwright'}),
  C('MEC-P07', 'Precision Alignment', 'race', {param: 'grip'}, [3, 5, 8], {tag: 'Race-day crew'}),
  C('MEC-P10', 'Combat Preparation', 'race', {param: 'taken'}, [3, 6, 10]),
  C('MEC-P11', 'Service Connections', 'discount', {cat: 'repair'}, [5, 10, 15]),
  C('MEC-P12', 'Workshop Organization', 'wc', {}, fix(1)),
  // ---- Beast Handler (Barn) ------------------------------------------------------------
  C('HND-A01', 'Grooming and Care', 'care', {kind: 'beast', fields: {condition: 1}}, [20, 35, 50], A(1, {tag: 'Groom'})),
  C('HND-A02', 'Restorative Care', 'care', {kind: 'beast', fields: {fatigue: -1}}, [20, 35, 50], A(1, {tag: 'Groom'})),
  C('HND-A03', 'Team Conditioning', 'team', {fields: {fatigue: -1}}, std(20, 30), A(2, {level: 3})),
  C('HND-A04', 'Nutritional Preparation', 'prep', {params: ['drain']}, std(5, 8), A(1, {level: 3, gold: 20, tag: 'Nutritionist'})),
  C('HND-A05', 'Calming Routine', 'prep', {params: ['strain']}, std(5, 8), A(1)),
  C('HND-A06', 'Complete Conditioning', 'team', {fields: {condition: 1, fatigue: -1}}, pre(35), A(3, {level: 5})),
  C('HND-P01', 'Quality Husbandry', 'recover', {kind: 'beast', field: 'condition', facility: 'barn'}, [5, 10, 15], {tag: 'Groom'}),
  C('HND-P02', 'Restful Environment', 'recover', {kind: 'beast', field: 'fatigue', facility: 'barn'}, [5, 10, 15]),
  C('HND-P03', 'Balanced Nutrition', 'race', {param: 'drain'}, [3, 5, 8], {tag: 'Nutritionist'}),
  C('HND-P04', 'Gentle Handling', 'race', {param: 'strain'}, [3, 5, 8]),
  C('HND-P05', 'Energy Conservation', 'race', {param: 'drain'}, [3, 6, 10], {tag: 'Nutritionist'}),
  C('HND-P06', 'Surefooted Care', 'race', {param: 'grip'}, [2, 4, 6], {tag: 'Farrier'}),
  C('HND-P10', 'Care Connections', 'discount', {cat: 'care'}, [5, 10, 15]),
  C('HND-P11', 'Efficient Husbandry', 'amp', {scope: 'self', of: ['care', 'team']}, [10, 20, 30]),
  C('HND-P12', 'Stable Routine', 'wc', {}, fix(1)),
  // ---- Beast Trainer (Training Yard) -----------------------------------------------------
  C('BTR-A01', 'Speed Training', 'train', {kind: 'beast', attrs: ['speed']}, [1, 2, 3], A(1, {tag: 'Sprint trainer'})),
  C('BTR-A02', 'Strength Training', 'train', {kind: 'beast', attrs: ['power']}, [1, 2, 3], A(1, {tag: 'Draft trainer'})),
  C('BTR-A03', 'Endurance Training', 'train', {kind: 'beast', attrs: ['endurance']}, [1, 2, 3], A(1, {tag: 'Draft trainer'})),
  C('BTR-A04', 'Discipline Training', 'train', {kind: 'beast', attrs: ['discipline']}, [1, 2, 3], A(1)),
  C('BTR-A05', 'Agility Training', 'train', {kind: 'beast', attrs: ['agility']}, [1, 2, 3], A(1, {tag: 'Sprint trainer'})),
  C('BTR-A06', 'Balanced Development', 'balanced', {kind: 'beast'}, std(1, 2), A(2, {level: 2})),
  C('BTR-A07', 'Intensive Training', 'project', {out: 'train', kind: 'beast', attrs: ['speed', 'power', 'agility', 'endurance', 'discipline', 'toughness']}, std(4, 6), {level: 2, gold: 50, cycles: 2}),
  C('BTR-P01', 'Accelerated Learning', 'amp', {scope: 'self', of: ['train', 'balanced']}, [10, 20, 30]),
  C('BTR-P03', 'Speed Development', 'race', {param: 'top'}, [2, 4, 6], {tag: 'Sprint trainer'}),
  C('BTR-P04', 'Power Conditioning', 'race', {param: 'accel'}, [2, 4, 6], {tag: 'Draft trainer'}),
  C('BTR-P05', 'Endurance Conditioning', 'race', {param: 'drain'}, [3, 5, 8], {tag: 'Draft trainer'}),
  C('BTR-P06', 'Obedience Training', 'race', {param: 'strain'}, [3, 5, 8]),
  C('BTR-P07', 'Responsive Training', 'race', {param: 'accel'}, [2, 4, 6], {tag: 'Sprint trainer'}),
  C('BTR-P08', 'Agility Conditioning', 'race', {param: 'grip'}, [2, 4, 6]),
  C('BTR-P12', 'Structured Training', 'wc', {}, fix(1)),
  // ---- Beast Healer (Infirmary) -----------------------------------------------------------
  C('BHL-A01', 'Minor Injury Treatment', 'heal', {kind: 'beast', from: 'Minor'}, fix(1), A(1, {tag: 'Field medic'})),
  C('BHL-A02', 'Restorative Treatment', 'care', {kind: 'beast', fields: {condition: 1}, injured: true}, [25, 40, 55], A(1)),
  C('BHL-A03', 'Major Injury Treatment', 'heal', {kind: 'beast', from: 'Major'}, std(1, 1), A(2, {level: 2, gold: 40, tag: 'Beast surgeon'})),
  C('BHL-A04', 'Surgical Treatment', 'project', {out: 'heal', kind: 'beast', from: 'Critical', to: 'Major'}, pre(1), {level: 3, gold: 100, cycles: 2, tag: 'Beast surgeon'}),
  C('BHL-A05', 'Rehabilitation', 'project', {out: 'heal', kind: 'beast', from: 'Major', to: 'Healthy'}, std(1, 1), {level: 2, gold: 50, cycles: 2}),
  C('BHL-P03', 'Emergency Medicine', 'survive', {target: 'beast'}, [10, 20, 30], {tag: 'Field medic'}),
  C('BHL-P04', 'Medical Supervision', 'recover', {kind: 'beast', field: 'condition', facility: 'infirmary', injured: true}, [5, 10, 15]),
  C('BHL-P05', 'Accelerated Rehabilitation', 'amp', {scope: 'self', of: ['care']}, [10, 20, 30]),
  C('BHL-P06', 'Combat Trauma Preparation', 'race', {param: 'taken'}, [3, 6, 10], {tag: 'Field medic'}),
  C('BHL-P07', 'Impact Protection', 'race', {param: 'taken'}, [3, 6, 10]),
  C('BHL-P10', 'Veterinary Connections', 'discount', {cat: 'treatBeast'}, [5, 10, 15]),
  C('BHL-P12', 'Medical Organization', 'wc', {}, fix(1)),
  // ---- Beastmaster (Barn) -------------------------------------------------------------------
  C('BMS-A01', 'Team Familiarization', 'prep', {params: ['strain']}, [3, 5, 8], A(1, {tag: 'Pack tamer'})),
  C('BMS-A02', 'Synchronization Drills', 'prep', {params: ['accel']}, [2, 4, 6], A(1, {tag: 'Team driller'})),
  C('BMS-A03', 'Endurance Preparation', 'prep', {params: ['drain']}, [5, 8, 12], A(1)),
  C('BMS-A04', 'Combat Acclimation', 'prep', {params: ['taken']}, std(8, 12), A(1, {level: 3, tag: 'Pack tamer'})),
  C('BMS-A07', 'Championship Conditioning', 'prep', {params: ['drain', 'strain']}, pre(8), A(2, {level: 5, gold: 30})),
  C('BMS-P01', 'Synchronized Pull', 'race', {param: 'accel'}, [2, 4, 6], {tag: 'Team driller'}),
  C('BMS-P02', 'Coordinated Movement', 'race', {param: 'grip'}, [2, 4, 6], {tag: 'Team driller'}),
  C('BMS-P03', 'Efficient Gait', 'race', {param: 'drain'}, [3, 6, 10]),
  C('BMS-P04', 'Fearless Team', 'race', {param: 'strain'}, [3, 6, 10], {tag: 'Pack tamer'}),
  C('BMS-P05', 'Aggressive Stock', 'race', {param: 'dealt'}, [3, 5, 8], {tag: 'Pack tamer'}),
  C('BMS-P06', 'Surefooted Team', 'race', {param: 'grip'}, [3, 5, 8]),
  C('BMS-P08', 'Responsive Team', 'race', {param: 'strategy'}, [3, 5, 8]),
  // ---- Driver Coach (Training Yard) -----------------------------------------------------------
  C('DCO-A01', 'Driving Instruction', 'train', {kind: 'driver', attrs: ['driving', 'beastHandling']}, [1, 2, 3], A(1, {tag: 'Racing instructor'})),
  C('DCO-A02', 'Combat Instruction', 'train', {kind: 'driver', attrs: ['combat']}, [1, 2, 3], A(1, {tag: 'Combat instructor'})),
  C('DCO-A03', 'Defensive Instruction', 'train', {kind: 'driver', attrs: ['awareness']}, [1, 2, 3], A(1, {tag: 'Combat instructor'})),
  C('DCO-A05', 'Mental Conditioning', 'train', {kind: 'driver', attrs: ['nerve']}, [1, 2, 3], A(1)),
  C('DCO-A06', 'Balanced Development', 'balanced', {kind: 'driver'}, std(1, 2), A(2, {level: 2})),
  C('DCO-A07', 'Intensive Instruction', 'project', {out: 'train', kind: 'driver', attrs: DRIVER_ATTRS}, std(4, 6), {level: 2, gold: 50, cycles: 2}),
  C('DCO-A09', 'Competition Preparation', 'prep', {params: ['strain']}, std(8, 12), A(1, {level: 2, tag: 'Racing instructor'})),
  C('DCO-A10', 'Combat Preparation', 'prep', {params: ['dealt', 'taken']}, pre(5), A(2, {level: 4, tag: 'Combat instructor'})),
  C('DCO-P01', 'Accelerated Instruction', 'amp', {scope: 'self', of: ['train', 'balanced']}, [10, 20, 30]),
  C('DCO-P03', 'Technical Instruction', 'race', {param: 'grip'}, [2, 4, 6], {tag: 'Racing instructor'}),
  C('DCO-P04', 'Cornering Technique', 'race', {param: 'grip'}, [2, 4, 6], {tag: 'Racing instructor'}),
  C('DCO-P05', 'Offensive Instruction', 'race', {param: 'dealt'}, [3, 5, 8], {tag: 'Combat instructor'}),
  C('DCO-P06', 'Defensive Technique', 'race', {param: 'taken'}, [3, 6, 10], {tag: 'Combat instructor'}),
  C('DCO-P07', 'Mental Discipline', 'race', {param: 'strain'}, [3, 5, 8]),
  C('DCO-P08', 'Energy Management', 'race', {param: 'strain'}, [3, 6, 10]),
  C('DCO-P12', 'Structured Instruction', 'wc', {}, fix(1)),
  C('DCO-P13', 'Recovery Technique', 'recover', {kind: 'driver', field: 'fatigue', facility: 'yard'}, [5, 10, 15]),
  // ---- Strategist (Field-Based) ---------------------------------------------------------------
  C('STR-A01', 'Offensive Race Plan', 'prep', {params: ['dealt']}, [3, 5, 8], A(1, {tag: 'Tactician'})),
  C('STR-A02', 'Defensive Race Plan', 'prep', {params: ['taken']}, [3, 5, 8], A(1, {tag: 'Tactician'})),
  C('STR-A03', 'Endurance Race Plan', 'prep', {params: ['drain']}, [4, 7, 10], A(1, {tag: 'Race planner'})),
  C('STR-A04', 'Equipment Conservation Plan', 'prep', {params: ['wear']}, [5, 8, 12], A(1, {tag: 'Race planner'})),
  C('STR-A06', 'Tactical Rehearsal', 'prep', {params: ['strategy']}, std(8, 12), A(1, {tag: 'Tactician'})),
  C('STR-P01', 'Tactical Coordination', 'race', {param: 'strategy'}, [3, 5, 8], {tag: 'Tactician'}),
  C('STR-P14', 'Planning Efficiency', 'wc', {}, fix(1)),
  // ---- Physician (Infirmary) --------------------------------------------------------------------
  C('PHY-A01', 'Minor Injury Treatment', 'heal', {kind: 'driver', from: 'Minor'}, fix(1), A(1)),
  C('PHY-A02', 'Restorative Treatment', 'care', {kind: 'driver', fields: {condition: 1}}, [25, 40, 55], A(1)),
  C('PHY-A03', 'Physical Therapy', 'care', {kind: 'driver', fields: {fatigue: -1}}, [20, 35, 50], A(1, {tag: 'Rehabilitation'})),
  C('PHY-A04', 'Mental Rehabilitation', 'care', {kind: 'driver', fields: {strain: -1}}, [20, 35, 50], A(1, {tag: 'Rehabilitation'})),
  C('PHY-A05', 'Major Injury Treatment', 'heal', {kind: 'driver', from: 'Major'}, std(1, 1), A(2, {level: 2, gold: 40, tag: 'Trauma surgeon'})),
  C('PHY-A06', 'Surgical Intervention', 'project', {out: 'heal', kind: 'driver', from: 'Critical', to: 'Major'}, pre(1), {level: 3, gold: 100, cycles: 2, tag: 'Trauma surgeon'}),
  C('PHY-A07', 'Extended Rehabilitation', 'project', {out: 'heal', kind: 'driver', from: 'Major', to: 'Healthy'}, std(1, 1), {level: 2, gold: 50, cycles: 2, tag: 'Rehabilitation'}),
  C('PHY-P03', 'Emergency Medicine', 'survive', {target: 'driver'}, [10, 20, 30], {tag: 'Trauma surgeon'}),
  C('PHY-P04', 'Medical Supervision', 'recover', {kind: 'driver', field: 'condition', facility: 'infirmary'}, [5, 10, 15]),
  C('PHY-P05', 'Physical Rehabilitation', 'recover', {kind: 'driver', field: 'fatigue', facility: 'infirmary'}, [5, 10, 15], {tag: 'Rehabilitation'}),
  C('PHY-P06', 'Psychological Care', 'recover', {kind: 'driver', field: 'strain', facility: 'infirmary'}, [5, 10, 15], {tag: 'Rehabilitation'}),
  C('PHY-P07', 'Accelerated Recovery', 'amp', {scope: 'self', of: ['care']}, [10, 20, 30]),
  C('PHY-P08', 'Combat Trauma Preparation', 'race', {param: 'taken'}, [3, 6, 10], {tag: 'Trauma surgeon'}),
  C('PHY-P09', 'Impact Trauma Preparation', 'race', {param: 'taken'}, [3, 6, 10]),
  C('PHY-P10', 'Medical Connections', 'discount', {cat: 'treatDriver'}, [5, 10, 15]),
  C('PHY-P12', 'Medical Organization', 'wc', {}, fix(1)),
  // ---- Chariot Engineer (Workshop, Stage 4) ---------------------------------------------------
  C('ENG-A01', 'Fitting Fabrication', 'fabricate', {}, fix(1), A(1, {tag: 'Harness maker'})),
  C('ENG-A02', 'Precision Fabrication', 'fabricate', {}, std(1, 1), A(2, {level: 3})),
  C('ENG-A03', 'Masterwork Fabrication', 'project', {out: 'fitting'}, pre(1), {level: 5, cycles: 2}),
  C('ENG-A04', 'Lightweight Conversion', 'project', {out: 'enhance'}, std(1, 1), {level: 3, cycles: 1}),
  C('ENG-A05', 'Structural Reinforcement', 'project', {out: 'enhance'}, std(1, 1), {level: 3, cycles: 1, tag: 'Armorer'}),
  C('ENG-A06', 'Handling Conversion', 'project', {out: 'enhance'}, std(1, 1), {level: 3, cycles: 1}),
  C('ENG-P01', 'Lightweight Engineering', 'race', {param: 'accel'}, [2, 4, 6]),
  C('ENG-P02', 'Precision Engineering', 'race', {param: 'steer'}, [2, 4, 6], {tag: 'Harness maker'}),
  C('ENG-P03', 'Low-Resistance Design', 'race', {param: 'top'}, [2, 4, 6]),
  C('ENG-P04', 'Traction Engineering', 'race', {param: 'grip'}, [3, 5, 8]),
  C('ENG-P05', 'Brake Optimization', 'race', {param: 'brake'}, [3, 5, 8]),
  C('ENG-P06', 'Structural Engineering', 'race', {param: 'wear'}, [3, 6, 10], {tag: 'Armorer'}),
  C('ENG-P07', 'Harness Optimization', 'race', {param: 'drain'}, [3, 6, 10], {tag: 'Harness maker'}),
  C('ENG-P08', 'Fitting Optimization', 'fitAmp', {of: 'all'}, [3, 5, 8]),
  C('ENG-P09', 'Material Efficiency', 'discount', {cat: 'fabricate'}, [5, 10, 15]),
  C('ENG-P10', 'Production Management', 'wc', {}, fix(1)),
  C('ENG-P11', 'Engineering Contacts', 'discount', {cat: 'fitting'}, [5, 10, 15]),
  // ---- Weaponsmith (Workshop, Stage 4) -------------------------------------------------------------
  C('WPN-A07', 'Offensive Fitting Fabrication', 'fabricate', {}, std(1, 1), A(2, {level: 3, tag: 'Bladesmith'})),
  C('WPN-A08', 'Masterwork Modification', 'project', {out: 'enhance'}, pre(1), {level: 5, cycles: 2, tag: 'Bladesmith'}),
  C('WPN-P01', 'Tempered Steel', 'race', {param: 'weapon'}, [3, 5, 8], {tag: 'Bowyer'}),
  C('WPN-P11', 'Forge Organization', 'wc', {}, fix(1)),
  C('WPN-P12', 'Offensive Engineering', 'fitAmp', {of: 'offense'}, [3, 5, 8], {tag: 'Bladesmith'}),
  // ---- Enchanter (Enchanting Chamber, Stage 4) ------------------------------------------------------
  C('ENC-A01', 'Lesser Protection Rune', 'enhance', {}, fix(1), A(1, {tag: 'Runesmith'})),
  C('ENC-A02', 'Lesser Performance Rune', 'enhance', {}, fix(1), A(1, {tag: 'Runesmith'})),
  C('ENC-A03', 'Offensive Enchantment', 'enhance', {}, std(1, 1), A(2, {level: 2})),
  C('ENC-A04', 'Greater Protection Rune', 'project', {out: 'enhance'}, std(1, 1), {level: 2, cycles: 1}),
  C('ENC-A05', 'Greater Performance Rune', 'project', {out: 'enhance'}, std(1, 1), {level: 2, cycles: 1}),
  C('ENC-A06', 'Resource Enchantment', 'project', {out: 'enhance'}, std(1, 1), {level: 2, cycles: 1}),
  C('ENC-A07', 'Enchantment Removal', 'unenchant', {}, fix(1), A(1)),
  C('ENC-A08', 'Enchantment Transference', 'project', {out: 'transfer'}, pre(1), {level: 3, gold: 100, cycles: 1}),
  C('ENC-A09', 'Masterwork Enchantment', 'project', {out: 'enhance'}, pre(1), {level: 3, cycles: 2, tag: 'Runesmith'}),
  C('ENC-A10', 'Arcane Reforging', 'project', {out: 'reforge'}, pre(1), {level: 3, cycles: 1}),
  C('ENC-P01', 'Arcane Warding', 'fitAmp', {of: 'protective'}, [3, 5, 8]),
  C('ENC-P02', 'Performance Artifice', 'fitAmp', {of: 'performance'}, [3, 5, 8], {tag: 'Runesmith'}),
  C('ENC-P03', 'Offensive Artifice', 'fitAmp', {of: 'offensive'}, [3, 5, 8]),
  C('ENC-P04', 'Efficient Runes', 'fitAmp', {of: 'resource'}, [5, 10, 15]),
  C('ENC-P05', 'Arcane Reinforcement', 'race', {param: 'collision'}, [3, 5, 8]),
  C('ENC-P06', 'Preservation Magic', 'race', {param: 'wearRate'}, [3, 6, 10]),
  C('ENC-P07', 'Windbinding', 'race', {param: 'accel'}, [2, 4, 6]),
  C('ENC-P08', 'Binding Stability', 'race', {param: 'stability'}, [2, 4, 6]),
  C('ENC-P09', 'Reagent Conservation', 'discount', {cat: 'enchant'}, [5, 10, 15], {tag: 'Runesmith'}),
  C('ENC-P11', 'Chamber Organization', 'wc', {}, fix(1)),
  // ---- Mage (Enchanting Chamber, Stage 4) -------------------------------------------------------------
  C('MAG-A01', 'Haste Preparation', 'prep', {params: ['accel']}, [3, 5, 8], A(1, {gold: 20})),
  C('MAG-A02', 'Arcane Protection', 'prep', {params: ['taken']}, [3, 5, 8], A(1, {gold: 20, tag: 'Ward-caster'})),
  C('MAG-A03', 'Mental Clarity', 'prep', {params: ['strain']}, [5, 8, 12], A(1, {gold: 20})),
  C('MAG-P01', 'Arcane Momentum', 'race', {param: 'surge'}, [3, 5, 8]),
  C('MAG-P02', 'Mystical Focus', 'race', {param: 'strain'}, [3, 5, 8]),
  C('MAG-P03', 'Arcane Resistance', 'race', {param: 'taken'}, [3, 5, 8], {tag: 'Ward-caster'}),
  C('MAG-P06', 'Arcane Stability', 'race', {param: 'disrupt'}, [5, 10, 15]),
  C('MAG-P10', 'Magical Preservation', 'race', {param: 'wearHealthy'}, [5, 8, 12]),
  C('MAG-P12', 'Arcane Organization', 'wc', {}, fix(1)),
  C('MAG-P13', 'Protective Manifestation', 'race', {param: 'absorb'}, [3, 5, 8], {tag: 'Ward-caster'}),
  // ---- Logistics Specialist (Field-Based) ---------------------------------------------------------
  C('LOG-A02', 'Negotiate Beast Purchase', 'voucher', {cat: 'beast'}, [10, 15, 20], A(1, {tag: 'Trader'})),
  C('LOG-A03', 'Negotiate Chariot Purchase', 'voucher', {cat: 'chariot'}, [10, 15, 20], A(1, {tag: 'Trader'})),
  C('LOG-A04', 'Negotiate Service Agreement', 'voucher', {cat: 'service'}, [10, 15, 20], A(1, {tag: 'Quartermaster'})),
  C('LOG-P01', 'Commercial Negotiator', 'discount', {cat: 'market'}, [3, 5, 8], {tag: 'Trader'}),
  C('LOG-P03', 'Livestock Procurement', 'discount', {cat: 'beast'}, [5, 10, 15]),
  C('LOG-P04', 'Chariot Procurement', 'discount', {cat: 'chariot'}, [5, 10, 15]),
  C('LOG-P06', 'Service Negotiator', 'discount', {cat: 'service'}, [5, 10, 15], {tag: 'Quartermaster'}),
  C('LOG-P12', 'Procurement Organization', 'wc', {}, fix(1)),
  // ---- Recruiter (Field-Based) ----------------------------------------------------------------------
  C('REC-A03', 'Contract Negotiation', 'voucher', {cat: 'signing'}, [10, 15, 20], A(1, {tag: 'Talent agent'})),
  C('REC-P01', 'Professional Contacts', 'quality', {}, [5, 10, 15], {tag: 'Talent agent'}),
  C('REC-P03', 'Specialist Network', 'offers', {cat: 'specialist'}, [1, 1, 2], {tag: 'Talent agent'}),
  C('REC-P04', 'Driver Network', 'offers', {cat: 'driver'}, [1, 1, 2], {tag: 'International contacts'}),
  C('REC-P09', 'Contract Negotiator', 'discount', {cat: 'signing'}, [5, 10, 15]),
  C('REC-P12', 'Recruitment Organization', 'wc', {}, fix(1)),
  // ---- Business Manager (Field-Based) -----------------------------------------------------------------
  C('BUS-A01', 'Entry Fee Negotiation', 'voucher', {cat: 'entry'}, [10, 15, 20], A(1, {tag: 'Sponsorship agent'})),
  C('BUS-A04', 'Operating Budget Review', 'upkeepCut', {facility: 'all'}, std(10, 15), A(1, {tag: 'Bookkeeper'})),
  C('BUS-P03', 'Administrative Efficiency', 'upkeep', {facility: 'all'}, [5, 10, 15], {tag: 'Bookkeeper'}),
  C('BUS-P04', 'Entry Fee Connections', 'discount', {cat: 'entry'}, [5, 10, 15], {tag: 'Sponsorship agent'}),
  C('BUS-P05', 'Prize Negotiation', 'award', {what: 'gold'}, [3, 5, 8], {tag: 'Sponsorship agent'}),
  C('BUS-P07', 'Contract Administration', 'discount', {cat: 'signing'}, [5, 10, 15], {tag: 'Bookkeeper'}),
  C('BUS-P12', 'Administrative Organization', 'wc', {}, fix(1)),
  // ---- Publicist (Field-Based) ----------------------------------------------------------------------------
  C('PUB-A02', 'Promotional Campaign', 'prep', {params: ['reputation']}, [5, 10, 15], A(1, {gold: 25, tag: 'Crier'})),
  C('PUB-P01', 'Public Recognition', 'award', {what: 'reputation'}, [3, 5, 8], {tag: 'Crier'}),
  C('PUB-P12', 'Publicity Organization', 'wc', {}, fix(1)),
  // ---- Groundskeeper (Field-Based) ------------------------------------------------------------------------
  C('GRD-A01', 'Routine Facility Maintenance', 'upkeepCut', {facility: 'select'}, [10, 15, 20], A(1, {tag: 'Caretaker'})),
  C('GRD-A02', 'Barn Preparation', 'boost', {kind: 'beast', field: 'condition', facility: 'barn'}, [5, 10, 15], A(1, {tag: 'Stablewright'})),
  C('GRD-A03', 'Quarters Preparation', 'boost', {kind: 'driver', field: 'fatigue', facility: 'bunkhouse'}, [5, 10, 15], A(1)),
  C('GRD-A07', 'Comprehensive Maintenance', 'upkeepCut', {facility: 'all'}, std(10, 15), A(2, {tag: 'Caretaker'})),
  C('GRD-P01', 'Preventative Maintenance', 'upkeep', {facility: 'all'}, [5, 10, 15], {tag: 'Caretaker'}),
  C('GRD-P02', 'Barn Maintenance', 'upkeep', {facility: 'barn'}, [5, 10, 15], {tag: 'Stablewright'}),
  C('GRD-P03', 'Quarters Maintenance', 'upkeep', {facility: 'bunkhouse'}, [5, 10, 15]),
  C('GRD-P04', 'Workshop Maintenance', 'upkeep', {facility: 'workshop'}, [5, 10, 15]),
  C('GRD-P05', 'Training Grounds Maintenance', 'upkeep', {facility: 'yard'}, [5, 10, 15]),
  C('GRD-P06', 'Infirmary Maintenance', 'upkeep', {facility: 'infirmary'}, [5, 10, 15]),
  C('GRD-P07', 'Restful Grounds', 'recover', {kind: 'beast', field: 'fatigue', facility: 'barn'}, [5, 10, 15], {tag: 'Stablewright'}),
  C('GRD-P08', 'Comfortable Accommodation', 'recover', {kind: 'driver', field: 'fatigue', facility: 'bunkhouse'}, [5, 10, 15]),
  C('GRD-P12', 'Grounds Organization', 'wc', {}, fix(1)),
  // ---- Master Builder (Field-Based) -------------------------------------------------------------------------
  C('BLD-A05', 'Accelerated Construction', 'speedup', {of: 'improvement'}, std(1, 1), A(2)),
  C('BLD-A06', 'Storage Expansion', 'project', {out: 'improvement'}, std(1, 1), {cycles: 1, tag: 'Stonemason'}),
  C('BLD-A07', 'Workplace Expansion', 'project', {out: 'improvement'}, std(1, 1), {cycles: 2, tag: 'Architect'}),
  C('BLD-A08', 'Accommodation Expansion', 'project', {out: 'improvement'}, std(1, 1), {cycles: 2, tag: 'Stonemason'}),
  C('BLD-A09', 'Specialized Facility Improvement', 'project', {out: 'improvement'}, pre(1), {cycles: 2, tag: 'Architect'}),
  C('BLD-P01', 'Efficient Construction', 'build', {what: 'build'}, [5, 10, 15], {tag: 'Stonemason'}),
  C('BLD-P02', 'Expansion Expertise', 'build', {what: 'upgrade'}, [5, 10, 15], {tag: 'Architect'}),
  C('BLD-P03', 'Renovation Expertise', 'build', {what: 'improvement'}, [5, 10, 15]),
  C('BLD-P04', 'Durable Construction', 'upkeep', {facility: 'all'}, [3, 6, 10], {tag: 'Stonemason'}),
  C('BLD-P12', 'Building Organization', 'wc', {}, fix(1)),
  // ---- Stable Steward (Field-Based) -------------------------------------------------------------------------
  C('STW-A01', 'Coordinate Work Schedule', 'give', {}, fix(1), A(1, {tag: 'Head of house'})),
  C('STW-A06', 'Project Coordination', 'speedup', {of: 'any'}, std(1, 1), A(2, {gold: 25, tag: 'Quartermaster'})),
  C('STW-P02', 'Coordinated Workshop', 'amp', {scope: 'workshop', of: ['care']}, [5, 10, 15]),
  C('STW-P03', 'Coordinated Barn', 'amp', {scope: 'barn', of: ['care', 'team']}, [5, 10, 15], {tag: 'Head of house'}),
  C('STW-P04', 'Coordinated Training', 'amp', {scope: 'yard', of: ['train', 'balanced']}, [5, 10, 15]),
  C('STW-P05', 'Coordinated Infirmary', 'amp', {scope: 'infirmary', of: ['care']}, [5, 10, 15]),
  C('STW-P12', 'Stewardship', 'wc', {}, fix(1)),
];
// Expertise themes double the draw weight of matching rows. A theme with no tagged row is still a
// valid flavour label.
export const CAPABILITIES = Object.freeze(Object.fromEntries(ROWS.map(r => [r.id, Object.freeze({...r, profession: professionByPrefix(r.id.split('-')[0]).name, live: true})])));
export const CAPABILITY_IDS = Object.freeze(ROWS.map(r => r.id));
export const capabilitiesOf = name => { const p = professionByName(name); return p ? CAPABILITY_IDS.filter(id => id.startsWith(p.prefix + '-')).map(id => CAPABILITIES[id]) : []; };
// First-wave professions: the ones with at least one working capability.
export const WAVE = Object.freeze(PROFESSIONS.filter(p => p.wave && capabilitiesOf(p.name).length).map(p => p.name));
export const strength = (cap, quality) => cap.v[QUALITIES.indexOf(quality)] ?? null;
// The one-line effect text for a capability at a quality (UI and receipts).
export function capabilityText(cap, quality) {
  const v = strength(cap, quality), s = cap.spec, pct = `${v}%`;
  const RACE = {top: 'top speed', accel: 'acceleration', grip: 'grip and handling', drain: 'less Endurance used', strain: 'less Nerve lost', wear: 'less chariot Wear', taken: 'less damage taken', dealt: 'more damage dealt', strategy: 'stronger Strategies', reputation: 'more Series Reputation'};
  for (const [k, c] of Object.entries(CHANNELS)) RACE[k] ??= (c.kind === 'cut' ? 'less ' : '') + c.label.toLowerCase();
  const FIELD = {wear: 'Wear', integrity: 'Integrity', condition: 'Condition', fatigue: 'Fatigue', strain: 'Strain'};
  const CAT = {repair: 'chariot repairs in Town', care: 'beast care in Town', treatBeast: 'beast treatment in Town', treatDriver: 'driver treatment in Town', market: 'Market purchases', beast: 'beast purchases', chariot: 'chariot purchases', service: 'Town Services', signing: 'signing costs', entry: 'Series entry fees', fitting: 'chariot fitting purchases', fabricate: 'fitting fabrication costs', enchant: 'enchantment costs'};
  switch (cap.hook) {
    case 'race': return s.param === 'absorb' ? `Once per race: absorbs the first ${v} points of collision damage` : `+${pct} ${RACE[s.param]} in races`;
    case 'prep': return `Next Series: ${s.params.map(p => `+${pct} ${RACE[p]}`).join(', ')}`;
    case 'care': case 'team': return `${cap.hook === 'team' ? 'Both Turnout beasts' : 'One ' + s.kind}: ${Object.entries(s.fields).map(([k, d]) => `${d > 0 ? '+' : '-'}${v} ${FIELD[k]}`).join(', ')}`;
    case 'heal': return `One ${s.kind}: ${s.from} injury eases one step`;
    case 'train': return `+${v} ${s.attrs.length > 1 ? 'to a chosen rating' : 'to ' + s.attrs[0]} (${s.kind})`;
    case 'balanced': return `+${v} to the three lowest ratings (${s.kind})`;
    case 'fabricate': return 'Makes a fitting in the Workshop (75/70/65% of its Market price)';
    case 'enhance': return 'Applies an enhancement to an owned fitting';
    case 'unenchant': return 'Removes an enchantment, keeping the fitting';
    case 'fitAmp': return `+${pct} ${s.of === 'all' ? '' : s.of === 'offense' ? 'offensive ' : s.of + ' enchantment '}fitting effects`.replace('  ', ' ');
    case 'project': if (s.out === 'fitting') return `${cap.cycles} Cycles: makes a Premium fitting (65% of its Market price)`;
      if (s.out === 'enhance') return `${cap.cycles} Cycle${cap.cycles > 1 ? 's' : ''}: applies an enhancement to an owned fitting`;
      if (s.out === 'transfer') return `${cap.cycles} Cycle: moves an enchantment to another compatible fitting (+${cap.gold} Gold)`;
      if (s.out === 'reforge') return `${cap.cycles} Cycle: replaces an enchantment with another compatible one`;
      return s.out === 'heal' ? `${cap.cycles} Cycles: ${s.kind} from ${s.from} to ${s.to}` : s.out === 'train' ? `${cap.cycles} Cycles: +${v} to a chosen ${s.kind} rating` : `${cap.cycles} Cycle${cap.cycles > 1 ? 's' : ''}: builds a Master Builder improvement`;
    case 'speedup': return 'One Cycle off a project in progress';
    case 'voucher': return `-${pct} on the next ${CAT[s.cat]}`;
    case 'upkeepCut': return `-${pct} on the next ${s.facility === 'all' ? 'facility upkeep' : 'upkeep of one facility'}`;
    case 'recover': return `+${v} ${s.kind} ${FIELD[s.field]} recovery after each Series${s.injured ? ' (injured only)' : ''}`;
    case 'boost': return `+${v} ${s.kind} ${FIELD[s.field]} recovery after the next Series`;
    case 'discount': return `-${pct} ${CAT[s.cat]}`;
    case 'upkeep': return `-${pct} ${s.facility === 'all' ? 'facility' : s.facility} upkeep`;
    case 'build': return `-${pct} facility ${s.what === 'build' ? 'construction' : s.what === 'upgrade' ? 'upgrades' : 'improvements'}`;
    case 'award': return `+${pct} Series ${s.what === 'gold' ? 'Gold' : 'Reputation'}`;
    case 'survive': return `${s.target === 'driver' ? 'Drivers' : 'Beasts'} ${pct} less likely to die in a wreck`;
    case 'offers': return `+${v} ${s.cat} offer${v > 1 ? 's' : ''} at each market renewal`;
    case 'quality': return `+${pct} odds of better recruits`;
    case 'amp': return `+${pct} ${s.scope === 'self' ? 'own' : s.scope} work effectiveness`;
    case 'wc': return '+1 Work Capacity';
    case 'give': return '+1 Work Capacity to another staff member this Cycle';
    default: return cap.name;
  }
}
