// Chariot Fittings catalog (Stage 4, Chariot Fittings handoff v1.1 R1, docs 01 to 03).
// 54 fitting definitions (30 component upgrades, 24 hardware additions) and 15 enhancements,
// entered from reference/fittings_catalog.json and enhancements_catalog.json (R1 descriptors are the
// authoritative data). Leaf module: no game imports, so validation and the arcade can read it.
//
// Row fields
//  F(id, name, kind c|h, slot, tier B|S|P, price, capacity, mass, legality P|C, effects, producer, productionGold)
//    slot: a component slot (kind c) or the hardware mount group (kind h).
//    effects: [designParam, value, condition?, trigger?]; values are relative % unless the param is
//    measured in points (chariot_health, collision_absorption).
//    producer: the staff capability that can fabricate it (null: market only).
//  N(id, name, kind c|e, compatible slots/mounts, legality, price, capability, effects)
//
// Mass is kept as data only: the arcade race has no mass model (the sim layer is on hold), so the
// listed effects carry each item's trade-off. Combat rating contribution is zero for every row (R1).

export const COMPONENT_SLOTS = Object.freeze(['wheels', 'axle', 'hubs', 'frame', 'body', 'drawpole', 'yoke', 'harness', 'platform', 'controls']);
export const SLOT_NAMES = Object.freeze({wheels: 'Wheels', axle: 'Axle', hubs: 'Hubs and bearings', frame: 'Frame', body: 'Body', drawpole: 'Drawpole', yoke: 'Yoke', harness: 'Harness', platform: 'Platform', controls: 'Controls'});
export const MOUNT_GROUPS = Object.freeze(['side_guard', 'front_guard', 'driver_guard', 'beast_guard', 'wheel_guard', 'wheel_contact', 'side_contact', 'weapon_mount', 'stabilizer', 'brake', 'traction', 'lubrication', 'repair', 'supplies', 'arcane']);
export const MOUNT_NAMES = Object.freeze({side_guard: 'Side guard', front_guard: 'Front guard', driver_guard: 'Driver guard', beast_guard: 'Beast guard', wheel_guard: 'Wheel guard', wheel_contact: 'Wheel weapon', side_contact: 'Side weapon', weapon_mount: 'Weapon mount', stabilizer: 'Stabilizer', brake: 'Brake', traction: 'Traction', lubrication: 'Lubrication', repair: 'Repair', supplies: 'Supplies', arcane: 'Arcane'});
// Symmetric conflicts between mount groups (one item per group is the base rule).
export const MOUNT_CONFLICTS = Object.freeze([['wheel_guard', 'wheel_contact'], ['traction', 'wheel_contact']]);
export const mountConflict = (a, b) => MOUNT_CONFLICTS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
// Hardware capacity per chariot model (Mack's default: Speed 4, Basic 6, Combat 8).
export const MODEL_CAPACITY = Object.freeze({speed: 4, basic: 6, combat: 8});
export const TIERS = Object.freeze({B: 'Budget', S: 'Standard', P: 'Premium'});

