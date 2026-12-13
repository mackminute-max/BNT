// Arcade race rules, with no screen: the live race as data. createRaceCore() takes the field,
// track and conditions and runs the race one fixed step (1/120 s) at a time. It has no DOM, no
// Three.js and no sound: what happens is reported as events (a wreck, a blow, a lap, a radio
// line) for whatever draws the race, the browser view (race.js) or Godot (headless.js and the
// Node companion). Given the same seed, field, track and inputs, it plays out the same in both.
import * as DM from './dmath.js';
import {buildPath,shapeFromSetup,TERRAIN,VENUES,BIOMES} from './tracks.js';
import {settingFor} from './venue-settings.js';
import {ABILITIES,abilityValue} from './abilities.js';
import {boonState,boonBonus,boonFire,STYLE_COLOURS} from './boons.js';
import {makeRadio} from './radio.js';
import {radioCall, circumstanceKey} from './radio-events.js';
import {circumstanceEffects} from './circumstances.js';
import {METER_RULES,staminaDrain,nerveLoss,shaken,enduranceTop,enduranceRegen,whipBurst,wearTop,wearTaken} from './meters.js';
import {beastFightAllowed,beastReach,strikeChance,strikeDamage,BEAST_FIGHT} from './beast-fight.js';
import {DIFFICULTY,difficultyRules} from '../config/difficulty.js';
import {SETPIECE_TUNE} from './setpieces.js';
import {OPPORTUNITY} from './opportunities.js';
import {SURGE,surgeMax,AI,DRIVE,STAMINA,WEATHER,WX_SOFT,STRAT_TIME,TURNOUT_MOD,RAM,HIT,WEAPONS,SWING,LANCE,ITEMS,AB_FX,MATCH} from './race-rules.js';
import {strategyLadder,strategyMods,randomPersonality} from './strategies.js';
import {makeRng,freshSeed,subSeed} from './rng.js';
import {createIncidents} from './incidents.js';
import {createSupplies,isSupply,SUPPLIES} from './consumables.js';
import {createSetPieces} from './setpieces.js';
import {createOpportunities} from './opportunities.js';
import {createTelemetry} from './telemetry.js';

export const STEP = 1 / 120; // one rules step, in seconds
export const STEP_HZ = 120;
export const CORE_VERSION = 1;

