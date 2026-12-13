// The live race's tunable numbers (Dev Tools, pending item 46). They used to sit inside race.js;
// here each table registers with the tuning registry, so the Dev Tools can list and change it.
// race.js reads them when a race starts. Values are as balanced so far; a saved tune replaces them.
import {tuneGroup} from '../config/tuning.js';
import {SUPPLIES} from './consumables.js';

// ---- Racing
// AI tuning (balance pass 2026-11-30): corner margin, whip threshold, and a pack effect that lets
// rivals behind the player close up (up to bandMax) and eases those far ahead
export const AI = tuneGroup('racing', 'ai', 'Rival driving', {cornerK: 1, margin: 1.04, whip: 35, paceAdd: 0.025, band: 0.00025, bandUp: 0.05, bandMax: 0.035, drift: 1.9, scrub: 4, dmg: 1.15, attack: 1.2, hunt: 0.3}, [
  ['cornerK', 'Corner speed judgement (x)', 0.5, 1.5, 0.01], ['margin', 'Corner safety margin (x)', 0.9, 1.2, 0.005], ['whip', 'Whip while stamina above', 0, 100, 1],
  ['paceAdd', 'Pace push (+)', -0.1, 0.1, 0.005], ['band', 'Pack effect per metre from the player', 0, 0.001, 0.00001], ['bandUp', 'Pack catch-up cap (behind the player)', 0, 0.2, 0.005],
  ['bandMax', 'Pack ease-off cap (ahead of the player)', 0, 0.2, 0.005], ['drift', 'Lane drift speed', 0, 5, 0.1], ['scrub', 'Speed scrub when off line', 0, 10, 0.1],
  ['dmg', 'Rival damage dealt (x)', 0, 3, 0.05], ['attack', 'Attack urge (x)', 0, 3, 0.05], ['hunt', 'Hunting the player', 0, 1, 0.01],
]);