// Race channel: every design parameter maps to one key of the frozen race modifiers (x.m6.staff.race,
// read by arcade/mastery.js and race.js). kind 'gain' = bigger is better, 'cut' = a reduction
// (stored as a positive fraction), 'pts' = once-per-race trigger points. cap = the R1 cap on the
// beneficial contribution of new systems (equipment, staff, preparations) together.
export const CHANNELS = Object.freeze({
  top: {kind: 'gain', cap: 0.15, label: 'Top speed'}, accel: {kind: 'gain', cap: 0.15, label: 'Acceleration'},
  grip: {kind: 'gain', cap: 0.2, label: 'Grip'}, steer: {kind: 'gain', cap: 0.2, label: 'Handling'}, brake: {kind: 'gain', cap: 0.2, label: 'Braking'},
  rough: {kind: 'gain', cap: 0.2, label: 'Grip on rough ground'}, surge: {kind: 'gain', cap: 0.15, label: 'Acceleration above 75% Endurance'},
  stability: {kind: 'gain', cap: 0.2, label: 'Stability'}, rolling: {kind: 'gain', cap: 0.2, label: 'Rolling efficiency'}, protection: {kind: 'gain', cap: 0.25, label: 'Protection'},
  dealt: {kind: 'gain', cap: 0.2, label: 'Damage dealt'}, contact: {kind: 'gain', cap: 0.2, label: 'Ram damage'}, weapon: {kind: 'gain', cap: 0.2, label: 'Weapon damage'},
  strategy: {kind: 'gain', cap: 0.25, label: 'Strategy effect'}, itemStr: {kind: 'gain', cap: 0.25, label: 'Race supply strength'}, itemDur: {kind: 'gain', cap: 0.25, label: 'Race supply duration'},
  drain: {kind: 'cut', cap: 0.25, label: 'Endurance use'}, strain: {kind: 'cut', cap: 0.25, label: 'Nerve use'}, wear: {kind: 'cut', cap: 0.25, label: 'Chariot damage taken'},
  wearRate: {kind: 'cut', cap: 0.25, label: 'Wear gained'}, wearHealthy: {kind: 'cut', cap: 0.25, label: 'Wear gained above 75% chariot health'},
  taken: {kind: 'cut', cap: 0.25, label: 'Damage taken'}, collision: {kind: 'cut', cap: 0.25, label: 'Collision damage taken'},
  driverHit: {kind: 'cut', cap: 0.25, label: 'Weapon damage to the driver'}, beastHit: {kind: 'cut', cap: 0.25, label: 'Attack damage to the beasts'},
  disrupt: {kind: 'cut', cap: 0.25, label: 'Knock from collisions'},
  absorb: {kind: 'pts', cap: 10, label: 'Absorbs the first collision (points)'}, repair: {kind: 'pts', cap: 8, label: 'Emergency repair below 25% chariot health (points)'},
});
export const CHANNEL_KEYS = Object.freeze(Object.keys(CHANNELS));
// Design parameter -> [channel, sign]. sign +1: a positive value is a benefit; -1: a negative value
// (a reduction) is the benefit. Conditions pick a separate channel. Unmapped params are unsupported.
export const PARAM_MAP = Object.freeze({
  top_speed: ['top', 1], acceleration: ['accel', 1], handling: ['steer', 1], grip: ['grip', 1], braking: ['brake', 1],
  stability: ['stability', 1], rolling_efficiency: ['rolling', 1], protection: ['protection', 1],
  durability: ['wear', 1], wear_accumulation: ['wearRate', -1], endurance_cost: ['drain', -1], nerve_cost: ['strain', -1],
  incoming_damage: ['taken', -1], incoming_collision_damage: ['collision', -1], incoming_driver_attack_damage: ['driverHit', -1],
  incoming_beast_attack_damage: ['beastHit', -1], collision_disruption: ['disrupt', -1],
  contact_damage: ['contact', 1], weapon_damage: ['weapon', 1], consumable_strength: ['itemStr', 1], consumable_duration: ['itemDur', 1],
  collision_absorption: ['absorb', 1], chariot_health: ['repair', 1], beast_wreck_fatality: ['surviveBeast', -1],
});
const CONDITIONS = Object.freeze({supported_rough_surface: {grip: 'rough'}, endurance_above_75_percent: {acceleration: 'surge'}, chariot_health_above_75_percent: {wear_accumulation: 'wearHealthy'}});
// Params with no race hook in this build: rows that need one stay out of the market (R1 EQ22).
export const UNSUPPORTED = Object.freeze(['active_ability_strength', 'driver_severe_injury_probability']);
// Offensive params (Weaponsmith's Offensive Engineering scales these).
export const OFFENSIVE = Object.freeze(['contact', 'weapon']);
// One effect row -> {channel, benefit (fraction or points, signed), points} or null when unsupported.
export function channelOf([param, value, condition = null]) {
  if (UNSUPPORTED.includes(param)) return null;
  const m = PARAM_MAP[param]; if (!m) return null;
  const key = condition ? CONDITIONS[condition]?.[param] : m[0];
  if (!key) return null;
  const pts = key === 'absorb' || key === 'repair';
  return {channel: key, benefit: pts ? value : m[1] * value / 100, points: pts};
}
// Enchantment families (Enchanter amplifiers ENC-P01 to P04).
export const ENCHANT_FAMILY = Object.freeze({'ENH-005': 'protective', 'ENH-008': 'protective', 'ENH-014': 'protective', 'ENH-006': 'performance', 'ENH-009': 'performance', 'ENH-013': 'performance', 'ENH-015': 'performance', 'ENH-007': 'offensive', 'ENH-010': 'resource', 'ENH-011': 'resource', 'ENH-012': 'resource'});