// opts: entrants, laps, format ('Pure' | 'Combat'), difficulty (an id; the caller reads any saved
// preference), weather, path, venue, setting, practice, respawn, trackName, seed.
// host.event(type, data) hears every event; data may hold racer objects (see racerRefs below).
export function createRaceCore(opts, host = {}) {
const SEED = (opts.seed >>> 0) || freshSeed();
const AUTOPILOT = !!opts.autopilot; // see autopilot()
// All-AI races (plan B1, betting on the arcade engine). spectator: a Gambling Den race with no player's turnout:
// the 'player' slot is only the turnout the view follows, raced as a rival like the rest. allAi: the bookmaker's
// samples of your own race, your turnout driven by the AI at playerPace (it keeps your Mastery, Staff and Fittings).
// Both end once every turnout has finished or wrecked (or at maxTime), so every place is raced, not estimated.
const SPECTATOR = !!opts.spectator, ALL_AI = SPECTATOR || !!opts.allAi, AI_CAP = Number(opts.maxTime) > 0 ? Number(opts.maxTime) : 900;
const RNG = makeRng(SEED); // every roll the rules make
const W = makeRng(subSeed(SEED, 7)); // the radio's choice of words, kept apart so words never change the race
const SRNG = makeRng(subSeed(SEED, 13)), ORNG = makeRng(subSeed(SEED, 17)), CRNG = makeRng(subSeed(SEED, 19)); // set pieces, opportunities, the player's own coach
const IRNG = makeRng(subSeed(SEED, 11)); // race incidents (incidents.js) roll on their own stream: with none fired, the race is unchanged
const pickW = (arr) => arr[Math.floor(W() * arr.length)];
let DK = difficultyRules(opts.difficulty ?? 'easy');
// race telemetry for the career (telemetry.js): it watches every event and the running order, never the rules
const TM = createTelemetry();
const emit = (type, data = {}) => { TM.event(type, data); host.event?.(type, data); radioEvent(type, data); };
const banner = (text, ms) => emit('banner', { text, ms });
const alert = (text, color, sub) => { if (state === 'race') emit('alert', { text, color, sub }); };
// a gesture (a fist, a beckon, a salute, a roar) the driver makes a moment later, if the other is still close
const gesture = (r, kind, who, delay) => emit('gesture', { r, kind, who, at: raceTime + delay });
// "near": close to the player's turnout, where the camera is (radio calls and banners only;
// never a rule). The view still decides for itself what is near its camera.
const nearFocus = (r, d = 140) => !!player && r.wx !== undefined && player.wx !== undefined && DM.hypot(r.wx - player.wx, r.wz - player.wz) < d;
// Skid look and sound scale with the size of the corner (Mack 2026-12-05, item 47): a chicane none, a U-turn full.
const skidSev = (ta) => { const x = clamp((ta - 0.5) / 1.8, 0, 1); return x * x * (3 - 2 * x); };
const JAVS = []; // javelins and bolts in flight: the hit is rolled at the throw, this only times the flight
// ---------------------------------------------------------------- helpers
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + RNG() * (b - a);
const pick = (arr) => arr[Math.floor(RNG() * arr.length)];
// ---------------------------------------------------------------- track
// The track is a path built from the career's course shape (see tracks.js). s is
// distance along the centre line; d is lateral offset, positive to the left.
// Curvature k is signed: positive bends left, negative bends right.
const PATH = opts.path || buildPath(shapeFromSetup(null));
const VENUE = VENUES[opts.venue] || VENUES.classic, SET = settingFor(opts.venue, opts.setting);
const BIOME_ID = BIOMES[SET.biome] ? SET.biome : VENUE.biome;
const BIOME = { ...(BIOMES[BIOME_ID] || BIOMES.plains), ...(SET.biomeOver || {}) };
const TRACK = { W: PATH.width };
const LEN = PATH.LEN, LAP = PATH.LAP, START_S = PATH.START_S, FINISH_S = PATH.closed ? START_S : START_S + LAP;
const HALF = TRACK.W / 2;
const tp = PATH.tp;
// heights (Mack 2026-11-30): PY(s, d) is the road surface at a track point, SY(x, z) under a
// world point. Flat tracks and arenas skip all of it.
const HILLY = !!PATH.hilly && !PATH.arena, PY = (s, d = 0) => (HILLY ? PATH.yAt(s, d) : 0), SY = (x, z) => (HILLY ? PATH.surfY(x, z) : 0);
const G_ACC = 9.8;
const terrainAt = (s) => TERRAIN[tp(s).terrain] || TERRAIN.dirt;
// ---------------------------------------------------------------- weather
// Weather uses the sim's presets: grip, visibility, how fast beasts tire and recover,
// and rolling drag, softened a little for live racing, plus what you see and hear.
// WEATHER (grip, drag, stamina effects and looks) lives in race-rules.js with the other tunable tables
// the deep hall is indoors (Mack 2026-12-02): no weather there, whatever was picked
const WEATHER_PICK = SET.cavern ? 'Clear' : opts.weather;
const WX = { ...(WEATHER[WEATHER_PICK] || WEATHER.Clear) };
// pre-race circumstances (plan M5, circumstances.js): the same small nudge for the whole field
const CIRC = circumstanceEffects(SET.cavern ? [] : opts.circumstances ?? [], WEATHER_PICK);
WX.grip *= CIRC.grip; WX.fatigue *= CIRC.fatigue; WX.recovery *= CIRC.recovery;
if (CIRC.wind && !WX.wind) WX.wind = 0.12;
// in the frozen north the rain comes down as snow (same effect on the race)
const SNOW = !!WX.rain && BIOME_ID === 'frost';
if (SNOW) Object.assign(WX, { sky: ['#8a96a4', '#b8c2cc', '#dce2e8'], tint: '#dfe6ea', hiss: 0.02, wet: 0.92 });
const WX_GRIP = 1 - (1 - WX.grip) * WX_SOFT.grip, WX_DRAG = 1 + (WX.rolling - 1) * WX_SOFT.drag;
const WX_DRAIN = 1 + (WX.fatigue - 1) * WX_SOFT.drain, WX_REGEN = 1 - (1 - WX.recovery) * WX_SOFT.regen, WX_END = 1 + (WX.fatigue - 1) * WX_SOFT.endurance;
let GUST = 0; // sideways push from the wind, m/s (Dust/Wind)
const POOLS = []; // standing water or mud on wet days: {s, d, r, mud}
// Jousting: two turnouts half a lap apart on the lists, striking across the partition
// each time they pass. It ends at a wreck, or on points when time runs out.
const JOUST = PATH.kind === 'Joust', JOUST_TIME = MATCH.joustTime, JOUST_REACH = MATCH.joustReach, JOUST_BLOW = MATCH.joustBlow;
// Arena Death Match (Mack 2026-11-29): freeform ground, no laps; the last turnout standing
// wins. With respawns (test page only) it runs ARENA_TIME and the most kills wins.
// In an arena, s and d are plain world coordinates (x and -z) and a is a free heading.
// Practice Track (Mack 2026-11-30): a solo run to test a build, Honors or Combat rules, with no
// audience and nothing kept. It never ends by itself: the player ends it from the pause menu.
const PRACTICE = PATH.kind === 'Practice' ? (opts.practice === 'combat' ? 'combat' : 'honors') : null;
const ARENA = PATH.kind === 'Arena' ? PATH.arena : null, RESPAWN = !!(ARENA && opts.respawn), ARENA_TIME = MATCH.arenaTime, ARENA_LIMIT = MATCH.arenaLimit;
const wrapA = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
// The lance: held lowered (X or B) it reaches diagonally over the partition and drains
// stamina like the whip. Couched just before the meeting it takes the rider; held down
// too long the tip sags and takes the beasts instead.
// The Combat lance (Mack 2026-11-30) works like the joust's: held lowered to either side (X or B),
// angled forward, it drains stamina and strikes whatever its tip meets.
const CL_ANGLE = LANCE.clAngle, CL_DRAIN = LANCE.clDrain, CL_CD = LANCE.clCooldown;
const LANCE_LEN = LANCE.length, COMBAT_LANCE_LEN = LANCE.combatLength, LANCE_ANGLE = LANCE.angle, LANCE_DRAIN = LANCE.drain, LANCE_COUCH = LANCE.couch;
const LANCE_FWD = DM.cos(LANCE_ANGLE) * (LANCE_LEN - 0.8), LANCE_SIDE = DM.sin(LANCE_ANGLE) * (LANCE_LEN - 0.8) + 2.4;
// ---------------------------------------------------------------- racers
let racers = [], player = null, wrecks = [], debris = [];
let state = 'intro', raceTime = 0, countdown = 0, finishOrder = [], endTimer = 0, totalLaps = 3;
let stepNo = 0, raceStep = 0, debrisSeq = 0, javSeq = 0, contacts = 0, lastBeep = 4, result = null;
// Race incidents (plan R1, Mack's D4 pick): visible, physical, warned, budgeted; off for practice, jousts and arenas
const INC = createIncidents({
  enabled: opts.incidents !== false && !PRACTICE && !JOUST && !ARENA,
  rng: IRNG, emit, alert: (t, c, sub) => alert(t, c, sub), hurt: (...a) => hurt(...a), cheer: (...a) => cheer(...a), spendEnd: (...a) => spendEnd(...a),
  tp, rel: (r, o) => rel(r, o), gap: (a, b) => gap(a, b), PY, START_S, HALF, liveEnd: (r) => liveEnd(r), liveNerve: (r) => liveNerve(r), liveWear: (r) => liveWear(r),
  racers: () => racers, player: () => player, state: () => state, raceTime: () => raceTime, raceLength: () => totalLaps * LAP,
  nearXZ: (x, z, d) => !!player && player.wx !== undefined && DM.hypot(x - player.wx, z - player.wz) < d,
  newDebris: (o) => { const p = { id: ++debrisSeq, vs: 0, vd: 0, hit: -9, spin: IRNG() * 6, colors: { p: o.kind === 'wheel' ? '#3b2416' : '#8a6a3a' }, ...o }; debris.push(p); return p; },
  venue: { setting: opts.setting || '', biome: BIOME_ID, cavern: !!SET.cavern },
  // race supplies (consumables.js) can keep an incident away or take it at the tell
  guard: (r, k) => SUP.guard(r, k), blocks: (r, k) => SUP.blocks(r, k), slowMul: (r) => SUP.slowMul(r),
});
// Track set pieces (plan R2): rare, venue-bound, warned, with a lane left clear; the rubble is debris
const SETP = createSetPieces({
  enabled: opts.setPieces !== false && !PRACTICE && !JOUST && !ARENA, flags: { prestige: !!opts.prestige },
  rng: SRNG, emit, alert: (t, c, sub) => alert(t, c, sub), hurt: (...a) => hurt(...a), cheer: (...a) => cheer(...a), tp, gap: (a, b) => gap(a, b), START_S, HALF,
  racers: () => racers, state: () => state, raceLength: () => totalLaps * LAP, laps: () => totalLaps,
  leader: () => { let b = null; for (const r of racers) if (!r.wrecked && !r.finished && (!b || r.s > b.s)) b = r; return b; },
  newDebris: (o) => { const p = { id: ++debrisSeq, vs: 0, vd: 0, hit: -9, spin: SRNG() * 6, colors: { p: '#5a5048' }, ...o }; debris.push(p); return p; },
  venue: { cavern: !!SET.cavern, biome: BIOME_ID, setting: opts.setting || '' },
});
// Race supplies, wave 1 (plan C1): answers to the incidents, the set pieces and the meters
const SUP = createSupplies({
  emit, fv: (r, k) => fv(r, k), inc: INC, liveEnd: (r) => liveEnd(r), liveNerve: (r) => liveNerve(r), liveWear: (r) => liveWear(r),
  raceTime: () => raceTime, racers: () => racers,
  setpieceWarning: (r) => SETP.live.some((sp) => sp.phase === 'warn' && sp.s0 != null && gap(r.s, sp.s0) > 0 && gap(r.s, sp.s0) < 90),
  heavyAhead: (r, dist) => debris.some((p) => (p.heavy || p.kind === 'load') && gap(r.s, p.s) > 0 && gap(r.s, p.s) < dist && Math.abs(p.d - r.d) < 2.5),
});
// Opportunities (at most one per turnout a race) and grudge rivals (Combat only) (plan R2)
const OPP = createOpportunities({
  rng: ORNG, emit, alert: (t, c, sub) => alert(t, c, sub), gap: (a, b) => gap(a, b),
  on: () => opts.opportunities !== false && !PRACTICE && !JOUST && !ARENA && state === 'race', grudgesOn: () => !PRACTICE && (COMBAT() || JOUST),
  racers: () => racers, player: () => player, raceTime: () => raceTime, raceLength: () => totalLaps * LAP, laps: () => totalLaps, liveEnd: (r) => liveEnd(r), liveNerve: (r) => liveNerve(r),
  venue: { nation: opts.venue || '', setting: opts.setting || '' }, roarMul: CIRC.roar, urgeMul: CIRC.urge,
});

function makeRacer(o) {
  const r = Object.assign({
    s: 0, d: 0, a: 0, v: 0, draft: 0, slide: 0, phase: RNG() * 6, skid: 0, lap: 0, lapStart: 0, best: Infinity,
    finished: false, finishTime: 0, lastHoof: 0, wallHit: 0, lane: rand(-6, 6), aggro: rand(0.2, 1), dk: DIFFICULTY.easy,
  }, o, o.handling);
  // live condition starts from the career's condition; fatigue costs some starting stamina
  const st = o.start || { driver: 100, chariot: 100, beasts: [{ condition: 100, fatigue: 0 }, { condition: 100, fatigue: 0 }] };
  r.hp = { driver: st.driver, chariot: st.chariot, beasts: st.beasts.map((b) => b.condition) };
  r.startCond = st;
  if (o.sparring) { r.pace = 0.32; r.sparring = true; }
  const fat = st.beasts.reduce((t, b) => t + b.fatigue, 0) / st.beasts.length;
  r.stamina = clamp(100 - fat * STAMINA.startPerFatigue, STAMINA.startMin, 100);
  // tired beasts also get their wind back more slowly (up to -30% at full fatigue)
  r.regen = STAMINA.regen * (0.7 + (o.endurance ?? 50) / 166) * clamp(1 - fat * 0.003, 0.7, 1);
  // Surge (item 22c): whip presses by species; tired beasts start with fewer of them (at least one)
  r.surgeMax = surgeMax(r.species); r.surge = clamp(Math.round(r.surgeMax * r.stamina / 100), 1, r.surgeMax); r.surgeT = 0; r.surgeFill = 0; r.whipPrev = false; r.surges = 0;
  // Endurance, Nerve and Wear (Mack 2026-12-05): each starts where the career left it and drains in the race
  r.endStart = 100 - fat; r.endUsed = 0;
  r.strainRaw = clamp(Number(o.strain) || 0, 0, 100); r.nerveStart = 100 - r.strainRaw; r.nerveUsed = 0;
  r.wearRaw = clamp(Number(o.wear) || 0, 0, 100); r.wearStart = 100 - r.wearRaw; r.wearUsed = 0;
  r.power = o.power ?? 50; r.discipline = o.discipline ?? 50; r.beastCd = rand(1, 3);
  // a tired or shaken driver handles less sharply: up to -10% grip and -5% steering when fully spent
  r.dfat = clamp(Math.max(Number(o.dfat) || 0, 100 - r.nerveStart), 0, 100);
  if (r.dfat) { r.grip *= 1 - r.dfat * 0.001; if (r.steer) r.steer *= 1 - r.dfat * 0.0005; }
  // Dev Tools turnout modifiers (1 = as the ratings say): one set for the player, one for the rivals
  { const tm = o.player ? TURNOUT_MOD.player : TURNOUT_MOD.rivals; if (r.top) r.top *= tm.top; if (r.accel) r.accel *= tm.accel; if (r.grip) r.grip *= tm.grip; if (r.steer) r.steer *= tm.steer; if (!o.player && r.pace && !o.sparring) r.pace *= tm.pace; }
  r.combat = o.combat ?? 50; r.protection = o.protection ?? 50; r.toughness = o.toughness ?? 50;
  r.whipTime = 0; r.ramT = 0; r.ramCd = 0; r.ramDir = 0; r.wpnT = 0; r.wpnCd = 0; r.wpnDir = 0; r.wpnHit = true; r.hurtFlash = 0; r.wrecked = false; r.wallCd = 0;
  // Active Abilities: up to three from the career (each once a race unless it says more)
  const abList = (o.abilities ?? (o.ability ? [o.ability] : [])).filter((a) => a && ABILITIES[a.id]).slice(0, 3);
  r.abs = abList.map((a) => ({ id: a.id, tier: clamp(Math.round(a.tier || 1), 1, 3), uses: Math.max(0, Math.round(a.uses ?? 1)), used: 0, t: 0, max: 0 }));
  r.abSel = 0; r.abAct = null;
  // Boons (triggered passives from the career's Endowments)
  r.boon = boonState(o.boons); r.leading = false; r.looseT = 0; r.started = false; r.lastHitBy = null; r.lastHitAt = -99;
  // temperament: the management game's six tendencies (0-100), as -1..1 leanings
  const pers = o.personality || (o.player ? null : randomPersonality());
  const lean = (k) => (pers && Number.isFinite(+pers[k]) ? clamp((+pers[k] - 50) / 50, -1, 1) : 0);
  r.pers = { ag: lean('aggression'), ca: lean('caution'), pa: lean('patience'), op: lean('opportunism'), sm: lean('staminaManagement'), td: lean('tacticalDiscipline') };
  if (pers) r.aggro = clamp(0.55 + r.pers.ag * 0.4, 0.1, 1);
  // Nerve: how much stress and damage get to the driver
  r.nerve = clamp(o.nerve ?? 50, 0, 100); r.stress = 0; r.strain = 0;
  r.mast = o.mast || null; r.strat = null; r.stratNext = null; r.stratAt = 0; r.stratCd = 0; r.coachT = rand(4, 9); r.mods = withMast(r, strategyMods(null));
  r.lance = 0; r.lanceHit = false;
  r.item = ITEMS[o.item] ? o.item : null; r.itemUsed = false; r.stimT = 0; r.weapon = WEAPONS[o.weapon] ? o.weapon : 'mace'; r.javs = ammoOf(r.weapon); r.javAim = 0;
  r.st = { hits: 0, dealt: 0, taken: 0, passes: 0, top: 0, abilities: 0, by: {} };
  r.hand = o.hand === 'left' ? 'left' : 'right'; r.inp = {};
  return r;
}

// Grid: two abreast, in the order the career's setup gives.
function setupRace() {
  for (const r of racers) emit('racerRemoved', { r });
  for (const p of debris) emit('debrisRemoved', { piece: p });
  racers = []; wrecks = []; debris = []; INC.reset(); SUP.reset();
  totalLaps = PRACTICE ? 9999 : JOUST ? 99 : ARENA ? 1 : opts.laps;
  const SP = ARENA ? ARENA.spawns(opts.entrants.length) : null;
  opts.entrants.forEach((e, i) => {
    const row = Math.floor(i / 2), side = i % 2 ? 4.5 : -4.5;
    const ai = !e.player || ALL_AI, o = SPECTATOR && e.player ? { ...e, player: false } : e;
    const r = ARENA ? makeRacer({ ...o, ai, s: SP[i].u, d: SP[i].v, a: SP[i].a }) : JOUST ? makeRacer({ ...o, ai, s: i ? LAP / 2 : 0, d: HALF - 2.5 }) : makeRacer({ ...o, ai, s: -8 - row * 11, d: side });
    if (e.player && SPECTATOR) player = r; // followed only
    else if (e.player) { r.lane = 0; r.aggro = 0.5; player = r; if (AUTOPILOT || ALL_AI) { r.pace = ALL_AI ? Number(opts.playerPace) || 1 : 1; if (!e.personality) r.pers = { ag: 0.2, ca: 0, pa: 0.2, op: 0.2, sm: 0.5, td: 0.8 }; } }
    r.dk = (e.player && !SPECTATOR) || e.sparring ? DIFFICULTY.easy : DK; // difficulty sharpens rivals only, never the player's turnout
    if (r.dk.top !== 1) { r.top *= r.dk.top; r.accel *= r.dk.accel; r.grip *= r.dk.grip; } // and gives their turnouts a little more go
    racers.push(r);
  });
  for (const r of racers) r.lapStart = 0;
  SETP.setup(); OPP.reset(); OPP.setupGrudges(); grudgeIntro = false;
  raceTime = 0; finishOrder = []; endTimer = 0; lastOrder = []; leadChanges = 0; finalLapCalled = false; crowdExcite = 0; orderT = 0;
  JAVS.length = 0; practiceLaps.length = 0; stepNo = 0; raceStep = 0;
  for (const r of racers) { pose(r); emit('racer', { r }); }
  for (const g of OPP.grudges) emit('rival.profile', { r: racers.find((x) => x.id === g.id), profile: g.profile, grudge: g.grudge });
}

// ---------------------------------------------------------------- ai
function aiInput(r) {
  if (ARENA) return aiTail(r, ...arenaDrive(r));
  // look down the track for the bend that limits our speed most
  const here = r.s + START_S, ter = terrainAt(here), grip0 = r.grip * ter.grip * WX_GRIP;
  let kS = 0, safe = 999;
  for (let ahead = 6; ahead < 30 + r.v * 2; ahead += 6) {
    const q = tp(here + ahead), k = q.k;
    if (!k) continue;
    const grip = HILLY ? Math.max(1, grip0 * hillGrip(q, r.v) + bankGrip(q, k)) : grip0;
    if (Math.abs(k) > Math.abs(kS) && ahead < 30 + r.v * 0.8) kS = k;
    const vk = AI.cornerK * Math.sqrt(grip / (Math.abs(k) * (r.expert ? 1 : AI.margin + r.dk.margin))) * (r.expert ? 1 : 0.98 + 0.02 * r.dk.care - r.pers.ca * 0.03 * (1 - 0.5 * r.dk.care)); // cautious drivers leave a margin (less of one on harder settings)
    safe = Math.min(safe, Math.sqrt(vk * vk + 2 * 9 * Math.max(0, ahead - 10)));
  }
  const kA = Math.abs(kS);
  const P = r.pers;
  // the inside line: aggressive and opportunist drivers cut it tighter, cautious ones leave room
  let target = kA > 0 ? Math.sign(kS) * (HALF - 3 - (1 - r.aggro) * 3 + Math.max(0, P.op) * 1.2 - Math.max(0, P.ca) * 1) : r.lane;
  // undisciplined drivers wander off their line
  if (P.td < 0) target += DM.sin(raceTime * 0.7 + r.phase) * -P.td * 1.6;
  // avoid whoever is just ahead in our line
  for (const o of racers) {
    if (o === r) continue;
    // patient drivers sit in the slipstream longer before pulling out; cautious ones give wrecks a wide berth
    const ds = gap(r.s, o.s), wide = o.wrecked ? 5.2 + Math.max(0, P.ca) * 1.5 : 3.4, far = o.wrecked ? 26 + r.v * 0.6 + P.ca * 8 : (r.lap >= totalLaps - 1 ? 18 : 18 - Math.max(0, P.pa) * 9);
    if (ds > -2 && ds < far && Math.abs(o.d - target) < wide) {
      const roomIn = HALF - 1.5 - o.d, roomOut = o.d + HALF - 1.5; // room on the left, room on the right
      target = roomIn > roomOut ? o.d + wide + 0.4 : o.d - wide - 0.4;
    }
  }
  // and steer round debris, if the driver sees it in time
  for (const p of debris) {
    const ds = gap(r.s, p.s);
    if (ds > 3 && ds < 14 + r.v * 0.5 && Math.abs(p.d - target) < 2 && RNG() < 0.6 + r.aggro * 0.2) target = p.d + (p.d > target ? -2.4 : 2.4);
  }
  // and round track hazards (incidents.js): where a crossing animal or spectator will be when we get there.
  // Whether a rival sees it in time is rolled once per hazard on the incident stream.
  let hazBrake = 0;
  if (INC.hazards.length) for (const h of INC.avoid()) {
    const ds = gap(r.s, h.s);
    if (ds < 2 || ds > 16 + r.v * 0.9) continue;
    h.seen ??= {}; h.seen[r.id] ??= IRNG() < 0.55 + r.aggro * 0.15 + Math.max(0, r.pers.ca) * 0.2;
    if (!h.seen[r.id]) continue;
    const pd = h.d + h.vd * (ds / Math.max(5, r.v)), wide = 1.6 + h.r;
    if (Math.abs(pd - target) < wide) target = pd + (pd > target ? -wide - 0.6 : wide + 0.6);
    if (ds < r.v * 0.9 && Math.abs(pd - r.d) < wide) hazBrake = 0.6;
  }
  // a set piece's rubble: once it is down (or the rumble has started), keep to the clear lane
  if (SETP.live.length) target = SETP.steer(r, target);
  if (r.finished) target = r.lane * 0.5;
  target = clamp(target, -HALF + 2, HALF - 2);
  if (kA > 0) safe = Math.min(safe, Math.sqrt((HILLY ? Math.max(1, grip0 * hillGrip(tp(here), r.v) + bankGrip(tp(here), kS)) : grip0) / Math.abs(kS / Math.max(0.3, 1 - kS * target))) * 0.99);
  if (r.expert === 2) safe = 999; // balance probe: a driver who never lifts for a bend
  // a light pack effect: rivals far behind find a little more, far ahead ease a touch
  let band = 1;
  if (JOUST) target = HALF - 2.5; // ride along the partition
  if (player && !player.finished && !JOUST) { const g = r.s - player.s; band = r === player ? 1 : clamp(1 - g * AI.band, 1 - BAND_MAX * r.dk.ease, 1 + AI.bandUp + r.dk.bandUp); }
  // whip on the straights when there is stamina to spare, harder on the last lap.
  // Patient drivers save it for late; good stamina managers whip in measured bursts.
  const lastLap = r.lap >= totalLaps - 1;
  const startAt = (r.expert ? (lastLap ? 8 : 22) : lastLap ? 15 + Math.max(0, P.sm) * 10 : AI.whip + r.dk.whip - r.aggro * 15 + P.pa * 15 + Math.max(0, P.sm) * 10) - (r.desperate ? OPPORTUNITY.desperateWhip : 0);
  // Surge (item 22c): the old stamina threshold now says how many Surges to keep in hand (startAt as a
  // share of the beasts' Surges); a full stock is never left to waste, and the last lap spends freely
  const keep = Math.floor(r.surgeMax * clamp(startAt, 0, 100) / 100);
  const whip = !r.finished && !r.wrecked && kA === 0 && r.lance <= 0 && !r.whip && r.surge >= 1 && (r.surge > keep || r.surge >= r.surgeMax) && r.stamina > startAt * 0.6; // a press, this step only (and wind to spare, as the old whip threshold)
  const want = Math.min(r.top * ter.top / WX_DRAG * (r.expert ? 1.02 : r.pace + AI.paceAdd + r.dk.pace) * (1 + bb(r, 'speed')) * band * (1 + r.draft * 0.08 * r.mods.draft) * (whip || r.whip ? 1.12 : 1) * r.mods.top * (1 - 0.06 * r.strain) * (r.desperate ? 1 + OPPORTUNITY.desperatePace : 1), safe);
  const throttle = whip || r.whip ? 1 : r.v < want ? 1 : r.v < want + 1 ? 0.3 : 0;
  const brake = Math.max(r.v > want + 3 ? 0.5 : 0, hazBrake);
  const tpk = tp(r.s + START_S).k;
  const desiredA = clamp((target - r.d) * 0.05, -0.22, 0.22);
  const steer = clamp((desiredA - r.a) * 4 + (tpk * r.v) / steerRate(r.v, r), -1, 1);
  return aiTail(r, steer, throttle, brake, whip, kA, lastLap);
}
// what every rival decides beyond driving: rams, weapons, Strategies, abilities, items
function aiTail(r, steer, throttle, brake, whip, kA, lastLap) {
  const P = r.pers;
  if (r.wrecked) return { steer: 0, throttle: 0, brake: 1 };
  // a sparring partner (Combat Practice): drives a slow lap, never rams, strikes or uses anything
  if (r.sparring) return { item: false, steer, throttle, brake, whip: false, ramLeft: false, ramRight: false, wpnLeft: false, wpnRight: false, ability: null, strategy: undefined, lance: false, holdL: false, holdR: false };
  // in a Combat race, ram whoever is alongside, as often as nerve allows
  let ramLeft = false, ramRight = false;
  // rivals hold off in the crush off the gate, then pick their moments
  if (!JOUST && !r.finished && r.ramCd <= 0 && r.ai && raceTime > 4) {
    for (const o of racers) {
      if (o === r || o.wrecked || o.finished) continue;
      const { f: ds, l: dd } = rel(r, o);
      if (Math.abs(ds) < 3.5 && Math.abs(dd) > 1.4 && Math.abs(dd) < 4.4 && RNG() < (0.1 + r.aggro * 0.4) * (1 + (r.combat - 50) / 100) * prey(r, o) * (COMBAT() ? AI.attack : 0.5) * r.dk.attack * STEP) { if (dd > 0) ramLeft = true; else ramRight = true; break; }
    }
  }
  // and swing the weapon at anyone in reach, more often with a good fighter aboard
  let wpnLeft = false, wpnRight = false;
  let lance = false, holdL = false, holdR = false;
  if (JOUST && r.ai && !r.finished) {
    // one decision per pass: a skilled jouster commits to the lance more often, and lowers it in time
    const o = racers.find((x) => x !== r && !x.wrecked), dist = o ? DM.hypot(o.wx - r.wx, o.wz - r.wz) : 999;
    const closing = o && ((o.wx - r.wx) * r.dx + (o.wz - r.wz) * r.dz) > -4;
    const coming = closing && dist < 14 + (r.v + (o?.v ?? 0)) * (0.35 + (r.passEarly || 0));
    if (!r.passSeen && dist < 80) { r.passEarly = rand(0, 1.4) * (1 - clamp((r.combat - 30) / 60, 0, 1)); }
    if (coming && !r.passSeen) { r.passSeen = true; r.passStrike = RNG() < clamp(0.6 + (r.combat - 50) / 100 + P.ag * 0.1, 0.3, 0.95); }
    if (!coming) r.passSeen = false;
    lance = coming && r.passStrike;
  } else if (COMBAT() && r.weapon === 'lance' && !r.finished && r.ai) {
    // lower the lance toward a rival coming into its reach; good fighters commit more and hold it
    // through the pass, everyone lets it up again to save stamina once nobody is near
    let side = 0;
    if (raceTime > 4 && r.stamina > (r.clance > 0 ? 6 : 22)) for (const o of racers) {
      if (o === r || o.wrecked || o.wx === undefined || r.wx === undefined || ((r.clCd || {})[o.id] || 0) > raceTime + 0.3) continue;
      const ex = o.wx - r.wx, ez = o.wz - r.wz, f = ex * r.dx + ez * r.dz, l = ex * r.dz - ez * r.dx;
      if (f > -2 && f < 9 && Math.abs(l) > 1.4 && Math.abs(l) < 6.5) { side = Math.sign(l); break; }
    }
    if (side && side !== r.clWant) { r.clWant = side; r.clGo = RNG() < clamp(0.35 + (r.combat - 50) / 100 + P.ag * 0.2, 0.15, 0.9) * prey(r, racers.find((o) => o !== r) || r) * AI.attack * r.dk.attack; }
    if (!side) r.clWant = 0;
    holdL = !!(side > 0 && r.clGo); holdR = !!(side < 0 && r.clGo);
  } else if (COMBAT() && !r.finished && r.ai && raceTime > 4 && r.wpnCd <= 0 && r.stamina > 25) {
    const chance = (0.2 + r.aggro * 0.5) * (1 + (r.combat - 50) / 100) * AI.attack * r.dk.attack * (ARENA ? 2.2 : 1) * STEP, L = strikeTarget(r, 1), R = strikeTarget(r, -1);
    if (L && RNG() < chance * prey(r, L)) wpnLeft = true;
    else if (R && RNG() < chance * prey(r, R)) wpnRight = true;
  }
  // the coach calls a Strategy now and then
  let strategy;
  if (r.ai && !r.finished && raceTime > 2) { r.coachT -= STEP; if (r.coachT <= 0) { r.coachT = rand(6, 11) - P.td * 2; const pick = P.td < -0.4 && RNG() < 0.3 ? pick1(LADDER()) : coachPick(r); if (pick !== r.strat) strategy = pick; } }
  // fire the ability when it pays; disciplined drivers wait for the moment, wild ones fire early
  let ability = null;
  const ready = r.ai && raceTime > 3 ? r.abs.filter((a) => abReady(r, a)) : [];
  if (ready.length && P.td < -0.3 && RNG() < -P.td * 0.02 * STEP) ability = ready[0];
  else if (ready.length) {
    // the later in the race, the less a rival holds back what is left
    const late = JOUST || r.s > totalLaps * LAP * 0.5, urge = 1 + (late ? 0.5 : 0) + (r.s > totalLaps * LAP * 0.85 ? 2 : 0), roll = (rate) => RNG() < rate * urge * r.dk.ability * STEP;
    const alongside = racers.some((o) => o !== r && !o.wrecked && Math.abs(gap(r.s, o.s)) < 7 && Math.abs(o.d - r.d) < 5);
    const chasing = racers.some((o) => o !== r && !o.wrecked && gap(r.s, o.s) > 2 && gap(r.s, o.s) < 30);
    for (const a of ready) {
      let go = false;
      switch (a.id) {
        case 'thunder': go = kA === 0 && (late || chasing) && roll(0.4); break;
        case 'secondwind': go = (whip || r.whip) && r.stamina < 60 && roll(0.6); break;
        case 'brace': go = alongside && (COMBAT() || JOUST) && roll(0.6); break;
        case 'perfectline': go = kA !== 0 && roll(0.3); break;
        case 'savage': go = !!(strikeTarget(r, 1) || strikeTarget(r, -1)) && roll(1.5); break;
        case 'focus': go = ((TERRAIN[tp(r.s + START_S).terrain] || TERRAIN.dirt).rough > 0.15 || late || r.strain > 0.3) && roll(0.25); break;
        case 'breath': go = r.stamina < 25 && roll(1); break;
        case 'steady': go = (r.hurtFlash > 0 || r.looseT > 0.2) && roll(2); break;
      }
      if (go) { ability = a; break; }
    }
  }
  const item = !!r.item && !r.itemUsed && (isSupply(r.item) ? SUP.aiWants(r, r.item) : r.item === 'potion' ? r.hp.driver < 50 : r.item === 'salve' ? Math.min(...r.hp.beasts) < 50 : r.item === 'repair' ? r.hp.chariot < 50 : lastLap && r.v > 10 && kA === 0);
  return { item, steer, throttle, brake, whip, ramLeft, ramRight, wpnLeft, wpnRight, ability, strategy, lance, holdL, holdR };
}
// where o is as seen from r: f ahead along r's heading, l to r's left. On a track that is
// just the gap along it and across it; in an arena it turns with r's heading.
function rel(r, o) {
  if (!ARENA) return { f: gap(r.s, o.s), l: o.d - r.d };
  const du = o.s - r.s, dv = o.d - r.d, c = DM.cos(r.a), n = DM.sin(r.a);
  return { f: du * c + dv * n, l: -du * n + dv * c };
}
// opportunists go for rivals who are already hurt, sliding or on their own
function prey(r, o) {
  const weak = Math.min(o.hp.chariot, o.hp.driver, beastHp(o)) < 50 || o.slide > 1 || o.strain > 0.5;
  // and everyone has a go at the leader and at the player's turnout
  // and a grudge rival goes for the player more often (Grudge Match, Aggressor; never in Honors races)
  return (1 + (weak ? Math.max(0, r.pers.op) * 1.2 : 0) + r.pers.ag * 0.3 + (o === player || o.leading ? AI.hunt + r.dk.hunt : 0)) * (r.grudgeProfile ? OPP.urge(r, o) : 1);
}
const pick1 = (a) => a[Math.floor(RNG() * a.length)];
// pack effect strength: per unit of track behind or ahead of the player, and its cap
// AI tuning (balance pass 2026-11-30): corner margin, whip threshold, and a pack effect
// that lets rivals behind the player close up (up to BAND_UP) and eases those far ahead
// AI and BAND (AI.bandMax) live in race-rules.js
const BAND_MAX = AI.bandMax;
// how sharply a turnout can turn falls off with speed above about 18 (Mack 2026-11-29): a fast entry
// cannot simply steer through a bend, so the driver has to lift or brake
function steerRate(v, r) { return DRIVE.steerBase * (r?.steer || 1) * (0.35 + 0.65 * Math.min(1, v / 14)) * Math.max(DRIVE.steerFloor, 1 - Math.max(0, v - DRIVE.steerFallFrom) * DRIVE.steerFall) * (r && abOn(r, 'perfectline') ? AB_FX.perfectLine : 1) * (r?.mods?.handle ?? 1) * (r ? 1 + bb(r, 'handling') * 0.5 : 1); }
// ---------------------------------------------------------------- damage
// ---- stamina, damage and wrecks
const COMBAT = () => (PRACTICE ? PRACTICE === 'combat' : opts.format === 'Combat');
const beastHp = (r) => r.hp.beasts.reduce((t, b) => t + b, 0) / r.hp.beasts.length;
// Chariot fittings and Stage 4 staff (management's frozen race channel, player only): extra hooks
// beyond Mastery's. fv reads one value (fractions; absorb and repair are points).
const fv = (r, k) => r?.mast?.fit?.[k] || 0;
const COLLIDE = (src) => src !== 'weapon' && src !== 'beast';
function fitTaken(r, part, src) {
  if (!r.mast?.fit) return 1;
  return (COLLIDE(src) ? 1 - fv(r, 'collision') : 1) * (src === 'weapon' && part === 'driver' ? 1 - fv(r, 'driverHit') : 1) * ((src === 'weapon' || src === 'beast') && part === 'beasts' ? 1 - fv(r, 'beastHit') : 1);
}
// once per race: the first damaging collision is absorbed up to the points (every part it hits)
function fitAbsorb(r, amount, src) {
  const pts = fv(r, 'absorb');
  if (!pts || amount <= 0 || !COLLIDE(src) || (r.fitAbsorbT !== undefined && r.fitAbsorbT !== raceTime)) return amount;
  r.fitAbsorbT = raceTime; r.fitAbsorbLeft ??= pts;
  const a = Math.min(amount, r.fitAbsorbLeft); r.fitAbsorbLeft -= a;
  return amount - a;
}
// Wear meter gain: Lubricator, Preservation Magic and the like (the healthy-chariot part above 75%)
const wearMul = (r) => Math.max(0.1, (1 - fv(r, 'wearRate')) * (r.hp.chariot > 75 ? 1 - fv(r, 'wearHealthy') : 1)) * SUP.wearMul(r);
function hurt(r, part, amount, side, src) {
  if (r.wrecked || amount <= 0 || (r.finished && r !== player) || r.spawnT > 0) return;
  // Brace for Impact softens every collision (weapon blows are not collisions)
  if (src !== 'weapon' && abOn(r, 'brace')) amount *= AB_FX.brace;
  amount *= fitTaken(r, part, src) * r.mods.taken * (part === 'chariot' ? r.mods.wear * wearTaken(liveWear(r)) : 1) * (1 - bb(r, 'shield')) * (COMBAT() && !JOUST ? AI.dmg : 1);
  amount *= SUP.takenMul(r, src); // Bracing Straps: debris, rubble and hazards
  amount = fitAbsorb(r, amount, src);
  if (amount <= 0) return;
  // every blow shakes the driver's Nerve; blows to the chariot also wear it
  if (!PRACTICE) { r.nerveUsed += nerveLoss(amount, r.nerve, r.mods.strain); if (part === 'chariot') r.wearUsed += amount * METER_RULES.wearHit * wearMul(r); }
  // a blow from a rival also takes the wind out of the beasts (item 48)
  if (METER_RULES.endHitFrom.includes(src)) spendEnd(r, amount * METER_RULES.endHit);
  r.boon.damagedLap = true; if (amount > 0.5) boonQ(r, 'hurt');
  r.st.by[src || 'other'] = (r.st.by[src || 'other'] || 0) + amount;
  r.stress = Math.min(100, r.stress + amount * 2.2 * r.mods.strain);
  r.st.taken += amount;
  // shown on the turnout (blood, sparks; the beasts buck and the driver reels) by the view
  emit('hurt', { r, part, amount, side, src });
  if (part === 'chariot') r.hp.chariot = Math.max(0, r.hp.chariot - amount);
  // Emergency Repair Assembly (fittings): once per race, a surviving chariot that first drops below 25%
  if (part === 'chariot' && fv(r, 'repair') > 0 && !r.fitRepaired && r.hp.chariot > 0 && r.hp.chariot < 25 && r.hp.chariot + amount >= 25) { r.fitRepaired = true; r.hp.chariot = Math.min(100, r.hp.chariot + fv(r, 'repair')); }
  else if (part === 'driver') r.hp.driver = Math.max(0, r.hp.driver - amount);
  else {
    // the beast on the struck side takes most of it; tough beasts shrug some off
    const t = 1 - clamp((r.toughness - 50) * 0.006, -0.3, 0.3);
    r.hp.beasts = r.hp.beasts.map((b, i) => Math.max(0, b - amount * t * (side === undefined ? 0.5 : (i === (side > 0 ? 0 : 1) ? 0.75 : 0.25))));
  }
  r.hurtFlash = 0.4;
  if (amount > 1) OPP.onDisrupt(r);
  // practice: damage is shown but never ends the run, and none of it is kept
  if (PRACTICE) { r.hp.chariot = Math.max(15, r.hp.chariot); r.hp.driver = Math.max(15, r.hp.driver); r.hp.beasts = r.hp.beasts.map((b) => Math.max(20, b)); return; }
  if (r.hp.chariot <= 5 || r.hp.driver <= 5 || r.hp.beasts.every((b) => b <= 10)) wreck(r);
}
function wreck(r) {
  if (r.wrecked || r.finished) return;
  r.wrecked = true; r.wreckTime = raceTime; r.wreckProgress = ARENA ? clamp(raceTime / 1000, 0, 0.999) : clamp(r.s / (totalLaps * LAP), 0, 0.999);
  // whoever hit them last, in the last few seconds, is credited with the wreck
  const by = r.lastHitBy && raceTime - r.lastHitAt < (ARENA ? 8 : 4) && !r.lastHitBy.wrecked ? r.lastHitBy : null;
  if (by) { by.st.wrecks = (by.st.wrecks || 0) + 1; boonQ(by, 'wreck'); }
  r.killedBy = by;
  for (const o of racers) if (o !== r) boonQ(o, 'anyWreck');
  r.v = 0; r.whip = false; r.ramT = 0; r.wpnT = 0;
  wrecks.push(r);
  // splintered planks stay on the track as debris
  // they are solid: running over them damages the chariot and beasts and kicks them about
  const made = [];
  for (let i = 0; i < 9; i++) {
    const big = i < 3;
    const piece = { id: ++debrisSeq, s: r.s + (ARENA ? rand(-5, 5) : rand(-3, 9)), d: ARENA ? r.d + rand(-5, 5) : clamp(r.d + rand(-4.5, 4.5), -HALF + 0.6, HALF - 0.6), size: big ? 1.6 : 1, vs: 0, vd: 0, hit: -9, spin: RNG() * 6, wheel: big && i === 0, colors: r.colors };
    debris.push(piece); made.push(piece);
  }
  // the view shows it all: the crash, the thrown driver, those close by flinching, the planks
  emit('wreck', { r, by, debris: made });
  INC.onWreck(r);
  if (!JOUST) { if (by && grudgePair(r, by)) radio.say('retired_grudge', tok(r, by), raceTime, 3); else radio.say('wreck', tok(r), raceTime, 3); }
  cheer(0.8, r, true);
  if (by && COMBAT()) gesture(by, 'roar', r, 0.3);
  if (ARENA && by === player) banner('KILL!', 1100);
  if (r === player) { banner(ARENA && !RESPAWN ? 'ELIMINATED!' : 'WRECKED!', 2400); endTimer = 0; }
  else if (nearFocus(r, 160)) banner(r.house.toUpperCase() + ' WRECKED', 1500);
}
// ---- race calls: radio, crowd and stats
let crowdExcite = 0, grudgeIntro = false;
// a rival with a real grudge (Aggressor or Grudge Match) against the player, either way round
const grudgePair = (a, b) => !!(a && b && ((a === player && (b.grudgeProfile === 'aggressor' || b.grudgeProfile === 'grudgeMatch')) || (b === player && (a.grudgeProfile === 'aggressor' || a.grudgeProfile === 'grudgeMatch'))));
// Mack 2026-11-29: radio captions are hidden for now; the calls still run in the background
// (kept in radioLog) so a text-to-speech voice can be hooked up later.
const radioLog = [];
const radio = PRACTICE ? { say() {}, tick() {}, quietFor() { return true; } } : makeRadio((line) => { if (line) { radioLog.push({ t: raceTime, who: line.who, text: line.text }); if (radioLog.length > 60) radioLog.shift(); emit('radio', { who: line.who, text: line.text }); } }, W);
// Radio calls for incidents, hazards, set pieces, opportunities and grudge rivals (lines: src/reporting/radio-incident-lines.js).
// Only the player's turnout, or a turnout near the camera, is called; set pieces are called for everyone.
function radioEvent(type, d) {
  let c; try { c = radioCall(type, d); } catch { return; }
  if (!c || PRACTICE) return;
  const who = c.who ?? player, near = c.global || (c.who && (c.who === player || nearFocus(c.who, 90)));
  if (!near || !who) return;
  const rival = c.rival ?? racers.find((x) => x !== player && x.grudgeProfile), t = { ...tok(who, rival), name: who.name, team: who.house, rival: rival?.name };
  try { radio.say(c.key, t, raceTime, c.priority); } catch { /* radio not ready yet (setup) */ }
}
// Pre-race circumstance calls (opts.circumstances: event ids such as EV-CIR-001), one line each as the race starts.
function sayCircumstances() { for (const id of opts.circumstances ?? []) radio.say(circumstanceKey(id), { ...tok(player), name: player?.name, team: player?.house }, raceTime, 1); }
const tok = (a, b) => ({ a: a?.house, b: b?.house, da: a?.name, db: b?.name, venue: opts.trackName?.split(' · ')[0], laps: totalLaps });
function cheer(strength, r, ooh) {
  if (PRACTICE) return; // no audience
  crowdExcite = Math.min(1.5, crowdExcite + strength);
  emit('cheer', { strength, r, ooh: !!ooh });
}
function onHit(att, def, kind, dmg) {
  def.lastHitBy = att; def.lastHitAt = raceTime;
  // the struck driver may shake a fist at the one who did it, once the blow has landed
  if (!JOUST && RNG() < (COMBAT() ? 0.45 : 0.3)) gesture(def, 'fist', att, 0.55);
  boonQ(att, 'hit'); if (dmg > 9) boonQ(att, 'crit');
  const mine = att === player || def === player, big = dmg > 9;
  if (grudgePair(att, def)) radio.say('attack_grudge', tok(att, def), raceTime, 3);
  else if (mine) radio.say(kind === 'ram' ? 'ram_hit' : att === player ? 'attack_player_hit' : 'attack_on_player', tok(att, def), raceTime, 2);
  else if (big && nearFocus(def, 90)) radio.say(kind === 'ram' ? 'ram_hit' : 'attack_hit', tok(att, def), raceTime, 1);
  if (big) cheer(0.35, def);
  for (const part of ['chariot', 'driver']) if (def.hp[part] < 30 && !def['low' + part]) { def['low' + part] = true; if (mine || nearFocus(def, 90)) radio.say('damage_big', { ...tok(def), component: part }, raceTime, 2); }
}
function onStrategy(r) {
  if (r.mast?.teamStrategy) r.tsT = 5; // Grand Strategist (race.team.strategy): +speed for 5 s after a Strategy change
  if (!r.strat) return;
  if (r === player) radio.say('strategy_player', { ...tok(r), sign: r.strat }, raceTime, 2);
  else if (W() < 0.25) radio.say('rival_strategy', { ...tok(r), sign: r.strat }, raceTime, 1);
}
// overtakes and lead changes, from the running order a few times a second
let lastOrder = [], orderT = 0, leadChanges = 0, finalLapCalled = false;
function watchOrder(dt) {
  orderT -= dt; if (orderT > 0) return; orderT = 0.3;
  if (ARENA) { for (const x of racers) x.leading = false; if (radio.quietFor(raceTime) > 13 && raceTime > 6) radio.say(pickW(['quiet', 'lore', crowdExcite > 0.5 ? 'carnage' : 'quiet']), tok(player), raceTime, 1); return; }
  const order = racers.filter((x) => !x.wrecked && !x.finished).sort((a, b) => b.s - a.s);
  if (lastOrder.length && raceTime > 3) {
    for (let i = 0; i < order.length; i++) {
      const a = order[i], was = lastOrder.indexOf(a);
      if (was <= i || was < 0) continue;
      const b = order[i + 1]; if (!b || lastOrder.indexOf(b) > was) continue;
      a.st.passes++; boonQ(a, 'overtake'); boonQ(b, 'overtaken');
      // a word with the one just passed: a beckon or a fist in Combat, a salute in clean racing
      if (Math.abs(gap(b.s, a.s)) < 18) {
        gesture(a, COMBAT() ? pick(['beckon', 'fist']) : 'salute', b, 0.4);
        if (COMBAT() && RNG() < 0.4) gesture(b, 'fist', a, 0.9);
      }
      if (i === 0 && !finishOrder.length) { boonQ(a, 'lead'); leadChanges++; OPP.onLeadPass(a); radio.say(grudgePair(a, b) ? 'overtake_grudge' : a === player ? 'lead_player' : 'lead', tok(a, b), raceTime, a === player ? 3 : 2); cheer(a === player ? 0.6 : 0.3, a); }
      else if (grudgePair(a, b)) radio.say('overtake_grudge', tok(a, b), raceTime, 3);
      else if (a === player) radio.say('overtake_player', tok(a, b), raceTime, 2);
      else if (b === player) radio.say('overtake_on_player', tok(a, b), raceTime, 2);
      else if (i < 3 && W() < 0.4) radio.say('overtake', tok(a, b), raceTime, 1);
    }
  }
  lastOrder = order;
  order.forEach((x, i) => OPP.desperate(x, i, order.length));
  // a grudge in the field: the booth tells the story once the start has settled
  if (!grudgeIntro && raceTime > 6 && OPP.grudges.length) { const g = OPP.grudges.reduce((a, b) => (b.grudge > a.grudge ? b : a)); if (g.grudge >= 2) radio.say('intro_grudge', tok(racers.find((x) => x.id === g.id), player), raceTime, 2); grudgeIntro = true; }
  TM.order(order, finishOrder.length, (x) => x.s / (totalLaps * LAP), 0.3, !finishOrder.length);
  const leader = order[0];
  for (const x of racers) x.leading = x === leader && !finishOrder.length;
  if (!JOUST && leader && !finalLapCalled && totalLaps > 1 && leader.lap === totalLaps - 1) { finalLapCalled = true; radio.say('final_lap', tok(leader), raceTime, 3); cheer(0.5); }
  // fill the quiet with colour from the booth
  if (radio.quietFor(raceTime) > 13 && raceTime > 6) radio.say(pickW(['quiet', 'lore', 'sponsor', 'quiet', crowdExcite > 0.5 ? 'carnage' : 'lore']), tok(player), raceTime, 1);
}
// ---- Strategies: a new call reaches the driver a moment later; calls can't be spammed
const STRAT_DELAY = STRAT_TIME.delay, STRAT_CD = STRAT_TIME.cooldown, STRAT_SETTLE = STRAT_TIME.settle;
const LADDER = () => strategyLadder(COMBAT() || JOUST);
const stratOk = (name) => LADDER().includes(name);
function callStrategy(r, name) {
  if (r.stratCd > 0 || r.wrecked || r.finished || !stratOk(name) || name === (r.stratNext ?? r.strat)) return false;
  r.stratNext = name ?? ''; r.stratAt = STRAT_DELAY; r.stratCd = STRAT_CD;
  return true;
}
function stepStrategy(r, dt) {
  r.stratCd = Math.max(0, r.stratCd - dt);
  // the player's highlighted setting is called after a moment without presses (and once any lock ends)
  if (r.stratHi !== undefined) { r.stratHiT -= dt; if (r.stratHiT <= 0 && r.stratCd <= 0) { if (r.stratHi !== (r.stratNext ?? r.strat)) callStrategy(r, r.stratHi); r.stratHi = undefined; } }
  if (r.stratNext !== null) { r.stratAt -= dt; if (r.stratAt <= 0) { r.strat = r.stratNext || null; r.stratNext = null; onStrategy(r); } }
  r.mods = withMast(r, strategyMods(r.strat, { drafting: r.draft > 0.4 }));
}
// Mastery (management's race modifiers) multiplies on top of the Strategy's modifiers
function withMast(r, m) {
  const k = r.mast;
  if (!k) return m;
  const se = 1 + (k.stratEffect || 0), late = k.lateLap && lastLapOf(r) ? 1 + k.lateLap : 1;
  return { ...m, dealt: m.dealt * k.dealt * (m.dealt > 1 ? se : 1), taken: m.taken * k.taken * (m.taken < 1 ? 1 / se : 1), wear: m.wear * k.wear, strain: m.strain * k.strain, drain: m.drain * k.drain, top: m.top * late };
}
const lastLapOf = (r) => totalLaps > 1 && r.lap >= totalLaps - 1;
// Mastery's Perfect Timing (race.ability.cooldown): the player's rams and weapons recover sooner
const cdMul = (r) => 1 + (r.mast?.cooldown || 0);
// The player's own driver calls Strategies now (Mack 2026-12-10, F3 removed the in-race ladder): the
// same coach as the rivals, by the driver's temperament, timed on its own stream so the rivals' rolls
// stay as they were. Strategy Mastery talents keep working through it.
function playerCoach(r) {
  if (r.finished || r.wrecked || raceTime <= 2) return;
  r.coachT -= STEP;
  if (r.coachT > 0) return;
  r.coachT = 6 + CRNG() * 5 - (r.pers?.td || 0) * 2;
  const pick = coachPick(r);
  if (pick !== r.strat) callStrategy(r, pick);
}
// rival coaches call Strategies by situation, leaning on the driver's temperament
function coachPick(r) {
  const p = r.pers, hp = Math.min(r.hp.chariot, r.hp.driver, beastHp(r)), st = standings().filter((o) => !o.wrecked), place = st.indexOf(r);
  const late = JOUST || r.s > totalLaps * LAP * 0.6, combat = COMBAT() || JOUST;
  const ahead = st[place - 1], behind = st[place + 1];
  const gapAhead = ahead ? gap(r.s, ahead.s) : 999, gapBehind = behind ? gap(behind.s, r.s) : 999;
  const near = racers.some((o) => o !== r && !o.wrecked && Math.abs(gap(r.s, o.s)) < 12);
  const [DEF, , OFF] = LADDER();
  if (hp < 45 + p.ca * 10) return DEF;
  if (!combat && r.stamina < 30 + p.sm * 10 && !late) return DEF;
  if (late) return place === 0 && gapBehind < 40 ? DEF : gapAhead < 60 + p.ag * 20 && r.stamina > 25 ? OFF : null;
  if (combat && near && p.ag + p.op * 0.5 > 0.2) return OFF;
  if (!combat && gapAhead < 22 && p.pa > 0) return OFF;
  return null;
}
// ---- Active Abilities
// one ability runs at a time; each has its own uses
const abOn = (r, id) => !!(r.abAct && r.abAct.id === id && r.abAct.t > 0);
const abReady = (r, a) => !!(a && a.uses > 0 && !r.abAct && !r.wrecked && !r.finished && (!ABILITIES[a.id].combat || COMBAT() || JOUST));
function useAbility(r, a) {
  if (!abReady(r, a)) return;
  const A = ABILITIES[a.id], v = abilityValue(a.id, a.tier);
  a.uses--; a.used++;
  // abilities that drive the beasts harder cost Endurance (Mack 2026-12-05)
  spendEnd(r, METER_RULES.endAbility[a.id] || 0);
  if (A.amount) { r.stamina = Math.min(100, r.stamina + v); a.t = a.max = 1.2; } // instant, with a short glow
  else a.t = a.max = v;
  r.abAct = a;
  boonQ(r, 'ability');
  emit('ability', { r, id: a.id, tier: a.tier, name: A.name, color: A.color });
  r.st.abilities++;
  if (r === player || nearFocus(r, 90)) radio.say('ability', { ...tok(r), ability: A.name }, raceTime, r === player ? 2 : 1);
}
// ---------------------------------------------------------------- boons
// ---- Boons: triggers queue up during a step and fire at the start of the racer's next one
const boonQ = (r, key) => { if (r.boon.boons.length && !r.wrecked) r.boon.queue.add(key); };
const bb = (r, stat) => boonBonus(r.boon, stat, raceTime, r.leading);
function boonAct(r, kind, n) {
  if (kind === 'fatigue') { if (r.stamina >= 99.5) return false; const k = n * 3; r.stamina = Math.min(100, r.stamina + k); return '+' + Math.round(k) + ' stamina'; }
  if (kind === 'strain') { if (r.stress <= 0.5) return false; r.stress = Math.max(0, r.stress - n * 4); return 'nerves steadied'; }
  if (kind === 'charge') {
    // refund the ability spent most recently (not while one is running)
    const a = r.abs.filter((x) => x.used > 0 && x !== r.abAct).at(-1);
    if (!a) return false;
    a.used--; a.uses++; return ABILITIES[a.id].name + " recharged";
  }
  return false;
}
function boonStep(r) {
  const B = r.boon;
  if (!B.queue.size) return;
  const keys = new Set(B.queue); B.queue.clear();
  const fired = boonFire(B, keys, raceTime, (kind, n) => boonAct(r, kind, n));
  if (!fired.length) return;
  emit('boon', { r, fired: fired.map((f) => ({ name: f.name, style: f.style, text: f.text, color: STYLE_COLOURS[f.style] || '#f0b030' })) });
}
// ---------------------------------------------------------------- fight
// Beast-to-beast fighting (Mack 2026-12-05, item 9; rules in beast-fight.js): in Combat races the
// beasts bite a rival level alongside and kick one pressing from just behind, on their own.
function stepBeastFight(r, dt) {
  r.beastCd = Math.max(0, r.beastCd - dt);
  if (r.beastCd > 0 || r.wrecked || r.spawnT > 0 || r.v < BEAST_FIGHT.minSpeed || !beastFightAllowed({ combat: COMBAT(), joust: JOUST })) return;
  for (const o of racers) {
    if (o === r || o.wrecked || o.finished || o.spawnT > 0 || o.v < BEAST_FIGHT.minSpeed) continue;
    const q = rel(r, o), kind = beastReach(q);
    if (!kind || RNG() >= strikeChance(r.discipline, dt)) continue;
    landBeastStrike(r, o, kind, Math.sign(q.l) || 1);
    return;
  }
}
function landBeastStrike(att, def, kind, dir) {
  const dmg = strikeDamage(att, def, kind) * (abOn(att, 'savage') ? AB_FX.savage : 1) * att.mods.dealt * (1 + bb(att, 'combat'));
  att.beastCd = rand(BEAST_FIGHT.cooldown[0], BEAST_FIGHT.cooldown[1]);
  spendEnd(att, METER_RULES.endBeastAttack); att.stamina = Math.max(0, att.stamina - BEAST_FIGHT.stamina);
  def.stamina = Math.max(0, def.stamina - BEAST_FIGHT.spook);
  att.st.hits++; att.st.dealt += dmg; att.st.beast = (att.st.beast || 0) + 1;
  // the near beast bites; for a kick both beasts lash out behind (species animations in beast-anim.js)
  const near = dir > 0 ? 0 : 1;
  emit('beastStrike', { att, def, kind, dir, near });
  onHit(att, def, 'beast', dmg);
  hurt(def, 'beasts', dmg, dir, 'beast');
  if (kind === 'kick') def.a += dir * 0.03;
  if (att === player || def === player) alert(att === player ? (kind === 'bite' ? 'YOUR BEASTS BITE!' : 'YOUR BEASTS KICK!') : (kind === 'bite' ? 'BITTEN!' : 'KICKED!'), att === player ? '#ffd040' : '#ff6a4a');
}
function startRam(r, dir) {
  if (JOUST || r.wrecked || r.finished || r.ramCd > 0 || r.v < 8) return;
  r.ramT = RAM.time; r.ramDir = dir; r.ramCd = r === player ? RAM.cooldown * cdMul(r) : rand(RAM.cooldown, RAM.cooldown + 1.9); r.ramHit = false;
  // whoever is about to take it braces
  const braced = [];
  for (const o of racers) { if (o === r || o.wrecked) continue; const q = rel(r, o); if (q.l * dir > 0.5 && Math.abs(q.l) < 7 && Math.abs(q.f) < 7) braced.push(o); }
  emit('ram', { r, dir, braced });
}
// weapon strike: a short swing at whoever is alongside on that side
// Pure races allow rams but no weapons; a ram there does 60% of a Combat ram, split evenly
const PURE_RAM = RAM.honors;
// Consumables (Mack 2026-11-29): one equipped, used once with D-pad Right (H on keyboard).
// Management will hand them out later; the test page has a picker.
// ITEMS (race supplies) live in race-rules.js
// how each one is used (Mack 2026-11-30): drunk by the driver, thrown at the beasts, or
// hammered into the chariot, each with a small glow on what it mends
const ITEM_USE = { potion: ['drink', '#e04848'], stimulant: ['drink', '#f0c040'], salve: ['throw', '#58d878'], repair: ['hammer', '#ffb040'] };
for (const [id, d] of Object.entries(SUPPLIES)) ITEM_USE[id] = [d.use, d.color];
function useItem(r) {
  if (!r.item || r.itemUsed || r.wrecked || r.finished) return false;
  if (isSupply(r.item)) {
    // wave-1 supplies (consumables.js): refused when it can do nothing, and then the use is kept
    const res = SUP.use(r, r.item);
    if (!res) return false;
    r.itemUsed = true;
    const [use, col] = ITEM_USE[r.item];
    emit('item', { r, item: r.item, use, color: col, beast: 0, ...res });
    return true;
  }
  r.itemUsed = true;
  if (r.item === 'potion') r.hp.driver = Math.min(100, r.hp.driver + ITEMS.potion.heal * (1 + fv(r, 'itemStr')));
  else if (r.item === 'salve') { let k = 0; r.hp.beasts.forEach((b, i) => { if (b < r.hp.beasts[k]) k = i; }); r.hp.beasts[k] = Math.min(100, r.hp.beasts[k] + ITEMS.salve.heal * (1 + fv(r, 'itemStr'))); r.itemBeast = k; }
  else if (r.item === 'stimulant') r.stimT = ITEMS.stimulant.dur * (1 + fv(r, 'itemDur'));
  else if (r.item === 'repair') r.hp.chariot = Math.min(100, r.hp.chariot + ITEMS.repair.heal * (1 + fv(r, 'itemStr')));
  const [use, col] = ITEM_USE[r.item];
  emit('item', { r, item: r.item, use, color: col, beast: r.itemBeast ?? 0 });
  return true;
}
const WPN_SWING = SWING.time;
// Weapons (Mack 2026-11-29). The flail-mace is the default. The Combat lance hits hardest and
// reaches furthest in a swing; the sword is short but takes the driver or the beasts with no
// damage to the chariot; javelins are thrown (5 a race) at the closest rival on that side.
// Damage here is before the blow's usual rating, protection and Boon scaling.
// WEAPONS live in race-rules.js
const JAV_SEE = 40;
// ranged weapons (javelins and the crossbow) are aimed while held and loosed on release
const ranged = (r) => !!WEAPONS[r.weapon]?.range;
const ammoOf = (w) => WEAPONS[w]?.ammo || 0;
const wOf = (r) => WEAPONS[r.weapon] || WEAPONS.mace;
// Each turnout has two hit boxes along the track, measured from the chariot axle:
// the rear box holds the chariot and driver, the front box the pole and beasts.
const ZONE = { rear: [-1.3, 2.0], front: [2.0, 6.6] };
// How each kind of hit shares out its damage.
// Rams break chariots: a ram on the chariot barely touches the beasts; a ram into the
// beasts hurts them more but still less than the chariot; rams never reach the driver.
// Weapons hit whichever box the attacker's driver is beside: the rear box hurts the
// driver, the front box the beasts, and either way the chariot takes a fifth.
// HIT (damage shares) lives in race-rules.js
// how far two stretches [a0, a1] and [b0, b1] overlap
const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
function stepLance(r, inp, dt) {
  const want = !!inp.lance && r.stamina > 0.5 && !r.finished;
  r.lance = clamp(r.lance + (want ? 4 : -3) * dt, 0, 1);
  r.lanceHeld = r.lance >= 1 ? (r.lanceHeld || 0) + dt : 0;
  if (want) r.stamina = Math.max(0, r.stamina - LANCE_DRAIN * WX_DRAIN * (abOn(r, 'secondwind') ? AB_FX.secondWind : 1) * r.mods.drain * dt);
  const o = racers.find((x) => x !== r && !x.wrecked);
  if (!o || o.wx === undefined || r.wx === undefined) return;
  const fx = o.wx - r.wx, fz = o.wz - r.wz, f = fx * r.dx + fz * r.dz, side = Math.abs(fx * r.dz - fz * r.dx);
  if (f < -8 || DM.hypot(fx, fz) > 45) { r.lanceHit = false; return; }
  // the tip meets the rival as they come level with it
  if (!r.lanceHit && r.lance > 0.8 && f < LANCE_FWD + 1.2 && f > -2 && side < LANCE_SIDE) { r.lanceHit = true; landLance(r, o, r.lanceHeld > LANCE_COUCH ? 'front' : 'rear'); }
  else if (!r.lanceHit && f < -2) r.lanceHit = true; // passed without a strike
}
// the Combat lance: lowered to one side while X (left) or B (right) is held. Changing sides
// raises it first. The tip strikes the first rival it meets (each one no more than once a
// second), then is knocked back up; it also glances off walls.
// Mack 2026-11-30: a strike across the body (to the off-hand side) reaches less far than one
// on the primary side: 70% for the mace and sword, 85% for the lance
const primarySide = (r) => (r.hand === 'left' ? 1 : -1);
const crossReach = (r, dir) => (dir === primarySide(r) ? 1 : r.weapon === 'lance' ? 0.85 : 0.7);
function lanceTip(r) {
  const side = r.clDir || 1, fwd = 0.25 + DM.cos(CL_ANGLE) * COMBAT_LANCE_LEN, lat = side * (0.6 + DM.sin(CL_ANGLE) * COMBAT_LANCE_LEN * crossReach(r, side));
  return { x: r.wx + r.dx * fwd + r.dz * lat, z: r.wz + r.dz * fwd - r.dx * lat, fwd, lat };
}
function stepCombatLance(r, inp, dt) {
  const want = r.wrecked || r.finished || r.stamina <= 0.5 ? 0 : inp.holdL ? 1 : inp.holdR ? -1 : 0;
  if (want && (want === r.clDir || !(r.clance > 0))) { r.clDir = want; r.clance = Math.min(1, (r.clance || 0) + 4 * dt); }
  else r.clance = Math.max(0, (r.clance || 0) - 3 * dt);
  r.clHeld = r.clance >= 1 ? (r.clHeld || 0) + dt : 0;
  if (want && r.clance > 0) r.stamina = Math.max(0, r.stamina - CL_DRAIN * WX_DRAIN * (abOn(r, 'secondwind') ? AB_FX.secondWind : 1) * r.mods.drain * dt);
  if (r.clance < 0.8 || r.wx === undefined) return;
  const t = lanceTip(r);
  // a wall or an obstacle knocks the tip up
  const wall = ARENA ? ARENA.free(t.x, -t.z) > 0 : Math.abs(r.d + t.fwd * DM.sin(r.a) + t.lat * DM.cos(r.a)) > HALF + 0.4;
  if (wall) { r.clance = 0.35; r.stamina = Math.max(0, r.stamina - 2); emit('lanceWall', { r, x: t.x, z: t.z }); return; }
  r.clCd = r.clCd || {};
  for (const o of racers) {
    if (o === r || o.wrecked || o.wx === undefined || (r.clCd[o.id] || 0) > raceTime || (ARENA && o.spawnT > 0)) continue;
    const ex = t.x - o.wx, ez = t.z - o.wz, f = ex * o.dx + ez * o.dz, l = ex * o.dz - ez * o.dx;
    if (f > ZONE.rear[0] - 0.3 && f < ZONE.front[1] && Math.abs(l) < 1.45) { landCombatLance(r, o, f >= ZONE.front[0], t); break; }
  }
}
function landCombatLance(att, def, front, t) {
  // a lance thrust in from behind or as you close up hits harder; a freshly lowered (couched) lance too
  const closing = Math.max(0, att.v - def.v * (att.dx * def.dx + att.dz * def.dz)), couched = att.clHeld < LANCE_COUCH;
  const dmg = Math.max(SWING.min, (WEAPONS.lance.dmg + (att.combat - 50) * SWING.perCombat + closing * SWING.speedPart + (couched ? LANCE.couchBonus : 0)) * (1 - clamp((def.protection - 50) * SWING.protection, -0.25, 0.25))) * (abOn(att, 'savage') ? AB_FX.savage : 1) * att.mods.dealt * (1 + bb(att, 'combat')) * (1 + fv(att, 'weapon'));
  const split = front ? HIT.weaponFront : HIT.weaponRear, dir = att.clDir || 1;
  att.st.hits++; att.st.dealt += dmg;
  onHit(att, def, 'weapon', dmg);
  hurt(def, 'driver', dmg * split.driver, dir, 'weapon'); hurt(def, 'beasts', dmg * split.beasts, dir, 'weapon'); hurt(def, 'chariot', dmg * split.chariot, dir, 'weapon');
  def.a += dir * 0.05; att.clCd[def.id] = raceTime + CL_CD; att.clance = 0.45;
  emit('blow', { att, def, weapon: 'lance', dmg, x: t.x, z: t.z });
}
function landLance(att, def, zone) {
  const dmg = Math.max(2, (6.5 + (att.combat - 50) * 0.12 + (att.v + def.v) * 0.14) * (1 - clamp((def.protection - 50) * 0.005, -0.25, 0.25))) * JOUST_BLOW * (abOn(att, 'savage') ? AB_FX.savage : 1) * att.mods.dealt * (1 + bb(att, 'combat')) * (1 + fv(att, 'weapon'));
  const split = zone === 'front' ? HIT.weaponFront : HIT.weaponRear, dir = 1;
  hurt(def, 'driver', dmg * split.driver, dir, 'weapon'); hurt(def, 'beasts', dmg * split.beasts, dir, 'weapon'); hurt(def, 'chariot', dmg * split.chariot, dir, 'weapon');
  att.st.hits++; att.st.dealt += dmg;
  def.a -= 0.08; def.v *= 0.9;
  onHit(att, def, 'lance', dmg);
  emit('blow', { att, def, weapon: 'joust', dmg, zone });
}
function startStrike(r, dir) {
  if (ranged(r)) { if (r.ai) throwJav(r, dir); return; } // a player's throw or shot is made on release
  if (r.weapon === 'lance' && !JOUST) return; // the Combat lance is held, not swung
  if (!COMBAT() || JOUST || r.wrecked || r.finished || r.wpnCd > 0 || r.wpnT > 0 || r.stamina < wOf(r).cost) return;
  r.wpnT = WPN_SWING; r.wpnDir = dir; r.wpnHit = false; r.wpnCd = JOUST ? 1.2 : r === player ? SWING.cooldown * cdMul(r) : rand(SWING.cooldown + 0.2, SWING.cooldown + 1.4);
  r.stamina -= wOf(r).cost;
  emit('swing', { r, dir });
}
const worldOf = (r) => { const p = tp(r.s + START_S); return { x: p.x + p.nx * r.d, z: p.z + p.nz * r.d, nx: p.nx, nz: p.nz }; };
function strikeTarget(r, dir) {
  if (JOUST) {
    // across the partition: the rival is close, and on our partition side
    const a = worldOf(r);
    for (const o of racers) {
      if (o === r || o.wrecked || o.finished) continue;
      const b = worldOf(o), dx = b.x - a.x, dz = b.z - a.z;
      if (DM.hypot(dx, dz) < JOUST_REACH && (dx * a.nx + dz * a.nz) * dir > 2) return o;
    }
    return null;
  }
  const W = wOf(r), xk = crossReach(r, dir);
  if (ranged(r)) { const j = javTarget(r, dir); return j && j.dist <= W.range ? j.o : null; }
  let best = null, bd = 99;
  for (const o of racers) {
    if (o === r || o.wrecked || o.finished) continue;
    const q = rel(r, o), ds = q.f, side = q.l * dir;
    if (ds > -(ZONE.front[1] + W.reach * xk) && ds < -ZONE.rear[0] + W.reach * xk && side > 0.8 && side < W.side * xk && side < bd) { best = o; bd = side; }
  }
  return best;
}
// the closest rival on one side (javelins and crossbow), and how far off they are
function javTarget(r, dir) {
  let best = null, bd = JAV_SEE;
  for (const o of racers) {
    if (o === r || o.wrecked || o.finished) continue;
    const q = rel(r, o), dd = q.l * dir;
    if (dd < 0.8) continue;
    const dist = DM.hypot(q.f, q.l);
    if (dist < bd) { best = o; bd = dist; }
  }
  return best ? { o: best, dist: bd } : null;
}
// a throw: the hit is rolled at once; the javelin flies on to show it. Fast or out-of-control
// ---------------------------------------------------------------- throw
function throwJav(r, dir) {
  const W = wOf(r);
  if (!COMBAT() || JOUST || r.wrecked || r.finished || r.javs <= 0 || r.wpnCd > 0 || r.stamina < W.cost) return;
  let j = javTarget(r, dir);
  // a player's shot with nobody in range still flies (and still uses a bolt or javelin), so a
  // release always does something; the computer only throws at a target
  if (!j || j.dist > W.range) {
    if (r.ai || r.wx === undefined) return;
    const k = W.range * 0.8, sx = (r.sxw ?? 0) * dir, sz = (r.szw ?? 0) * dir;
    j = { o: { wx: r.wx + sx * k + (r.dx || 0) * k * 0.4, wz: r.wz + sz * k + (r.dz || 0) * k * 0.4, wy: r.wy || 0 }, dist: k, wild: true };
  }
  const bow = r.weapon === 'crossbow';
  r.javs--; r.stamina -= W.cost; r.wpnCd = r === player ? W.cd * cdMul(r) : W.cd + rand(0.4, 1.4); r.wpnT = WPN_SWING; r.wpnDir = dir;
  const wild = r.slide > 1 || (!ARENA && Math.abs(r.a) > 0.3);
  const chance = clamp(0.95 - Math.max(0, r.v - 10) * 0.012 - (wild ? 0.3 : 0) - j.dist * W.falloff + (r.combat - 50) * 0.002, 0.12, 0.95);
  const hit = !j.wild && RNG() < chance;
  const jav = { id: ++javSeq, from: r, to: j.o, t: 0, hit, off: rand(-2, 2), bolt: bow, dur: W.flight };
  JAVS.push(jav);
  emit('throw', { r, dir, bow, reload: bow && r.javs > 0, jav, miss: !hit && !j.wild ? j.o : null, missSide: !hit && !j.wild ? Math.sign(rel(j.o, r).l) || 1 : 0 });
  if (hit) landBlow(r, j.o, dir, W, 0);
}
function stepJavs(dt) {
  // the hit is rolled on the throw; this only times the flight the view draws
  for (let i = JAVS.length - 1; i >= 0; i--) { const q = JAVS[i]; q.t += dt; if (q.t >= (q.dur || 0.28)) JAVS.splice(i, 1); }
}
function landStrike(att) {
  att.wpnHit = true;
  const def = strikeTarget(att, att.wpnDir);
  if (!def) {
    // a swing that just misses: anyone near that side ducks
    const ducked = [];
    for (const o of racers) { if (o === att || o.wrecked) continue; const q = rel(att, o); if (q.l * att.wpnDir > 0.5 && q.l * att.wpnDir < wOf(att).side * 1.6 && Math.abs(q.f) < 8) ducked.push(o); }
    if (ducked.length) emit('duck', { att, racers: ducked });
    return;
  }
  landBlow(att, def, att.wpnDir, wOf(att), att.v * wOf(att).sp);
}
function landBlow(att, def, dir, W, speedPart) {
  const dmg = Math.max(SWING.min, (W.dmg + (att.combat - 50) * SWING.perCombat + speedPart) * (1 - clamp((def.protection - 50) * SWING.protection, -0.25, 0.25))) * (abOn(att, 'savage') ? AB_FX.savage : 1) * att.mods.dealt * (1 + bb(att, 'combat')) * (1 + fv(att, 'weapon'));
  att.st.hits++; att.st.dealt += dmg;
  onHit(att, def, 'weapon', dmg);
  // the box beside the attacker's driver takes it
  const front = rel(def, att).f >= ZONE.front[0];
  const split = W.split || (front ? (W.front || HIT.weaponFront) : (W.rear || HIT.weaponRear));
  hurt(def, 'driver', dmg * split.driver, dir, 'weapon'); hurt(def, 'beasts', dmg * split.beasts, dir, 'weapon'); hurt(def, 'chariot', dmg * split.chariot, dir, 'weapon');
  def.a += dir * 0.06;
  emit('blow', { att, def, weapon: att.weapon, dmg, x: def.wx, z: def.wz });
}
function ramDamage(att, def) {
  const base = (RAM.base + (att.combat - 50) * RAM.perCombat + att.v * RAM.perSpeed) * (abOn(att, 'savage') ? AB_FX.savage : 1) * att.mods.dealt * (1 + bb(att, 'combat')) * (1 + fv(att, 'contact'));
  return Math.max(RAM.min, base * (1 - clamp((def.protection - 50) * RAM.protection, -0.3, 0.3)));
}

// crests make a fast turnout light (less grip), dips press it down; a banked bend
// holds it in (more grip toward the low side), a bend that cambers away pushes it out
function hillGrip(p, v) { return p.cy ? clamp(1 + (v * v * p.cy) / G_ACC, 0.6, 1.12) : 1; }
function bankGrip(p, lat) { return p.b ? -Math.sign(lat) * p.b * G_ACC * 1.2 : 0; }
function stepRacer(r, inp, dt) {
  r.inp = inp;
  const p = tp(r.s + START_S), k = p.k;
  if (r.sparring && r.hp.chariot < 100) { r.hp.chariot = Math.min(100, r.hp.chariot + 12 * dt); r.hp.driver = Math.min(100, r.hp.driver + 12 * dt); r.hp.beasts = r.hp.beasts.map((b) => Math.min(100, b + 12 * dt)); }
  r.ramCd = Math.max(0, r.ramCd - dt); r.hurtFlash = Math.max(0, r.hurtFlash - dt); r.wpnCd = Math.max(0, r.wpnCd - dt);
  if (r.wpnT > 0) { r.wpnT = Math.max(0, r.wpnT - dt); if (!r.wpnHit && r.wpnT <= WPN_SWING / 2) landStrike(r); }
  for (const a of r.abs) if (a.t > 0) a.t = Math.max(0, a.t - dt);
  if (r.abAct && r.abAct.t <= 0) r.abAct = null;
  if (r.spawnT > 0) r.spawnT -= dt;
  if (r.wrecked) { r.v = Math.max(0, r.v - 40 * dt); return; }
  if (!r.started && state === 'race') { r.started = true; boonQ(r, 'start'); }
  // control: lost when the beasts slide wide or the chariot is knocked off its line, regained once settled
  if (r.slide > 2.5 || (!ARENA && Math.abs(r.a) > 0.42)) r.looseT += dt;
  else if (r.looseT > 0.3 && r.slide < 0.2 && (ARENA || Math.abs(r.a) < 0.2)) { r.looseT = 0; boonQ(r, 'controlRegained'); OPP.onControlRegained(r); }
  else if (r.looseT <= 0.3 && r.slide < 0.2) r.looseT = 0;
  boonStep(r);
  stepStrategy(r, dt);
  if (inp.strategy !== undefined) callStrategy(r, inp.strategy);
  // stress fades; damage keeps some of it. Low Nerve lets it bite harder.
  r.stress = Math.max(0, r.stress - 6 * dt);
  const dmg = 100 - Math.min(r.hp.chariot, r.hp.driver, beastHp(r));
  const shake = shaken(liveNerve(r));
  r.strain = clamp(Math.max(clamp((r.stress + dmg * 0.45) / 100, 0, 1) * clamp(1.3 - r.nerve / 100, 0.3, 1.3) * (1 + shake * 0.5), shake * 0.35), 0, 1);
  if (r.v > r.st.top) r.st.top = r.v;
  if (inp.ability && state === 'race') useAbility(r, inp.ability === true ? r.abs[r.abSel] : inp.ability);
  // Surge (pending item 22c, Mack 2026-12-13): one whip press spends one Surge for SURGE.time seconds
  // of whip speed; held or pressed again while it runs does nothing. Surges come back one at a time
  // at the pace stamina regains a whip-press worth (weather, strategy and Second Wind as before).
  const press = !!inp.whip && !r.whipPrev; r.whipPrev = !!inp.whip;
  if (r.surgeT > 0) r.surgeT = Math.max(0, r.surgeT - dt);
  if (press && r.surgeT <= 0 && r.surge >= 1 && r.stamina > 0 && !r.finished) { r.surge--; r.surgeT = SURGE.time; r.surges++; emit('surge', { r, left: r.surge, max: r.surgeMax, time: SURGE.time }); }
  r.whip = r.surgeT > 0;
  // a running Surge tires the beasts exactly as the held whip did (Mack 2026-12-13): same stamina drain
  // per second, no stamina back while it runs; only the use changes, bursts instead of continuous
  // winded beasts give no more: an empty stamina bar ends the Surge early, as it stopped the held whip
  if (r.whip) { r.stamina = Math.max(0, r.stamina - STAMINA.whipDrain * WX_DRAIN * (abOn(r, 'secondwind') ? AB_FX.secondWind : 1) * r.mods.drain * dt); r.whipTime += dt; if (r.stamina <= 0) r.surgeT = 0; }
  else if (r.lance <= 0 && !(r.clance > 0)) {
    const regen = r.regen * enduranceRegen(r.endUsed) * WX_REGEN * r.mods.regen * dt;
    r.stamina = Math.min(100, r.stamina + regen);
    if (r.surge >= r.surgeMax) r.surgeFill = 0;
    else {
      r.surgeFill += regen / Math.max(0.01, STAMINA.whipDrain * SURGE.time * WX_DRAIN * (abOn(r, 'secondwind') ? AB_FX.secondWind : 1) * r.mods.drain);
      if (r.surgeFill >= 1) { r.surge++; r.surgeFill = r.surge < r.surgeMax ? r.surgeFill - 1 : 0; }
    }
  }
  // Endurance: racing costs a little, whipping a good deal more (Second Wind halves both)
  if (state === 'race' && !r.finished) {
    spendEnd(r, (METER_RULES.endBase + (r.whip ? METER_RULES.endWhip * r.mods.drain : 0)) * WX_END * staminaDrain(r.endurance) * (abOn(r, 'secondwind') ? AB_FX.secondWind : 1) * dt);
    if (!PRACTICE) r.wearUsed += wearMul(r) * METER_RULES.wearTime * clamp(r.v / 30, 0, 1.3) * (1 + ((TERRAIN[p.terrain] || TERRAIN.dirt).rough || 0)) * dt;
    stepBeastFight(r, dt);
  }
  if (JOUST) stepLance(r, inp, dt);
  else if (r.weapon === 'lance' && COMBAT()) stepCombatLance(r, inp, dt);
  if (inp.ramLeft) startRam(r, 1);
  if (inp.ramRight) startRam(r, -1);
  if (ranged(r) && !r.ai && !r.finished) {
    const aim = inp.holdL ? 1 : inp.holdR ? -1 : 0;
    // let go while still reloading: the shot goes as soon as it is loaded
    if (r.javAim && !aim) { if (r.wpnCd > 0) r.javQ = { dir: r.javAim, t: r.wpnCd + 0.3 }; else throwJav(r, r.javAim); }
    r.javAim = aim;
    if (r.javQ) { r.javQ.t -= dt; if (r.wpnCd <= 0) { throwJav(r, r.javQ.dir); r.javQ = null; } else if (r.javQ.t <= 0 || aim) r.javQ = null; }
  }
  if (inp.wpnLeft) startStrike(r, 1);
  if (inp.wpnRight) startStrike(r, -1);
  const ter = TERRAIN[p.terrain] || TERRAIN.dirt;
  // Mastery's Tireless Team (race.beast.fatigueOnset) lowers where the beasts start to tire
  const tiredBelow = STAMINA.tiredBelow * (1 - (r.mast?.fatigueOnset || 0));
  const tired = r.stamina < tiredBelow ? STAMINA.tiredFloor + (1 - STAMINA.tiredFloor) * (r.stamina / tiredBelow) : 1;
  if (r.tsT > 0) r.tsT -= dt;
  // a battered chariot and hurt beasts lose some pace (strain adds more for a nervy driver)
  const worn = (0.9 + 0.1 * Math.min(1, r.hp.chariot / 60)) * (0.86 + 0.14 * Math.min(1, beastHp(r) / 50));
  if (inp.item) useItem(r);
  if (r.stimT > 0) r.stimT -= dt;
  const burst = abOn(r, 'thunder');
  const top = r.top * ter.top / WX_DRAG * (1 + r.draft * DRIVE.draft * r.mods.draft + (r.whip ? DRIVE.whipTop * whipBurst(liveEnd(r)) : 0)) * tired * worn * enduranceTop(r.endUsed) * wearTop(liveWear(r)) * (burst ? AB_FX.thunderTop : 1) * (r.stimT > 0 ? ITEMS.stimulant.top : 1) * r.mods.top * (1 - 0.06 * r.strain) * (1 + bb(r, 'speed')) * INC.top(r) * OPP.top(r) * (r.tsT > 0 ? 1 + r.mast.teamStrategy : 1);
  const accel = r.accel * (r.whip ? DRIVE.whipAccel : 1) * (0.75 + 0.25 * Math.min(1, beastHp(r) / 50)) * (burst ? AB_FX.thunderAccel : 1) * r.mods.accel * (1 + bb(r, 'accel')) * (liveEnd(r) > 75 ? 1 + fv(r, 'surge') : 1);
  r.v += inp.throttle * accel * Math.max(0, 1 - r.v / top) * dt;
  if (r.v > top) r.v -= (r.v - top) * 1.2 * dt;
  r.v -= inp.brake * DRIVE.brake * (1 + fv(r, 'brake')) * dt;
  if (inp.throttle < 0.05) r.v -= DRIVE.coast * dt;
  r.v = Math.max(0, r.v);
  if (ARENA) { arenaMove(r, inp, dt, ter); return; }
  // steering: positive a heads toward the infield
  const kEff = k / Math.max(0.3, 1 - k * r.d);
  const dsC = (r.v * DM.cos(r.a)) / Math.max(0.3, 1 - k * r.d);
  r.a += inp.steer * steerRate(r.v, r) * dt * Math.min(1, r.v / 3);
  r.a -= k * dsC * dt;
  r.a -= r.a * (Math.abs(inp.steer) > 0.1 ? DRIVE.settleSteering : DRIVE.settle) * (abOn(r, 'steady') ? AB_FX.steady : 1) * dt; // Steady the Team: quicker to settle
  r.a = clamp(r.a, -0.8, 0.8);
  r.d += r.v * DM.sin(r.a) * dt;
  // side ram: a hard lurch toward the chosen side
  if (r.ramT > 0) { r.ramT -= dt; r.d += r.ramDir * RAM.lurch * dt; }
  // beasts slide wide when a bend is taken too fast
  const lat = r.v * r.v * kEff, grip = r.grip * ter.grip * WX_GRIP * (abOn(r, 'perfectline') ? AB_FX.perfectLine : 1) * r.mods.handle * (1 + bb(r, 'handling')) * hillGrip(p, r.v) + bankGrip(p, lat);
  // hills: uphill slows a turnout a little, downhill speeds it up
  if (p.gy) r.v = Math.max(0, r.v - G_ACC * p.gy * 0.7 * dt);
  const focus = (abOn(r, 'focus') ? AB_FX.focus : 1) * r.mods.slide; // Absolute Focus / Play It Safe: slides, jolts and driver errors cut
  r.slide = Math.max(0, Math.abs(lat) - grip) * clamp((inp.throttle - 0.05) / 0.2, 0, 1); r.lat = lat; // lifting off the drive: no skid (steering still falls off with speed)
  r.skid = r.slide * skidSev(p.ta || 0);
  // past the grip limit the beasts skid wide and scrub speed, and it tires them: a bend
  // taken flat out costs more than lifting for it (balance pass 2026-11-30)
  if (r.slide > 0) { r.d -= Math.sign(lat) * r.slide * AI.drift * focus * dt; r.v -= r.slide * AI.scrub * focus * dt; r.stamina = Math.max(0, r.stamina - r.slide * 0.6 * dt); }
  // weather (Mack 2026-11-29): wind gusts shove turnouts across the track; standing water
  // and mud pits on wet days snatch at the wheels and scrub speed
  if (GUST && r.v > 6) r.d += GUST * (0.6 + 0.4 * DM.sin(raceTime * 0.9 + r.phase)) * dt * (r.mods.handle > 1 ? 0.8 : 1);
  if (POOLS.length && r.v > 10) {
    const here2 = (r.s + START_S) % LEN;
    for (const pl of POOLS) if (Math.abs(here2 - pl.s) < pl.r && Math.abs(r.d - pl.d) < pl.r * 0.7) {
      r.v -= (pl.mud ? 9 : 4) * dt * (r.v / 30);
      if (RNG() < (pl.mud ? 3 : 1.6) * dt) r.a += (RNG() - 0.5) * (pl.mud ? 0.22 : 0.14) * focus;
      r.inPool = pl;
      break;
    }
  }
  // rough ground jolts the wheels about
  if (ter.rough > 0.1 && r.v > 8) r.a += (RNG() - 0.5) * ter.rough * 0.9 * focus * dt * (r.v / 40) * (1 - fv(r, 'rough'));
  // a strained driver makes small errors at the reins
  if (r.strain > 0.15 && r.v > 8) r.a += (RNG() - 0.5) * r.strain * 0.9 * focus * dt * (r.v / 40);
  // incidents: a bolting pair pulls to one side, a wobbling wheel shakes, a lost wheel drags
  if (r.inc) INC.motion(r, inp, dt);
  // walls
  const lim = HALF - 1.4;
  r.wallHit = 0;
  if (r.d > lim || r.d < -lim) {
    const side = Math.sign(r.d);
    r.d = side * lim;
    const impact = Math.abs(DM.sin(r.a)) * r.v + 2 + (r.ramT > 0 ? 4 : 0);
    if (Math.sign(r.a) === side) r.a = -r.a * 0.35;
    r.v *= 1 - clamp(0.5 * dt + impact * 0.004, 0, 0.2);
    r.wallHit = impact;
    // a hard smash into the wall splinters the chariot
    if (impact > 9 && r.wallCd <= 0) { hurt(r, 'chariot', (impact - 9) * (COMBAT() ? 0.9 : 0.6), undefined, 'wall'); hurt(r, 'driver', (impact - 9) * 0.25, undefined, 'wall'); r.wallCd = 0.5; }
  }
  r.wallCd = Math.max(0, (r.wallCd || 0) - dt);
  r.s += dsC * dt;
  // laps
  const lapNow = Math.floor(r.s / LAP);
  if (lapNow > r.lap && r.s > 0) {
    const lt = raceTime - r.lapStart; r.lapStart = raceTime; r.lap = lapNow;
    if (lapNow >= 1) r.best = Math.min(r.best, lt);
    if (r === player && lapNow >= 1 && !JOUST) { if (PRACTICE) { player.lastLap = lt; practiceLaps.push(+lt.toFixed(3)); } emit('lap', { r, lap: lapNow, time: lt }); }
    if (lapNow >= 1 && lapNow < totalLaps && !JOUST) { boonQ(r, 'lap'); if (!r.boon.damagedLap) boonQ(r, 'cleanLap'); r.boon.damagedLap = false; }
    if (lapNow === totalLaps - 1 && totalLaps > 1 && !JOUST) { boonQ(r, 'finalLap'); if (r.stamina >= 50) boonQ(r, 'finalLapFresh'); }
    if (lapNow >= totalLaps && !r.finished) {
      r.finished = true; r.finishTime = raceTime; finishOrder.push(r);
      const n = finishOrder.length;
      if (n === 1) { radio.say(r === player ? 'win_player' : 'win', tok(r), raceTime, 3); cheer(1, r); }
      else if (r === player) radio.say(n <= 3 ? 'podium_player' : 'finish_back_player', { ...tok(r), n }, raceTime, 3);
      emit('finish', { r, place: n });
      if (r === player) endTimer = 0;
    }
  }
}

// gap along the track from a to b; on a closed track, a lap down still counts as alongside
function gap(a, b) { let g = b - a; if (PATH.closed) g = ((g % LAP) + LAP * 1.5) % LAP - LAP / 2; return g; }
function hitDebris() {
  for (const p of debris) {
    if (p.vs || p.vd) { p.s += p.vs * STEP; p.d = ARENA ? p.d + p.vd * STEP : clamp(p.d + p.vd * STEP, -HALF + 0.5, HALF - 0.5); p.vs *= 0.96; p.vd *= 0.96; p.spin += (Math.abs(p.vs) + Math.abs(p.vd)) * 0.02; if (Math.abs(p.vs) + Math.abs(p.vd) < 0.3) { p.vs = p.vd = 0; } }
    if (raceTime - p.hit < 0.4) continue;
    for (const r of racers) {
      if (r.wrecked || r.v < 6) continue;
      const { f: ds, l: dd } = rel(r, p);
      if (ds < -1 || ds > 7.5 || Math.abs(dd) > 1.3 + p.size * 0.5) continue;
      // the beasts hit it first, then the wheels
      p.hit = raceTime;
      const hard = r.v / 40 * p.size;
      if (p.heavy) {
        // set-piece rubble: heavy rock that barely shifts, and it hurts more than planks
        const K = p.hitK || { chariot: 6, beasts: 3, slow: 0.18 }, D = SETPIECE_TUNE.damage;
        hurt(r, 'chariot', K.chariot * hard * D, undefined, 'rubble'); hurt(r, 'beasts', K.beasts * hard * D, Math.sign(dd) || 1, 'rubble');
        r.v *= 1 - K.slow * Math.min(1, p.size / 2) * SUP.slowMul(r); r.a += (RNG() - 0.5) * 0.16;
        p.vs = r.v * 0.06; p.vd = (Math.sign(dd) || 1) * rand(0.3, 1.2);
      } else {
      hurt(r, 'chariot', (COMBAT() ? 4 : 2.5) * hard, undefined, 'debris'); hurt(r, 'beasts', 2 * hard, Math.sign(dd) || 1, 'debris');
      r.v *= 1 - 0.12 * p.size * SUP.slowMul(r); r.a += (RNG() - 0.5) * 0.12 * p.size;
      p.vs = r.v * 0.5; p.vd = (Math.sign(dd) || 1) * rand(3, 8);
      }
      if (ARENA) { const c = DM.cos(r.a), n = DM.sin(r.a), fw = p.vs, sd = p.vd; p.vs = c * fw - n * sd; p.vd = n * fw + c * sd; }
      emit('debrisHit', { r, piece: p });
      break;
    }
  }
}

function collide() {
  if (ARENA) return collideArena();
  const LENC = 7.6, WID = 2.7;
  hitDebris();
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const A = racers[i], B = racers[j];
    if (A.wrecked && B.wrecked) continue;
    // a wreck sprawls: tipped chariot, beasts down in harness
    const wrecky = A.wrecked || B.wrecked, lc = wrecky ? 9.5 : LENC, wd = wrecky ? 4.2 : WID;
    const ds = gap(A.s, B.s), dd = B.d - A.d;
    if (Math.abs(ds) >= lc || Math.abs(dd) >= wd) continue;
    const oS = lc - Math.abs(ds), oD = wd - Math.abs(dd);
    let strength;
    if (A.wrecked || B.wrecked) {
      // running into a wreck: it does not move, you do
      const w = A.wrecked ? A : B, m = A.wrecked ? B : A, sd = Math.sign(m.d - w.d) || 1;
      m.d += sd * (oD + 0.1);
      const hit = m.v;
      m.v *= 0.45;
      if (hit > 8 && (m.debrisCd || 0) <= 0) { hurt(m, 'chariot', hit * (COMBAT() ? 0.35 : 0.2), undefined, 'wreck'); if (COMBAT()) { hurt(m, 'beasts', hit * 0.15, undefined, 'wreck'); hurt(m, 'driver', hit * 0.08, undefined, 'wreck'); } m.debrisCd = 1; }
      strength = clamp(hit / 20, 0.2, 1);
    } else if (oD < oS * 0.6) {
      const push = oD / 2 + 0.05, sd = Math.sign(dd) || 1;
      A.d -= sd * push * (1 - fv(A, 'disrupt')); B.d += sd * push * (1 - fv(B, 'disrupt'));
      const rel = Math.abs(A.a - B.a) * (A.v + B.v) * 0.5 + 1;
      A.a -= sd * 0.08; B.a += sd * 0.08;
      strength = clamp(rel / 10, 0.15, 1);
      // a ram that lands: B is to A's side sd, so A rams B when A.ramDir === sd
      for (const [att, def, dir] of [[A, B, sd], [B, A, -sd]]) {
        if (att.ramT > 0 && !att.ramHit && att.ramDir === dir) {
          att.ramHit = true; att.ramT = 0;
          // which of the target's boxes took it: the rammer's whole turnout against
          // the target's rear (chariot) or front (beasts) box
          const rel = def === B ? ds : -ds; // target's axle relative to the rammer's
          const onRear = overlap(ZONE.rear[0], ZONE.front[1], rel + ZONE.rear[0], rel + ZONE.rear[1]);
          const onFront = overlap(ZONE.rear[0], ZONE.front[1], rel + ZONE.front[0], rel + ZONE.front[1]);
          const split = onFront > onRear ? HIT.ramBeasts : HIT.ramChariot;
          // chariot to chariot, the hub scythes bite
          const scythe = overlap(ZONE.rear[0], ZONE.rear[1], rel + ZONE.rear[0], rel + ZONE.rear[1]) > 1.2 ? 1.4 : 1;
          if (COMBAT()) {
            const dmg = ramDamage(att, def) * scythe;
            // credit the hit first, so a ram that wrecks them counts as the rammer's wreck
            att.st.hits++; att.st.dealt += dmg;
            onHit(att, def, 'ram', dmg);
            hurt(def, 'chariot', dmg * split.chariot, dir, 'ram'); hurt(def, 'beasts', dmg * split.beasts, dir, 'ram'); hurt(def, 'driver', dmg * split.driver, undefined, 'ram');
            // ramming a well-armoured chariot hurts the rammer more
            hurt(att, 'chariot', dmg * clamp(0.2 + (def.protection - 50) * 0.004, 0.1, 0.35), -dir, 'ramBack');
          } else {
            // Pure racing: a softer knock, shared evenly by both chariots
            const dmg = ramDamage(att, def) * PURE_RAM;
            hurt(def, 'chariot', dmg * 0.5, dir, 'ram'); hurt(att, 'chariot', dmg * 0.5, -dir, 'ram');
            att.st.hits++; att.st.dealt += dmg * 0.5;
            onHit(att, def, 'ram', dmg * 0.5);
          }
          { const kd = 1 - fv(def, 'disrupt'); def.d += dir * 1.6 * kd; def.a += dir * 0.18 * kd; def.v *= 1 - 0.08 * kd; }
          strength = 1;
          emit('ramHit', { att, def, x: def.wx, z: def.wz });
        }
      }
      // a scrape wheel to wheel costs a little, once per contact rather than every frame
      if (strength < 1 && strength > (COMBAT() ? 0.4 : 0.6)) for (const r of [A, B]) if ((r.bumpCd || 0) <= 0) { hurt(r, 'chariot', strength * (COMBAT() ? 1.4 : 1), undefined, 'bump'); r.bumpCd = 0.6; }
    } else {
      const back = ds > 0 ? A : B, front = ds > 0 ? B : A;
      const push = oS / 2 + 0.05;
      back.s -= push; front.s += push;
      const dv = back.v - front.v;
      if (dv > 0) { back.v -= dv * 0.7; front.v += dv * 0.35; }
      strength = clamp(Math.abs(dv) / 10, 0.15, 1);
      if (dv > 8 && (back.bumpCd || 0) <= 0) { if (COMBAT()) hurt(back, 'beasts', dv * 0.4, undefined, 'bump'); else hurt(back, 'chariot', dv * 0.15, undefined, 'bump'); hurt(front, 'chariot', dv * (COMBAT() ? 0.6 : 0.3), undefined, 'bump'); back.bumpCd = 0.6; }
    }
    if (strength > 0.3) for (const r of [A, B]) if (!r.wrecked) boonQ(r, 'contact');
    contacts++;
    emit('contact', { a: A, b: B, strength });
  }
  crossTraffic();
  for (const r of racers) { r.debrisCd = Math.max(0, (r.debrisCd || 0) - STEP); r.bumpCd = Math.max(0, (r.bumpCd || 0) - STEP); r.crossCd = Math.max(0, (r.crossCd || 0) - STEP); }
}
// Level crossings (Mack 2026-12-10): where the road crosses itself on the flat (The Labyrinth,
// Crosstown Dirt), turnouts on the two roads meet side-on. Contact along the road is handled above;
// this is the cross traffic: a T-bone. A bridge crossing is not level, so nothing meets there.
const CROSS = (PATH.crossings || []).filter((c) => c.level);
// a turnout is about 7.6 long and 2.7 wide; side-on, each reaches half its length plus half the other's width
const CROSS_NEAR = 12, CROSS_HIT = 5.2;
function crossTraffic() {
  if (!CROSS.length) return;
  const at = (r) => { const s = (((r.s + START_S) % LEN) + LEN) % LEN, q = tp(s); return { s, x: q.x + q.nx * r.d, z: q.z + q.nz * r.d, tx: q.tx, tz: q.tz, nx: q.nx, nz: q.nz }; };
  const near = (a, b) => { const d = Math.abs(a - b) % LEN; return Math.min(d, LEN - d) < CROSS_NEAR; };
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const A = racers[i], B = racers[j];
    if ((A.wrecked && B.wrecked) || (A.crossCd || 0) > 0 || (B.crossCd || 0) > 0) continue;
    const pa = at(A), pb = at(B);
    if (!CROSS.some((c) => (near(pa.s, c.s1) && near(pb.s, c.s2)) || (near(pa.s, c.s2) && near(pb.s, c.s1)))) continue;
    const dx = pb.x - pa.x, dz = pb.z - pa.z;
    if (Math.abs(dx * pa.tx + dz * pa.tz) >= CROSS_HIT || Math.abs(dx * pa.nx + dz * pa.nz) >= CROSS_HIT) continue;
    // the closing speed of the two, each moving along its own road
    const va = A.wrecked ? 0 : A.v, vb = B.wrecked ? 0 : B.v, hit = DM.hypot(pa.tx * va - pb.tx * vb, pa.tz * va - pb.tz * vb);
    for (const [r, p, ox, oz, other] of [[A, pa, -dx, -dz, B], [B, pb, dx, dz, A]]) {
      if (r.wrecked) continue;
      // thrown sideways off the other's line, and most of the speed gone
      r.d += (Math.sign(ox * p.nx + oz * p.nz) || 1) * 1.4;
      r.v *= other.wrecked ? 0.45 : 0.5;
      // the one driving into the other's flank leads with the beasts; the one struck takes it in the chariot
      const into = (p.tx * -ox + p.tz * -oz) > 0;
      if (hit > 6) {
        if (COMBAT()) { hurt(r, 'chariot', hit * (into ? 0.25 : 0.55), undefined, 'bump'); hurt(r, 'beasts', hit * (into ? 0.35 : 0.2), undefined, 'bump'); hurt(r, 'driver', hit * 0.08, undefined, 'bump'); }
        else hurt(r, 'chariot', hit * 0.25, undefined, 'bump');
      }
      r.crossCd = 1;
      if (!r.wrecked) boonQ(r, 'contact');
    }
    contacts++;
    emit('contact', { a: A, b: B, strength: 1 });
  }
}