// speed, whip, steering and stamina for every turnout
export const DRIVE = tuneGroup('racing', 'drive', 'Speed, whip and steering', {
  whipTop: 0.12, whipAccel: 1.35, draft: 0.08, brake: 22, coast: 2.5,
  steerBase: 1.5, steerFallFrom: 12, steerFall: 0.0275, steerFloor: 0.3125, settleSteering: 0.35, settle: 1.4,
}, [
  ['whipTop', 'Whip top-speed boost', 0, 0.4, 0.005], ['whipAccel', 'Whip acceleration (x)', 1, 2.5, 0.01], ['draft', 'Slipstream top-speed boost', 0, 0.3, 0.005],
  ['brake', 'Braking force', 5, 60, 0.5], ['coast', 'Coasting slowdown', 0, 10, 0.1],
  ['steerBase', 'Steering rate', 0.5, 3, 0.05], ['steerFallFrom', 'Steering falls off above speed', 0, 40, 0.5], ['steerFall', 'Steering fall-off per unit of speed', 0, 0.08, 0.0005],
  ['steerFloor', 'Steering floor at top speed', 0.1, 1, 0.005], ['settleSteering', 'Heading settle while steering', 0, 2, 0.05], ['settle', 'Heading settle when straight', 0, 4, 0.05],
]);
export const STAMINA = tuneGroup('racing', 'stamina', 'In-race stamina (the wind bar)', {
  whipDrain: 22, regen: 7, tiredBelow: 20, tiredFloor: 0.88, startPerFatigue: 0.5, startMin: 30,
}, [
  ['whipDrain', 'Stamina worth of one second of whip (sets the Surge refill pace)', 0, 60, 0.5], ['regen', 'Stamina regained per second', 0, 20, 0.1],
  ['tiredBelow', 'Beasts tire below stamina', 0, 60, 1], ['tiredFloor', 'Top speed when stamina is empty (x)', 0.5, 1, 0.01],
  ['startPerFatigue', 'Starting stamina lost per point of career fatigue', 0, 1.5, 0.05], ['startMin', 'Starting stamina never below', 0, 100, 1],
]);
// Surge (pending item 22c, Mack 2026-12-13): the whip is one press, not held. Each press spends one
// Surge for `time` seconds of whip speed (DRIVE.whipTop / whipAccel). Surges come back one at a time
// at the pace stamina would: one for every whip-press worth of stamina regained (whipDrain x time).
// How many a pair of beasts carries is set by species, the reverse of their staying power: the
// horse is the balanced median, sprinters get more, distance and endurance beasts fewer.
export const SURGE_SPECIES = [
  ['B01', 'Horse', 'balanced median: the yardstick'],
  ['B02', 'Storm Elk', 'long bounding stride, built for distance'],
  ['B03', 'Crown Boar', 'rapid forceful strides, short hard bursts'],
  ['B04', 'Meadowstrider', 'light elastic sprinter, quick feet'],
  ['B05', 'Racing Ram', 'short explosive strides, the hardest burster'],
  ['B06', "Grun'Jho", 'heavy rolling gallop, sudden acceleration but a big frame to carry'],
  ['B07', 'Dire Wolf', 'pack runner, a distance trotter'],
  ['B08', 'Wingless Drake', 'cold-blooded bounder, explosive but quick to tire'],
  ['B09', 'Sunhorn', 'long efficient desert stride, the endurance beast'],
];
export const SURGE = tuneGroup('racing', 'surge', 'Surge (whip presses)', {
  time: 2, B01: 4, B02: 3, B03: 5, B04: 5, B05: 6, B06: 4, B07: 3, B08: 6, B09: 2,
}, [
  ['time', 'Seconds of whip speed per Surge', 0.5, 6, 0.1],
  ...SURGE_SPECIES.map(([id, name]) => [id, name + ': Surges', 1, 10, 1]),
]);
export const surgeMax = (species) => Math.max(1, Math.round(SURGE[species] ?? SURGE.B01));
// Weather effects, softened a little for live racing (the WX factors), plus what you see and hear.
export const WEATHER = {
  Clear: {grip: 1, vis: 1, fatigue: 1, recovery: 1, rolling: 1},
  Rain: {grip: 0.8, vis: 0.8, fatigue: 1.1, recovery: 0.95, rolling: 1.05, rain: 700, sky: ['#5c6876', '#8e99a6', '#a8b0b8'], tint: '#9aa3ad', sun: 0.55, wet: 0.8, hiss: 0.08},
  'Heavy Rain/Mud': {grip: 0.55, vis: 0.6, fatigue: 1.35, recovery: 0.8, rolling: 1.3, rain: 1600, sky: ['#3e4650', '#69727c', '#858c94'], tint: '#7a828c', sun: 0.35, wet: 0.75, mud: 0.5, hiss: 0.16},
  'Dust/Wind': {grip: 0.9, vis: 0.45, fatigue: 1.15, recovery: 0.9, rolling: 1.1, dust: 600, sky: ['#9a8562', '#c4aa7e', '#d4b98c'], tint: '#c2a678', sun: 0.7, wind: 0.12},
  'Extreme Heat': {grip: 0.95, vis: 0.9, fatigue: 1.7, recovery: 0.55, rolling: 1.05, sky: ['#6a94cc', '#dcdcc8', '#fff0c4'], tint: '#f4e2b4', sun: 1.35, heat: true},
};
tuneGroup('racing', 'weather', 'Weather', WEATHER, ['Rain', 'Heavy Rain/Mud', 'Dust/Wind', 'Extreme Heat'].flatMap((w) => [
  [w + '.grip', w + ': grip', 0.2, 1.2, 0.01], [w + '.rolling', w + ': rolling drag', 0.8, 2, 0.01],
  [w + '.fatigue', w + ': stamina drain (x)', 0.5, 3, 0.05], [w + '.recovery', w + ': stamina recovery (x)', 0.2, 1.5, 0.05],
]));
export const WX_SOFT = tuneGroup('racing', 'weathersoft', 'How much of the weather reaches the race', {grip: 0.8, drag: 0.6, drain: 0.6, regen: 0.6, endurance: 0.5}, [
  ['grip', 'Share of weather grip loss', 0, 1.5, 0.05], ['drag', 'Share of weather drag', 0, 1.5, 0.05], ['drain', 'Share of weather stamina drain', 0, 1.5, 0.05],
  ['regen', 'Share of weather recovery loss', 0, 1.5, 0.05], ['endurance', 'Share of weather Endurance cost', 0, 1.5, 0.05],
]);
// Strategies: a new call reaches the driver a moment later; calls can't be spammed
export const STRAT_TIME = tuneGroup('racing', 'strategytime', 'Strategy calls', {delay: 0.8, cooldown: 3, settle: 1}, [
  ['delay', 'Seconds before a call reaches the driver', 0, 5, 0.1], ['cooldown', 'Seconds between calls', 0, 15, 0.1], ['settle', 'Seconds the d-pad pick waits before calling', 0, 3, 0.1],
]);