const fx = list => Object.freeze(list.map(r => Object.freeze(r)));
const F = (id, name, kind, slot, tier, price, capacity, mass, legal, effects, producer, productionGold) => {
  const e = fx(effects), supported = e.every(r => channelOf(r));
  return Object.freeze({id, name, kind: kind === 'c' ? 'component' : 'hardware', slot, tier: TIERS[tier], price, capacity, mass, combatOnly: legal === 'C', effects: e, producer, productionGold, live: supported});
};
const N = (id, name, kind, compatible, legal, price, capability, effects) => Object.freeze({id, name, kind: kind === 'c' ? 'conventional' : 'enchantment', compatible: Object.freeze(compatible), combatOnly: legal === 'C', price, capability, effects: fx(effects), family: ENCHANT_FAMILY[id] ?? null, live: effects.every(r => channelOf(r))});

const FITTING_ROWS = [
  F("FIT-001", "Ashwood Racing Wheels", 'c', 'wheels', 'B', 100, 0, 0, 'P', [["acceleration", 4], ["durability", -3]], "ENG-A01", 75),
  F("FIT-002", "Terrain Grip Wheels", 'c', 'wheels', 'S', 275, 0, 4, 'P', [["grip", 8], ["top_speed", -2]], "ENG-A02", 193),
  F("FIT-003", "Silverrim Sprint Wheels", 'c', 'wheels', 'P', 425, 0, 0, 'P', [["top_speed", 6], ["acceleration", 5], ["wear_accumulation", 8]], "ENG-A03", 277),
  F("FIT-004", "Ironbound Axle", 'c', 'axle', 'B', 100, 0, 5, 'P', [["durability", 5], ["acceleration", -2]], "ENG-A01", 75),
  F("FIT-005", "Precision Axle", 'c', 'axle', 'S', 275, 0, 2, 'P', [["rolling_efficiency", 8], ["wear_accumulation", -5]], "ENG-A02", 193),
  F("FIT-006", "Flexsteel Axle", 'c', 'axle', 'P', 425, 0, 6, 'P', [["stability", 10], ["durability", 6], ["top_speed", -2]], "ENG-A03", 277),
  F("FIT-007", "Bronze Bushings", 'c', 'hubs', 'B', 100, 0, 1, 'P', [["wear_accumulation", -4]], "ENG-A01", 75),
  F("FIT-008", "Precision Bearing Hubs", 'c', 'hubs', 'S', 275, 0, 2, 'P', [["rolling_efficiency", 7], ["acceleration", 3]], "ENG-A02", 193),
  F("FIT-009", "Sealed Racing Hubs", 'c', 'hubs', 'P', 425, 0, 3, 'P', [["wear_accumulation", -12], ["rolling_efficiency", 6]], "ENG-A03", 277),
  F("FIT-010", "Braced Timber Frame", 'c', 'frame', 'B', 100, 0, 5, 'P', [["durability", 6], ["acceleration", -2]], "ENG-A01", 75),
  F("FIT-011", "Light Laminate Frame", 'c', 'frame', 'S', 275, 0, 0, 'P', [["acceleration", 7], ["durability", -5]], "ENG-A02", 193),
  F("FIT-012", "Guildsteel Frame", 'c', 'frame', 'P', 425, 0, 9, 'P', [["durability", 12], ["stability", 5], ["acceleration", -3]], "ENG-A03", 277),
  F("FIT-013", "Leather-Sided Body", 'c', 'body', 'B', 100, 0, 2, 'P', [["protection", 4]], "ENG-A01", 75),
  F("FIT-014", "Armored Racing Body", 'c', 'body', 'S', 275, 0, 9, 'P', [["protection", 10], ["top_speed", -3]], "ENG-A02", 193),
  F("FIT-015", "Layered Composite Body", 'c', 'body', 'P', 425, 0, 5, 'P', [["protection", 12], ["stability", 4], ["wear_accumulation", 4]], "ENG-A03", 277),
  F("FIT-016", "Reinforced Drawpole", 'c', 'drawpole', 'B', 100, 0, 3, 'P', [["durability", 4], ["stability", 3]], "ENG-A01", 75),
  F("FIT-017", "Flexible Coupling Pole", 'c', 'drawpole', 'S', 275, 0, 3, 'P', [["handling", 7], ["acceleration", -2]], "ENG-A02", 193),
  F("FIT-018", "Precision Transfer Pole", 'c', 'drawpole', 'P', 425, 0, 2, 'P', [["acceleration", 5], ["endurance_cost", -5]], "ENG-A03", 277),
  F("FIT-019", "Balanced Yoke", 'c', 'yoke', 'B', 100, 0, 1, 'P', [["stability", 4]], "ENG-A01", 75),
  F("FIT-020", "Articulated Yoke", 'c', 'yoke', 'S', 275, 0, 3, 'P', [["handling", 6], ["endurance_cost", -5]], "ENG-A02", 193),
  F("FIT-021", "Twin-Pull Racing Yoke", 'c', 'yoke', 'P', 425, 0, 2, 'P', [["acceleration", 4], ["nerve_cost", -8]], "ENG-A03", 277),
  F("FIT-022", "Padded Harness", 'c', 'harness', 'B', 100, 0, 2, 'P', [["endurance_cost", -5]], "ENG-A01", 75),
  F("FIT-023", "Endurance Harness", 'c', 'harness', 'S', 275, 0, 3, 'P', [["endurance_cost", -10], ["acceleration", -2]], "ENG-A02", 193),
  F("FIT-024", "Silksteel Racing Harness", 'c', 'harness', 'P', 425, 0, 1, 'P', [["endurance_cost", -12], ["acceleration", 2], ["protection", -4]], "ENG-A03", 277),
  F("FIT-025", "Padded Footboard", 'c', 'platform', 'B', 100, 0, 2, 'P', [["stability", 4]], "ENG-A01", 75),
  F("FIT-026", "Shock-Damped Platform", 'c', 'platform', 'S', 275, 0, 4, 'P', [["collision_disruption", -10], ["handling", 3]], "ENG-A02", 193),
  F("FIT-027", "Floating Racing Platform", 'c', 'platform', 'P', 425, 0, 5, 'P', [["collision_disruption", -15], ["stability", 8], ["wear_accumulation", 4]], "ENG-A03", 277),
  F("FIT-028", "Braided Racing Reins", 'c', 'controls', 'B', 100, 0, 0, 'P', [["handling", 4]], "ENG-A01", 75),
  F("FIT-029", "Precision Control Rig", 'c', 'controls', 'S', 275, 0, 1, 'P', [["handling", 7], ["nerve_cost", -4]], "ENG-A02", 193),
  F("FIT-030", "Masterwork Control Rig", 'c', 'controls', 'P', 425, 0, 2, 'P', [["handling", 10], ["nerve_cost", -8], ["wear_accumulation", 3]], "ENG-A03", 277),
  F("FIT-031", "Protective Plating", 'h', 'side_guard', 'S', 300, 2, 8, 'P', [["incoming_damage", -8]], "ENG-A02", 210),
  F("FIT-032", "Heavy Mantlet", 'h', 'side_guard', 'P', 475, 3, 14, 'P', [["incoming_damage", -13], ["acceleration", -4]], "ENG-A03", 309),
  F("FIT-033", "Wheel Guards", 'h', 'wheel_guard', 'B', 100, 1, 4, 'P', [["collision_disruption", -6]], "ENG-A01", 75),
  F("FIT-034", "Reinforced Bumper", 'h', 'front_guard', 'S', 300, 2, 7, 'P', [["incoming_collision_damage", -9]], "ENG-A02", 210),
  F("FIT-035", "Driver Shield", 'h', 'driver_guard', 'S', 275, 1, 4, 'P', [["incoming_driver_attack_damage", -8]], "ENG-A02", 193),
  F("FIT-036", "Beast Guard", 'h', 'beast_guard', 'S', 300, 2, 6, 'P', [["incoming_beast_attack_damage", -10]], "ENG-A02", 210),
  F("FIT-037", "Ramming Head", 'h', 'front_guard', 'P', 475, 3, 10, 'C', [["contact_damage", 10], ["wear_accumulation", 5]], null, 0),
  F("FIT-038", "Wheel Blades", 'h', 'wheel_contact', 'S', 300, 2, 5, 'C', [["contact_damage", 7], ["wear_accumulation", 5]], "WPN-A07", 210),
  F("FIT-039", "Bloodspike Hubs", 'h', 'wheel_contact', 'B', 100, 1, 3, 'C', [["contact_damage", 4], ["wear_accumulation", 4]], "WPN-A07", 75),
  F("FIT-040", "Striking Rails", 'h', 'side_contact', 'S', 300, 2, 6, 'C', [["contact_damage", 6], ["handling", -2]], "WPN-A07", 210),
  F("FIT-041", "Weapon Bracket", 'h', 'weapon_mount', 'S', 275, 1, 2, 'C', [["weapon_damage", 5]], "WPN-A07", 193),
  F("FIT-042", "Stabilization Struts", 'h', 'stabilizer', 'S', 300, 2, 6, 'P', [["stability", 8], ["handling", 4]], "ENG-A02", 210),
  F("FIT-043", "Shock Absorber Assembly", 'h', 'stabilizer', 'P', 450, 2, 5, 'P', [["collision_disruption", -12]], "ENG-A03", 293),
  F("FIT-044", "Brake Assembly", 'h', 'brake', 'S', 275, 1, 3, 'P', [["braking", 8]], "ENG-A02", 193),
  F("FIT-045", "Traction Studs", 'h', 'traction', 'B', 100, 1, 3, 'P', [["grip", 10, "supported_rough_surface", null], ["top_speed", -3]], "ENG-A01", 75),
  F("FIT-046", "Constant-Feed Lubricator", 'h', 'lubrication', 'P', 425, 1, 2, 'P', [["wear_accumulation", -8], ["wear_accumulation", -4, "chariot_health_above_75_percent", null]], "ENG-A03", 277),
  F("FIT-047", "Emergency Repair Assembly", 'h', 'repair', 'P', 450, 2, 5, 'P', [["chariot_health", 8, null, "surviving_damage_crosses_below_25_percent"]], "ENG-A03", 293),
  F("FIT-048", "Supply Rack", 'h', 'supplies', 'B', 100, 1, 2, 'P', [["consumable_strength", 8]], "ENG-A01", 75),
  F("FIT-049", "Alchemical Injector", 'h', 'supplies', 'P', 450, 2, 3, 'P', [["consumable_duration", 15]], "ENG-A03", 293),
  F("FIT-050", "Quick-Release Rig", 'h', 'beast_guard', 'S', 275, 1, 2, 'P', [["beast_wreck_fatality", -10]], "ENG-A02", 193),
  F("FIT-051", "Emergency Warding Plate", 'h', 'arcane', 'P', 450, 2, 4, 'P', [["collision_absorption", 10, null, "first_qualifying_collision"]], "ENG-A03", 293),
  F("FIT-052", "Arcane Conduit", 'h', 'arcane', 'P', 450, 2, 3, 'P', [["active_ability_strength", 6, "eligible_enchanted_fitting_installed", null]], "ENG-A03", 293),
  F("FIT-053", "Counterbalance Weights", 'h', 'stabilizer', 'B', 100, 1, 5, 'P', [["handling", 5], ["acceleration", -2]], "ENG-A01", 75),
  F("FIT-054", "Reinforced Railings", 'h', 'driver_guard', 'B', 100, 1, 4, 'P', [["driver_severe_injury_probability", -8]], "ENG-A01", 75),
];
const ENHANCEMENT_ROWS = [
  N("ENH-001", "Precision Balance", 'c', ["wheels", "hubs", "axle"], 'P', 100, 'ENG-A06', [["handling", 3]]),
  N("ENH-002", "Lightweight Treatment", 'c', ["frame", "body", "drawpole"], 'P', 125, 'ENG-A04', [["acceleration", 4], ["durability", -3]]),
  N("ENH-003", "Structural Bracing", 'c', ["frame", "body", "axle"], 'P', 125, 'ENG-A05', [["durability", 6], ["acceleration", -2]]),
  N("ENH-004", "Keen Finish", 'c', ["wheel_contact", "side_contact"], 'C', 125, 'WPN-A08', [["contact_damage", 4]]),
  N("ENH-005", "Lesser Warding Rune", 'e', ["body", "side_guard", "front_guard"], 'P', 75, 'ENC-A01', [["incoming_damage", -3]]),
  N("ENH-006", "Lesser Wind Rune", 'e', ["wheels", "axle"], 'P', 75, 'ENC-A02', [["acceleration", 3]]),
  N("ENH-007", "Thunderbrand", 'e', ["wheel_contact", "side_contact", "weapon_mount"], 'C', 125, 'ENC-A03', [["contact_damage", 5]]),
  N("ENH-008", "Greater Warding Rune", 'e', ["body", "side_guard", "front_guard"], 'P', 150, 'ENC-A04', [["incoming_damage", -6]]),
  N("ENH-009", "Greater Wind Rune", 'e', ["wheels", "axle"], 'P', 150, 'ENC-A05', [["top_speed", 4], ["wear_accumulation", 3]]),
  N("ENH-010", "Rune of Sustenance", 'e', ["harness", "yoke"], 'P', 150, 'ENC-A06', [["endurance_cost", -6]]),
  N("ENH-011", "Rune of Preservation", 'e', ["axle", "hubs"], 'P', 150, 'ENC-A06', [["wear_accumulation", -6]]),
  N("ENH-012", "Rune of Resolve", 'e', ["controls", "harness"], 'P', 150, 'ENC-A06', [["nerve_cost", -6]]),
  N("ENH-013", "Stormbound Rune", 'e', ["wheels", "traction"], 'P', 250, 'ENC-A09', [["grip", 10, "supported_rough_surface", null]]),
  N("ENH-014", "Mercy Rune", 'e', ["body", "driver_guard"], 'P', 250, 'ENC-A09', [["collision_absorption", 6, null, "first_qualifying_collision"]]),
  N("ENH-015", "Surge Rune", 'e', ["frame", "drawpole"], 'P', 250, 'ENC-A09', [["acceleration", 6, "endurance_above_75_percent", null]]),
];
export const FITTINGS = Object.freeze(Object.fromEntries(FITTING_ROWS.map(r => [r.id, r])));
export const FITTING_IDS = Object.freeze(Object.keys(FITTINGS));
export const ENHANCEMENTS = Object.freeze(Object.fromEntries(ENHANCEMENT_ROWS.map(r => [r.id, r])));
export const ENHANCEMENT_IDS = Object.freeze(Object.keys(ENHANCEMENTS));
// The definitions on sale and in play: every effect has a working hook.
export const LIVE_FITTINGS = Object.freeze(FITTING_IDS.filter(id => FITTINGS[id].live));
export const enhanceFits = (enh, def) => !!(enh && def) && enh.compatible.includes(def.slot);