function updateDrafts(dt) {
  if (ARENA) { for (const r of racers) r.draft = 0; return; }
  for (const r of racers) {
    let on = 0;
    for (const o of racers) {
      if (o === r) continue;
      const ds = o.s - r.s;
      if (!o.wrecked && !o.mods.blockDraft && ds > 7 && ds < 26 && Math.abs(o.d - r.d) < 2.2 && r.v > 18) on = 1;
    }
    r.draft = lerp(r.draft, on, 1 - DM.exp(-dt * (on ? 1.2 : 3)));
  }
}

// ---------------------------------------------------------------- arena
// Arena Death Match (Mack 2026-11-29). Driving is freeform: the heading turns with the
// reins, taking a turn too fast slides the turnout wide (the same grip rule as a bend),
// and walls and obstacles are solid. See arenas.js for the layouts.
const ARENA_TURN = 1.3;
function arenaMove(r, inp, dt, ter) {
  // the beasts can wheel round slowly even from a standstill
  const turn = inp.steer * steerRate(r.v, r) * ARENA_TURN * Math.max(0.45, Math.min(1, r.v / 3));
  r.a = wrapA(r.a + turn * dt);
  const lat = r.v * turn, grip = r.grip * ter.grip * WX_GRIP * (abOn(r, 'perfectline') ? AB_FX.perfectLine : 1) * r.mods.handle * (1 + bb(r, 'handling'));
  const focus = (abOn(r, 'focus') ? AB_FX.focus : 1) * r.mods.slide;
  r.slide = Math.max(0, Math.abs(lat) - grip) * clamp((inp.throttle - 0.05) / 0.2, 0, 1); r.lat = lat; // lifting off the drive: no skid (steering still falls off with speed)
  r.skid = r.slide; // arenas have no corners: a turn is a turn
  const ca = DM.cos(r.a), sa = DM.sin(r.a);
  let ms = r.v * ca, md = r.v * sa;
  // past the grip limit the beasts skid out of the turn and scrub speed
  if (r.slide > 0) { const k = Math.sign(lat) * r.slide * AI.drift * focus; ms += sa * k; md -= ca * k; r.v -= r.slide * AI.scrub * focus * dt; r.stamina = Math.max(0, r.stamina - r.slide * 0.6 * dt); }
  // side ram: a hard lurch to the chosen side
  if (r.ramT > 0) { r.ramT -= dt; ms -= sa * r.ramDir * RAM.lurch; md += ca * r.ramDir * RAM.lurch; }
  if (GUST && r.v > 6) md += GUST * (0.6 + 0.4 * DM.sin(raceTime * 0.9 + r.phase)) * (r.mods.handle > 1 ? 0.8 : 1);
  if (POOLS.length && r.v > 10) for (const pl of POOLS) if (DM.hypot(r.s - pl.s, r.d - pl.d) < pl.r * 0.85) {
    r.v -= (pl.mud ? 9 : 4) * dt * (r.v / 30);
    if (RNG() < (pl.mud ? 3 : 1.6) * dt) r.a += (RNG() - 0.5) * (pl.mud ? 0.22 : 0.14) * focus;
    break;
  }
  if (ter.rough > 0.1 && r.v > 8) r.a += (RNG() - 0.5) * ter.rough * 0.9 * focus * dt * (r.v / 40) * (1 - fv(r, 'rough'));
  if (r.strain > 0.15 && r.v > 8) r.a += (RNG() - 0.5) * r.strain * 0.9 * focus * dt * (r.v / 40);
  r.s += ms * dt; r.d += md * dt;
  arenaWalls(r, dt);
  r.v = Math.max(0, r.v);
}
// walls and obstacles: the chariot and the beasts are each a solid circle. A glancing hit
// slides along; driving straight in stops you dead and hurts.
function arenaWalls(r, dt) {
  r.wallHit = 0;
  for (const [off, part] of [[0, 'chariot'], [5, 'beasts']]) {
    const ca = DM.cos(r.a), sa = DM.sin(r.a), u = r.s + ca * off, v = r.d + sa * off, rad = 1.5, f = ARENA.free(u, v);
    if (f <= -rad) continue;
    const [nu, nv] = ARENA.grad(u, v), pen = f + rad;
    r.s -= nu * pen; r.d -= nv * pen;
    const vn = r.v * (ca * nu + sa * nv);
    if (vn <= 0.2) continue;
    if (vn > r.v * 0.75) r.v *= 0.3;
    else { const ts = r.v * ca - nu * vn, td = r.v * sa - nv * vn, sp = DM.hypot(ts, td); if (sp > 0.5) r.a = wrapA(r.a + clamp(wrapA(DM.atan2(td, ts) - r.a), -0.5, 0.5)); r.v = sp * 0.94; }
    const impact = vn + (r.ramT > 0 ? 4 : 0);
    r.wallHit = Math.max(r.wallHit, impact);
    if (impact > 9 && r.wallCd <= 0) {
      if (part === 'chariot') { hurt(r, 'chariot', (impact - 9) * 0.9, undefined, 'wall'); hurt(r, 'driver', (impact - 9) * 0.25, undefined, 'wall'); }
      else { hurt(r, 'beasts', (impact - 9) * 0.7, undefined, 'wall'); hurt(r, 'chariot', (impact - 9) * 0.3, undefined, 'wall'); }
      r.wallCd = 0.5;
    }
  }
  r.wallCd = Math.max(0, (r.wallCd || 0) - dt);
}
// closest points of two segments p0-p1 and q0-q1 (all [u, v])
function segClosest(p0, p1, q0, q1) {
  const d1u = p1[0] - p0[0], d1v = p1[1] - p0[1], d2u = q1[0] - q0[0], d2v = q1[1] - q0[1], ru = p0[0] - q0[0], rv = p0[1] - q0[1];
  const a = d1u * d1u + d1v * d1v, e = d2u * d2u + d2v * d2v, f = d2u * ru + d2v * rv, c = d1u * ru + d1v * rv, b = d1u * d2u + d1v * d2v, den = a * e - b * b;
  let s = den > 1e-6 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  const pu = p0[0] + d1u * s, pv = p0[1] + d1v * s, qu = q0[0] + d2u * t, qv = q0[1] + d2v * t;
  return { s, t, pu, pv, qu, qv, dist: DM.hypot(qu - pu, qv - pv) };
}
const TO_REAR = ZONE.rear[0], TO_FRONT = 6.2, BODY_R = 1.35;
const body = (r) => { const c = DM.cos(r.a), n = DM.sin(r.a); return [[r.s + c * TO_REAR, r.d + n * TO_REAR], [r.s + c * TO_FRONT, r.d + n * TO_FRONT]]; };
// Turnouts meet at any angle in an arena. Each is a capsule from the chariot to the beasts'
// heads. Driving your beasts into a rival (a charge) hurts the part you hit, and your
// beasts a little; side rams (LB/RB) land as on the track.
function collideArena() {
  hitDebris();
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const A = racers[i], B = racers[j];
    if (A.wrecked && B.wrecked) continue;
    const [a0, a1] = body(A), [b0, b1] = body(B), q = segClosest(a0, a1, b0, b1);
    const rA = A.wrecked ? 2.2 : BODY_R, rB = B.wrecked ? 2.2 : BODY_R;
    if (q.dist >= rA + rB) continue;
    const nu = q.dist > 1e-4 ? (q.qu - q.pu) / q.dist : DM.cos(A.a + Math.PI / 2), nv = q.dist > 1e-4 ? (q.qv - q.pv) / q.dist : DM.sin(A.a + Math.PI / 2), pen = rA + rB - q.dist + 0.02;
    const mA = A.wrecked ? 0 : B.wrecked ? 1 : 0.5, mB = 1 - mA;
    A.s -= nu * pen * mA; A.d -= nv * pen * mA; B.s += nu * pen * mB; B.d += nv * pen * mB;
    const vAu = A.v * DM.cos(A.a), vAv = A.v * DM.sin(A.a), vBu = B.v * DM.cos(B.a), vBv = B.v * DM.sin(B.a);
    const intoA = vAu * nu + vAv * nv, intoB = -(vBu * nu + vBv * nv), closing = intoA + intoB;
    let strength = 0.15;
    if (closing > 0) {
      // trade the closing speed: each loses its share along the line between them
      const nAu = vAu - nu * closing * (B.wrecked ? 1 : 0.55), nAv = vAv - nv * closing * (B.wrecked ? 1 : 0.55);
      const nBu = vBu + nu * closing * (A.wrecked ? 1 : 0.55), nBv = vBv + nv * closing * (A.wrecked ? 1 : 0.55);
      if (!A.wrecked) A.v = Math.max(0, nAu * DM.cos(A.a) + nAv * DM.sin(A.a));
      if (!B.wrecked) B.v = Math.max(0, nBu * DM.cos(B.a) + nBv * DM.sin(B.a));
      strength = clamp(closing / 14, 0.15, 1);
      if (A.wrecked || B.wrecked) {
        const m = A.wrecked ? B : A;
        if (closing > 8 && (m.debrisCd || 0) <= 0) { hurt(m, 'chariot', closing * 0.3, undefined, 'wreck'); hurt(m, 'beasts', closing * 0.15, undefined, 'wreck'); m.debrisCd = 1; }
      } else if (COMBAT()) {
        // a charge: the beasts' end of one turnout driven into the other
        for (const [att, def, tA, tD, into] of [[A, B, q.s, q.t, intoA], [B, A, q.t, q.s, intoB]]) {
          if (tA < 0.7 || into < 6 || (att.chargeCd || 0) > 0) continue;
          att.chargeCd = 0.9;
          const onRear = TO_REAR + tD * (TO_FRONT - TO_REAR) < ZONE.front[0], split = onRear ? HIT.ramChariot : HIT.ramBeasts;
          const dmg = ramDamage(att, def) * clamp(into / 15, 0.4, 1.8), dir = Math.sign(rel(def, att).l) || 1;
          att.st.hits++; att.st.dealt += dmg; onHit(att, def, 'ram', dmg);
          hurt(def, 'chariot', dmg * split.chariot, dir, 'ram'); hurt(def, 'beasts', dmg * split.beasts, dir, 'ram');
          hurt(att, 'beasts', dmg * 0.12, undefined, 'ramBack');
          def.a = wrapA(def.a + rand(-0.35, 0.35)); strength = 1;
          emit('ramHit', { att, def, x: q.qu, z: -q.qv });
        }
      }
    }
    // side rams (LB / RB): land when the target is on the side you lurched to
    if (!A.wrecked && !B.wrecked) for (const [att, def] of [[A, B], [B, A]]) {
      if (!(att.ramT > 0) || att.ramHit || Math.sign(rel(att, def).l) !== att.ramDir) continue;
      att.ramHit = true; att.ramT = 0;
      const dir = att.ramDir, split = rel(def, att).f >= ZONE.front[0] ? HIT.ramBeasts : HIT.ramChariot;
      const dmg = ramDamage(att, def) * (COMBAT() ? 1 : PURE_RAM);
      att.st.hits++; att.st.dealt += dmg; onHit(att, def, 'ram', dmg);
      hurt(def, 'chariot', dmg * split.chariot, dir, 'ram'); hurt(def, 'beasts', dmg * split.beasts, dir, 'ram');
      hurt(att, 'chariot', dmg * clamp(0.2 + (def.protection - 50) * 0.004, 0.1, 0.35), -dir, 'ramBack');
      const c = DM.cos(att.a), n = DM.sin(att.a); def.s -= n * dir * 1.6; def.d += c * dir * 1.6; def.a = wrapA(def.a + dir * 0.18); def.v *= 0.92;
      strength = 1;
    }
    // a scrape counts toward a kill too: whoever it was with gets the credit if it finishes you
    if (strength < 1 && strength > 0.4) for (const [r, o] of [[A, B], [B, A]]) if (!r.wrecked && (r.bumpCd || 0) <= 0) { if (!o.wrecked && raceTime - r.lastHitAt > 1) { r.lastHitBy = o; r.lastHitAt = raceTime; } hurt(r, 'chariot', strength * 1.4, undefined, 'bump'); r.bumpCd = 0.6; }
    if (strength > 0.3) for (const r of [A, B]) if (!r.wrecked) boonQ(r, 'contact');
    contacts++;
    emit('contact', { a: A, b: B, strength });
  }
  for (const r of racers) { r.debrisCd = Math.max(0, (r.debrisCd || 0) - STEP); r.bumpCd = Math.max(0, (r.bumpCd || 0) - STEP); r.chargeCd = Math.max(0, (r.chargeCd || 0) - STEP); }
}
// Rival AI in the arena: pick a target (close, weak, whoever hit us last, and the player),
// come at it from the side we are on and run alongside to strike, or charge it if
// aggressive; break away when badly hurt. Feel ahead for walls and turn toward open ground.
function arenaDrive(r) {
  if (r.wrecked) return [0, 0, 1, false, 0, false];
  const P = r.pers, foes = racers.filter((o) => o !== r && !o.wrecked && (RESPAWN || !o.finished));
  r.tgtT = (r.tgtT || 0) - STEP;
  if (r.tgtT <= 0 || !r.tgt || r.tgt.wrecked) {
    r.tgtT = rand(1.4, 2.6) + P.td * 0.4;
    let best = null, bs = -1;
    for (const o of foes) { const d = DM.hypot(o.s - r.s, o.d - r.d), sc = (prey(r, o) * (o === r.lastHitBy && raceTime - r.lastHitAt < 6 ? 1.6 : 1)) / (d + 30); if (sc > bs) { bs = sc; best = o; } }
    if (best !== r.tgt) r.charge = RNG() < 0.2 + Math.max(0, P.ag) * 0.3 + (ranged(r) && r.javs <= 0 ? 0.3 : 0);
    r.tgt = best;
  }
  const o = r.tgt, hp = Math.min(r.hp.chariot, r.hp.driver, beastHp(r));
  let near = null, nd = 1e9;
  for (const x of foes) { const d = DM.hypot(x.s - r.s, x.d - r.d); if (d < nd) { nd = d; near = x; } }
  if (r.retreatT > 0) r.retreatT -= STEP;
  else if (near && nd < 28 && hp < 30 + Math.max(0, P.ca) * 18 - Math.max(0, P.ag) * 14 && RNG() < 1.5 * STEP) r.retreatT = rand(2.5, 4.5);
  // a scrum at walking pace helps nobody: if we are stuck, break out and come round again
  r.stuckT = r.v < 5 ? (r.stuckT || 0) + STEP : Math.max(0, (r.stuckT || 0) - STEP * 2);
  if (r.stuckT > 1.2) { r.breakT = rand(1.4, 2.4); r.stuckT = 0; }
  if (r.breakT > 0) r.breakT -= STEP;
  let gu = ARENA.centre[0], gv = ARENA.centre[1], dist = 99, alongside = false;
  if ((r.retreatT > 0 || r.breakT > 0) && near) {
    // break away toward the open ground furthest from the nearest threat
    let bestS = -1e9;
    for (let k = 0; k < 10; k++) {
      const a = r.a + (k - 4.5) * 0.5, u = r.s + DM.cos(a) * 26, v = r.d + DM.sin(a) * 26, sc = Math.min(-ARENA.free(u, v), 18) + DM.hypot(u - near.s, v - near.d) * 0.6;
      if (sc > bestS) { bestS = sc; gu = u; gv = v; }
    }
  } else if (o) {
    dist = DM.hypot(o.s - r.s, o.d - r.d);
    const oc = DM.cos(o.a), on = DM.sin(o.a), side = rel(o, r).l >= 0 ? 1 : -1, lead = Math.min(1, dist / 35) * o.v;
    const rng = ranged(r) && r.javs > 0, W = wOf(r);
    if (r.charge && !rng) { gu = o.s + oc * (2 + lead * 0.5); gv = o.d + on * (2 + lead * 0.5); }
    else {
      // come alongside: level with the driver (or the beasts, for a sword or lance user who is
      // already level with them), at the weapon's reach on the side we are on
      const off = rng ? (W.range > 20 ? 13 : 9) : clamp((W.side || 5) * 0.55, 2.4, 3.6), lvl = (rel(o, r).f > 2 ? 3.5 : 0.5) + lead * (dist > 18 ? 1 : 0.3);
      gu = o.s + oc * lvl - on * side * off; gv = o.d + on * lvl + oc * side * off;
      alongside = dist < 12;
    }
  }
  const desired = DM.atan2(gv - r.d, gu - r.s);
  let err = wrapA(desired - r.a);
  // feel ahead for walls and obstacles
  const look = 7 + r.v * 0.7, probe = (a) => -ARENA.free(r.s + DM.cos(a) * look, r.d + DM.sin(a) * look), ahead = probe(r.a);
  if (ahead < 5) { const L = probe(r.a + 0.8), R = probe(r.a - 0.8); err = (L > R ? 1 : -1) * Math.max(Math.abs(err), 1.1); }
  const steer = clamp(err * 2.4, -1, 1);
  let want = r.top * (1 - clamp(Math.abs(err) / 2.6, 0, 0.45)) * (0.92 + r.aggro * 0.1) * (1 + r.dk.pace);
  if (ahead < 2) want *= 0.5;
  // alongside, keep rolling and strike in passing rather than parking next to them
  if (alongside && !r.charge && o && !(r.breakT > 0)) want = Math.max(14, Math.min(want, o.v + 4 + (rel(o, r).f < 0 ? 2 : -1)));
  const throttle = r.v < want ? 1 : r.v < want + 1 ? 0.3 : 0, brake = r.v > want + 4 ? 0.7 : 0;
  const whip = !r.finished && !r.whip && (r.surge > (r.retreatT > 0 ? 0 : Math.floor(r.surgeMax / 3))) && Math.abs(err) < 0.35 && (r.retreatT > 0 || r.charge || (o && dist > 14 && dist < 70));
  return [steer, throttle, brake, whip, 0, r.retreatT > 0 || (!!o && dist < 30)];
}
// who stands where: the winner, then those still fighting (kills, then health), then the
// fallen, last to fall first. With respawns, kills less deaths decide it.
function arenaStandings() {
  const hp = (r) => (r.wrecked ? 0 : Math.min(r.hp.chariot, r.hp.driver, beastHp(r)));
  const score = (r) => (r.st.wrecks || 0) * 1000 - (r.st.deaths || 0) * 500 + hp(r);
  if (RESPAWN) return finishOrder.length ? finishOrder.slice() : racers.slice().sort((a, b) => score(b) - score(a));
  const alive = racers.filter((r) => !r.wrecked && !r.finished).sort((a, b) => score(b) - score(a));
  const dead = racers.filter((r) => r.wrecked).sort((a, b) => b.wreckTime - a.wreckTime);
  return finishOrder.concat(alive, dead);
}
function arenaCheck() {
  if (finishOrder.length) return;
  if (RESPAWN) {
    for (const r of racers) if (r.wrecked && raceTime - r.wreckTime > 4) respawn(r);
    if (raceTime < ARENA_TIME) return;
  } else {
    const standing = racers.filter((r) => !r.wrecked);
    if (standing.length === 1 && racers.length > 1) {
      const w = standing[0]; w.finished = true; w.finishTime = raceTime; finishOrder.push(w);
      banner(w === player ? 'LAST ONE STANDING!' : w.house.toUpperCase() + ' WINS', 2400); cheer(1, w); emit('finish', { r: w, place: 1, arena: true });
      endTimer = 0; return;
    }
    // no stalemates: after ARENA_LIMIT the fittest still standing takes it
    if (raceTime < ARENA_LIMIT || !standing.length) return;
  }
  const ord = arenaStandings().filter((r) => RESPAWN || !r.wrecked);
  ord.forEach((r, i) => { if (RESPAWN) r.wrecked = false; r.finished = true; r.finishTime = raceTime + i * 0.01; finishOrder.push(r); });
  banner(ord[0] === player ? 'VICTORY!' : 'TIME!', 2200); emit('finish', { r: ord[0], place: 1, arena: true, time: true }); endTimer = 0;
}
// respawns (test page): back in at the start point furthest from anyone, freshly patched up
function respawn(r) {
  let best = null, bd = -1;
  for (const p of ARENA.spawns(Math.max(8, racers.length + 2))) {
    let d = 999; for (const o of racers) if (o !== r && !o.wrecked) d = Math.min(d, DM.hypot(o.s - p.u, o.d - p.v));
    if (d > bd) { bd = d; best = p; }
  }
  r.wrecked = false; r.s = best.u; r.d = best.v; r.a = best.a; r.v = 0; r.slide = 0; r.skid = 0; r.spawnT = 2;
  r.hp = { driver: 100, chariot: 100, beasts: r.hp.beasts.map(() => 100) }; r.stamina = 100; r.surge = r.surgeMax; r.surgeFill = 0; r.surgeT = 0; r.javs = ammoOf(r.weapon); r.clance = 0; r.clHeld = 0; r.lowchariot = r.lowdriver = false;
  r.st.deaths = (r.st.deaths || 0) + 1; r.lastHitBy = null; r.killedBy = null; r.tgt = null; r.retreatT = 0;
  const w = wrecks.indexOf(r); if (w >= 0) wrecks.splice(w, 1);
  emit('respawn', { r });
  if (r === player) banner('BACK IN!', 1200);
}
// a random spot on open ground (f: how far in from any wall)
function arenaPoint(f) {
  const b = PATH.bounds;
  for (let k = 0; k < 40; k++) { const u = rand(b.minX, b.maxX), v = rand(-b.maxZ, -b.minZ); if (ARENA.free(u, v) < f) return [u, v]; }
  return ARENA.centre.slice();
}
// ---------------------------------------------------------------- standings
function standings() {
  if (ARENA) return arenaStandings();
  const done = finishOrder.slice();
  const rest = racers.filter((r) => !r.finished && !r.wrecked).sort((a, b) => b.s - a.s);
  const out = racers.filter((r) => r.wrecked).sort((a, b) => b.wreckProgress - a.wreckProgress);
  return done.concat(rest, out);
}
// ---------------------------------------------------------------- outcome
let saving = false, saved = false;
// Practice: lap times in order. Ending the run shows them and hands back a result that changes nothing.
const practiceLaps = [];
function practiceOutcome() {
  const laps = practiceLaps.slice(), best = laps.length ? Math.min(...laps) : null;
  return { version: 1, practice: { mode: PRACTICE, track: 'practice', laps, best, lapCount: laps.length, time: +raceTime.toFixed(2), kept: false } };
}
// the three meters right now: where the career left them, less what this race has cost so far
function liveEnd(r) { return clamp(r.endStart - r.endUsed, 0, 100); }
function liveNerve(r) { return clamp(r.nerveStart - r.nerveUsed, 0, 100); }
function liveWear(r) { return clamp(r.wearStart - r.wearUsed, 0, 100); }
function spendEnd(r, n) { if (!PRACTICE && n > 0) r.endUsed += n; }
// What the career records: finishers in order, then wrecks, each with the
// condition and fatigue the turnout ends on (never better than it started).
// Fatigue, strain and wear go back as the career's internal fields (0 = fresh). Rounded so a meter
// never reads better than it started (condition rounds down, the spent fields round up).
const dn2 = (v) => Math.floor(v * 100 + 1e-9) / 100, up2 = (v) => Math.ceil(v * 100 - 1e-9) / 100;
function finalCondition(r) {
  const st = r.startCond, used = Math.max(0, r.endUsed), spent = (raw, n) => Math.min(100, Math.max(raw, up2(raw + Math.max(0, n))));
  return {
    driver: Math.min(st.driver, dn2(r.hp.driver)), chariot: Math.min(st.chariot, dn2(r.hp.chariot)),
    beasts: st.beasts.map((b, i) => ({ condition: Math.min(b.condition, dn2(r.hp.beasts[i])), fatigue: spent(b.fatigue, used) })),
    strain: spent(r.strainRaw, r.nerveUsed), wear: spent(r.wearRaw, r.wearUsed),
  };
}
function outcome() {
  if (PRACTICE) return practiceOutcome();
  const done = finishOrder.filter((r) => !r.wrecked).map((r) => ({ id: r.id, time: +Math.max(0.05, r.finishTime).toFixed(3), condition: finalCondition(r) }));
  const out = racers.filter((r) => r.wrecked).sort((a, b) => b.wreckProgress - a.wreckProgress)
    .map((r) => ({ id: r.id, status: 'Retired', progress: +r.wreckProgress.toFixed(4), time: +Math.max(0.05, r.wreckTime).toFixed(3), condition: finalCondition(r) }));
  const res = { version: 1, placings: done.concat(out) };
  // kills go back to the career beside the placings (the management layer will score them)
  if (ARENA) res.arena = { mode: RESPAWN ? 'respawn' : 'lastStanding', arena: ARENA.id, kills: racers.map((r) => ({ id: r.id, kills: r.st.wrecks || 0, deaths: r.st.deaths || 0, killedBy: r.killedBy ? r.killedBy.id : null })) };
  // how each turnout's race went (telemetry.js), for faction Goals and events in the career
  res.telemetry = TM.report(racers, (r) => ({ end: liveEnd(r), nerve: liveNerve(r), wear: liveWear(r) }));
  return res;
}