// ---- Turnouts: extra modifiers on top of the ratings (1 = as the ratings say)
export const TURNOUT_MOD = {
  player: tuneGroup('turnout', 'player', 'Your turnout', {top: 1, accel: 1, grip: 1, steer: 1}, [
    ['top', 'Top speed (x)', 0.7, 1.3, 0.005], ['accel', 'Acceleration (x)', 0.5, 1.5, 0.01], ['grip', 'Grip (x)', 0.5, 1.5, 0.01], ['steer', 'Steering (x)', 0.5, 1.5, 0.01],
  ]),
  rivals: tuneGroup('turnout', 'rivals', 'Rival turnouts', {top: 1, accel: 1, grip: 1, steer: 1, pace: 1}, [
    ['top', 'Top speed (x)', 0.7, 1.3, 0.005], ['accel', 'Acceleration (x)', 0.5, 1.5, 0.01], ['grip', 'Grip (x)', 0.5, 1.5, 0.01], ['steer', 'Steering (x)', 0.5, 1.5, 0.01],
    ['pace', 'How hard rival drivers push (x)', 0.7, 1.2, 0.005],
  ]),
};

// ---- Combat
export const RAM = tuneGroup('combat', 'ram', 'Rams', {
  base: 5.2, perCombat: 0.08, perSpeed: 0.11, min: 3, protection: 0.006, honors: 0.6, lurch: 10, time: 0.38, cooldown: 2.6,
}, [
  ['base', 'Ram damage base', 0, 20, 0.1], ['perCombat', 'Damage per Combat point above 50', 0, 0.4, 0.005], ['perSpeed', 'Damage per unit of speed', 0, 0.5, 0.005],
  ['min', 'Smallest ram damage', 0, 10, 0.1], ['protection', 'Damage cut per Protection point above 50', 0, 0.02, 0.0005],
  ['honors', 'Honors Racing ram damage (share of Combat)', 0, 1, 0.05], ['lurch', 'Ram sideways lurch speed', 0, 25, 0.5],
  ['time', 'Ram lurch seconds', 0.1, 1, 0.01], ['cooldown', 'Seconds between your rams', 0.5, 8, 0.1],
]);
export const HIT = tuneGroup('combat', 'hit', 'Who takes the damage (shares of a hit)', {
  ramChariot: {chariot: 1, beasts: 0.15, driver: 0},
  ramBeasts: {chariot: 0.7, beasts: 0.3, driver: 0},
  weaponRear: {driver: 0.8, beasts: 0, chariot: 0.2},
  weaponFront: {driver: 0, beasts: 0.8, chariot: 0.2},
}, [
  ['ramChariot.chariot', 'Ram on the chariot: chariot', 0, 2, 0.05], ['ramChariot.beasts', 'Ram on the chariot: beasts', 0, 2, 0.05],
  ['ramBeasts.chariot', 'Ram into the beasts: chariot', 0, 2, 0.05], ['ramBeasts.beasts', 'Ram into the beasts: beasts', 0, 2, 0.05],
  ['weaponRear.driver', 'Weapon at the driver: driver', 0, 2, 0.05], ['weaponRear.chariot', 'Weapon at the driver: chariot', 0, 2, 0.05],
  ['weaponFront.beasts', 'Weapon at the beasts: beasts', 0, 2, 0.05], ['weaponFront.chariot', 'Weapon at the beasts: chariot', 0, 2, 0.05],
]);
// Weapons (Mack 2026-11-29). The flail-mace is the default. Damage is before the blow's usual rating,
// protection and Boon scaling.
export const WEAPONS = {
  mace: {name: 'Mace', dmg: 6.5, reach: 1.5, side: 5.5, cost: 10, sp: 0.05},
  lance: {name: 'Lance', dmg: 5.5, reach: 2.6, side: 3.6, cost: 12, sp: 0, held: true},
  sword: {name: 'Sword', dmg: 7.5, reach: 0.7, side: 4.4, cost: 8, sp: 0, rear: {driver: 1, beasts: 0, chariot: 0}, front: {driver: 0, beasts: 1, chariot: 0}},
  javelin: {name: 'Javelins', dmg: 13.5, cost: 5, split: {driver: 0.5, beasts: 0.5, chariot: 0}, range: 15, ammo: 5, ammoName: 'JAVELINS', falloff: 0.01, flight: 0.28, cd: 1.0},
  // Mack 2026-12-02: the crossbow reaches further than the javelin but hits for less.
  crossbow: {name: 'Crossbow', dmg: 8.5, cost: 4, split: {driver: 0.5, beasts: 0.5, chariot: 0}, range: 26, ammo: 10, ammoName: 'BOLTS', falloff: 0.006, flight: 0.2, cd: 1.7},
};
tuneGroup('combat', 'weapons', 'Weapons', WEAPONS, [
  ...['mace', 'lance', 'sword'].flatMap((w) => [[w + '.dmg', WEAPONS[w].name + ': damage', 0, 30, 0.1], [w + '.reach', WEAPONS[w].name + ': reach ahead', 0, 6, 0.05], [w + '.side', WEAPONS[w].name + ': reach to the side', 0, 10, 0.1], [w + '.cost', WEAPONS[w].name + ': stamina per swing', 0, 40, 1]]),
  ['mace.sp', 'Mace: extra damage per unit of speed', 0, 0.3, 0.005],
  ...['javelin', 'crossbow'].flatMap((w) => [[w + '.dmg', WEAPONS[w].name + ': damage', 0, 40, 0.1], [w + '.range', WEAPONS[w].name + ': range', 2, 60, 0.5], [w + '.ammo', WEAPONS[w].name + ': shots a race', 1, 30, 1],
    [w + '.cd', WEAPONS[w].name + ': seconds to reload', 0.2, 5, 0.05], [w + '.falloff', WEAPONS[w].name + ': damage lost per metre', 0, 0.05, 0.001], [w + '.cost', WEAPONS[w].name + ': stamina per shot', 0, 30, 1]]),
]);
export const SWING = tuneGroup('combat', 'swing', 'Weapon swings', {time: 0.32, cooldown: 1.4, perCombat: 0.12, speedPart: 0.35, protection: 0.005, min: 2}, [
  ['time', 'Swing seconds', 0.1, 1, 0.01], ['cooldown', 'Seconds between your swings', 0.3, 5, 0.05], ['perCombat', 'Damage per Combat point above 50', 0, 0.5, 0.005],
  ['speedPart', 'Lance damage per unit of closing speed', 0, 1.5, 0.01], ['protection', 'Damage cut per Protection point above 50', 0, 0.02, 0.0005], ['min', 'Smallest blow', 0, 10, 0.1],
]);
// The lance: held lowered (X or B) it reaches diagonally and drains stamina like the whip.
export const LANCE = tuneGroup('combat', 'lance', 'Lances (joust and Combat)', {
  clAngle: 0.62, clDrain: 12, clCooldown: 1.1, length: 8, combatLength: 5, angle: 0.96, drain: 16, couch: 0.7, couchBonus: 2.5,
}, [
  ['clAngle', 'Combat lance angle (radians)', 0.2, 1.4, 0.01], ['clDrain', 'Combat lance stamina per second', 0, 40, 0.5], ['clCooldown', 'Combat lance seconds between strikes', 0.2, 4, 0.05],
  ['combatLength', 'Combat lance length', 2, 10, 0.1], ['length', 'Joust lance length', 4, 14, 0.1], ['angle', 'Joust lance angle (radians)', 0.3, 1.4, 0.01],
  ['drain', 'Joust lance stamina per second', 0, 40, 0.5], ['couch', 'Seconds held before the lance couches', 0, 3, 0.05], ['couchBonus', 'Couched lance extra damage', 0, 10, 0.1],
]);
// Consumables (Mack 2026-11-29): one equipped, used once with D-pad Right.
export const ITEMS = {
  potion: {name: 'Healing Potion', text: 'heals the driver 50%', heal: 50},
  salve: {name: 'Animal Salve', text: 'heals the most injured beast 50%', heal: 50},
  stimulant: {name: 'Stimulant', text: '+20% speed for 4 s', dur: 4, top: 1.2},
  repair: {name: 'Repair Kit', text: 'mends the chariot 50%', heal: 50},
};
tuneGroup('combat', 'items', 'Race supplies', ITEMS, [
  ['potion.heal', 'Healing Potion: driver health restored', 0, 100, 1], ['salve.heal', 'Animal Salve: beast health restored', 0, 100, 1],
  ['repair.heal', 'Repair Kit: chariot health restored', 0, 100, 1], ['stimulant.dur', 'Stimulant: seconds', 0, 20, 0.5], ['stimulant.top', 'Stimulant: top speed (x)', 1, 1.6, 0.01],
]);
// the toasts follow the tuned amounts
ITEMS.potion.text = 'heals the driver ' + ITEMS.potion.heal + '%';
ITEMS.salve.text = 'heals the most injured beast ' + ITEMS.salve.heal + '%';
ITEMS.repair.text = 'mends the chariot ' + ITEMS.repair.heal + '%';
ITEMS.stimulant.text = '+' + Math.round((ITEMS.stimulant.top - 1) * 100) + '% speed for ' + ITEMS.stimulant.dur + ' s';
// the wave-1 supplies that answer incidents and meters (pre-balance C1) share the slot: consumables.js
Object.assign(ITEMS, SUPPLIES);