// Plain text for one effect row, for cards and tooltips.
const PLAIN = {top_speed: 'top speed', acceleration: 'acceleration', handling: 'handling', grip: 'grip', braking: 'braking', stability: 'stability', rolling_efficiency: 'rolling efficiency', protection: 'protection', durability: 'durability (less chariot damage)', wear_accumulation: 'Wear gained', endurance_cost: 'Endurance use', nerve_cost: 'Nerve use', incoming_damage: 'damage taken', incoming_collision_damage: 'collision damage taken', incoming_driver_attack_damage: 'weapon damage to the driver', incoming_beast_attack_damage: 'attack damage to the beasts', collision_disruption: 'knock from collisions', contact_damage: 'ram damage dealt', weapon_damage: 'weapon damage dealt', consumable_strength: 'race supply strength', consumable_duration: 'race supply duration', beast_wreck_fatality: 'beast death odds in a wreck', active_ability_strength: 'Active Ability strength', driver_severe_injury_probability: 'severe driver injury odds'};
const WHEN = {supported_rough_surface: ' on rough ground', endurance_above_75_percent: ' while Endurance is above 75%', chariot_health_above_75_percent: ' while the chariot is above 75% health', eligible_enchanted_fitting_installed: ' with an enchanted fitting installed'};
export function effectText([param, value, condition = null]) {
  if (param === 'chariot_health') return `Once per race: repairs ${value} chariot health when it first drops below 25%`;
  if (param === 'collision_absorption') return `Once per race: absorbs up to ${value} damage from the first collision`;
  return `${value > 0 ? '+' : ''}${value}% ${PLAIN[param] ?? param}${condition ? WHEN[condition] ?? '' : ''}`;
}