// ---------------------------------------------------------------- joust
function joustCheck() {
  if (finishOrder.length) return;
  const standing = racers.filter((r) => !r.wrecked);
  const health = (r) => r.hp.chariot + r.hp.driver + beastHp(r);
  if (standing.length === 1) { const w = standing[0], l = racers.find((x) => x !== w); w.finished = true; w.finishTime = raceTime; finishOrder.push(w); banner(w === player ? 'VICTORY!' : 'UNHORSED!', 2000); radio.say('joust_wreck', tok(w, l), raceTime, 3); return; }
  if (raceTime >= JOUST_TIME && standing.length === 2) {
    const [w, l] = standing.sort((a, b) => health(b) - health(a));
    w.finished = true; w.finishTime = raceTime; l.finished = true; l.finishTime = raceTime + 5; finishOrder.push(w, l);
    banner(w === player ? 'WON ON POINTS' : 'LOST ON POINTS', 2000); radio.say('joust_points', tok(w, l), raceTime, 3);
  }
}

// ---------------------------------------------------------------- pools
// standing water or mud on wet days (the view draws them from POOLS)
function buildPools() {
  POOLS.length = 0;
  if (!WX.wet || SNOW || JOUST) return;
  const n = ARENA ? (WX.mud ? 14 : 9) : Math.round(LEN / (WX.mud ? 70 : 120));
  for (let i = 0; i < n; i++) {
    let s = rand(40, LEN - 20), d = rand(-HALF + 2, HALF - 2);
    if (ARENA) [s, d] = arenaPoint(-5); else if (Math.abs(s - START_S) < 60) continue;
    const r = rand(2.2, WX.mud ? 5 : 3.6), mud = !!WX.mud && RNG() < 0.6;
    POOLS.push({ s, d, r, mud });
  }
}
// ---------------------------------------------------------------- world pose
// where a turnout stands in the world (x, y, z), which way it faces (dx, dz) and its right side
// (sxw, szw). Rules that reach across the track (lances, javelins, the joust) use these.
function pose(r) {
  const p = tp(r.s + START_S);
  const ca = DM.cos(r.a), sa = DM.sin(r.a);
  r.wx = p.x + p.nx * r.d; r.wz = p.z + p.nz * r.d;
  r.dx = p.tx * ca + p.nx * sa; r.dz = p.tz * ca + p.nz * sa; r.sxw = p.nx * ca - p.tx * sa; r.szw = p.nz * ca - p.tz * sa;
  r.wy = HILLY ? PY(r.s + START_S, r.d) : 0;
}
// ---------------------------------------------------------------- stepping
const NO_INPUT = Object.freeze({ steer: 0, throttle: 0, brake: 0 });
// Autopilot (opts.autopilot, for tests and fixtures): the AI drives the player's turnout, and the
// player's presses (rams, swings, lance, ability, item, whip) and any brake still come from the input.
const PRESSES = ['ramLeft', 'ramRight', 'wpnLeft', 'wpnRight', 'ability', 'item', 'whip', 'lance', 'holdL', 'holdR'];
function autopilot(r, inp) {
  const i = { ...aiInput(r) };
  for (const k of PRESSES) if (inp[k]) i[k] = inp[k];
  if (inp.brake > 0) i.brake = inp.brake; // a scripted brake overrides the AI's
  return i;
}
// the player's own commands that are not driving: the next Active Power, and the Strategy ladder
function playerCommands(inp) {
  if (!player || !inp || ALL_AI) return;
  if (inp.abCycle && player.abs.length > 1) { const n = player.abs.length; for (let k = 1; k <= n; k++) { const i = (player.abSel + k) % n; if (player.abs[i].uses > 0 || k === n) { player.abSel = i; break; } } emit('abilitySelect', { r: player, index: player.abSel }); }
  // the Strategy ladder is no longer the player's to change in a race (Mack 2026-12-10, F3): stratUp and
  // stratDown presses are ignored (the protocol keeps the fields); rival coaches still call Strategies
}
// One rules step. inp is the player's controls for this step (see protocol.js for the fields).
// Returns false when nothing runs (before the start, paused, or after the result).
function step(inp = NO_INPUT) {
  if (state !== 'countdown' && state !== 'race') return false;
  stepNo++;
  if (state === 'countdown') {
    countdown -= STEP;
    const c = Math.ceil(countdown - 1e-9);
    if (c !== lastBeep && c >= 1) { lastBeep = c; emit('countdown', { n: c }); }
    if (countdown <= 1e-9) { state = 'race'; emit('go'); radio.say('start', tok(), 0, 3); cheer(0.7); }
    return true;
  }
  raceStep++; raceTime = raceStep * STEP; // whole steps, so both engines agree to the last bit
  playerCommands(inp);
  GUST = WX.wind ? (DM.sin(raceTime * 0.13) > 0 ? 1 : -1) * Math.max(0, DM.sin(raceTime * 0.37) * 0.7 + DM.sin(raceTime * 1.1) * 0.3) * 4.2 : 0;
  for (const r of racers) {
    const ai = r.ai || r.finished, i0 = ai ? aiInput(r) : AUTOPILOT && r === player ? autopilot(r, inp) : inp;
    const i = r.inc?.cur ? INC.input(r, i0, ai || (AUTOPILOT && r === player)) : i0;
    if (r === player && !ai && !JOUST && !PRACTICE) playerCoach(r);
    r.lastSteer = i.steer; r.lastBrake = i.brake || 0; r.lastThrottle = i.throttle || 0;
    r.inPool = null;
    stepRacer(r, i, STEP);
    if (!r.wrecked) r.phase += r.v * STEP * 0.42;
  }
  collide(); stepJavs(STEP);
  updateDrafts(STEP);
  INC.step(STEP); SETP.step(STEP); OPP.step(STEP); SUP.step(STEP);
  for (const r of racers) pose(r);
  watchOrder(STEP); radio.tick(raceTime); crowdExcite = Math.max(0, crowdExcite - STEP * 0.25);
  if (JOUST) joustCheck();
  if (ARENA) arenaCheck();
  if (ALL_AI) { if (racers.every((x) => x.finished || x.wrecked)) { endTimer += STEP; if (endTimer > 2.5) finish(); } else if (raceTime >= AI_CAP) finish(); }
  else if (player && (player.finished || (player.wrecked && !RESPAWN))) { endTimer += STEP; if (endTimer > 6 || (finishOrder.length + wrecks.length === racers.length && endTimer > 2.5)) finish(); }
  return true;
}
const COUNTDOWN = 3.999;
// the grid and the countdown (the browser calls this when the player presses Go)
function start() {
  RNG.restore(SEED_STATE.r); W.restore(SEED_STATE.w); IRNG.restore(SEED_STATE.i); SRNG.restore(SEED_STATE.s); ORNG.restore(SEED_STATE.o); CRNG.restore(SEED_STATE.c);
  buildPools();
  setupRace(); sayCircumstances(); TM.grid(racers);
  state = 'countdown'; countdown = COUNTDOWN; lastBeep = 4; result = null; stepNo = 0; contacts = 0;
  emit('start', { seed: SEED });
}
// the grid only, as shown on the intro screen
function intro() {
  RNG.restore(SEED_STATE.r); W.restore(SEED_STATE.w); IRNG.restore(SEED_STATE.i); SRNG.restore(SEED_STATE.s); ORNG.restore(SEED_STATE.o); CRNG.restore(SEED_STATE.c);
  buildPools(); setupRace(); state = 'intro';
}
function pause(on) {
  if (on && (state === 'race' || state === 'countdown')) state = 'paused:' + state;
  else if (!on && state.startsWith('paused:')) state = state.slice(7);
  else return { paused: state.startsWith('paused:'), changed: false, step: stepNo, time: raceTime };
  emit('pause', { paused: on, step: stepNo, time: raceTime });
  return { paused: on, changed: true, step: stepNo, time: raceTime };
}
// the player leaves the race (Leave race): no result goes to the career, as in the browser
function withdraw() {
  if (state === 'results' || state === 'withdrawn') return false;
  state = 'withdrawn';
  result = { status: 'withdrawn', outcome: null, time: raceTime, step: stepNo };
  emit('withdrawn', { time: raceTime });
  return true;
}
// the race is over: anyone still running gets an estimated time, then the official order
function finish() {
  if (state === 'results') return result;
  if (!PRACTICE) {
    if (ARENA) arenaStandings().forEach((r, i) => { if (!r.finished && !r.wrecked) { r.finished = true; r.finishTime = raceTime + 0.5 + i; finishOrder.push(r); } });
    else for (const r of racers) if (!r.finished && !r.wrecked) { r.finished = true; r.finishTime = raceTime + (totalLaps * LAP - r.s) / Math.max(12, r.v); finishOrder.push(r); }
    finishOrder.sort((a, b) => a.finishTime - b.finishTime);
  }
  state = 'results';
  const order = PRACTICE ? [player] : finishOrder.concat(racers.filter((r) => r.wrecked).sort((a, b) => b.wreckProgress - a.wreckProgress));
  result = { status: 'complete', outcome: outcome(), order, time: raceTime, step: stepNo };
  emit('results', result);
  return result;
}
// Practice ends from the pause menu
function endPractice() { if (state.startsWith('paused:')) state = state.slice(7); if (state === 'race') return finish(); return null; }
const SEED_STATE = { r: RNG.state(), w: W.state(), i: IRNG.state(), s: SRNG.state(), o: ORNG.state(), c: CRNG.state() };
buildPools(); // drawn with the world before the start; start() makes the same ones again