// ---- Abilities: what each Active Ability does while it runs (its length is on the Abilities table)
export const AB_FX = tuneGroup('abilities', 'effects', 'Active Ability effects', {
  thunderTop: 1.1, thunderAccel: 1.15, secondWind: 0.5, brace: 0.7, perfectLine: 1.15, savage: 1.2, focus: 0.5, steady: 1.25,
}, [
  ['thunderTop', 'Thunder Burst: top speed (x)', 1, 1.5, 0.01], ['thunderAccel', 'Thunder Burst: acceleration (x)', 1, 2, 0.01],
  ['secondWind', 'Second Wind: stamina and Endurance costs (x)', 0, 1, 0.05], ['brace', 'Brace for Impact: collision damage taken (x)', 0, 1, 0.05],
  ['perfectLine', 'Perfect Line: handling and steering (x)', 1, 1.6, 0.01], ['savage', 'Savage Assault: damage dealt (x)', 1, 2, 0.01],
  ['focus', 'Absolute Focus: slides and driver errors (x)', 0, 1, 0.05], ['steady', 'Steady the Team: control recovery (x)', 1, 2, 0.01],
]);

// ---- Other: jousts and Arena Death Matches
export const MATCH = tuneGroup('other', 'match', 'Jousts and Arena Death Matches', {joustTime: 180, joustReach: 16, joustBlow: 2.4, arenaTime: 180, arenaLimit: 300}, [
  ['joustTime', 'Joust length (seconds) before points decide', 30, 600, 5], ['joustReach', 'Joust strike reach', 4, 30, 0.5], ['joustBlow', 'Joust blow strength (x)', 0, 6, 0.05],
  ['arenaTime', 'Arena with respawns: seconds', 30, 600, 5], ['arenaLimit', 'Arena: seconds before the fittest takes it', 60, 900, 10],
]);
export const RADIO = tuneGroup('other', 'radio', 'Race radio', {hold: 4.2}, [['hold', 'Seconds each radio line stays up', 1, 12, 0.1]]);
