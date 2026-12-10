// Arcade race rules, with no screen: the live race as data. createRaceCore() takes the field,
// track and conditions and runs the race one fixed step (1/120 s) at a time. It has no DOM, no
// Three.js and no sound: what happens is reported as events (a wreck, a blow, a lap, a radio
// line) for whatever draws the race, the browser view (race.js) or Godot (headless.js and the
// Node companion). Given the same seed, field, track and inputs, it plays out the same in both.
import {buildPath,shapeFromSetup,TERRAIN,VENUES,BIOMES} from './tracks.js';
import {settingFor} from './venue-settings.js';
import {ABILITIES,abilityValue} from './abilities.js';
import {boonState,boonBonus,boonFire,STYLE_COLOURS} from './boons.js';
import {makeRadio} from './radio.js';
import {METER_RULES,staminaDrain,nerveLoss,shaken,enduranceTop,enduranceRegen,whipBurst,wearTop,wearTaken} from './meters.js';
import {beastFightAllowed,beastReach,strikeChance,strikeDamage,BEAST_FIGHT} from './beast-fight.js';
import {DIFFICULTY,difficultyRules} from '../config/difficulty.js';
import {AI,DRIVE,STAMINA,WEATHER,WX_SOFT,STRAT_TIME,TURNOUT_MOD,RAM,HIT,WEAPONS,SWING,LANCE,ITEMS,AB_FX,MATCH} from './race-rules.js';
import {strategyLadder,strategyMods,randomPersonality} from './strategies.js';
import {makeRng,freshSeed,subSeed} from './rng.js';

export const STEP = 1 / 120; // one rules step, in seconds
export const STEP_HZ = 120;
export const CORE_VERSION = 1;

// opts: entrants, laps, format ('Pure' | 'Combat'), difficulty (an id; the caller reads any saved
// preference), weather, path, venue, setting, practice, respawn, trackName, seed.
// host.event(type, data) hears every event; data may hold racer objects (see racerRefs below).
export function createRaceCore(opts, host = {}) {
const SEED = (opts.seed >>> 0) || freshSeed();
const R = makeRng(SEED); // every roll the rules make
const W = makeRng(subSeed(SEED, 7)); // the radio's choice of words, kept apart so words never change the race
const pickW = (arr) => arr[Math.floor(W() * arr.length)];
let DK = difficultyRules(opts.difficulty ?? 'easy');
const emit = (type, data = {}) => { host.event?.(type, data); };
const banner = (text, ms) => emit('banner', { text, ms });
const alert = (text, color, sub) => { if (state === 'race') emit('alert', { text, color, sub }); };
// a gesture (a fist, a beckon, a salute, a roar) the driver makes a moment later, if the other is still close
const gesture = (r, kind, who, delay) => emit('gesture', { r, kind, who, at: raceTime + delay });
// "near": close to the player's turnout, where the camera is (radio calls and banners only;
// never a rule). The view still decides for itself what is near its camera.
const nearFocus = (r, d = 140) => !!player && r.wx !== undefined && player.wx !== undefined && Math.hypot(r.wx - player.wx, r.wz - player.wz) < d;
const JAVS = []; // javelins and bolts in flight: the hit is rolled at the throw, this only times the flight