// Balance testing: run a race to the end with every turnout (the player's too) driven by the
// AI, sampling the race as it goes.
function simulate({ playerPace = 1, maxTime = 900, sample = 0.1, expert = false, ai = null, trace = 0, difficulty = null } = {}) {
  const tr = [];
  if (ai) Object.assign(AI, ai);
  if (difficulty) DK = typeof difficulty === 'object' ? { ...DIFFICULTY.easy, ...difficulty } : difficultyRules(difficulty); // an object tries out custom tuning
  start(); state = 'race';
  player.ai = true; player.pace = playerPace; player.expert = expert; if (!player.personality) player.pers = { ag: 0.2, ca: 0, pa: 0.2, op: 0.2, sm: 0.5, td: 0.8 };
  const samples = [], total = JOUST ? 1 : totalLaps * LAP;
  let next = sample;
  while (raceTime < maxTime && state === 'race') {
    step();
    const lead = Math.max(...racers.filter((x) => !x.wrecked).map((x) => x.s), 0);
    if (!JOUST && !ARENA && lead / total >= next) {
      const run = racers.filter((x) => !x.wrecked && !x.finished).sort((a, b) => b.s - a.s);
      samples.push({ at: +next.toFixed(2), spread: run.length ? +((run[0].s - run.at(-1).s) / Math.max(10, run[0].v)).toFixed(2) : 0, gapP: +((lead - player.s) / Math.max(10, player.v)).toFixed(2), pos: run.indexOf(player) + 1 });
      next += sample;
    }
    if (trace && Math.floor(raceTime / trace) !== Math.floor((raceTime - STEP) / trace)) tr.push(racers.map((x) => [Math.round(x.s), Math.round(x.d), +x.a.toFixed(2), Math.round(x.v), Math.round(Math.min(x.hp.chariot, x.hp.driver, beastHp(x))), x.wrecked ? 'W' : x.retreatT > 0 ? 'R' : x.charge ? 'C' : '', Math.round(x.wallHit || 0), x.tgt ? racers.indexOf(x.tgt) : -1]));
    if (racers.every((x) => x.finished || x.wrecked)) break;
  }
  const order = ARENA ? arenaStandings() : finishOrder.concat(racers.filter((x) => x.wrecked));
  return { time: +raceTime.toFixed(1), leadChanges, samples, trace: tr,
    field: order.map((x) => ({ house: x.house, player: x === player, time: x.finished ? +x.finishTime.toFixed(2) : null, wrecked: x.wrecked, hp: [Math.round(x.hp.chariot), Math.round(beastHp(x)), Math.round(x.hp.driver)], hits: x.st.hits, dealt: Math.round(x.st.dealt), kills: x.st.wrecks || 0, deaths: x.st.deaths || 0, passes: x.st.passes, strat: x.strat, ab: x.abs.map((a) => a.id + ':' + a.used).join(' '), boons: x.boon.fired, wrecks: x.st.wrecks || 0, by: Object.fromEntries(Object.entries(x.st.by).map(([k, v]) => [k, Math.round(v)])), strain: +x.strain.toFixed(2) })) };
}

return {
  seed: SEED, version: CORE_VERSION,
  // the race and its parts, for whatever draws it
  PATH, HALF, LEN, LAP, START_S, FINISH_S, HILLY, PY, JOUST, ARENA, RESPAWN, PRACTICE, ARENA_TIME, JOUST_TIME, WX, WEATHER_PICK, SNOW, BIOME_ID, BIOME, VENUE, SET, ZONE, POOLS, JAVS, LANCE_ANGLE, CL_ANGLE, LANCE_COUCH,
  get state() { return state; }, get raceTime() { return raceTime; }, get step() { return stepNo; }, get countdown() { return countdown; }, get totalLaps() { return totalLaps; },
  get racers() { return racers; }, get player() { return player; }, get finishOrder() { return finishOrder; }, get wrecks() { return wrecks; }, get debris() { return debris; },
  get leadChanges() { return leadChanges; }, get lastOrder() { return lastOrder; }, get contacts() { return contacts; }, get crowdExcite() { return crowdExcite; }, get gust() { return GUST; }, get result() { return result; }, get difficulty() { return DK.id; },
  radioLog, practiceLaps, incidents: INC, supplies: SUP, get hazards() { return INC.hazards; }, setpieces: SETP, opportunities: OPP,
  COMBAT, beastHp, standings, arenaStandings, liveEnd, liveNerve, liveWear, rel, javTarget, wOf, ranged, abOn, abReady, steerRate, lastLapOf, LADDER, gap, terrainAt, tp,
  WPN_SWING, intro, start, stepOnce: step, pause, withdraw, finish, endPractice, outcome, simulate, useItem, pose,
};
}
