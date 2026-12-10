// Arcade race screen: a live, controller-driven race drawn as low-poly 3D in code.
// startArcade() takes the field (names, colours, species, handling) and reports the
// finish order through opts.onFinish; the career turns that into the official result.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {ARCADE_CSS,ARCADE_HTML} from './markup.js';
import {ARCADE_THEME_CSS} from './ui-theme.js';
import {ITEM_ICONS} from './ui-icons.js';
import {buildPath,shapeFromSetup,TERRAIN,VENUES,BIOMES} from './tracks.js';
import {ABILITIES,abilityValue,TIER_NAMES} from './abilities.js';
import {boonState,boonBonus,boonFire,STYLE_COLOURS} from './boons.js';
import {makeRadio} from './radio.js';
import {ACTIONS,ACTION,PAD_BUTTONS,sanitizeBindings,indexBindings,isDefault,defaultBindings,assign,resetBindings,describe,keyLabel,padLabel} from './bindings.js';
import {LOOKS,LOOK_IDS,TIMES,pickTime,makeRamp,makePost} from './look.js';
import {makeModels} from './models.js';
import {Sound} from './sound.js';
import {makeDriver} from './people.js';
import {makeDriverHD,hasHDDriver,setDriverDetail} from './people-hd.js';
import {makeBeastHD,setBeastDetail} from './beasts-hd.js';
import {makeAnim,animEvent,poseDriver} from './driver-anim.js';
import {makeBeastAnim,beastEvent,poseBeast} from './beast-anim.js';
import {makeBeast as buildBeast} from './beasts.js';
import {makeChariot} from './chariots.js';
import {makeChariotHD,hasChariotHD} from './chariots-hd.js';
import {makeSceneKit} from './scenery-hd.js';
import {addStandDetail,addGantryDetail} from './stands-hd.js';
import {setSceneryLM} from './venues-hd.js';
import {settingFor,buildArch,buildProp,PROPS,FOOT} from './venues.js';
import {setNatureLM,makeTreeHD} from './nature-hd.js';
import {METER_RULES,staminaDrain,nerveLoss,shaken,enduranceTop,enduranceRegen,whipBurst,wearTop,wearTaken,meterColour} from './meters.js';
import {beastFightAllowed,beastReach,strikeChance,strikeDamage,BEAST_FIGHT} from './beast-fight.js';
import {DIFFICULTY,difficultyRules} from '../config/difficulty.js';
import {readDifficulty} from '../presentation/difficulty-pref.js';
import {AI,DRIVE,STAMINA,WEATHER,WX_SOFT,STRAT_TIME,TURNOUT_MOD,RAM,HIT,WEAPONS,SWING,LANCE,ITEMS,AB_FX,MATCH} from './race-rules.js';
import {ARCADE_STRATEGIES as STRATEGIES,strategyLadder,STRATEGY_ICONS,strategyMods,randomPersonality} from './strategies.js';
export function startArcade(opts) {
// rival difficulty (Easy / Hard / Champion): the career's Series setting, else the saved preference
let DK = difficultyRules(opts.difficulty ?? readDifficulty());
document.head.insertAdjacentHTML('beforeend', '<style>' + ARCADE_CSS + ARCADE_THEME_CSS + '</style>');
document.body.insertAdjacentHTML('beforeend', ARCADE_HTML);
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FLAG_COLS = ['#9e1b1b', '#e6dcc4', '#1f4fa8', '#2f6a2c', '#5e2b82', '#c8781e', '#16756e', '#1b1b1b'];
const PICS = [
  { name: 'Sharp', h: 0 },
  { name: 'Retro 360', h: 360 },
  { name: 'Retro 240', h: 240 },
];
const settings = { pic: 0, look: 'saturday', detail: 'high' };
try { Object.assign(settings, JSON.parse(localStorage.getItem('bnt-arcade-view3') || '{}')); } catch (e) {}
if (!PICS[settings.pic]) settings.pic = 0;
if (opts.look && LOOKS[opts.look]) settings.look = opts.look;
if (!LOOKS[settings.look]) settings.look = 'saturday';
// Detail setting (Mack 2026-12-05, detail leftovers): Medium thins the crowd and verge clutter and halves the shadow map,
// for slower machines. Chosen from the pause menu; it applies from the next race.
if (opts.detail === 'high' || opts.detail === 'medium') settings.detail = opts.detail;
const MEDIUM = settings.detail === 'medium';
const saveSettings = () => { try { localStorage.setItem('bnt-arcade-view3', JSON.stringify(settings)); } catch (e) {} };
// every lit material is a toon material sharing one band texture, so the look can change live
const RAMP = makeRamp();
const LM = (params) => { const { flatShading, ...rest } = params; const m = new T.MeshToonMaterial(Object.assign({ gradientMap: RAMP }, rest)); m.flatShading = flatShading !== false; return m; };
setSceneryLM(LM); setNatureLM(LM);

// ---------------------------------------------------------------- track
// The track is a path built from the career's course shape (see tracks.js). s is
// distance along the centre line; d is lateral offset, positive to the left.
// Curvature k is signed: positive bends left, negative bends right.
const PATH = opts.path || buildPath(shapeFromSetup(null));
const VENUE = VENUES[opts.venue] || VENUES.classic, SET = settingFor(opts.venue, opts.setting);
const BIOME_ID = BIOMES[SET.biome] ? SET.biome : VENUE.biome;
const BIOME = { ...(BIOMES[BIOME_ID] || BIOMES.plains), ...(SET.biomeOver || {}) };
if (SET.paved) { BIOME.verge = SET.paved; BIOME.ground = '#' + new T.Color(BIOME.ground).lerp(new T.Color(SET.paved), 0.55).getHexString(); }
const SEA_OFF = SET.seaNear ? 150 : 420;
const TOD = SET.cavern ? 'cavern' : pickTime(opts.tod), TD = TIMES[TOD];
const TRACK = { W: PATH.width };
const LEN = PATH.LEN, LAP = PATH.LAP, START_S = PATH.START_S, FINISH_S = PATH.closed ? START_S : START_S + LAP;
const HALF = TRACK.W / 2;
const tp = PATH.tp;
// heights (Mack 2026-11-30): PY(s, d) is the road surface at a track point, SY(x, z) under a
// world point. Flat tracks and arenas skip all of it.
const HILLY = !!PATH.hilly && !PATH.arena, PY = (s, d = 0) => (HILLY ? PATH.yAt(s, d) : 0), SY = (x, z) => (HILLY ? PATH.surfY(x, z) : 0);
const G_ACC = 9.8;
const terrainAt = (s) => TERRAIN[tp(s).terrain] || TERRAIN.dirt;
const standRanges = [];

// ---------------------------------------------------------------- rolling ground
// The ground around the track rises into hills, dunes or drifts by biome. It stays
// flat beside the track (stands, verges) and on an oval's infield, and ramps up
// with distance from the track. heightAt(x, z) puts scenery on the ground.
const RELIEF = { cavern: 36, mountain: 80, highland: 50, frost: 34, desert: 26, meadow: 18, plains: 15, coast: 12, steppe: 10 };
const GROUND = (() => {
  const b = PATH.bounds, pad = 700, amp = RELIEF[BIOME_ID] ?? 15;
  const x0 = b.minX - pad, z0 = b.minZ - pad, w = b.maxX - b.minX + pad * 2, d = b.maxZ - b.minZ + pad * 2;
  const cell = HILLY ? 12 : 22, cap = HILLY ? 230 : 170, nx = Math.min(cap, Math.ceil(w / cell)), nz = Math.min(cap, Math.ceil(d / cell)), cw = w / nx, cd = d / nz;
  const seed = Math.random() * 100, dunes = !!BIOME.dunes;
  // centre-line polygon for the oval infield test
  const poly = []; if ((PATH.kind === 'Oval' || PATH.kind === 'Practice') && !HILLY) for (let s = 0; s < LEN; s += 12) { const p = tp(s); poly.push([p.x, p.z]); }
  const inside = (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const noise = (x, z) => {
    let n = Math.sin(x * 0.0061 + seed) * Math.cos(z * 0.0053 - seed * 0.7) * 0.5
      + Math.sin((x + z) * 0.0117 + seed * 1.3) * 0.28 + Math.cos((x - z * 0.6) * 0.023 + seed * 2.1) * 0.14
      + Math.sin(x * 0.047 - seed) * Math.sin(z * 0.041 + seed) * 0.08;
    if (dunes) n = Math.abs(Math.sin(x * 0.009 + z * 0.004 + seed) * 0.7 + n * 0.5); // long ridges
    return Math.max(0, n * 0.9 + 0.35);
  };
  const H = new Float32Array((nx + 1) * (nz + 1)), FAR_Y = HILLY ? PATH.groundBase(1e7, 1e7).y : 0, LOW_Y = HILLY ? Math.min(FAR_Y, ...Array.from({ length: 200 }, (_, i) => PATH.yAt(i * LEN / 200, 0))) - 1 : 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * cw, z = z0 + j * cd;
    const edge = Math.min(i, nx - i, j, nz - j) / 6; // fade to the flat plain at the edge
    let h = 0;
    // on a track with heights the ground follows the road (just under it), then the hills
    const gb = HILLY ? PATH.groundBase(x, z) : null;
    if (gb) h = gb.y - (gb.c < HALF + 10 ? 0.35 : 0);
    if (!(poly.length && inside(x, z))) {
      const c = gb ? gb.c : PATH.clearance(x, z, HALF + 120), ramp = clamp((c - HALF - 34) / 80, 0, 1);
      h += ramp * ramp * (3 - 2 * ramp) * amp * noise(x, z) * clamp(edge, 0, 1);
      if (BIOME.sea) h *= clamp((b.maxZ + SEA_OFF - 40 - z) / 200, 0, 1);
    }
    H[j * (nx + 1) + i] = h;
  }
  function heightAt(x, z) {
    const fi = (x - x0) / cw, fj = (z - z0) / cd;
    if (fi < 0 || fj < 0 || fi >= nx || fj >= nz) return FAR_Y;
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, r = nx + 1;
    // matches the mesh's triangles (split along the i+1,j -> i,j+1 diagonal)
    const a = H[j * r + i], bb = H[j * r + i + 1], c = H[(j + 1) * r + i], dd = H[(j + 1) * r + i + 1];
    return u + v <= 1 ? a + (bb - a) * u + (c - a) * v : dd + (c - dd) * (1 - u) + (bb - dd) * (1 - v);
  }
  function mesh() {
    const pos = [], col = [], r = nx + 1;
    const lo = new T.Color(BIOME.ground), hi = new T.Color(BIOME.hills[0]).lerp(lo, 0.35), snow = new T.Color('#f2f4f4'), tmp = new T.Color();
    const vert = (i, j) => {
      const h = H[j * r + i]; pos.push(x0 + i * cw, h - 0.05, z0 + j * cd);
      const t = clamp(h / amp, 0, 1); tmp.copy(lo).lerp(hi, t * 0.9);
      if (BIOME.snow && amp >= 30 && t > 0.62) tmp.lerp(snow, clamp((t - 0.62) * 4, 0, 1));
      const n = 0.94 + ((i * 7 + j * 13) % 5) * 0.03; col.push(tmp.r * n, tmp.g * n, tmp.b * n);
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { vert(i, j); vert(i, j + 1); vert(i + 1, j); vert(i + 1, j); vert(i, j + 1); vert(i + 1, j + 1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return new T.Mesh(g, LM({ vertexColors: true, flatShading: true }));
  }
  return { heightAt, mesh, farY: FAR_Y, lowY: LOW_Y };
})();
const heightAt = GROUND.heightAt;

// Weather uses the sim's presets: grip, visibility, how fast beasts tire and recover,
// and rolling drag, softened a little for live racing, plus what you see and hear.
// WEATHER (grip, drag, stamina effects and looks) lives in race-rules.js with the other tunable tables
// the deep hall is indoors (Mack 2026-12-02): no weather there, whatever was picked
const WEATHER_PICK = SET.cavern ? 'Clear' : opts.weather;
const WX = { ...(WEATHER[WEATHER_PICK] || WEATHER.Clear) };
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
const LANCE_FWD = Math.cos(LANCE_ANGLE) * (LANCE_LEN - 0.8), LANCE_SIDE = Math.sin(LANCE_ANGLE) * (LANCE_LEN - 0.8) + 2.4;
const mixColor = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getStyle();

// ---------------------------------------------------------------- renderer
const canvas = $('view');
const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const post = makePost(renderer);
const scene = new T.Scene();
const FOG = new T.Color(WX.tint ? mixColor(BIOME.fog, WX.tint, 0.75) : BIOME.fog);
scene.fog = new T.Fog(FOG, 260 * WX.vis, 1500 * Math.pow(WX.vis, 1.6));
const camera = new T.PerspectiveCamera(64, 16 / 9, 0.5, 4000);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const ph = PICS[settings.pic].h;
  if (ph) { renderer.setPixelRatio(1); renderer.setSize(Math.round(w * ph / h), ph, false); }
  else { renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1)); renderer.setSize(w, h, false); }
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
function resizeAll() { resize(); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resizeAll);

const matCache = {};
function M(color, extra) {
  const key = color + (extra ? JSON.stringify(extra) : '');
  if (!matCache[key]) matCache[key] = LM(Object.assign({ color, flatShading: true }, extra || {}));
  return matCache[key];
}
const inkMat = new T.MeshBasicMaterial({ color: '#140c10', side: T.BackSide, fog: false });
function addInk(group, t) {
  const parts = []; group.traverse((o) => { if (o.isMesh) parts.push(o); });
  for (const m of parts) {
    const g = m.geometry.clone(); g.computeBoundingBox();
    const bb = g.boundingBox, c = bb.getCenter(new T.Vector3()), sz = bb.getSize(new T.Vector3());
    g.translate(-c.x, -c.y, -c.z);
    const shell = new T.Mesh(g, inkMat);
    shell.position.copy(c);
    shell.scale.set(1 + 2 * t / Math.max(sz.x, 0.05), 1 + 2 * t / Math.max(sz.y, 0.05), 1 + 2 * t / Math.max(sz.z, 0.05));
    m.add(shell);
  }
}
function box(w, h, d, mat) { return new T.Mesh(new T.BoxGeometry(w, h, d), mat); }

// lights
const hemi = new T.HemisphereLight('#cfe0ff', '#6b5032', 1.6); scene.add(hemi);
const sun = new T.DirectionalLight(WX.heat ? '#fff6dc' : '#fff1d6', 2.6 * (WX.sun || 1));
sun.position.set(-300, 500, 200);
sun.castShadow = true; sun.shadow.mapSize.set(MEDIUM ? 1024 : 2048, MEDIUM ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 600 });
scene.add(sun, sun.target);
// rim light from behind the scene, used by the darker look
const rim = new T.DirectionalLight('#86b0ff', 0); scene.add(rim, rim.target);
const SUN_DIR = new T.Vector3(), RIM_DIR = new T.Vector3();
let sky = null;
const BASE_FOG = FOG.clone(), BASE_NEAR = scene.fog.near, BASE_FAR = scene.fog.far;
function skyColors() {
  const L = LOOKS[settings.look];
  return BIOME.sky.map((c, i) => { let x = WX.sky ? mixColor(c, WX.sky[i], 0.8) : c; x = mixColor(x, L.sky.cols[i], L.sky.mix * (WX.sky ? 0.5 : 1)); return TD.sky ? mixColor(x, TD.sky.cols[i], TD.sky.mix * (WX.sky ? 0.7 : 1)) : x; });
}
function paintSky() {
  if (!sky) return;
  const skyC = skyColors(), top = new T.Color(skyC[0]), mid = new T.Color(skyC[1]), hor = new T.Color(skyC[2]);
  const pa = sky.geometry.attributes.position, col = sky.geometry.attributes.color;
  for (let i = 0; i < pa.count; i++) {
    const y = pa.getY(i) / 3000;
    const c = y > 0.25 ? mid.clone().lerp(top, (y - 0.25) / 0.75) : hor.clone().lerp(mid, clamp(y / 0.25, 0, 1));
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}
// apply a look: bands, lights, sky, haze and the screen pass
function applyLook(id) {
  settings.look = id; const L = LOOKS[id];
  RAMP.set(L.ramp);
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  sun.color.set(L.sun[0]); if (WX.heat) sun.color.lerp(new T.Color('#fff6dc'), 0.5); sun.intensity = L.sun[1] * (WX.sun || 1);
  SUN_DIR.set(...L.sunDir).normalize();
  rim.intensity = L.rim ? L.rim[1] * (WX.sun ? Math.max(0.6, WX.sun) : 1) : 0; if (L.rim) rim.color.set(L.rim[0]);
  RIM_DIR.set(-SUN_DIR.x, 0.35, -SUN_DIR.z).normalize();
  scene.fog.color.copy(BASE_FOG).lerp(new T.Color(L.fog.col), L.fog.mix * (WX.tint ? 0.5 : 1));
  scene.fog.near = BASE_NEAR * L.fog.near; scene.fog.far = BASE_FAR * L.fog.far;
  if (TD.sun) {
    SUN_DIR.set(...TD.sunDir).normalize(); RIM_DIR.set(-SUN_DIR.x, 0.35, -SUN_DIR.z).normalize();
    sun.color.multiply(new T.Color(TD.sun[0])).lerp(new T.Color(TD.sun[0]), 0.5); sun.intensity *= TD.sun[1];
    hemi.color.lerp(new T.Color(TD.hemi[0]), 0.7); hemi.groundColor.lerp(new T.Color(TD.hemi[1]), 0.7); hemi.intensity *= TD.hemi[2];
    if (TOD === 'night' || TOD === 'cavern') { rim.color.set('#7aa0ff'); rim.intensity = Math.max(rim.intensity, 1.1); }
    scene.fog.color.lerp(new T.Color(TD.fog.col), TD.fog.mix); scene.fog.far *= TD.fog.far || 1;
  }
  post.set(TD.grade ? { ...L.post, ...TD.grade, gain: '#' + new T.Color(L.post.gain).multiply(new T.Color(TD.grade.gain)).getHexString(), sat: L.post.sat * TD.grade.sat, bright: L.post.bright * TD.grade.bright } : L.post);
  post.uniforms.haze.value = WX.heat ? 1 : 0;
  post.uniforms.inkFar.value = Math.min(1100, scene.fog.far * 0.85); // ink the venue buildings and hills too, not just the field
  for (const b of blobs) b.material.opacity = L.blob;
  paintSky();
}
const blobs = [], _sunV = new T.Vector3();
function followSun(x, z) {
  sun.target.position.set(x, 0, z); sun.position.set(x + SUN_DIR.x * 300, SUN_DIR.y * 300, z + SUN_DIR.z * 300);
  rim.target.position.set(x, 0, z); rim.position.set(x + RIM_DIR.x * 300, RIM_DIR.y * 300, z + RIM_DIR.z * 300);
}

// ---------------------------------------------------------------- world
const tmpC = new T.Color();
function ribbon(o) {
  const s0 = o.s0 || 0, s1 = o.s1 == null ? LEN : o.s1, step = o.step || 2;
  const yA = o.yA || 0, yB = o.yB == null ? yA : o.yB;
  const pos = [], col = [], uv = [], U = o.uv || 0;
  const n = Math.ceil((s1 - s0) / step - 1e-6);
  for (let i = 0; i < n; i++) {
    const sa = s0 + i * step, sb = Math.min(s1, sa + step);
    const A = tp(sa), B = tp(sb);
    if (o.skip && o.skip(sa)) continue;
    const p1 = [A.x + A.nx * o.dA, yA + PY(sa, o.dA), A.z + A.nz * o.dA];
    const p2 = [A.x + A.nx * o.dB, yB + PY(sa, o.dB), A.z + A.nz * o.dB];
    const p3 = [B.x + B.nx * o.dA, yA + PY(sb, o.dA), B.z + B.nz * o.dA];
    const p4 = [B.x + B.nx * o.dB, yB + PY(sb, o.dB), B.z + B.nz * o.dB];
    pos.push(...p1, ...p3, ...p2, ...p2, ...p3, ...p4);
    if (U) { const ua = o.dA / U, ub = o.dB / U, va = sa / U, vb = sb / U; uv.push(ua, va, ua, vb, ub, va, ub, va, ua, vb, ub, vb); }
    tmpC.set(o.color(i, sa));
    for (let v = 0; v < 6; v++) col.push(tmpC.r, tmpC.g, tmpC.b);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  if (U) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new T.Mesh(g, o.mat || LM({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
  m.receiveShadow = true; scene.add(m);
  return m;
}
// Painted racing surfaces (Mack 2026-11-29): a tiling texture per surface type, drawn for
// the race's conditions. Vertex colours on the road still band and tint it.
const roadMats = {};
function roadMat(id) {
  if (roadMats[id]) return roadMats[id];
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const R = (a, b) => a + Math.random() * (b - a), wet = !!WX.wet && !SNOW, mud = SNOW ? 0 : WX.mud || (id === 'mud' ? 0.6 : 0);
  const dot = (x, y, r, col, a = 1) => { g.globalAlpha = a; g.fillStyle = col; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * R(0.6, 1), R(0, 3), 0, 7); g.fill(); } g.globalAlpha = 1; };
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, N, N);
  if (id === 'stone') {
    // cobbles: rounded setts in staggered rows, dark joints
    g.fillStyle = '#8a8478'; g.fillRect(0, 0, N, N);
    for (let row = 0; row < 8; row++) for (let k = 0; k < 9; k++) { const x = k * 32 + (row % 2) * 16, y = row * 32 + 16; g.fillStyle = `hsl(40,${R(4, 10)}%,${R(82, 98)}%)`; g.beginPath(); g.roundRect?.(x - 14 - (x > N ? N : 0), y - 13, 28, 26, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x - 10, y - 10, 12, 3); }
  } else if (id === 'gravel') {
    for (let i = 0; i < 900; i++) dot(R(0, N), R(0, N), R(1.5, 4.5), `hsl(35,${R(0, 12)}%,${R(55, 100)}%)`);
  } else if (id === 'sand') {
    for (let y = 0; y < N; y += 10) { g.strokeStyle = 'rgba(120,90,40,0.18)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= N; x += 8) g.lineTo(x, y + Math.sin(x / N * Math.PI * 4 + y) * 3); g.stroke(); }
    for (let i = 0; i < 300; i++) dot(R(0, N), R(0, N), R(0.8, 1.6), '#fff8e0', 0.5);
  } else {
    // dirt and mud: clods, small stones and wheel ruts along the racing line
    for (let i = 0; i < 260; i++) dot(R(0, N), R(0, N), R(2, 6), `hsl(28,${R(15, 30)}%,${R(72, 92)}%)`, 0.4);
    for (let i = 0; i < 120; i++) dot(R(0, N), R(0, N), R(1, 2.4), '#d8ccb8', 0.6);
  }
  // ruts: worn grooves where wheels run (stronger on soft ground)
  const rut = id === 'stone' ? 0.08 : id === 'sand' ? 0.16 : 0.22 + mud * 0.3;
  for (const x of [N * 0.3, N * 0.38, N * 0.62, N * 0.7]) { g.fillStyle = `rgba(60,40,20,${rut})`; g.fillRect(x - 4, 0, 8, N); }
  if (wet) for (let i = 0; i < (mud ? 16 : 9); i++) {
    // puddles: dark with a pale sky sheen
    const x = R(0, N), y = R(0, N), r = R(10, mud ? 30 : 20);
    dot(x, y, r, mud ? '#3a2a1a' : '#4a4a50', 0.55); dot(x - r * 0.2, y - r * 0.25, r * 0.45, '#c8d4e0', 0.25);
  }
  if (mud) { for (let i = 0; i < 50; i++) dot(R(0, N), R(0, N), R(3, 9), '#6a4a2c', 0.25 * (0.5 + mud)); g.fillStyle = `rgba(70,48,28,${mud * 0.35})`; g.fillRect(0, 0, N, N); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.magFilter = T.NearestFilter;
  const m = LM({ vertexColors: true, map: t, side: T.DoubleSide }); m.flatShading = true;
  return (roadMats[id] = m);
}
function placeAt(obj, s, d, y, faceOut) {
  const p = tp(s);
  obj.position.set(p.x + p.nx * d, (y || 0) + PY(s, d), p.z + p.nz * d);
  obj.rotation.y = faceOut ? Math.atan2(p.nx, p.nz) : Math.atan2(p.tx, p.tz);
  scene.add(obj);
  return obj;
}

function buildPools() {
  if (!WX.wet || SNOW || JOUST) return;
  const n = ARENA ? (WX.mud ? 14 : 9) : Math.round(LEN / (WX.mud ? 70 : 120)), mat = new T.MeshBasicMaterial({ color: WX.mud ? '#3a2818' : '#4e5660', transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const sheen = new T.MeshBasicMaterial({ color: '#d8e4ee', transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (let i = 0; i < n; i++) {
    let s = rand(40, LEN - 20), d = rand(-HALF + 2, HALF - 2);
    if (ARENA) [s, d] = arenaPoint(-5); else if (Math.abs(s - START_S) < 60) continue;
    const r = rand(2.2, WX.mud ? 5 : 3.6), mud = !!WX.mud && Math.random() < 0.6, p = tp(s);
    POOLS.push({ s, d, r, mud });
    const m = new T.Mesh(new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2), mud ? mat : mat); m.position.set(p.x + p.nx * d, 0.07 + PY(s, d), p.z + p.nz * d); m.scale.set(r * 0.7, 1, r); m.rotation.y = Math.atan2(p.tx, p.tz); scene.add(m);
    if (!mud) { const h = new T.Mesh(m.geometry, sheen); h.position.copy(m.position).add(new T.Vector3(0, 0.01, 0)); h.scale.set(r * 0.3, 1, r * 0.5); h.rotation.y = m.rotation.y; scene.add(h); }
  }
}
function buildWorld() {
  // sky dome with a vertical gradient
  const skyG = new T.SphereGeometry(3000, 16, 12);
  const skyC = BIOME.sky.map((c, i) => (WX.sky ? mixColor(c, WX.sky[i], 0.8) : c));
  const sc = [], top = new T.Color(skyC[0]), mid = new T.Color(skyC[1]), hor = new T.Color(skyC[2]);
  const pa = skyG.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const y = pa.getY(i) / 3000;
    const c = y > 0.25 ? mid.clone().lerp(top, (y - 0.25) / 0.75) : hor.clone().lerp(mid, clamp(y / 0.25, 0, 1));
    sc.push(c.r, c.g, c.b);
  }
  skyG.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
  sky = new T.Mesh(skyG, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false }));
  scene.add(sky); skyFollow.push(sky);

  // ground, centred on the track
  const b = PATH.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const ground = new T.Mesh(new T.PlaneGeometry(9000, 9000), M(BIOME.ground));
  ground.rotation.x = -Math.PI / 2; ground.position.set(cx, GROUND.lowY - 0.12, cz); scene.add(ground);
  const gm = GROUND.mesh(); gm.receiveShadow = true; scene.add(gm); ground.receiveShadow = true;
  if (BIOME.sea) {
    const sea = new T.Mesh(new T.PlaneGeometry(9000, 3000), M(BIOME.sea));
    sea.rotation.x = -Math.PI / 2; sea.position.set(cx, 0.0, b.maxZ + SEA_OFF + 1500); scene.add(sea);
  }

  if (ARENA) { buildArenaWorld(); return; }
  // infield on an oval
  if ((PATH.kind === 'Oval' || PATH.kind === 'Practice') && !HILLY) {
    const shape = new T.Shape();
    for (let s = 0; s <= LEN; s += 4) {
      const p = tp(s), d = HALF + 1.2;
      const x = p.x + p.nx * d, z = p.z + p.nz * d;
      if (s === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z);
    }
    const inf = new T.Mesh(new T.ShapeGeometry(shape), M(BIOME.verge));
    inf.rotation.x = -Math.PI / 2; inf.position.y = 0.01; inf.receiveShadow = true; scene.add(inf);
  }
  // verges either side
  for (const side of [-1, 1]) ribbon({ dA: side * (HALF + 1.2), dB: side * (HALF + 9), yA: 0.012, step: 4, skip: onBridge, color: () => BIOME.verge });
  // racing surface: each stretch shows its own surface, banded for a sense of speed
  // wet weather darkens the surface; a downpour churns it toward mud
  const roadColor = (c) => { let x = new T.Color(c); if (WX.mud) x.lerp(new T.Color(TERRAIN.mud.road[0]), WX.mud); if (WX.wet) x.multiplyScalar(WX.wet); return x.getStyle(); };
  // each run of one surface gets its own painted texture: the surface type, and its
  // condition in this weather (dry, damp with puddles, or churned to mud)
  for (let a = 0; a < LEN;) {
    const id = tp(a).terrain || 'dirt'; let b = a; while (b < LEN && (tp(b).terrain || 'dirt') === id) b += 2;
    b = Math.min(LEN, b);
    ribbon({ s0: a, s1: b, dA: -HALF, dB: HALF, yA: 0.02, uv: 12, mat: roadMat(id), color: (i, sa) => roadColor(terrainAt(sa).road[Math.floor(i / 5) % 2]) });
    // a level crossing: the second road over it is laid again a hair higher, with a depth bias, so the two
    // layers of the same painted surface never fight (Crosstown Dirt flicker, Mack 2026-12-03)
    if (!JOUST && !ARENA && PATH.closed) {
      const top = roadMat(id).clone(); top.polygonOffset = true; top.polygonOffsetFactor = -3; top.polygonOffsetUnits = -3;
      ribbon({ s0: a, s1: b, dA: -HALF, dB: HALF, yA: 0.04, uv: 12, mat: top, skip: (sa) => sa < LEN / 2 || !levelCross(sa), color: (i, sa) => roadColor(terrainAt(sa).road[Math.floor(i / 5) % 2]) });
    }
    a = b;
  }
  // kerbs in the host's colours
  const kerb = VENUE.banners[0];
  ribbon({ dA: HALF - 1.1, dB: HALF, yA: 0.05, skip: levelCross, color: (i) => (i % 2 ? '#e9e0cc' : kerb) });
  ribbon({ dA: -HALF, dB: -HALF + 1.1, yA: 0.05, skip: levelCross, color: (i) => (i % 2 ? '#e9e0cc' : kerb) });
  // walls
  const wallA = new T.Color(VENUE.stone).multiplyScalar(0.85).getStyle(), wallB = new T.Color(VENUE.stone).multiplyScalar(0.75).getStyle();
  ribbon({ dA: HALF + 0.2, dB: HALF + 0.2, yA: 0, yB: 1.3, step: 4, skip: levelCross, color: (i) => (i % 2 ? wallA : wallB) });
  ribbon({ dA: HALF + 0.2, dB: HALF + 1.2, yA: 1.3, step: 4, skip: levelCross, color: () => wallB });
  ribbon({ dA: -HALF - 0.2, dB: -HALF - 0.2, yA: 0, yB: 1.5, step: 4, skip: levelCross, color: (i) => (i % 2 ? wallA : wallB) });
  ribbon({ dA: -HALF - 0.2, dB: -HALF - 1.4, yA: 1.5, step: 4, skip: levelCross, color: () => VENUE.stone });
  if (HILLY) buildEarthworks();
  buildFootbridges();

  // the tilt: a low painted partition between the two straights of the lists
  if (JOUST) for (const g of PATH.segs.filter((x) => !x.k)) {
    const c = VENUE.banners;
    ribbon({ s0: g.s0, s1: g.s0 + g.len, step: 6, dA: HALF + 2.6, dB: HALF + 2.6, yA: 0, yB: 2.2, color: (i) => (i % 2 ? c[0] : c[1]) });
    ribbon({ s0: g.s0, s1: g.s0 + g.len, step: 6, dA: HALF + 2.2, dB: HALF + 3.0, yA: 2.2, color: () => '#3b2416' });
  }
  // start / finish chequers
  const chequer = (at) => { for (let c = 0; c < 13; c++) for (let r = 0; r < 2; r++) ribbon({ s0: at - 1 + r, s1: at + r, step: 1, dA: -HALF + c * TRACK.W / 13, dB: -HALF + (c + 1) * TRACK.W / 13, yA: 0.06, color: () => ((r + c) % 2 ? '#111' : '#f4f0e6') }); };
  chequer(START_S); if (!PATH.closed) chequer(FINISH_S);
  buildPools();
  buildGantry(START_S, String(PRACTICE ? 'PRACTICE' : opts.banner || opts.trackName || 'Blood & Thunder').toUpperCase());
  if (!PATH.closed) buildGantry(FINISH_S, 'FINISH');
  if (PRACTICE) buildPracticeVenue(); else { buildAllStands(); if (PATH.kind === 'Oval') buildSpina(); }
  buildScenery();
}
const skyFollow = [];
// The practice yard: a timber barn on the outside of the track, a rail fence round it, hay
// bales and a water trough. No stands, no crowd.
// The Practice Track (Mack 2026-12-02): a small dirt training oval at a stable yard, railed
// inside and out, with the barn, a stable block, a paddock, tack and hay. No crowd.
const PRACTICE_FARM = { home: 'gv_cottage', barn: 'barn', crops: ['#c8b040', '#6a9a3a', '#b8a860'] };
function buildPracticeVenue() {
  const out = PATH.outside || -1;
  // white training rails on both sides: posts every 7 units, a top rail and a mid rail
  const postM = M('#e8e2d2');
  for (const side of [out, -out]) {
    const d = side * (HALF + 2.6);
    for (let s = 0; s < LEN; s += 7) { const p = tp(s); const post = box(0.3, 1.7, 0.3, postM); post.position.set(p.x + p.nx * d, 0.85 + PY(s, d), p.z + p.nz * d); scene.add(post); statics.push(post); }
    for (const [y, h] of [[0.85, 0.1], [1.55, 0.12]]) ribbon({ dA: d, dB: d, yA: y - h, yB: y + h, step: 5, color: () => '#efe9dc' });
  }
  // the yard on the outside of the home straight: barn, stable block facing the track, a paddock
  const S0 = PATH.segs[0], mid = S0.s0 + S0.len * 0.5, put = (kind, s, d, k = 1, face = out) => {
    const g = buildArch(kind, VENUE, VC, Math.random); if (!g) return null; const p = tp(s);
    placeAt(g, s, d, 0); g.rotation.y = Math.atan2(-face * p.nx, -face * p.nz); g.scale.setScalar(k); ground(g, (FOOT[kind] || 7) * 0.5 * k); statics.push(g); return g;
  };
  put('barn', mid - 26, out * (HALF + 34), 1.4);
  put('stable', mid + 16, out * (HALF + 22), 1);
  put('paddock', mid + 52, out * (HALF + 24), 1);
  put('stable', mid + 6, out * (HALF + 48), 1, -out);
  // tack racks, troughs and hay along the yard side of the rail
  const props = ['tack', 'trough', 'hay', 'hay', 'trough', 'tack', 'hay'];
  props.forEach((k, i) => { const s = mid - 40 + i * 14, d = out * (HALF + 8 + (i % 2) * 3), g = buildProp(k, VENUE, VC); if (!g) return; placeAt(g, s, d, 0); ground(g, 1); g.rotation.y = rand(-0.3, 0.3) + (k === 'hay' ? rand(0, 6) : 0); statics.push(g); });
  // the infield: grazing grass with a paddock, hay and a trough
  const cS = S0.s0 + S0.len * 0.5, inD = -out * 46; // the middle of the infield (the bends are 46 radius)
  put('paddock', cS, inD, 1.2, -out);
  for (let i = 0; i < 5; i++) { const g = buildProp(i % 2 ? 'trough' : 'hay', VENUE, VC); if (!g) continue; placeAt(g, cS + rand(-40, 40), -out * (46 + (i % 2 ? 1 : -1) * rand(HALF + 8, HALF + 16)), 0); ground(g, 1); g.rotation.y = rand(0, 6); statics.push(g); }
}
// a stretch of road carried on a bridge (an overpass): no verge or bank under it
const BRIDGES = PATH.segs ? PATH.segs.filter((g) => g.bridge) : [];
function onBridge(s) { if (!BRIDGES.length) return false; const q = PATH.closed ? ((s % LEN) + LEN) % LEN : s; return BRIDGES.some((g) => q >= g.s0 - 2 && q < g.s0 + g.len + 2); }
// a level crossing: another stretch of road crosses this one on the flat (neither is a
// bridge). Walls and kerbs are left out there so they don't run across the other road.
const crossCache = new Map();
function levelCross(s) {
  const q = PATH.closed ? ((s % LEN) + LEN) % LEN : s, key = Math.round(q);
  if (crossCache.has(key)) return crossCache.get(key);
  let hit = false;
  if (!JOUST && !ARENA && !onBridge(q)) {
    const p = tp(s), S = PATH.samples;
    for (let i = 0; i < S.length; i += 2) {
      const si = i * 2; let ds = Math.abs(si - q); if (PATH.closed) ds = Math.min(ds, LEN - ds);
      if (ds > 60 && Math.hypot(S[i] - p.x, S[i + 1] - p.z) < HALF + 3.5 && !onBridge(si)) { hit = true; break; }
    }
  }
  crossCache.set(key, hit); return hit;
}
// On a track with heights the road sits on an embankment: earth sides run down from the
// verges to below the ground, so no gap shows under a raised or banked edge. Bridges get
// a deck, rails and stone piers instead.
// another stretch of road passes under this point (keep piers off it)
function roadBelow(x, z, s) {
  const S = PATH.samples;
  for (let i = 0; i < S.length; i += 2) { const si = i * 2; let ds = Math.abs(si - s); if (PATH.closed) ds = Math.min(ds, LEN - ds); if (ds > 60 && Math.hypot(S[i] - x, S[i + 1] - z) < HALF + 4) return true; }
  return false;
}
// a footbridge over the road (scenery only): two stone abutments, a timber deck and rails,
// high enough to drive under
function buildFootbridges() {
  for (const g of PATH.segs.filter((x) => x.foot)) {
    const s = g.s0 + g.len / 2, p = tp(s), wood = M('#6b4a2c'), stone = M(VENUE.stone), span = TRACK.W + 14;
    const root = new T.Group(); root.position.set(p.x, PY(s, 0), p.z); root.rotation.y = Math.atan2(-p.nz, p.nx);
    for (const sd of [-1, 1]) {
      const post = box(2.4, 8, 2.4, stone); post.position.set(sd * (HALF + 3.4), 4, 0); root.add(post);
      const ramp = box(5, 0.5, 2.2, wood); ramp.position.set(sd * (HALF + 7), 5.6, 0); ramp.rotation.z = sd * -0.5; root.add(ramp);
    }
    const deck = box(span - 6, 0.5, 2.6, wood); deck.position.set(0, 8.1, 0); root.add(deck);
    for (const z of [-1.2, 1.2]) { const rail = box(span - 6, 0.9, 0.18, wood); rail.position.set(0, 8.8, z); root.add(rail); }
    scene.add(root); statics.push(root);
  }
}
function buildEarthworks() {
  const bank = new T.Color(BIOME.verge).multiplyScalar(0.78).getStyle(), bank2 = new T.Color(BIOME.ground).multiplyScalar(0.85).getStyle();
  for (const side of [-1, 1]) ribbon({ dA: side * (HALF + 9), dB: side * (HALF + 9), yA: -10, yB: 0.012, step: 4, skip: onBridge, color: (i) => (i % 2 ? bank : bank2) });
  for (const g of BRIDGES) {
    const s0 = g.s0, s1 = g.s0 + g.len, stone = VENUE.stone, dark = new T.Color(VENUE.stone).multiplyScalar(0.65).getStyle();
    ribbon({ s0, s1, step: 2, dA: -HALF - 1.6, dB: HALF + 1.6, yA: -1.6, color: () => dark });
    for (const side of [-1, 1]) {
      ribbon({ s0, s1, step: 2, dA: side * (HALF + 1.6), dB: side * (HALF + 1.6), yA: -1.6, yB: 0.2, color: () => dark });
      ribbon({ s0, s1, step: 2, dA: side * (HALF + 0.2), dB: side * (HALF + 1.6), yA: 0.02, color: () => stone });
    }
    for (let s = s0 + 6; s < s1 - 4; s += 14) for (const side of [-1, 1]) {
      const d = side * (HALF - 3), p = tp(s), x = p.x + p.nx * d, z = p.z + p.nz * d, top = PY(s, d) - 1.6, foot = heightAt(x, z) - 0.5, h = top - foot;
      if (h < 1.5 || roadBelow(x, z, s)) continue;
      const pier = box(2.4, h, 2.4, M(stone)); pier.position.set(x, foot + h / 2, z); pier.rotation.y = Math.atan2(p.tx, p.tz); scene.add(pier); statics.push(pier);
    }
  }
}

// a spot is free for scenery when no part of the track runs nearby
function clear(s, d, need) {
  const p = tp(s), x = p.x + p.nx * d, z = p.z + p.nz * d;
  return PATH.clearance(x, z, need + 10) >= need;
}
function buildAllStands() {
  const [A, B] = VENUE.awning;
  const want = [];
  if (PATH.kind === 'Oval') {
    const g = PATH.segs.filter((x) => !x.k);
    for (const x of g) want.push([x.s0 + 20, x.s0 + x.len - 20, PATH.outside]);
  } else {
    // the start straight, then the next two longest straights
    const first = PATH.segs[0];
    want.push([Math.max(first.s0 + 10, START_S - 160), Math.min(first.s0 + first.len - 10, START_S + 160), PATH.closed ? PATH.outside : -1]);
    for (const x of PATH.straights.filter((x) => x !== first && x.len > 180).slice(0, 2)) want.push([x.s0 + 20, x.s0 + x.len - 20, PATH.closed ? PATH.outside : (x.s0 % 2 ? 1 : -1)]);
  }
  want.forEach(([s0, s1, side], i) => {
    // trim each stand to where it fits
    let a = s0, z = s1;
    while (a < z && !clear(a, side * (HALF + 18), HALF + 16)) a += 8;
    while (z > a && !clear(z, side * (HALF + 18), HALF + 16)) z -= 8;
    if (z - a > 40) { buildStands(a, z, i % 2 ? B : A, '#efe2c4', side); standRanges.push([a, z]); }
  });
}
// Venue lettering: each nation's banner uses its own typeface and finish (carved wood or
// stone, heraldic, painted, gilded or bronze). Fonts are embedded in the page; once one has
// loaded, the banner redraws in it.
function textTexture(text, w, h, bg, fg, L = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const draw = () => {
    const g = c.getContext('2d'), st = L?.style || 'plain', edge = L?.edge || '#1a0c08';
    const fam = L?.font ? `'${L.font}', Impact, Arial Black, sans-serif` : 'Impact, Arial Black, sans-serif', wt = L?.w || (L?.font ? 400 : 700);
    // board
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, new T.Color(bg).multiplyScalar(1.18).getStyle()); grd.addColorStop(1, new T.Color(bg).multiplyScalar(0.72).getStyle());
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    if (st === 'carved') { g.globalAlpha = 0.16; for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(0, (i * 37) % h, w, 1 + (i % 3)); } g.globalAlpha = 1; }
    if (st === 'painted') { g.globalAlpha = 0.12; for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect((i * 97) % w, (i * 53) % h, 14 + (i % 5) * 6, 3); } g.globalAlpha = 1; }
    // frame
    if (st === 'heraldic' || st === 'gilded' || st === 'bronze') {
      g.strokeStyle = edge; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = fg; for (const x of [22, w - 22]) { g.save(); g.translate(x, h / 2); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore(); }
    } else if (st === 'comic') { g.strokeStyle = edge; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(11, 11, w - 22, h - 22); }
    else { g.strokeStyle = edge; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = edge; for (const x of [16, w - 16]) for (const y of [16, h - 16]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }
    // text
    let fs = Math.floor(h * 0.6); const font = () => `${wt} ${fs}px ${fam}`; g.font = font();
    const room = w - (st === 'heraldic' || st === 'gilded' || st === 'bronze' ? 80 : 44);
    while (fs > 12 && g.measureText(text).width > room) { fs -= 2; g.font = font(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const x = w / 2, y = h / 2 + fs * 0.04;
    if (st === 'carved') { g.fillStyle = 'rgba(255,240,210,0.35)'; g.fillText(text, x + 2, y + 2); g.fillStyle = edge; g.fillText(text, x - 1, y - 1); g.fillStyle = fg; g.globalAlpha = 0.85; g.fillText(text, x, y); g.globalAlpha = 1; }
    else if (st === 'gilded' || st === 'bronze') {
      g.lineJoin = 'round'; g.strokeStyle = edge; g.lineWidth = Math.max(3, fs * 0.12); g.strokeText(text, x, y + 2);
      const gg = g.createLinearGradient(0, y - fs / 2, 0, y + fs / 2); const f = new T.Color(fg);
      gg.addColorStop(0, f.clone().lerp(new T.Color('#fff'), st === 'gilded' ? 0.55 : 0.3).getStyle()); gg.addColorStop(0.5, fg); gg.addColorStop(0.55, f.clone().multiplyScalar(0.62).getStyle()); gg.addColorStop(1, f.clone().multiplyScalar(0.9).getStyle());
      g.fillStyle = gg; g.fillText(text, x, y);
    } else if (st === 'comic') { g.lineJoin = 'round'; g.fillStyle = edge; g.fillText(text, x + 3, y + 3); g.strokeStyle = edge; g.lineWidth = Math.max(3, fs * 0.1); g.strokeText(text, x, y); g.fillStyle = fg; g.fillText(text, x, y); }
    else { g.lineJoin = 'round'; g.strokeStyle = edge; g.lineWidth = Math.max(2, fs * (st === 'heraldic' ? 0.06 : 0.09)); g.strokeText(text, x, y); g.fillStyle = fg; g.fillText(text, x, y); }
    t.needsUpdate = true;
  };
  draw();
  if (L?.font && document.fonts?.load) document.fonts.load(`${L.w || 400} 40px '${L.font}'`).then(draw, () => {});
  return t;
}

function buildGantry(at, label) {
  const stone = M(VENUE.stone);
  { const K = makeSceneKit(); addGantryDetail(K, { tp, PY, at, HALF, banners: VENUE.banners, stone: VENUE.stone }); const g = K.build(LM); scene.add(g); statics.push(g); }
  const beam = box(TRACK.W + 5.4, 2.6, 1.2, M('#3b2416'));
  placeAt(beam, at, 0, 9.6, true);
  beam.rotation.y += Math.PI / 2;
  const L = VENUE.letter || {}, tex = textTexture(label, 1024, 128, L.bg || VENUE.banners[0], L.fg || '#f0c040', L);
  for (const f of [-1, 1]) {
    const pl = new T.Mesh(new T.PlaneGeometry(TRACK.W + 4, 2.2), new T.MeshBasicMaterial({ map: tex }));
    const p = tp(at);
    pl.position.set(p.x - p.tx * 0.62 * f, 9.6 + PY(at, 0), p.z - p.tz * 0.62 * f);
    pl.rotation.y = Math.atan2(-p.tx * f, -p.tz * f);
    scene.add(pl);
  }
}

const crowd = [];
function buildStands(s0, s1, awningA, awningB, o = -1) {
  const tiers = 6, tw = 2.2, th = 1.3, base = HALF + 2.6;
  for (let t = 0; t < tiers; t++) {
    const dA = -o * -(base + t * tw), dB = -o * -(base + (t + 1) * tw);
    ribbon({ s0, s1, step: 4, dA, dB, yA: (t + 1) * th, color: (i) => (i % 2 ? '#bfae88' : '#b3a27c') });
    ribbon({ s0, s1, step: 4, dA, dB: dA, yA: t * th, yB: (t + 1) * th, color: () => '#8e7d5d' });
  }
  const back = o * (base + tiers * tw);
  ribbon({ s0, s1, step: 4, dA: back, dB: back, yA: 0, yB: tiers * th + 6.4, color: () => '#7a6a4c' });
  ribbon({ s0, s1, step: 3, dA: o * (base - 0.5), dB: back + o * 0.6, yA: tiers * th + 4.6, yB: tiers * th + 6.6, color: (i) => (i % 2 ? awningA : awningB) });
  { const K = makeSceneKit(); addStandDetail(K, { tp, PY, s0, s1, o, base, tiers, th, banners: VENUE.banners }); const g = K.build(LM); scene.add(g); statics.push(g); }
  // spectators
  const bodyG = new T.BoxGeometry(0.62, 0.9, 0.5), headG = new T.BoxGeometry(0.36, 0.36, 0.36);
  const spots = [];
  const gapS = Math.max(0.8, (s1 - s0) * tiers / (MEDIUM ? 900 : 1600)) * (MEDIUM ? 1.3 : 1); // keep big stands affordable
  for (let t = 0; t < tiers; t++) for (let s = s0 + 1; s < s1 - 1; s += gapS) {
    if (Math.random() < 0.18) continue;
    spots.push({ s: s + rand(-0.15, 0.15), d: o * (base + t * tw + 1.1 + rand(-0.2, 0.2)), y: (t + 1) * th + 0.45, ph: Math.random() * 6.28 });
  }
  const bodies = new T.InstancedMesh(bodyG, LM({ flatShading: true }), spots.length);
  const heads = new T.InstancedMesh(headG, LM({ flatShading: true }), spots.length);
  const cloth = ['#9e1b1b', '#e6dcc4', '#1f4fa8', '#2f6a2c', '#c8781e', '#5e2b82', '#d8c070', '#6b4a2b', '#16756e', '#bbbbbb'];
  const skin = ['#e8c39e', '#c99a6e', '#8d5a3a', '#5c3a24', '#f0d2b4'];
  spots.forEach((sp, i) => {
    const p = tp(sp.s);
    sp.x = p.x + p.nx * sp.d; sp.z = p.z + p.nz * sp.d; sp.ry = Math.atan2(p.tx, p.tz);
    sp.y += PY(sp.s, sp.d); // the tiers follow the road's height, so the crowd must too (Camber Ridge clipping)
    bodies.setColorAt(i, tmpC.set(pick(cloth)));
    heads.setColorAt(i, tmpC.set(pick(skin)));
  });
  // hats on about half of them, and two arms each that hang by their sides and go up when the crowd is roused
  const hats = new T.InstancedMesh(new T.ConeGeometry(0.27, 0.3, 6), LM({ flatShading: true }), spots.length), arms = new T.InstancedMesh(new T.BoxGeometry(0.14, 0.5, 0.14).translate(0, -0.25, 0), LM({ flatShading: true }), spots.length * 2);
  spots.forEach((sp, i) => { sp.hat = Math.random() < 0.5; hats.setColorAt(i, tmpC.set(pick(cloth))); for (let k = 0; k < 2; k++) arms.setColorAt(i * 2 + k, tmpC.set(pick(skin))); sp.arm = Math.random() * 0.5; });
  scene.add(bodies, heads, hats, arms);
  crowd.push({ spots, bodies, heads, hats, arms });
  updateCrowd(0, 0);
}
const _zero = new T.Vector3(0, 0, 0), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _sc = new T.Vector3(1, 1, 1), _rv = new T.Vector3();
function updateCrowd(time, excite) {
  for (const c of crowd) {
    c.spots.forEach((sp, i) => {
      const jump = Math.max(0, Math.sin(time * (6 + (i % 5)) + sp.ph)) * 0.35 * excite;
      _q.setFromEuler(_e.set(0, sp.ry, 0));
      _m.compose(_v.set(sp.x, sp.y + jump, sp.z), _q, _sc); c.bodies.setMatrixAt(i, _m);
      _m.compose(_v.set(sp.x, sp.y + 0.64 + jump, sp.z), _q, _sc); c.heads.setMatrixAt(i, _m);
      if (c.hats) {
        _m.compose(_v.set(sp.x, sp.y + 0.98 + jump, sp.z), _q, sp.hat ? _sc : _zero); c.hats.setMatrixAt(i, _m);
        const raise = clamp(excite * (0.5 + sp.arm) * (0.5 + 0.5 * Math.sin(time * 5 + sp.ph)) * 1.4, 0, 1), cr = Math.cos(sp.ry), sr = Math.sin(sp.ry);
        for (let k = 0; k < 2; k++) {
          const sd = k ? 1 : -1; _q.setFromEuler(_e.set(0, sp.ry, sd * (0.12 + raise * 2.9), 'YXZ'));
          _m.compose(_v.set(sp.x + sd * 0.36 * cr, sp.y + 0.35 + jump, sp.z - sd * 0.36 * sr), _q, _sc); c.arms.setMatrixAt(i * 2 + k, _m);
        }
        _q.setFromEuler(_e.set(0, sp.ry, 0));
      }
    });
    c.bodies.instanceMatrix.needsUpdate = true; c.heads.instanceMatrix.needsUpdate = true;
    if (c.hats) { c.hats.instanceMatrix.needsUpdate = true; c.arms.instanceMatrix.needsUpdate = true; }
  }
}

const flames = [];
// Light from fire and lava (Mack 2026-11-29): a soft additive halo on every source, and a
// small pool of shadowless point lights that follow the sources nearest the camera, so
// flames and lava light the turnouts and walls around them. Stronger after dark.
const GLOW_K = { day: 0.45, dawn: 0.7, dusk: 0.8, night: 1, cavern: 1 }[TOD] ?? 0.6;
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
})();
const halos = [], lightSources = [];
function glow(x, y, z, size, color, light = 1) {
  const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.75 * GLOW_K, blending: T.AdditiveBlending, depthWrite: false }));
  sp.position.set(x, y, z); sp.scale.setScalar(size); sp.userData.size = size; scene.add(sp); halos.push(sp);
  if (light) lightSources.push({ x, y: y + 1, z, color: new T.Color(color), k: light });
}
const LIGHTS = Array.from({ length: 6 }, () => { const l = new T.PointLight('#ff9a40', 0, 34, 1.4); l.castShadow = false; scene.add(l); return l; });
let lightTick = 0;
function updateGlows(dt, now) {
  halos.forEach((h, i) => h.scale.setScalar(h.userData.size * (0.9 + Math.sin(now / 90 + i * 2.1) * 0.06 + Math.random() * 0.05)));
  if ((lightTick -= dt) > 0 && lightTick < 1) return;
  lightTick = 0.25;
  const cx = camera.position.x, cz = camera.position.z;
  const near = lightSources.map((s) => [s, (s.x - cx) ** 2 + (s.z - cz) ** 2]).sort((a, b) => a[1] - b[1]);
  LIGHTS.forEach((l, i) => { const e = near[i]; if (!e || e[1] > 160 * 160) { l.intensity = 0; return; } const src = e[0]; l.position.set(src.x, src.y, src.z); l.color.copy(src.color); l.intensity = 26 * src.k * GLOW_K * (0.9 + Math.random() * 0.2); });
}
function brazier(x, y, z) {
  glow(x, y + 1.6, z, 7, '#ff9a3a');
  const bowl = new T.Mesh(new T.CylinderGeometry(1.1, 0.5, 0.9, 6), M('#4a3a2a'));
  bowl.position.set(x, y, z); scene.add(bowl);
  // a stand under the bowl, down to the ground (cavern torches floated, Mack 2026-12-03); the ones carried
  // on a gantry or a pillar (high up) have their own support
  if (y < 8) {
    const gy = Math.min(y - 0.5, Math.max(-5, heightAt(x, z))), h = y - 0.45 - gy;
    if (h > 0.05) {
      const post = new T.Mesh(new T.CylinderGeometry(0.2, 0.3, h, 6), M('#3a2c20')); post.position.set(x, gy + h / 2, z); scene.add(post);
      const foot = new T.Mesh(new T.CylinderGeometry(0.75, 0.9, 0.35, 6), M('#4a4440')); foot.position.set(x, gy + 0.17, z); scene.add(foot);
      const rim = new T.Mesh(new T.TorusGeometry(0.62, 0.1, 5, 8), M('#2e2824')); rim.rotation.x = Math.PI / 2; rim.position.set(x, y - 0.4, z); scene.add(rim);
    }
  }
  const fl = new T.Mesh(new T.ConeGeometry(0.8, 2.2, 5), new T.MeshBasicMaterial({ color: '#ff8a20' }));
  fl.position.set(x, y + 1.4, z); scene.add(fl); flames.push(fl);
  const core = new T.Mesh(new T.ConeGeometry(0.45, 1.4, 5), new T.MeshBasicMaterial({ color: '#ffe070' }));
  core.position.set(x, y + 1.1, z); scene.add(core); flames.push(core);
}
// the central barrier of an oval, with monuments in the host's style
function buildSpina() {
  const st = PATH.segs.filter((x) => !x.k);
  const a = tp(st[0].s0 + st[0].len / 2), b = tp(st[1].s0 + st[1].len / 2);
  const L = st[0].len, g = new T.Group();
  g.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2); g.rotation.y = Math.atan2(-a.tz, a.tx);
  scene.add(g);
  const stone = M(VENUE.stone), dark = M(new T.Color(VENUE.stone).multiplyScalar(0.7).getStyle()), gold = M('#d8a636');
  const add = (m, x, y, z = 0) => { m.position.set(x, y, z); g.add(m); return m; };
  add(box(L * 0.92, 1.6, 9, stone), 0, 0.8); add(box(L * 0.92 + 0.4, 0.4, 9.4, dark), 0, 1.7);
  for (const x of [-L * 0.46, 0, L * 0.46]) {
    add(box(5, 3, 5, stone), x, 3.2);
    const tall = x === 0 ? 30 : 20;
    if (BIOME_ID === 'steppe') { const pole = add(box(1.2, tall, 1.2, M('#5b4126')), x, 4.7 + tall / 2); void pole; add(box(5, 3, 0.4, M(VENUE.banners[0])), x, 4.7 + tall - 3, 0.8); }
    else if (BIOME_ID === 'frost' || BIOME_ID === 'highland') { add(new T.Mesh(new T.CylinderGeometry(2.4, 2.8, tall * 0.7, 6), stone), x, 4.7 + tall * 0.35); add(new T.Mesh(new T.ConeGeometry(3.4, 6, 6), M(VENUE.banners[0])), x, 4.7 + tall * 0.7 + 3); }
    else { const ob = add(new T.Mesh(new T.CylinderGeometry(0.9, 1.9, tall, 4), M(VENUE.stone)), x, 4.7 + tall / 2); ob.rotation.y = Math.PI / 4; const tip = add(new T.Mesh(new T.ConeGeometry(1.3, 2.4, 4), gold), x, 4.7 + tall + 1.2); tip.rotation.y = Math.PI / 4; }
  }
  for (const x of [-L / 3, -L / 6, L / 6, L / 3]) {
    add(box(3, 2.4, 3, stone), x, 2.9);
    const statue = makeFigure(gold, gold, gold, gold); statue.scale.setScalar(3.2); add(statue, x, 4.1); statue.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  for (const f of [-5, -3, -1, 1, 3, 5]) for (const z of [-3.4, 3.4]) {
    const w = new T.Vector3(f * L / 12, 2.9, z).applyMatrix4(g.updateMatrixWorld() || g.matrixWorld);
    brazier(w.x, 2.9, w.z);
  }
}

// trees for each biome
const TREE = {
  cypress: (g, leafs) => { const h = rand(9, 18); g.add(at(new T.Mesh(new T.ConeGeometry(rand(1.4, 2.2), h, 5), pick(leafs)), 0, h / 2 + 1)); g.add(at(box(0.5, 1.2, 0.5, M('#5b4126')), 0, 0.6)); },
  oak: (g, leafs) => { g.add(at(box(0.8, 3.4, 0.8, M('#5b4126')), 0, 1.7)); g.add(at(new T.Mesh(new T.IcosahedronGeometry(rand(3, 4.6), 0), pick(leafs)), 0, 5.4)); },
  pine: (g, leafs) => { g.add(at(box(0.6, 2, 0.6, M('#4a3420')), 0, 1)); for (let i = 0; i < 3; i++) g.add(at(new T.Mesh(new T.ConeGeometry(3.2 - i * 0.8, 4.5, 6), pick(leafs)), 0, 3.5 + i * 2.6)); },
  snowpine: (g, leafs) => { g.add(at(box(0.6, 2, 0.6, M('#4a3420')), 0, 1)); for (let i = 0; i < 3; i++) { g.add(at(new T.Mesh(new T.ConeGeometry(3.2 - i * 0.8, 4.5, 6), pick(leafs)), 0, 3.5 + i * 2.6)); g.add(at(new T.Mesh(new T.ConeGeometry(1.6 - i * 0.4, 1.6, 6), M('#f4f6f8')), 0, 5 + i * 2.6)); } },
  palm: (g, leafs) => { const h = rand(8, 13); const t = at(box(0.6, h, 0.6, M('#7a5a36')), 0, h / 2); t.rotation.z = rand(-0.15, 0.15); g.add(t); for (let i = 0; i < 6; i++) { const f = box(0.3, 0.15, 4.5, pick(leafs)); f.geometry.translate(0, 0, 2.2); f.position.y = h; f.rotation.y = i * 1.05; f.rotation.x = 0.35; g.add(f); } },
  olive: (g, leafs) => { const t = at(box(0.7, 3, 0.7, M('#6a5a48')), 0, 1.5); t.rotation.z = rand(-0.2, 0.2); g.add(t); for (let i = 0; i < 3; i++) { const c = at(new T.Mesh(new T.IcosahedronGeometry(rand(2, 2.8), 0), pick(leafs)), rand(-1.4, 1.4), 3.8 + rand(0, 1), rand(-1.4, 1.4)); c.scale.y = 0.6; g.add(c); } },
  shrub: (g, leafs) => { for (let i = 0; i < 3; i++) g.add(at(new T.Mesh(new T.IcosahedronGeometry(rand(0.8, 1.6), 0), pick(leafs)), rand(-1, 1), 0.8, rand(-1, 1))); },
};
function at(m, x, y, z = 0) { m.position.set(x, y, z); return m; }
const LEAFS = { cypress: ['#2f4a26', '#3c5a2c', '#4f6b33'], oak: ['#3f6b2a', '#4f7d33', '#5e8a3c'], pine: ['#24402c', '#2c4a32', '#1f3826'], snowpine: ['#2c4a3a', '#36564a'], palm: ['#3f7a2e', '#4f8a36', '#5e9a3c'], shrub: ['#8a8a4e', '#7a7a44', '#9a8f58'], olive: ['#7a8a62', '#6a7a56', '#8a9a70'] };

// landmarks for each culture, set back from the track
function landmark(kind) {
  const painted = buildArch(kind, VENUE, kind === 'ih_lava' ? LAVA : VC); if (painted) return painted;
  const g = new T.Group(), stone = M(VENUE.stone), c1 = M(VENUE.banners[0]), c2 = M(VENUE.banners[1]);
  if (kind === 'temple') {
    g.add(at(box(26, 2, 16, stone), 0, 1));
    for (let i = 0; i < 6; i++) for (const z of [-6, 6]) g.add(at(new T.Mesh(new T.CylinderGeometry(0.8, 0.9, 10, 6), stone), -10 + i * 4, 7, z));
    g.add(at(box(26, 1.6, 16, stone), 0, 12.8));
    const roof = at(new T.Mesh(new T.CylinderGeometry(0.1, 9.5, 5, 3, 1), c1), 0, 15.6); roof.rotation.z = Math.PI / 2; roof.scale.set(1, 2.8, 1); g.add(roof);
  } else if (kind === 'arch') {
    for (const x of [-9, 9]) g.add(at(box(5, 18, 5, stone), x, 9));
    g.add(at(box(24, 5, 5, stone), 0, 20)); g.add(at(box(14, 3, 0.4, c1), 0, 20, 2.7));
  } else if (kind === 'tower') {
    g.add(at(new T.Mesh(new T.CylinderGeometry(4, 5, 22, 7), stone), 0, 11)); g.add(at(new T.Mesh(new T.ConeGeometry(6, 8, 7), c1), 0, 26));
    g.add(at(box(0.3, 6, 0.3, M('#3b2416')), 0, 33)); g.add(at(box(0.1, 2, 3, c2), 0, 35, 1.5));
  } else if (kind === 'longhouse') {
    g.add(at(box(24, 6, 10, M('#6b4a2b')), 0, 3)); const r = at(new T.Mesh(new T.CylinderGeometry(0.1, 7.5, 6, 3, 1), M('#e8eef2')), 0, 8); r.rotation.z = Math.PI / 2; r.scale.set(1, 4.2, 1); g.add(r);
  } else if (kind === 'windmill') {
    g.add(at(new T.Mesh(new T.CylinderGeometry(3, 4.5, 14, 8), M('#d8cdb2')), 0, 7)); g.add(at(new T.Mesh(new T.ConeGeometry(4.2, 5, 8), c1), 0, 16.5));
    for (let i = 0; i < 4; i++) { const sail = box(1.6, 13, 0.3, M('#efe2c4')); sail.geometry.translate(0, 6.5, 0); sail.position.set(0, 13, 4.4); sail.rotation.z = i * Math.PI / 2 + 0.3; g.add(sail); }
  } else if (kind === 'forge') {
    g.add(at(box(16, 8, 12, stone), 0, 4)); g.add(at(box(3, 18, 3, M('#3a3a3a')), 5, 9)); brazierLater.push(g);
  } else if (kind === 'house') {
    g.add(at(box(12, 7, 9, M('#f2ece0')), 0, 3.5)); const r = at(new T.Mesh(new T.CylinderGeometry(0.1, 6.6, 4, 4, 1), M('#c2643a')), 0, 9); r.rotation.y = Math.PI / 4; r.scale.set(1.3, 1, 1); g.add(r);
  } else if (kind === 'lighthouse') {
    g.add(at(new T.Mesh(new T.CylinderGeometry(2.2, 3.4, 26, 8), M('#f2ece0')), 0, 13)); g.add(at(new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 2, 8), c1), 0, 18));
    g.add(at(new T.Mesh(new T.CylinderGeometry(2, 2, 3, 8), new T.MeshBasicMaterial({ color: '#ffe070' })), 0, 27.5)); g.add(at(new T.Mesh(new T.ConeGeometry(2.8, 3, 8), c1), 0, 30.5));
  } else if (kind === 'yurt') {
    g.add(at(new T.Mesh(new T.CylinderGeometry(6, 6, 4, 10), M('#e8dcc0')), 0, 2)); g.add(at(new T.Mesh(new T.ConeGeometry(6.6, 4, 10), c1), 0, 6));
    g.add(at(box(0.3, 9, 0.3, M('#3b2416')), 8, 4.5)); g.add(at(box(0.1, 2.4, 1.6, c2), 8, 7.6, 0.8));
  } else if (kind === 'tent') {
    const t = at(new T.Mesh(new T.ConeGeometry(7, 7, 4), c1), 0, 3.5); t.rotation.y = Math.PI / 4; g.add(t); g.add(at(box(0.3, 10, 0.3, M('#3b2416')), 0, 5));
  } else if (kind === 'obelisk') {
    g.add(at(box(6, 3, 6, stone), 0, 1.5)); const ob = at(new T.Mesh(new T.CylinderGeometry(1, 2.2, 24, 4), stone), 0, 15); ob.rotation.y = Math.PI / 4; g.add(ob);
    const tip = at(new T.Mesh(new T.ConeGeometry(1.5, 2.6, 4), M('#d8a636')), 0, 28.3); tip.rotation.y = Math.PI / 4; g.add(tip);
  } else if (kind === 'rocks') {
    for (let i = 0; i < 4; i++) { const r = at(new T.Mesh(new T.DodecahedronGeometry(rand(3, 7), 0), M(pick(BIOME.hills))), rand(-6, 6), rand(1, 3), rand(-6, 6)); r.rotation.set(rand(0, 3), rand(0, 3), 0); g.add(r); }
  } else if (kind === 'haybales') {
    for (let i = 0; i < 5; i++) { const h = at(new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 2, 8), M('#d8b860')), rand(-6, 6), 1.4, rand(-6, 6)); h.rotation.z = Math.PI / 2; g.add(h); }
  } else if (kind === 'dune') {
    const d = at(new T.Mesh(new T.SphereGeometry(rand(20, 40), 7, 4), M(pick(BIOME.hills))), 0, -4); d.scale.y = 0.28; g.add(d);
  }
  return g;
}
const brazierLater = [], statics = [];
// sit an object on the ground: the lowest point under its footprint, so it never floats
function ground(g, r) {
  const { x, z } = g.position;
  g.position.y = Math.min(heightAt(x, z), heightAt(x + r, z), heightAt(x - r, z), heightAt(x, z + r), heightAt(x, z - r)) - 0.1;
}
// small things beside the track, by biome: rocks, bushes, grass, flowers, drifts,
// and fences or dry-stone walls along some straights
const DETAIL = {
  plains: { kinds: ['tuft', 'tuft', 'rock', 'bush'], fence: 'wall', grass: '#a89a5a', bush: '#6b7a3a' },
  highland: { kinds: ['rock', 'rock', 'heather', 'tuft'], fence: 'wall', grass: '#7f8a4a', bush: '#7a4a7a' },
  frost: { kinds: ['drift', 'drift', 'rock', 'tuft'], grass: '#a8a88a', bush: '#e8eef2' },
  meadow: { kinds: ['flowers', 'flowers', 'bush', 'tuft'], fence: 'wood', grass: '#7fae4a', bush: '#4f7d33' },
  mountain: { kinds: ['boulder', 'rock', 'rock', 'tuft'], grass: '#7a7a5a', bush: '#4a5a3a' },
  coast: { kinds: ['dunegrass', 'dunegrass', 'rock', 'bush'], fence: 'wood', grass: '#a8a860', bush: '#5e8a3c' },
  steppe: { kinds: ['tuft', 'tuft', 'tuft', 'rock'], fence: 'wood', grass: '#b8a060', bush: '#8a8a4e' },
  desert: { kinds: ['rock', 'dunegrass', 'bush', 'rock'], grass: '#c8b070', bush: '#8a7a48' },
};
function detailPiece(kind, D) {
  const g = new T.Group(), rock = () => M(pick(BIOME.hills));
  if (kind === 'rock') { for (let i = 0; i < 1 + Math.floor(rand(0, 3)); i++) { const r = at(new T.Mesh(new T.DodecahedronGeometry(rand(0.5, 1.4), 0), rock()), rand(-1.5, 1.5), 0.2, rand(-1.5, 1.5)); r.rotation.set(rand(0, 3), rand(0, 3), 0); r.scale.y = 0.6; g.add(r); } }
  else if (kind === 'boulder') { const r = at(new T.Mesh(new T.DodecahedronGeometry(rand(2.2, 4.2), 0), rock()), 0, 0.8); r.rotation.set(rand(0, 3), rand(0, 3), 0); r.scale.y = 0.7; g.add(r); }
  else if (kind === 'bush' || kind === 'heather') { for (let i = 0; i < 3; i++) g.add(at(new T.Mesh(new T.IcosahedronGeometry(rand(0.6, 1.2), 0), M(D.bush)), rand(-1, 1), 0.5, rand(-1, 1))); }
  else if (kind === 'tuft' || kind === 'dunegrass') {
    const n = kind === 'tuft' ? 4 : 6, h = kind === 'tuft' ? 1 : 1.8;
    for (let i = 0; i < n; i++) { const b = at(new T.Mesh(new T.ConeGeometry(0.18, rand(h * 0.6, h * 1.2), 3), M(D.grass)), rand(-0.7, 0.7), h / 2, rand(-0.7, 0.7)); b.rotation.set(rand(-0.4, 0.4), 0, rand(-0.4, 0.4)); g.add(b); }
  } else if (kind === 'flowers') {
    for (let i = 0; i < 5; i++) {
      const x = rand(-2, 2), z = rand(-2, 2);
      g.add(at(new T.Mesh(new T.ConeGeometry(0.15, 0.9, 3), M(D.grass)), x, 0.45, z));
      g.add(at(new T.Mesh(new T.OctahedronGeometry(0.32, 0), M(pick(['#e8d040', '#d84a4a', '#f2ece0', '#8a5ad0', '#e88ab0']))), x, 0.95, z));
    }
  } else if (kind === 'drift') { const m = at(new T.Mesh(new T.SphereGeometry(rand(2, 4), 6, 3), M('#f2f4f6')), 0, -0.4); m.scale.set(1.6, 0.35, 1); g.add(m); }
  return g;
}
function buildDetail() {
  const D = DETAIL[BIOME_ID] || DETAIL.plains, n = Math.min(1500, Math.round(LEN / (MEDIUM ? 4 : 2.4)));
  for (let i = 0, tries = 0; i < n && tries < n * 3; tries++) {
    const s = Math.random() * LEN, side = Math.random() < 0.5 ? -1 : 1, d = side * (HALF + 3 + Math.pow(Math.random(), 1.4) * 30);
    if (!clear(s, d, HALF + 2.5)) continue;
    if (standRanges.some(([a, b]) => s > a - 4 && s < b + 4) && Math.abs(d) < HALF + 20) continue;
    const want = SET.props && Math.random() < 0.6 ? pick(SET.props) : pick(D.kinds);
    const g = buildProp(want, VENUE, want === 'crystal' ? LAVA : VC) || detailPiece(want, D); placeAt(g, s, d, 0); ground(g, 1); g.rotation.y = Math.random() * 6; statics.push(g); i++;
  }
  // nation banner posts every few lengths just outside the kerb, and small vignettes
  // (three or four props grouped together) so the verge reads as lived in
  for (let s = rand(8, 20); s < LEN; s += 26) for (const side of [-1, 1]) {
    const d = side * (HALF + 3.4);
    if (standRanges.some(([a, b]) => s > a - 3 && s < b + 3) || !clear(s, d, HALF + 2.2)) continue;
    const g = buildProp('vergePost', VENUE, VC); if (g) { placeAt(g, s, d, 0); ground(g, 0.6); statics.push(g); }
  }
  const pool = (SET.props && SET.props.length ? SET.props : D.kinds);
  for (let k = 0, tries = 0; k < Math.round(LEN / 48) && tries < 400; tries++) {
    const s = Math.random() * LEN, side = Math.random() < 0.5 ? -1 : 1, d0 = side * (HALF + 7 + Math.random() * 14);
    if (!clear(s, d0, HALF + 5) || (standRanges.some(([a, b]) => s > a - 8 && s < b + 8) && Math.abs(d0) < HALF + 24)) continue;
    const nPieces = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < nPieces; i++) {
      const want = pick(pool), g = buildProp(want, VENUE, want === 'crystal' ? LAVA : VC) || detailPiece(want, D);
      placeAt(g, s + rand(-4, 4), d0 + side * rand(-3, 3), 0); ground(g, 1); g.rotation.y = Math.random() * 6; statics.push(g);
    }
    k++;
  }
  if (!D.fence) return;
  // fences or walls along some of the straights, away from the stands
  const wood = M('#6b4a2b'), stone = M(new T.Color(VENUE.stone).multiplyScalar(0.8).getStyle()), stone2 = M(BIOME.hills[1]);
  PATH.segs.filter((g) => !g.k && g.len > 90).forEach((seg, n) => {
    for (const side of [-1, 1]) {
      if ((n + (side > 0 ? 1 : 0)) % 3 === 2) continue;
      const d = side * (HALF + 11);
      for (let s = seg.s0 + 12; s < seg.s0 + seg.len - 12; s += 5) {
        if (standRanges.some(([a, b]) => s > a - 6 && s < b + 6) || !clear(s, d, HALF + 9)) continue;
        const hd = buildProp(D.fence === 'wood' ? 'railZ' : 'wallZ', VENUE, VC), g = hd || new T.Group();
        if (hd) { /* HD section */ } else if (D.fence === 'wood') { g.add(at(box(0.35, 1.8, 0.35, wood), 0, 0.9, -2.5)); for (const y of [0.7, 1.4]) g.add(at(box(0.15, 0.2, 5, wood), 0, y)); }
        else { const w = at(box(1.3, rand(1, 1.3), 5.2, Math.random() < 0.5 ? stone : stone2), 0, 0.55); w.rotation.y = rand(-0.03, 0.03); g.add(w); }
        placeAt(g, s, d, 0); ground(g, 0.5); statics.push(g);
      }
    }
  });
}
// scenery never moves, so it is merged into one mesh per material (far fewer draw calls)
function mergeStatics() {
  // one mesh per material per 130-unit square of ground, so the camera culls what is behind it
  const byMat = new Map(), CELL = 130;
  for (const g of statics) {
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'color' && o.material.vertexColors) && !(k === 'uv' && o.material.map)) geo.deleteAttribute(k);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.applyMatrix4(o.matrixWorld);
      geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(_v);
      const key = Math.floor(c.x / CELL) + ',' + Math.floor(c.z / CELL);
      if (!byMat.has(o.material)) byMat.set(o.material, new Map());
      const cells = byMat.get(o.material); if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(geo);
    });
    scene.remove(g);
  }
  for (const [mat, cells] of byMat) for (const list of cells.values()) { const merged = mergeGeometries(list); if (merged) { merged.computeBoundingSphere(); const mm = new T.Mesh(merged, mat); mm.userData.scenery = true; mm.castShadow = mm.receiveShadow = true; scene.add(mm); } list.forEach((x) => x.dispose()); }
  statics.length = 0;
}
const CULTURE = {
  plains: ['temple', 'arch'], highland: ['tower', 'rocks'], frost: ['longhouse', 'rocks'], meadow: ['windmill', 'haybales'],
  mountain: ['forge', 'rocks'], coast: ['house', 'lighthouse'], steppe: ['yurt', 'yurt', 'rocks'], desert: ['obelisk', 'tent', 'dune'],
};

// Urban courses: a street of the host's buildings lines the track behind the walls,
// fronts turned to the racing, with gaps where the stands are.
function buildStreet() {
  if (!SET.street) return;
  for (const side of [-1, 1]) {
    let s = rand(0, 20), n = 0;
    while (s < LEN) {
      const kind = SET.street[n % SET.street.length], foot = FOOT[kind] || 7, d = side * (HALF + 16 + foot * 0.7 + rand(0, 6));
      s += foot;
      if (standRanges.some(([a, b]) => s > a - foot && s < b + foot) || !clear(s, d, HALF + 6 + foot * 0.6)) { s += 6; continue; }
      const g = buildArch(kind, VENUE, kind === 'ih_lava' ? LAVA : VC, Math.random);
      if (g) { const p = tp(s); placeAt(g, s, d, 0); g.rotation.y = Math.atan2(-side * p.nx, -side * p.nz); ground(g, foot * 0.5); statics.push(g); if (kind === 'ih_lava') glow(g.position.x, g.position.y + 2, g.position.z, 34, '#ff6a20', 1.6); }
      s += foot + rand(2, 8); n++;
    }
  }
}
// Rural courses (Mack 2026-12-02): planted fields beside the track, and every so often a
// farmstead (house, barn, hay and a paddock) set back from it.
function farmPiece(kind, s, d, side, extra) {
  const g = buildArch(kind, extra ? { ...VENUE, ...extra } : VENUE, VC, Math.random); if (!g) return null;
  const p = tp(s); placeAt(g, s, d, 0); g.rotation.y = Math.atan2(-side * p.nx, -side * p.nz); ground(g, (FOOT[kind] || 7) * 0.5); statics.push(g); return g;
}
function buildFarms() {
  const F = SET.farm || (PRACTICE ? PRACTICE_FARM : null); if (!F || ARENA || JOUST) return;
  for (const side of [-1, 1]) {
    if (PRACTICE && side !== (PATH.outside || -1)) continue; // the practice infield holds the paddock and props only
    let s = rand(0, 40), n = 0;
    while (s < LEN) {
      const stead = n % 3 === 1, foot = stead ? 26 : 24, d = side * (HALF + (stead ? 46 : 28) + rand(0, 14));
      s += foot;
      if (standRanges.some(([a, b]) => s > a - foot && s < b + foot) || !clear(s, d, HALF + foot * 0.8)) { s += 10; continue; }
      if (stead) {
        farmPiece(F.home, s - 12, d, side); farmPiece(F.barn || 'barn', s + 12, d + side * 4, side);
        farmPiece('paddock', s, side * (Math.abs(d) - 16), side);
        for (let k = 0; k < 3; k++) { const h = buildProp('hay', VENUE, VC); if (h) { placeAt(h, s + rand(-18, 18), d + side * rand(10, 18), 0); ground(h, 1); h.rotation.y = rand(0, 6); statics.push(h); } }
      } else farmPiece('field', s, d, side, { crop: pick(F.crops) });
      s += foot + rand(4, 16); n++;
    }
  }
}
// The settings that need more than buildings: the docks and the sea coast get piers and
// ships on the water; the deep hall gets a rock roof, hanging stone and lava channels.
function buildSpecial() {
  const b = PATH.bounds, cx = (b.minX + b.maxX) / 2;
  if (SET.seaNear) {
    const shore = b.maxZ + SEA_OFF - 10, dock = (SET.marks || []).includes('sd_pier');
    for (let x = b.minX - 100, i = 0; x < b.maxX + 100; x += dock ? 70 : 160, i++) {
      if (dock) { const p = buildArch('sd_pier', VENUE, VC); p.position.set(x, 0, shore + 20); scene.add(p); statics.push(p); }
      if (dock || i % 2 === 0) { const sh = buildArch('sd_ship', VENUE, VC); sh.position.set(x + (dock ? 12 : 0), -0.6, shore + (dock ? 22 : rand(80, 260))); sh.rotation.y = dock ? 0 : rand(0, 6); scene.add(sh); statics.push(sh); }
    }
  }
  if (SET.cavern) {
    const rad = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 300, cz = (b.minZ + b.maxZ) / 2;
    const rock = M('#2a2422'), rock2 = M('#352e2a');
    // walls of the hall, and stone hanging from the roof
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, m = new T.Mesh(new T.CylinderGeometry(rand(60, 120), rand(90, 160), 700, 6), i % 2 ? rock : rock2); m.position.set(cx + Math.cos(a) * (rad + 200), 300, cz + Math.sin(a) * (rad + 200)); scene.add(m); }
    const roof = new T.Mesh(new T.PlaneGeometry(rad * 4, rad * 4), M('#1a1412')); roof.rotation.x = Math.PI / 2; roof.position.set(cx, 240, cz); scene.add(roof);
    for (let i = 0; i < 90; i++) { const h = rand(30, 110), m = new T.Mesh(new T.ConeGeometry(rand(6, 22), h, 6), i % 2 ? rock : rock2); m.rotation.x = Math.PI; m.position.set(cx + rand(-rad, rad), 240 - h / 2, cz + rand(-rad, rad)); scene.add(m); }
    // lava channels running beside the long stretches
    for (const g of PATH.segs.filter((x) => !x.k && x.len > 120)) for (const side of [-1, 1]) {
      if (Math.random() < 0.35) continue;
      const d = side * (HALF + 26);
      ribbon({ s0: g.s0 + 20, s1: g.s0 + g.len - 20, step: 6, dA: d - 4, dB: d + 4, yA: 0.2, mat: LAVA, color: (i) => (i % 3 ? '#ff6a1a' : '#ffb030') });
      for (let s = g.s0 + 30; s < g.s0 + g.len - 20; s += 22) { const p = tp(s); glow(p.x + p.nx * d, 1.5, p.z + p.nz * d, 16, '#ff6a20', (s - g.s0) % 44 < 22 ? 1.3 : 0); }
      ribbon({ s0: g.s0 + 20, s1: g.s0 + g.len - 20, step: 6, dA: d - 5.2, dB: d - 4, yA: 0.8, yB: 0.1, color: () => '#2a2220' });
      ribbon({ s0: g.s0 + 20, s1: g.s0 + g.len - 20, step: 6, dA: d + 4, dB: d + 5.2, yA: 0.1, yB: 0.8, color: () => '#2a2220' });
    }
    // braziers along the walls so the hall reads in the dark
    if (!ARENA) for (let s = 10; s < LEN; s += 60) for (const side of [-1, 1]) { const p = tp(s), d = side * (HALF + 4); if (clear(s, d, HALF + 2)) { const bx = p.x + p.nx * d, bz = p.z + p.nz * d; brazier(bx, 2.6 + Math.max(0, heightAt(bx, bz)), bz); } }
  }
}

function buildScenery() {
  const kind = SET.trees === undefined ? BIOME.trees : SET.trees, leafs = (LEAFS[kind] || LEAFS.cypress).map((c) => M(c));
  const count = kind ? Math.min(900, Math.round(LEN / 3.5 * (SET.treeK ?? 1))) : 0;
  for (let i = 0, tries = 0; i < count && tries < count * 4; tries++) {
    const s = Math.random() * LEN, side = Math.random() < 0.5 ? -1 : 1, d = side * (HALF + 16 + Math.pow(Math.random(), 1.6) * 300);
    if (!clear(s, d, HALF + 12)) continue;
    const g = makeTreeHD(kind, LEAFS[kind] || LEAFS.cypress) || (() => { const o = new T.Group(); (TREE[kind] || TREE.cypress)(o, leafs); return o; })(); placeAt(g, s, d, 0); ground(g, 2); g.rotation.y = Math.random() * 6; statics.push(g); i++;
  }
  // landmarks of the host culture
  const kinds = SET.marks || CULTURE[BIOME_ID] || CULTURE.plains;
  buildStreet(); buildFarms(); buildSpecial();
  const nMarks = Math.max(3, Math.round(LEN / 450));
  for (let i = 0, tries = 0; i < nMarks && tries < 60; tries++) {
    const s = (i + 0.5) / nMarks * LEN + rand(-40, 40), side = PATH.closed ? PATH.outside : (Math.random() < 0.5 ? -1 : 1);
    const d = side * (HALF + rand(40, 70));
    if (!clear(s, d, HALF + 30)) continue;
    const k = kinds[i % kinds.length]; if (k === 'sd_ship' || k === 'sd_pier') { i++; continue; }
    const g = landmark(k); placeAt(g, s, d, 0, true); g.rotation.y += side > 0 ? Math.PI : 0; ground(g, 12); statics.push(g); i++;
  }
  buildDetail();
  if ((TOD === 'night' || TOD === 'dusk') && !SET.cavern) for (let s = 20; s < LEN; s += 70) for (const side of [-1, 1]) {
    const d = side * (HALF + 3.2); if (!clear(s, d, HALF + 1.5) || standRanges.some(([a, b]) => s > a && s < b)) continue;
    const p = tp(s), x = p.x + p.nx * d, z = p.z + p.nz * d, pole = box(0.25, 4, 0.25, M('#3b2416')); pole.position.set(x, 2, z); scene.add(pole);
    const fl = new T.Mesh(new T.ConeGeometry(0.35, 1.1, 5), new T.MeshBasicMaterial({ color: '#ffb040' })); fl.position.set(x, 4.5, z); scene.add(fl); flames.push(fl);
    glow(x, 4.6, z, 5, '#ffa040', 0.8);
  }
  for (const g of brazierLater) { g.updateMatrixWorld(); const w = new T.Vector3(5, 18.5, 0).applyMatrix4(g.matrixWorld); brazier(w.x, w.y, w.z); }
  // banner poles in the host's colours around the bends
  for (let s = 8; s < LEN; s += 26) {
    if (!tp(s).k) continue;
    const side = tp(s).k > 0 ? -1 : 1; // outside of the bend
    const g = new T.Group();
    g.add(at(box(0.3, 9, 0.3, M('#3b2416')), 0, 4.5));
    g.add(at(box(0.1, 3.2, 1.8, M(pick(VENUE.banners))), 0, 7.2, 1));
    placeAt(g, s, side * (HALF + 2.4), 0); statics.push(g);
  }
  buildHorizon();
  mergeStatics();
}

function buildHorizon() {
  // distant hills or mountains
  const b = PATH.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, rad = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
  for (let i = 0; i < 34; i++) {
    if (SET.cavern) break;
    const a = (i / 34) * Math.PI * 2 + rand(-0.05, 0.05), dist = rad + rand(1100, 1600);
    if (BIOME.sea && Math.sin(a) > 0.3) continue; // open water on the sea side
    const low = BIOME.dunes || BIOME_ID === 'meadow' || BIOME_ID === 'steppe';
    const h = low ? rand(60, 160) : rand(140, 380), r = low ? rand(260, 460) : rand(180, 360);
    const m = new T.Mesh(new T.ConeGeometry(r, h, Math.floor(rand(5, 8))), M(pick(BIOME.hills)));
    m.position.set(cx + Math.cos(a) * dist, h / 2 - 10, cz + Math.sin(a) * dist); m.rotation.y = Math.random() * 6; scene.add(m);
    if (BIOME.snow && h > 240) {
      const cap = new T.Mesh(new T.ConeGeometry(r * 0.28, h * 0.28, m.geometry.parameters.radialSegments), M('#f2efe8'));
      cap.position.set(m.position.x, h - 10 - h * 0.14 + 0.5, m.position.z); cap.rotation.y = m.rotation.y; scene.add(cap);
    }
  }
  // clouds
  const clouds = SET.cavern ? 0 : BIOME_ID === 'desert' ? 8 : BIOME_ID === 'frost' || BIOME_ID === 'highland' ? 34 : 22;
  for (let i = 0; i < clouds; i++) {
    const g = new T.Group(); const a = Math.random() * 6.28, dist = rand(700, 1600);
    for (let j = 0; j < 4; j++) {
      const c = new T.Mesh(new T.IcosahedronGeometry(rand(18, 34), 0), LM({ color: '#ffffff', flatShading: true, fog: false, emissive: '#bbbbbb' }));
      c.position.set(j * 26 + rand(-6, 6), rand(-4, 6), rand(-8, 8)); c.scale.y = 0.55; g.add(c);
    }
    g.position.set(cx + Math.cos(a) * dist, rand(260, 420), cz + Math.sin(a) * dist); g.rotation.y = Math.random() * 6; scene.add(g);
  }
}

// ---------------------------------------------------------------- models
function makeFigure(tunic, trim, skinM, legM) {
  const g = new T.Group();
  const legs = box(0.46, 0.8, 0.3, legM); legs.position.y = 0.4; g.add(legs);
  const torso = box(0.56, 0.72, 0.36, tunic); torso.position.y = 1.16; g.add(torso);
  const belt = box(0.6, 0.12, 0.4, trim); belt.position.y = 0.84; g.add(belt);
  const head = new T.Mesh(new T.IcosahedronGeometry(0.22, 0), skinM); head.position.y = 1.72; g.add(head);
  const helm = new T.Mesh(new T.CylinderGeometry(0.2, 0.26, 0.24, 6), M('#8b8f96')); helm.position.y = 1.84; g.add(helm);
  const crest = box(0.08, 0.3, 0.5, trim); crest.position.set(0, 2.05, -0.05); g.add(crest);
  for (const sx of [-1, 1]) {
    const arm = box(0.16, 0.16, 0.62, tunic); arm.position.set(sx * 0.32, 1.28, 0.26); arm.rotation.x = 0.35; g.add(arm);
  }
  return g;
}

// Species are drawn in code from a shared quadruped with per-species parts.
const SPECIES = {
  B01: { label: 'Horses', shape: 'horse', size: 1, coats: ['#5a341b', '#2a1d14', '#8a5a32', '#cfc2a6', '#6e6e6e'] },
  B02: { label: 'Storm Elk', shape: 'elk', size: 1.12, coats: ['#7a6248', '#5e4a36', '#8d7457'] },
  B03: { label: 'Crown Boar', shape: 'boar', size: 1.05, coats: ['#4a3a2e', '#5e4632', '#3a2e26'] },
  B04: { label: 'Meadowstriders', shape: 'strider', size: 1.05, coats: ['#b08a52', '#c9a46a', '#9a7448'] },
  B05: { label: 'Racing Rams', shape: 'ram', size: 0.95, coats: ['#e2d7bf', '#cfc3a6', '#6b5a48'] },
  B06: { label: 'Grun’Jho', shape: 'grunjho', size: 1.2, coats: ['#6f6a5c', '#5a5e52', '#7d705c'] },
  B07: { label: 'Dire Wolves', shape: 'wolf', size: 1, coats: ['#5f5a55', '#3b3632', '#8a8178', '#cfc8bc'] },
  B08: { label: 'Wingless Drakes', shape: 'drake', size: 1.08, coats: ['#3f6a3a', '#6a3a2e', '#3a4f6a'] },
  B09: { label: 'Sunhorns', shape: 'sunhorn', size: 1, coats: ['#efe3c2', '#e8c87a', '#f4efe4'] },
};
function makeBeast(speciesId, coat, colP, colS) {
  const sp = SPECIES[speciesId] || SPECIES.B01, kind = sp.shape;
  const g = new T.Group();
  const coatM = M(coat), dark = M('#1a1410'), blanketM = M(colP), trimM = M(colS), horn = M('#e0d0a8');
  const big = sp.size;
  const low = kind === 'boar' || kind === 'wolf' || kind === 'drake' ? 0.72 : kind === 'ram' ? 0.82 : kind === 'strider' ? 1.18 : 1;
  const body = new T.Group(); g.add(body);
  const bw = kind === 'boar' || kind === 'grunjho' ? 0.92 : kind === 'strider' || kind === 'wolf' ? 0.58 : 0.72;
  const torso = box(bw * big, 0.78 * big * (kind === 'boar' ? 1.15 : 1), 1.95 * big, coatM); body.add(torso);
  const blanket = box(bw * big + 0.06, 0.36, 1.0, blanketM); blanket.position.set(0, 0.32 * big, -0.05); body.add(blanket);
  const btrim = box(bw * big + 0.08, 0.1, 1.04, trimM); btrim.position.set(0, 0.1 * big, -0.05); body.add(btrim);
  const neckLow = kind === 'boar' || kind === 'wolf' || kind === 'drake';
  const neck = box(0.4, neckLow ? 0.5 : 0.95, 0.46, coatM);
  neck.position.set(0, neckLow ? 0.25 : 0.55, 0.95 * big); neck.rotation.x = neckLow ? 1.1 : 0.62; body.add(neck);
  const head = new T.Group(); head.position.set(0, neckLow ? 0.35 : 0.98, (neckLow ? 1.25 : 1.35) * big); body.add(head);
  const skull = box(kind === 'boar' ? 0.5 : 0.36, kind === 'boar' ? 0.5 : 0.42, kind === 'wolf' || kind === 'drake' ? 0.95 : 0.82, coatM);
  skull.position.set(0, 0, 0.2); skull.rotation.x = neckLow ? 0.1 : 0.45; head.add(skull);
  const add = (m, x, y, z, rx = 0, ry = 0, rz = 0, parent = head) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  for (const sx of [-1, 1]) {
    if (kind === 'elk') {
      add(box(0.08, 0.9, 0.08, horn), sx * 0.22, 0.55, -0.1, 0, 0, -sx * 0.6);
      add(box(0.07, 0.6, 0.07, horn), sx * 0.55, 0.85, 0, 0.4, 0, -sx * 0.1);
      add(box(0.07, 0.5, 0.07, horn), sx * 0.42, 0.95, -0.25, -0.5);
    } else if (kind === 'boar') {
      add(new T.Mesh(new T.ConeGeometry(0.06, 0.4, 4), horn), sx * 0.2, -0.1, 0.6, -1.1);
      add(new T.Mesh(new T.ConeGeometry(0.1, 0.25, 4), coatM), sx * 0.16, 0.3, -0.05);
    } else if (kind === 'ram') {
      add(new T.Mesh(new T.TorusGeometry(0.2, 0.08, 4, 7, Math.PI * 1.5), horn), sx * 0.24, 0.18, 0.05, 0, Math.PI / 2, 0);
    } else if (kind === 'grunjho') {
      add(box(0.1, 0.45, 0.1, horn), sx * 0.22, 0.3, 0.1, 0.3, 0, -sx * 0.5);
    } else if (kind === 'wolf') {
      add(new T.Mesh(new T.ConeGeometry(0.1, 0.3, 4), coatM), sx * 0.14, 0.32, -0.05);
    } else if (kind === 'drake') {
      add(new T.Mesh(new T.ConeGeometry(0.07, 0.35, 4), horn), sx * 0.14, 0.25, -0.2, -0.9);
    } else {
      add(new T.Mesh(new T.ConeGeometry(0.07, 0.22, 4), coatM), sx * 0.12, 0.3, -0.05);
    }
  }
  if (kind === 'grunjho') add(new T.Mesh(new T.ConeGeometry(0.12, 0.6, 5), horn), 0, 0.15, 0.6, 1.0);
  if (kind === 'sunhorn') add(new T.Mesh(new T.ConeGeometry(0.07, 0.75, 5), M('#f0c040')), 0, 0.38, 0.35, 0.7);
  if (kind === 'elk') add(box(0.2, 0.3, 0.3, M('#4b3a2a')), 0, -0.6, 0.85, 0, 0, 0, body);
  if (kind === 'horse' || kind === 'sunhorn' || kind === 'strider') {
    add(box(0.12, 0.9, 0.22, kind === 'sunhorn' ? M('#f4d88a') : dark), 0, 0.75, 0.78, 0.62, 0, 0, body);
    add(box(0.14, 0.8, 0.14, kind === 'sunhorn' ? M('#f4d88a') : dark), 0, -0.05, -1.1, -0.5, 0, 0, body);
  } else if (kind === 'wolf') {
    add(box(0.18, 0.18, 0.9, coatM), 0, 0.15, -1.3, 0.5, 0, 0, body);
  } else if (kind === 'drake') {
    add(box(0.22, 0.22, 1.6, coatM), 0, -0.1, -1.6, 0.25, 0, 0, body);
    for (let i = 0; i < 5; i++) add(new T.Mesh(new T.ConeGeometry(0.1, 0.3, 4), M(colS)), 0, 0.5, 0.7 - i * 0.4, 0, 0, 0, body);
  } else if (kind === 'boar') {
    for (let i = 0; i < 4; i++) add(box(0.06, 0.25, 0.12, dark), 0, 0.5 * big, 0.8 - i * 0.25, 0, 0, 0, body);
  }
  const plume = new T.Mesh(new T.ConeGeometry(0.1, 0.5, 4), trimM); plume.position.set(0, 0.42, -0.05); head.add(plume);
  const legs = [];
  const legLen = 1.22 * big * low;
  const legW = kind === 'boar' || kind === 'grunjho' ? 0.24 : kind === 'strider' ? 0.13 : 0.17;
  for (const [lx, lz] of [[-0.22, 0.72], [0.22, 0.72], [-0.22, -0.72], [0.22, -0.72]]) {
    const pivot = new T.Group(); pivot.position.set(lx * big * (bw / 0.72), -0.25, lz * big);
    const leg = box(legW, legLen, legW + 0.03, coatM); leg.position.y = -legLen / 2; pivot.add(leg);
    const hoof = box(legW + 0.03, 0.16, legW + 0.07, kind === 'wolf' || kind === 'drake' ? coatM : dark); hoof.position.y = -legLen; pivot.add(hoof);
    body.add(pivot); legs.push(pivot);
  }
  body.position.y = legLen + 0.15;
  return { group: g, body, legs, head, baseY: body.position.y };
}

const MODELS = makeModels(M);
const VC = LM({ vertexColors: true }), LAVA = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
function makeTurnout(colors, speciesId, o = {}) {
  const P = colors.p, S = colors.s;
  const root = new T.Group();
  const lean = new T.Group(); root.add(lean);
  const wood = M('#6b4526'), metal = M('#9da1a8');
  // chariot and driver
  const wheels = (hasChariotHD(o.chariot || 'basic') ? makeChariotHD(o.chariot || 'basic', P, S, lean, VC, LM) : makeChariot(o.chariot || 'basic', P, S, lean, VC));
  const dv = (hasHDDriver(o.ancestry, o.sex) ? makeDriverHD : makeDriver)({ ancestry: o.ancestry || 'A01', sex: o.sex || 'male', P, S, emblem: o.emblem }, VC, LM), driver = dv.group, cape = dv.cape, rig = dv.rig;
  driver.position.set(0, 0.86 + dv.step, -0.1); lean.add(driver);
  const driverBase = driver.position.clone();
  // handedness (Mack 2026-11-30): the weapon in the primary hand, reins and whip in the other
  const ps = o.hand === 'left' ? 1 : -1, os = -ps;
  if (dv.step > 0.05) { const st = new T.Mesh(new T.BoxGeometry(0.9, dv.step, 0.8), M('#5a3a24')); st.position.set(0, 0.86 + dv.step / 2, -0.1); st.castShadow = true; lean.add(st); }
  // weapon in the driver's hand, held upright until it is swung (Combat races only):
  // the flail-mace by default, or a lance, sword or javelin
  const wk = JOUST ? 'lance' : (o.weapon || 'mace');
  const weapon = new T.Group(); weapon.position.set(ps * 0.3, Math.max(0.9, driver.userData.height * 0.62), 0.25); driver.add(weapon);
  weapon.rotation.z = -0.25; weapon.visible = COMBAT() || JOUST;
  if (wk === 'lance') {
    // a lance with a hand guard and a pennant in the stable's colours (the Combat lance is shorter)
    const LL = JOUST ? LANCE_LEN : COMBAT_LANCE_LEN;
    const shaft = new T.Mesh(new T.CylinderGeometry(0.07, 0.13, LL, 6), M('#c8b48a')); shaft.geometry.translate(0, LL / 2 - 0.8, 0); weapon.add(shaft);
    const guard = new T.Mesh(new T.ConeGeometry(0.42, 1.0, 8), M(S)); guard.position.y = 0.4; weapon.add(guard);
    const tip = new T.Mesh(new T.ConeGeometry(0.12, 0.7, 5), M('#9da1a8')); tip.position.y = LL - 0.45; weapon.add(tip);
    const pennant = new T.Mesh(new T.BoxGeometry(0.04, 1.1, 0.8), M(P)); pennant.position.set(0, LL - 2.2, 0.4); weapon.add(pennant);
  } else if (wk === 'sword') {
    const hilt = box(0.11, 0.5, 0.11, M('#7a4a2a')); hilt.geometry.translate(0, 0.25, 0); weapon.add(hilt);
    const cross = box(0.66, 0.12, 0.14, M('#e0b84a')); cross.position.y = 0.52; weapon.add(cross);
    const blade = box(0.2, 1.5, 0.07, M('#e4e8ee')); blade.geometry.translate(0, 0.75, 0); blade.position.y = 0.55; weapon.add(blade);
  } else if (wk === 'javelin') {
    const sh = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 2.3, 6), M('#d8c090')); sh.geometry.translate(0, 0.9, 0); weapon.add(sh);
    const jt = new T.Mesh(new T.ConeGeometry(0.14, 0.5, 6), M('#d0d6de')); jt.position.y = 2.27; weapon.add(jt);
  } else if (wk === 'crossbow') {
    // built along +y (the way it shoots): a stock, the bow (prod) across the front, the string and a bolt
    const stock = box(0.12, 1.15, 0.15, M('#9a6a3a')); stock.geometry.translate(0, 0.38, 0); weapon.add(stock);
    const butt = box(0.15, 0.34, 0.22, M('#7a5030')); butt.position.set(0, -0.12, -0.04); weapon.add(butt);
    for (const sx of [-1, 1]) {
      const limb = box(0.62, 0.08, 0.09, M('#b8bec6')); limb.geometry.translate(sx * 0.3, 0, 0); limb.position.set(0, 0.86, 0.02); limb.rotation.z = -sx * 0.22; weapon.add(limb);
      const str = box(0.62, 0.015, 0.015, M('#e8e0c8')); str.geometry.translate(sx * 0.31, 0, 0); str.position.set(0, 0.62, 0.03); str.rotation.z = sx * 0.38; weapon.add(str);
    }
    const stirrup = new T.Mesh(new T.TorusGeometry(0.11, 0.025, 4, 8), M('#9da1a8')); stirrup.position.y = 1.02; weapon.add(stirrup);
    const bolt = new T.Group(); weapon.add(bolt); weapon.userData.bolt = bolt;
    weapon.scale.setScalar(0.86);
    const shaft = box(0.03, 0.62, 0.03, M('#c8b48a')); shaft.geometry.translate(0, 0.31, 0); shaft.position.set(0, 0.6, 0.09); bolt.add(shaft);
    const head = new T.Mesh(new T.ConeGeometry(0.045, 0.14, 4), M('#9da1a8')); head.position.set(0, 1.28, 0.09); bolt.add(head);
  } else {
    const haft = box(0.13, 1.7, 0.13, M('#8a5a32')); haft.geometry.translate(0, 0.85, 0); weapon.add(haft);
    const spikes = new T.Mesh(new T.IcosahedronGeometry(0.32, 0), M('#c4cad2')); spikes.position.y = 1.85; weapon.add(spikes);
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) { const sp = new T.Mesh(new T.ConeGeometry(0.08, 0.26, 4), M('#e4e8ee')); sp.position.set(x * 0.34, 1.85 + y * 0.34, z * 0.34); sp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, y, z)); weapon.add(sp); }
  }
  // Mack 2026-12-03: the weapons are a little smaller and have the same black ink edge as the
  // models (the screen-space outline misses thin parts, so each part gets a slightly larger
  // black back-face shell).
  if (wk !== 'lance' && wk !== 'crossbow') weapon.scale.setScalar(0.82);
  addInk(weapon, wk === 'lance' ? 0.03 : 0.035);
  // glow on the ground while an ability is active
  const aura = new T.Mesh(new T.RingGeometry(2.1, 2.9, 28), new T.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
  aura.rotation.x = -Math.PI / 2; aura.position.set(0, 0.12, 2.5); aura.scale.set(1, 1.9, 1); aura.visible = false; root.add(aura);
  // beasts
  const beasts = [];
  const coat = o.coat ?? Math.floor(Math.random() * 3);
  for (const sx of [-1, 1]) {
    const b = makeBeastHD(SPECIES[speciesId] ? speciesId : 'B01', coat, P, S, VC, LM);
    b.anim = makeBeastAnim(sx > 0 ? 1 : 0); b.sx = sx;
    b.group.position.set(sx * 0.82, 0, 4.85); root.add(b.group); beasts.push(b);
  }
  // reins
  // two reins to each beast, from the driver's hands to the bit rings on its bridle
  // (both pairs are gathered in the off hand)
  const hands = [rig.arms[os].hand, rig.arms[os].hand];
  // the whip in the off hand: a stock and a lash that cracks out over the beasts' backs
  const whip = new T.Mesh(new T.CylinderGeometry(0.025, 0.04, 0.7, 5), M('#3a2416')); whip.geometry.translate(0, 0.3, 0); driver.add(whip);
  const lashG = new T.BufferGeometry(); lashG.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(10 * 3), 3));
  const lash = new T.Line(lashG, new T.LineBasicMaterial({ color: '#1e140c' })); lash.frustumCulled = false; driver.add(lash);
  // props for the consumables, held in the primary hand: a flask and a mallet
  const flask = new T.Group(), flaskM = M('#c0241e');
  flask.add(new T.Mesh(new T.IcosahedronGeometry(0.11, 0), flaskM)); const neckM = new T.Mesh(new T.CylinderGeometry(0.035, 0.045, 0.12, 5), M('#d8d0b8')); neckM.position.y = 0.13; flask.add(neckM);
  flask.visible = false; rig.arms[ps].hand.add(flask);
  const hammer = new T.Group(); const hh = box(0.05, 0.55, 0.05, M('#6b4526')); hh.position.y = 0.18; hammer.add(hh); const hd = box(0.24, 0.12, 0.12, M('#7a7e86')); hd.position.y = 0.44; hammer.add(hd);
  hammer.visible = false; rig.arms[ps].hand.add(hammer);
  const reinG = new T.BufferGeometry(); reinG.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(24), 3));
  const reins = new T.LineSegments(reinG, new T.LineBasicMaterial({ color: '#2a1a10' })); root.add(reins);
  // blob shadow
  const sh = new T.Mesh(new T.CircleGeometry(1, 12), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.32, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.scale.set(1.9, 4.2, 1); sh.position.set(0, 0.07, 2.4); root.add(sh); blobs.push(sh); sh.material.opacity = LOOKS[settings.look].blob;
  root.traverse((o) => { if (o.isMesh && o !== sh && o !== aura) o.castShadow = true; });
  return { root, lean, wheels, beasts, driver, cape, reins, weapon, aura, hands, rig, whip, lash, flask, flaskM, hammer, driverBase, ps };
}

// ---------------------------------------------------------------- particles
const PCOUNT = 700;
const parts = new T.InstancedMesh(new T.TetrahedronGeometry(0.32, 0), LM({ flatShading: true }), PCOUNT);
parts.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(parts);
const pData = Array.from({ length: PCOUNT }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, rot: 0 }));
let pNext = 0;
function emit(x, y, z, vx, vy, vz, color, life, size) {
  const idx = pNext, p = pData[idx]; pNext = (pNext + 1) % PCOUNT;
  const fl = SY(x, z); Object.assign(p, { x, y: y + fl, z, vx, vy, vz, life, max: life, s: size, rot: Math.random() * 6, fl });
  parts.setColorAt(idx, tmpC.set(color));
  parts.instanceColor.needsUpdate = true;
}
emit(0, -99, 0, 0, 0, 0, '#c9a36b', 0.01, 0.01);
// glowing particles (sparks, ability motes) and wind streaks; these can stretch along their path
function makePool(n, geo, mat, grav) {
  const mesh = new T.InstancedMesh(geo, mat, n); mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; scene.add(mesh);
  const P = { mesh, grav, next: 0, data: Array.from({ length: n }, () => ({ life: 0 })) };
  for (let i = 0; i < n; i++) { mesh.setColorAt(i, tmpC.set('#ffffff')); mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); }
  return P;
}
const GLOW = makePool(700, new T.OctahedronGeometry(0.22, 0), new T.MeshBasicMaterial({ toneMapped: false }), 9);
const STREAK = makePool(90, new T.BoxGeometry(0.05, 0.05, 1), new T.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }), 0);
function poolEmit(P, x, y, z, vx, vy, vz, color, life, size, stretch = 0) {
  const i = P.next; P.next = (i + 1) % P.data.length;
  const fl = SY(x, z); Object.assign(P.data[i], { x, y: y + fl, z, vx, vy, vz, life, max: life, s: size, stretch, fl });
  P.mesh.setColorAt(i, tmpC.set(color)); P.mesh.instanceColor.needsUpdate = true;
}
const _zAx = new T.Vector3(0, 0, 1), _vel = new T.Vector3();
function poolUpdate(P, dt) {
  P.data.forEach((p, i) => {
    if (p.life > 0) {
      p.life -= dt; p.vy -= P.grav * dt; p.x += p.vx * dt; p.y = Math.max(0.05 + (p.fl || 0), p.y + p.vy * dt); p.z += p.vz * dt;
      const k = Math.max(0, p.life / p.max) * p.s;
      if (p.stretch) { _vel.set(p.vx, p.vy, p.vz); const sp = _vel.length() || 1; _q.setFromUnitVectors(_zAx, _vel.multiplyScalar(1 / sp)); _sc.set(k, k, p.stretch); }
      else { _q.identity(); _sc.set(k, k, k); }
      _m.compose(_v.set(p.x, p.y, p.z), _q, _sc);
    } else _m.makeScale(0, 0, 0);
    P.mesh.setMatrixAt(i, _m);
  });
  _sc.set(1, 1, 1);
  P.mesh.instanceMatrix.needsUpdate = true;
}
const BLOOD = ['#8a0d0d', '#b01515', '#6a0808', '#c82020'], SPARK = ['#fff2a0', '#ffd040', '#ff9a20', '#ffffff'];
const nearCam = (r, d = 140) => r.wx !== undefined && Math.hypot(r.wx - camera.position.x, r.wz - camera.position.z) < d;
// damage shows on the turnout itself: blood from the driver or a beast, sparks from the chariot
function fxHurt(r, part, amount, side) {
  if (!nearCam(r)) return;
  // Mack 2026-11-29: bigger, more plentiful blood and sparks
  const n = Math.round(clamp(amount * 3.4, 8, 48)), lx = r.dz, lz = -r.dx, cx = r.dx * r.v * 0.75, cz = r.dz * r.v * 0.75;
  let x = r.wx, z = r.wz, y = 1.1;
  if (part === 'beasts') { const o = side === undefined ? rand(-0.8, 0.8) : side * 0.82; x += r.dx * 4.6 + lx * o; z += r.dz * 4.6 + lz * o; y = 1.4; }
  else if (part === 'driver') y = 2.2;
  for (let i = 0; i < n; i++) {
    if (part === 'chariot') poolEmit(GLOW, x + rand(-0.9, 0.9), y + rand(-0.4, 0.4), z + rand(-0.9, 0.9), cx + rand(-11, 11), rand(3, 11), cz + rand(-11, 11), pick(SPARK), rand(0.25, 0.6), rand(0.8, 1.5), 1.1);
    else emit(x + rand(-0.4, 0.4), y + rand(-0.2, 0.4), z + rand(-0.4, 0.4), cx + rand(-5, 5), rand(3, 8.5), cz + rand(-5, 5), pick(BLOOD), rand(0.6, 1.1), rand(0.7, 1.2));
  }
  if (part !== 'chariot') for (let i = 0; i < Math.min(4, 1 + Math.floor(amount / 6)); i++) splat(x + rand(-1.4, 1.4) + cx * 0.15, z + rand(-1.4, 1.4) + cz * 0.15, rand(0.6, 1.4) * clamp(amount / 8, 0.7, 1.8));
}
// driving effects: wind streaks in the slipstream, dirt thrown wide in a slide, sparks off the wall,
// and the glow of an active ability
// Skid look and sound scale with the size of the corner (Mack 2026-12-05, item 47): a chicane none, a U-turn full.
// Grip and sliding in the physics are unchanged; only what you see, hear and feel follows the corner.
const skidSev = (ta) => { const x = clamp((ta - 0.5) / 1.8, 0, 1); return x * x * (3 - 2 * x); };
function fxDriving(dt) {
  for (const r of racers) {
    if (r.wrecked || !nearCam(r, 160)) continue;
    const lx = r.dz, lz = -r.dx;
    if (r === player && r.draft > 0.4 && Math.random() < r.draft * 60 * dt) {
      for (let i = 0; i < 2; i++) { const side = rand(-5, 5); poolEmit(STREAK, r.wx + r.dx * rand(2, 22) + lx * side, rand(0.6, 4), r.wz + r.dz * rand(2, 22) + lz * side, -r.dx * (r.v + 30), 0, -r.dz * (r.v + 30), '#eaf6ff', 0.28, 1, 2.6); }
    }
    if (r.skid > 1.2 && Math.random() < 50 * dt) {
      if (r === player) { shake = Math.max(shake, Math.min(0.5, r.skid * 0.1)); if (Math.random() < 0.3) Sound.skid(Math.min(1, 0.4 + r.skid * 0.15)); }
      const out = -Math.sign(tp(r.s + START_S).k || 1), col = (TERRAIN[tp(r.s + START_S).terrain] || TERRAIN.dirt).road[0];
      for (let i = 0; i < 5; i++) emit(r.wx + r.dx * rand(3, 6) + lx * out * 1.2, 0.4, r.wz + r.dz * rand(3, 6) + lz * out * 1.2, lx * out * rand(3, 7) + r.dx * r.v * 0.4, rand(1.5, 4), lz * out * rand(3, 7) + r.dz * r.v * 0.4, col, rand(0.4, 0.7), rand(0.5, 0.9));
    }
    if (WX.wet && !SNOW && r.v > 14 && Math.random() < 26 * dt) {
      // spray thrown up behind the wheels on a wet track
      for (const sd of [-1, 1]) emit(r.wx - r.dx * 0.4 + lx * sd * 1.15, 0.3, r.wz - r.dz * 0.4 + lz * sd * 1.15, -r.dx * rand(2, 5) + lx * sd * rand(0, 2), rand(1.5, 3.5), -r.dz * rand(2, 5) + lz * sd * rand(0, 2), WX.mud ? '#5a4430' : '#b8c4cc', rand(0.25, 0.5), rand(0.35, 0.6));
    }
    if (r.wallHit > 3 && Math.random() < 40 * dt) {
      const sd = Math.sign(r.d) || 1;
      for (let i = 0; i < 3; i++) poolEmit(GLOW, r.wx + lx * sd * 1.2, rand(0.6, 1.2), r.wz + lz * sd * 1.2, r.dx * r.v * 0.5 - lx * sd * rand(0, 3) + rand(-2, 2), rand(1, 5), r.dz * r.v * 0.5 - lz * sd * rand(0, 3) + rand(-2, 2), pick(SPARK), rand(0.15, 0.35), rand(0.4, 0.8), 0.8);
    }
    if (r.abAct && Math.random() < 30 * dt) {
      const c = ABILITIES[r.abAct.id].color, f = rand(-1, 6);
      poolEmit(GLOW, r.wx + r.dx * f + lx * rand(-1.6, 1.6), rand(0.3, 2.4), r.wz + r.dz * f + lz * rand(-1.6, 1.6), r.dx * r.v * 0.85, rand(1.5, 3.5), r.dz * r.v * 0.85, c, rand(0.5, 0.9), rand(0.5, 0.8));
    }
  }
}
function fxBurst(r, color, k = 1) {
  if (!nearCam(r, 200)) return;
  const n = Math.round(28 * k);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; poolEmit(GLOW, r.wx + r.dx * 2.4, 1.2, r.wz + r.dz * 2.4, Math.cos(a) * 9 + r.dx * r.v, rand(1, 4), Math.sin(a) * 9 + r.dz * r.v, color, 0.6, 0.9); }
}
// blood left on the ground, fading over a few seconds
const SPLATS = [], splatGeo = new T.CircleGeometry(1, 9).rotateX(-Math.PI / 2);
let splatNext = 0;
function splat(x, z, size) {
  let m = SPLATS[splatNext];
  if (!m) { m = new T.Mesh(splatGeo, new T.MeshBasicMaterial({ color: '#5a0606', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); scene.add(m); SPLATS.push(m); }
  splatNext = (splatNext + 1) % 90;
  m.position.set(x, 0.09 + SY(x, z), z); m.scale.set(size * rand(0.8, 1.3), 1, size * rand(0.8, 1.3)); m.rotation.y = rand(0, 6); m.userData.life = 9; m.material.opacity = 0.85; m.visible = true;
}
function updateParticles(dt) {
  poolUpdate(GLOW, dt); poolUpdate(STREAK, dt);
  for (const m of SPLATS) if (m.visible) { m.userData.life -= dt; m.material.opacity = Math.min(0.85, m.userData.life / 3); if (m.userData.life <= 0) m.visible = false; }
  pData.forEach((p, i) => {
    if (p.life > 0) {
      p.life -= dt; p.vy -= 6 * dt; p.x += p.vx * dt; p.y = Math.max(0.1 + (p.fl || 0), p.y + p.vy * dt); p.z += p.vz * dt;
      p.vx *= 0.97; p.vz *= 0.97; p.rot += dt * 4;
      const k = Math.max(0, p.life / p.max) * p.s;
      _q.setFromEuler(_e.set(p.rot, p.rot * 0.7, 0));
      _m.compose(_v.set(p.x, p.y, p.z), _q, _sc.set(k, k, k));
    } else _m.makeScale(0, 0, 0);
    parts.setMatrixAt(i, _m);
  });
  _sc.set(1, 1, 1);
  parts.instanceMatrix.needsUpdate = true;
}

// which hoof clips and wheel bed suit the ground under a racer
const hoofSurf = (r) => { const t = (WX.mud || 0) > 0.5 ? 'mud' : tp(r.s + START_S).terrain; return t === 'mud' ? 'mud' : t === 'stone' || t === 'gravel' ? 'hard' : 'dirt'; };
let howlNext = rand(20, 40);
function wheelBeds(r) {
  const t = (WX.mud || 0) > 0.5 ? 'mud' : tp(r.s + START_S).terrain, name = t === 'mud' ? 'wheel_wood' : t === 'stone' || t === 'gravel' ? 'wheel_gravel' : 'wheel_roll';
  const v = r.wrecked ? 0 : clamp(r.v / 32, 0, 1), lvl = Math.pow(v, 0.8) * 0.65, rate = 0.7 + v * 0.7;
  for (const n of ['wheel_gravel', 'wheel_roll', 'wheel_wood']) Sound.bed(n, n === name ? lvl : 0, n === name ? rate : 0);
}

// ---------------------------------------------------------------- input
const keys = {};
const pressedQ = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && e.target.closest && e.target.closest('#sfxT')) return;
  if (!keys[e.code]) pressedQ.add(e.code);
  keys[e.code] = true; Sound.init();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('pointerdown', () => Sound.init());
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'race' || state === 'countdown') setPause(true); });
window.addEventListener('gamepadconnected', (e) => toast('Controller connected: ' + e.gamepad.id.split('(')[0].trim()));
window.addEventListener('gamepaddisconnected', () => toast('Controller disconnected'));

let prevPad = {}, capGuard = false;
let kbSteer = 0;
const input = { steer: 0, throttle: 0, brake: 0, events: new Set() };
// The control layout: one table for keyboard and controller (bindings.js), saved in the settings.
let BIND = sanitizeBindings(settings.bindings), KEYIDX = indexBindings(BIND, 'key');
function setBindings(t) { BIND = sanitizeBindings(t); KEYIDX = indexBindings(BIND, 'key'); if (isDefault(BIND)) delete settings.bindings; else settings.bindings = BIND; saveSettings(); }
let capture = null; // while the layout screen waits for a key or button: { id, device, t }
const heldKey = (id) => (BIND.key[id] || []).some((c) => keys[c]);
function pollInput(dt) {
  const ev = input.events; ev.clear();
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = Array.from(pads || []).find((p) => p && p.connected);
  const pv = (id) => (gp ? Math.max(0, ...(BIND.pad[id] || []).map((i) => (gp.buttons[i] ? gp.buttons[i].value : 0))) : 0);
  if (capture) { // rebinding: the next key or button press is taken, nothing else is heard
    capture.t -= dt;
    for (const c of pressedQ) { if (capture.device === 'key') capture.got = c; }
    pressedQ.clear();
    if (gp && capture.device === 'pad') { const now = gp.buttons.map((b, i) => (i < PAD_BUTTONS && b.pressed ? 1 : 0)); const was = capture.was || (capture.was = now.map(() => 1)); const i = now.findIndex((v, k) => v && !was[k]); capture.was = now; if (i >= 0) capture.got = i; }
    prevPad = {}; input.pad = gp || null; input.steer = input.throttle = input.brake = 0; input.whip = false; input.ramLeft = input.ramRight = input.wpnLeft = input.wpnRight = input.ability = input.item = input.holdL = input.holdR = input.lance = false;
    return;
  }
  for (const c of pressedQ) for (const a of KEYIDX[c] || []) ev.add(a);
  pressedQ.clear(); if (!gp) capGuard = false;
  const steerK = (heldKey('steerL') ? 1 : 0) - (heldKey('steerR') ? 1 : 0);
  kbSteer = steerK === 0 ? kbSteer * Math.pow(0.0001, dt) : clamp(kbSteer + steerK * dt * 6, -1, 1);
  let steer = kbSteer;
  let throttle = heldKey('throttle') ? 1 : 0;
  let brake = heldKey('brake') ? 1 : 0;
  let whip = heldKey('whip');
  if (gp) {
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);
    const sx = dz(ax);
    if (Math.abs(sx) > Math.abs(steer)) steer = -clamp(sx, -1, 1);
    // RT drive, LT rein in, A whip by default; every button can be moved from the pause menu
    throttle = Math.max(throttle, pv('throttle'));
    brake = Math.max(brake, pv('brake'));
    whip = whip || pv('whip') > 0.5;
    const now = {};
    for (const a of ACTIONS) if (BIND.pad[a.id].length) now[a.id] = pv(a.id) > 0.5;
    // the left stick also walks the menus
    now.menuUp = !!now.menuUp || ay < -0.6; now.menuDown = !!now.menuDown || ay > 0.6; now.menuLeft = !!now.menuLeft || ax < -0.6; now.menuRight = !!now.menuRight || ax > 0.6;
    for (const k in now) if (now[k] && !prevPad[k] && !capGuard) ev.add(k);
    prevPad = now; capGuard = false;
    input.pad = gp;
  } else input.pad = null;
  input.steer = steer; input.throttle = throttle; input.brake = brake; input.whip = whip;
  input.ramLeft = ev.has('ramL'); input.ramRight = ev.has('ramR');
  // the next Active Power (D-pad Left / G by default); the fire button uses the highlighted one
  if (ev.has('abCycle') && player && player.abs.length > 1) { const n = player.abs.length; for (let k = 1; k <= n; k++) { const i = (player.abSel + k) % n; if (player.abs[i].uses > 0 || k === n) { player.abSel = i; break; } } Sound.ui('click'); }
  input.wpnLeft = ev.has('wpnL'); input.wpnRight = ev.has('wpnR'); input.ability = ev.has('ability'); input.item = ev.has('item');
  input.holdL = heldKey('wpnL') || pv('wpnL') > 0.5; input.holdR = heldKey('wpnR') || pv('wpnR') > 0.5;
  input.lance = input.holdL || input.holdR;
  // strategy up / down (d-pad up / down or 2 and 1) scroll Offensive / Neutral / Defensive; the highlighted
  // setting is called once you stop pressing for a moment
  if (state === 'race' && player && (ev.has('stratUp') || ev.has('stratDown'))) {
    const L = LADDER(), cur = L.indexOf(player.stratHi === undefined ? (player.stratNext ?? player.strat) : player.stratHi);
    const step = ev.has('stratUp') ? 1 : -1;
    player.stratHi = L[clamp(Math.max(0, cur) + step, 0, L.length - 1)]; player.stratHiT = STRAT_SETTLE;
  }
}
function rumble(strong, weak, ms) {
  const a = input.pad && input.pad.vibrationActuator;
  if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
}

// ---------------------------------------------------------------- racers
let racers = [], player = null, wrecks = [], debris = [];
let state = 'intro', raceTime = 0, countdown = 0, finishOrder = [], endTimer = 0, totalLaps = 3, camMode = 0;
let shake = 0, lastPos = 4, msgTimer = 0;

function makeRacer(o) {
  const r = Object.assign({
    s: 0, d: 0, a: 0, v: 0, draft: 0, slide: 0, phase: Math.random() * 6, skid: 0, lap: 0, lapStart: 0, best: Infinity,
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
  r.hand = o.hand === 'left' ? 'left' : 'right'; r.anim = makeAnim(r.hand); r.inp = {};
  r.model = makeTurnout(o.colors, o.species, o);
  scene.add(r.model.root);
  return r;
}

// Grid: two abreast, in the order the career's setup gives.
function setupRace() {
  for (const r of racers) scene.remove(r.model.root);
  for (const d of debris) scene.remove(d.mesh);
  racers = []; wrecks = []; debris = [];
  totalLaps = PRACTICE ? 9999 : JOUST ? 99 : ARENA ? 1 : opts.laps;
  $('lapBox').querySelector('.lbl').textContent = JOUST || RESPAWN ? 'TIME LEFT' : ARENA ? 'STANDING' : 'LAP';
  const SP = ARENA ? ARENA.spawns(opts.entrants.length) : null;
  opts.entrants.forEach((e, i) => {
    const row = Math.floor(i / 2), side = i % 2 ? 4.5 : -4.5;
    const r = ARENA ? makeRacer({ ...e, ai: !e.player, s: SP[i].u, d: SP[i].v, a: SP[i].a }) : JOUST ? makeRacer({ ...e, ai: !e.player, s: i ? LAP / 2 : 0, d: HALF - 2.5 }) : makeRacer({ ...e, ai: !e.player, s: -8 - row * 11, d: side });
    if (e.player) { r.lane = 0; r.aggro = 0.5; player = r; }
    r.dk = e.player || e.sparring ? DIFFICULTY.easy : DK; // difficulty sharpens rivals only, never the player's turnout
    if (r.dk.top !== 1) { r.top *= r.dk.top; r.accel *= r.dk.accel; r.grip *= r.dk.grip; } // and gives their turnouts a little more go
    racers.push(r);
  });
  for (const r of racers) r.lapStart = 0;
  raceTime = 0; finishOrder = []; endTimer = 0; lastPos = racers.length; lastOrder = []; leadChanges = 0; finalLapCalled = false; crowdExcite = 0;
  $('posOf').textContent = 'of ' + racers.length;
  buildTags();
  placeRacers(0);
}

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
  if (P.td < 0) target += Math.sin(raceTime * 0.7 + r.phase) * -P.td * 1.6;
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
    if (ds > 3 && ds < 14 + r.v * 0.5 && Math.abs(p.d - target) < 2 && Math.random() < 0.6 + r.aggro * 0.2) target = p.d + (p.d > target ? -2.4 : 2.4);
  }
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
  const stopAt = 2 + Math.max(0, P.sm) * 25, startAt = r.expert ? (lastLap ? 8 : 22) : lastLap ? 15 + Math.max(0, P.sm) * 10 : AI.whip + r.dk.whip - r.aggro * 15 + P.pa * 15 + Math.max(0, P.sm) * 10;
  const whip = !r.finished && !r.wrecked && kA === 0 && r.stamina > (r.whip ? stopAt : startAt) && r.lance <= 0;
  const want = Math.min(r.top * ter.top / WX_DRAG * (r.expert ? 1.02 : r.pace + AI.paceAdd + r.dk.pace) * (1 + bb(r, 'speed')) * band * (1 + r.draft * 0.08 * r.mods.draft) * (whip ? 1.12 : 1) * r.mods.top * (1 - 0.06 * r.strain), safe);
  const throttle = whip ? 1 : r.v < want ? 1 : r.v < want + 1 ? 0.3 : 0;
  const brake = r.v > want + 3 ? 0.5 : 0;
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
      if (Math.abs(ds) < 3.5 && Math.abs(dd) > 1.4 && Math.abs(dd) < 4.4 && Math.random() < (0.1 + r.aggro * 0.4) * (1 + (r.combat - 50) / 100) * prey(r, o) * (COMBAT() ? AI.attack : 0.5) * r.dk.attack * STEP) { if (dd > 0) ramLeft = true; else ramRight = true; break; }
    }
  }
  // and swing the weapon at anyone in reach, more often with a good fighter aboard
  let wpnLeft = false, wpnRight = false;
  let lance = false, holdL = false, holdR = false;
  if (JOUST && r.ai && !r.finished) {
    // one decision per pass: a skilled jouster commits to the lance more often, and lowers it in time
    const o = racers.find((x) => x !== r && !x.wrecked), dist = o ? Math.hypot(o.wx - r.wx, o.wz - r.wz) : 999;
    const closing = o && ((o.wx - r.wx) * r.dx + (o.wz - r.wz) * r.dz) > -4;
    const coming = closing && dist < 14 + (r.v + (o?.v ?? 0)) * (0.35 + (r.passEarly || 0));
    if (!r.passSeen && dist < 80) { r.passEarly = rand(0, 1.4) * (1 - clamp((r.combat - 30) / 60, 0, 1)); }
    if (coming && !r.passSeen) { r.passSeen = true; r.passStrike = Math.random() < clamp(0.6 + (r.combat - 50) / 100 + P.ag * 0.1, 0.3, 0.95); }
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
    if (side && side !== r.clWant) { r.clWant = side; r.clGo = Math.random() < clamp(0.35 + (r.combat - 50) / 100 + P.ag * 0.2, 0.15, 0.9) * prey(r, racers.find((o) => o !== r) || r) * AI.attack * r.dk.attack; }
    if (!side) r.clWant = 0;
    holdL = !!(side > 0 && r.clGo); holdR = !!(side < 0 && r.clGo);
  } else if (COMBAT() && !r.finished && r.ai && raceTime > 4 && r.wpnCd <= 0 && r.stamina > 25) {
    const chance = (0.2 + r.aggro * 0.5) * (1 + (r.combat - 50) / 100) * AI.attack * r.dk.attack * (ARENA ? 2.2 : 1) * STEP, L = strikeTarget(r, 1), R = strikeTarget(r, -1);
    if (L && Math.random() < chance * prey(r, L)) wpnLeft = true;
    else if (R && Math.random() < chance * prey(r, R)) wpnRight = true;
  }
  // the coach calls a Strategy now and then
  let strategy;
  if (r.ai && !r.finished && raceTime > 2) { r.coachT -= STEP; if (r.coachT <= 0) { r.coachT = rand(6, 11) - P.td * 2; const pick = P.td < -0.4 && Math.random() < 0.3 ? pick1(LADDER()) : coachPick(r); if (pick !== r.strat) strategy = pick; } }
  // fire the ability when it pays; disciplined drivers wait for the moment, wild ones fire early
  let ability = null;
  const ready = r.ai && raceTime > 3 ? r.abs.filter((a) => abReady(r, a)) : [];
  if (ready.length && P.td < -0.3 && Math.random() < -P.td * 0.02 * STEP) ability = ready[0];
  else if (ready.length) {
    // the later in the race, the less a rival holds back what is left
    const late = JOUST || r.s > totalLaps * LAP * 0.5, urge = 1 + (late ? 0.5 : 0) + (r.s > totalLaps * LAP * 0.85 ? 2 : 0), roll = (rate) => Math.random() < rate * urge * r.dk.ability * STEP;
    const alongside = racers.some((o) => o !== r && !o.wrecked && Math.abs(gap(r.s, o.s)) < 7 && Math.abs(o.d - r.d) < 5);
    const chasing = racers.some((o) => o !== r && !o.wrecked && gap(r.s, o.s) > 2 && gap(r.s, o.s) < 30);
    for (const a of ready) {
      let go = false;
      switch (a.id) {
        case 'thunder': go = kA === 0 && (late || chasing) && roll(0.4); break;
        case 'secondwind': go = whip && r.stamina < 60 && roll(0.6); break;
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
  const item = !!r.item && !r.itemUsed && (r.item === 'potion' ? r.hp.driver < 50 : r.item === 'salve' ? Math.min(...r.hp.beasts) < 50 : r.item === 'repair' ? r.hp.chariot < 50 : lastLap && r.v > 10 && kA === 0);
  return { item, steer, throttle, brake, whip, ramLeft, ramRight, wpnLeft, wpnRight, ability, strategy, lance, holdL, holdR };
}
// where o is as seen from r: f ahead along r's heading, l to r's left. On a track that is
// just the gap along it and across it; in an arena it turns with r's heading.
function rel(r, o) {
  if (!ARENA) return { f: gap(r.s, o.s), l: o.d - r.d };
  const du = o.s - r.s, dv = o.d - r.d, c = Math.cos(r.a), n = Math.sin(r.a);
  return { f: du * c + dv * n, l: -du * n + dv * c };
}
// opportunists go for rivals who are already hurt, sliding or on their own
function prey(r, o) {
  const weak = Math.min(o.hp.chariot, o.hp.driver, beastHp(o)) < 50 || o.slide > 1 || o.strain > 0.5;
  // and everyone has a go at the leader and at the player's turnout
  return 1 + (weak ? Math.max(0, r.pers.op) * 1.2 : 0) + r.pers.ag * 0.3 + (o === player || o.leading ? AI.hunt + r.dk.hunt : 0);
}
const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
// pack effect strength: per unit of track behind or ahead of the player, and its cap
// AI tuning (balance pass 2026-11-30): corner margin, whip threshold, and a pack effect
// that lets rivals behind the player close up (up to BAND_UP) and eases those far ahead
// AI and BAND (AI.bandMax) live in race-rules.js
const BAND_MAX = AI.bandMax;
// how sharply a turnout can turn falls off with speed above about 18 (Mack 2026-11-29): a fast entry
// cannot simply steer through a bend, so the driver has to lift or brake
function steerRate(v, r) { return DRIVE.steerBase * (r?.steer || 1) * (0.35 + 0.65 * Math.min(1, v / 14)) * Math.max(DRIVE.steerFloor, 1 - Math.max(0, v - DRIVE.steerFallFrom) * DRIVE.steerFall) * (r && abOn(r, 'perfectline') ? AB_FX.perfectLine : 1) * (r?.mods?.handle ?? 1) * (r ? 1 + bb(r, 'handling') * 0.5 : 1); }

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
const wearMul = (r) => Math.max(0.1, (1 - fv(r, 'wearRate')) * (r.hp.chariot > 75 ? 1 - fv(r, 'wearHealthy') : 1));
function hurt(r, part, amount, side, src) {
  if (r.wrecked || amount <= 0 || (r.finished && r !== player) || r.spawnT > 0) return;
  // Brace for Impact softens every collision (weapon blows are not collisions)
  if (src !== 'weapon' && abOn(r, 'brace')) amount *= AB_FX.brace;
  amount *= fitTaken(r, part, src) * r.mods.taken * (part === 'chariot' ? r.mods.wear * wearTaken(liveWear(r)) : 1) * (1 - bb(r, 'shield')) * (COMBAT() && !JOUST ? AI.dmg : 1);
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
  fxHurt(r, part, amount, side);
  if (amount > 0.8) {
    // the beasts: the one struck bucks, stumbles or staggers; the other flinches. A blow to
    // the chariot or driver makes both flinch.
    const struckI = part === 'beasts' ? (side === undefined ? Math.floor(Math.random() * 2) : side > 0 ? 0 : 1) : -1;
    r.model.beasts.forEach((b, i) => beastEvent(b.anim, 'hit', { struck: i === struckI, k: amount / 10, side: side ?? 0 }));
  }
  if (amount > 0.8) animEvent(r.anim, 'hit', { side: src === 'wall' ? 0 : side ?? 0, k: amount / 10, wall: src === 'wall' || src === 'debris' });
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
  // practice: damage is shown but never ends the run, and none of it is kept
  if (PRACTICE) { r.hp.chariot = Math.max(15, r.hp.chariot); r.hp.driver = Math.max(15, r.hp.driver); r.hp.beasts = r.hp.beasts.map((b) => Math.max(20, b)); return; }
  if (r.hp.chariot <= 5 || r.hp.driver <= 5 || r.hp.beasts.every((b) => b <= 10)) wreck(r);
}
function wreck(r) {
  if (r.wrecked || r.finished) return;
  if (nearCam(r, 120)) Sound.woodBreak(r === player ? 1 : 0.7);
  r.wrecked = true; r.wreckTime = raceTime; r.wreckProgress = ARENA ? clamp(raceTime / 1000, 0, 0.999) : clamp(r.s / (totalLaps * LAP), 0, 0.999);
  // whoever hit them last, in the last few seconds, is credited with the wreck
  const by = r.lastHitBy && raceTime - r.lastHitAt < (ARENA ? 8 : 4) && !r.lastHitBy.wrecked ? r.lastHitBy : null;
  if (by) { by.st.wrecks = (by.st.wrecks || 0) + 1; boonQ(by, 'wreck'); }
  r.killedBy = by; if (ARENA && by === player) big('KILL!', 1100);
  // the driver is thrown out when the wreck takes them, or sometimes anyway; those close by flinch
  r.thrownT = r.hp.driver <= 5 || Math.random() < 0.3 ? 0 : null;
  for (const o of racers) if (o !== r && !o.wrecked && o.wx !== undefined && r.wx !== undefined && Math.hypot(o.wx - r.wx, o.wz - r.wz) < 35) { animEvent(o.anim, 'shock'); o.anim.shock.who = r; const sd = Math.sign(rel(o, r).l) || 1; o.model.beasts.forEach((b) => beastEvent(b.anim, 'shy', { side: sd })); }
  // the wrecked turnout's beasts: about half stagger back up
  r.model.beasts.forEach((b) => { b.anim.stand = Math.random() < 0.45; b.anim.ev = []; });
  if (by && COMBAT()) by.anim.pend = { kind: 'roar', who: r, at: raceTime + 0.3 };
  for (const o of racers) if (o !== r) boonQ(o, 'anyWreck');
  r.v = 0; r.whip = false; r.ramT = 0; r.wpnT = 0;
  wrecks.push(r);
  const p = tp(r.s + START_S);
  const x = p.x + p.nx * r.d, z = p.z + p.nz * r.d;
  for (let i = 0; i < 40; i++) emit(x + rand(-2, 2), rand(0.5, 2), z + rand(-2, 2), rand(-6, 6), rand(3, 9), rand(-6, 6), pick(['#6b4526', '#3b2416', '#9da1a8', r.colors.p, '#ffb030']), rand(0.8, 1.6), rand(0.8, 1.6));
  // splintered planks stay on the track as debris
  // they are solid: running over them damages the chariot and beasts and kicks them about
  for (let i = 0; i < 9; i++) {
    const big = i < 3;
    const mesh = big ? box(rand(0.5, 0.8), 0.5, rand(1.8, 2.6), M(pick(['#6b4526', r.colors.p]))) : box(rand(0.2, 0.5), 0.12, rand(0.8, 1.8), M(pick(['#6b4526', '#3b2416', r.colors.p])));
    if (big && i === 0) { const wheel = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 0.25, 10), M('#3b2416')); wheel.rotation.x = Math.PI / 2; mesh.add(wheel); wheel.position.y = 0.6; }
    const piece = { mesh, s: r.s + (ARENA ? rand(-5, 5) : rand(-3, 9)), d: ARENA ? r.d + rand(-5, 5) : clamp(r.d + rand(-4.5, 4.5), -HALF + 0.6, HALF - 0.6), size: big ? 1.6 : 1, vs: 0, vd: 0, hit: -9, spin: Math.random() * 6 };
    placeDebris(piece); scene.add(mesh); debris.push(piece);
  }
  const dist = Math.hypot(x - camera.position.x, z - camera.position.z);
  if (dist < 120) { Sound.thump(1); Sound.scrape(1); shake = Math.max(shake, r === player ? 1.4 : 0.6 * (1 - dist / 120)); }
  if (!JOUST) radio.say('wreck', tok(r), raceTime, 3);
  cheer(0.8, r, true);
  if (r === player) { big(ARENA && !RESPAWN ? 'ELIMINATED!' : 'WRECKED!', 2400); rumble(1, 1, 700); endTimer = 0; }
  else if (dist < 160) big(r.house.toUpperCase() + ' WRECKED', 1500);
}
// ---- race calls: radio, crowd and stats
let crowdExcite = 0;
// Mack 2026-11-29: radio captions are hidden for now; the calls still run in the background
// (kept in radioLog) so a text-to-speech voice can be hooked up later.
const radioLog = [];
const radio = PRACTICE ? { say() {}, tick() {}, quietFor() { return true; } } : makeRadio((line) => { if (line) { radioLog.push({ t: raceTime, who: line.who, text: line.text }); if (radioLog.length > 60) radioLog.shift(); } });
const tok = (a, b) => ({ a: a?.house, b: b?.house, da: a?.name, db: b?.name, venue: opts.trackName?.split(' · ')[0], laps: totalLaps });
const nearStandOf = (r) => { const ps = (((r.s + START_S) % LEN) + LEN) % LEN; return standRanges.some(([a, b]) => ps > a - 30 && ps < b + 30); };
function cheer(strength, r, ooh) {
  if (PRACTICE) return; // no audience
  crowdExcite = Math.min(1.5, crowdExcite + strength);
  if (!r || nearCam(r, 120) || nearStandOf(r)) Sound.cheer(clamp(strength, 0.2, 1), ooh);
}
function onHit(att, def, kind, dmg) {
  def.lastHitBy = att; def.lastHitAt = raceTime;
  // the struck driver may shake a fist at the one who did it, once the blow has landed
  if (!JOUST && Math.random() < (COMBAT() ? 0.45 : 0.3)) def.anim.pend = { kind: 'fist', who: att, at: raceTime + 0.55 };
  boonQ(att, 'hit'); if (dmg > 9) boonQ(att, 'crit');
  const mine = att === player || def === player, big = dmg > 9;
  if (mine) radio.say(kind === 'ram' ? 'ram_hit' : att === player ? 'attack_player_hit' : 'attack_on_player', tok(att, def), raceTime, 2);
  else if (big && nearCam(def, 90)) radio.say(kind === 'ram' ? 'ram_hit' : 'attack_hit', tok(att, def), raceTime, 1);
  if (big) cheer(0.35, def);
  for (const part of ['chariot', 'driver']) if (def.hp[part] < 30 && !def['low' + part]) { def['low' + part] = true; if (mine || nearCam(def, 90)) radio.say('damage_big', { ...tok(def), component: part }, raceTime, 2); }
}
function onStrategy(r) {
  if (!r.strat) return;
  if (r === player) radio.say('strategy_player', { ...tok(r), sign: r.strat }, raceTime, 2);
  else if (Math.random() < 0.25) radio.say('rival_strategy', { ...tok(r), sign: r.strat }, raceTime, 1);
}
// overtakes and lead changes, from the running order a few times a second
let lastOrder = [], orderT = 0, leadChanges = 0, finalLapCalled = false;
function watchOrder(dt) {
  orderT -= dt; if (orderT > 0) return; orderT = 0.3;
  if (ARENA) { for (const x of racers) x.leading = false; if (radio.quietFor(raceTime) > 13 && raceTime > 6) radio.say(pick1(['quiet', 'lore', crowdExcite > 0.5 ? 'carnage' : 'quiet']), tok(player), raceTime, 1); return; }
  const order = racers.filter((x) => !x.wrecked && !x.finished).sort((a, b) => b.s - a.s);
  if (lastOrder.length && raceTime > 3) {
    for (let i = 0; i < order.length; i++) {
      const a = order[i], was = lastOrder.indexOf(a);
      if (was <= i || was < 0) continue;
      const b = order[i + 1]; if (!b || lastOrder.indexOf(b) > was) continue;
      a.st.passes++; boonQ(a, 'overtake'); boonQ(b, 'overtaken');
      // a word with the one just passed: a beckon or a fist in Combat, a salute in clean racing
      if (Math.abs(gap(b.s, a.s)) < 18 && !a.anim.pend) {
        a.anim.pend = { kind: COMBAT() ? pick(['beckon', 'fist']) : 'salute', who: b, at: raceTime + 0.4 };
        if (COMBAT() && !b.anim.pend && Math.random() < 0.4) b.anim.pend = { kind: 'fist', who: a, at: raceTime + 0.9 };
      }
      if (i === 0 && !finishOrder.length) { boonQ(a, 'lead'); leadChanges++; radio.say(a === player ? 'lead_player' : 'lead', tok(a, b), raceTime, a === player ? 3 : 2); cheer(a === player ? 0.6 : 0.3, a); }
      else if (a === player) radio.say('overtake_player', tok(a, b), raceTime, 2);
      else if (b === player) radio.say('overtake_on_player', tok(a, b), raceTime, 2);
      else if (i < 3 && Math.random() < 0.4) radio.say('overtake', tok(a, b), raceTime, 1);
    }
  }
  lastOrder = order;
  const leader = order[0];
  for (const x of racers) x.leading = x === leader && !finishOrder.length;
  if (!JOUST && leader && !finalLapCalled && totalLaps > 1 && leader.lap === totalLaps - 1) { finalLapCalled = true; radio.say('final_lap', tok(leader), raceTime, 3); cheer(0.5); }
  // fill the quiet with colour from the booth
  if (radio.quietFor(raceTime) > 13 && raceTime > 6) radio.say(pick1(['quiet', 'lore', 'sponsor', 'quiet', crowdExcite > 0.5 ? 'carnage' : 'lore']), tok(player), raceTime, 1);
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
  animEvent(r.anim, 'ability', { force: true });
  boonQ(r, 'ability');
  fxBurst(r, A.color);
  r.st.abilities++;
  if (r === player || nearCam(r, 90)) radio.say('ability', { ...tok(r), ability: A.name }, raceTime, r === player ? 2 : 1);
  if (r === player) { Sound.pow(a.id); rumble(0.4, 0.6, 220); powAlert(A.name, A.color); }
}
// a cartoon "Pow!" burst with the ability's name when the player fires one (Mack 2026-12-03)
// Bursts that land within half a second of each other share one burst: the names stack and
// the burst blends their colours.
const powBatch = { at: -9, items: [] };
function powAlert(name, color) {
  const el = $('pow'); if (!el) return;
  const now = performance.now() / 1000;
  if (now - powBatch.at > 0.5) powBatch.items = [];
  powBatch.at = now;
  if (!powBatch.items.some((x) => x.name === name)) powBatch.items.push({ name, color });
  const items = powBatch.items.slice(-3);
  el.querySelector('span').innerHTML = items.map((x) => esc(x.name.toUpperCase()) + '!').join('<br>');
  el.classList.toggle('multi', items.length > 1);
  const g = el.querySelector('#powG');
  if (g) g.innerHTML = items.length === 1 ? `<stop offset="0" stop-color="${items[0].color}"/><stop offset="1" stop-color="${items[0].color}"/>`
    : items.map((x, i) => `<stop offset="${i / (items.length - 1)}" stop-color="${x.color}"/>`).join('');
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
}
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
  if (r === player) { for (const f of fired) { boonFeed(f); powAlert(f.name, STYLE_COLOURS[f.style] || '#f0b030'); } boonFlash(STYLE_COLOURS[fired[0].style] || '#f0b030'); fxBurst(r, STYLE_COLOURS[fired[0].style] || '#f0b030', 0.6); }
  else if (nearCam(r, 60)) fxBurst(r, STYLE_COLOURS[fired[0].style] || '#f0b030', 0.5);
}
// a coloured glow round the screen edge when one of the player's Boons fires (no text)
function boonFlash(col) {
  const el = $('boonFlash'); if (!el) return;
  el.style.setProperty('--bc', col); el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
}
function boonFeed(f) {
  alertMsg(f.name, STYLE_COLOURS[f.style] || '#f0b030', f.text);
  Sound.ui('ok');
}
// short colour-coded text alerts on the left (Mack 2026-12-03): strategy changes, Boons, and
// the ram, weapon and abilities coming ready
function alertMsg(text, color, sub) {
  const box = $('alerts'); if (!box || !text || state !== 'race') return;
  const el = document.createElement('div');
  el.style.setProperty('--ac', color || '#ffb070');
  el.innerHTML = esc(String(text).toUpperCase()) + (sub ? '<span>' + esc(sub) + '</span>' : '');
  box.appendChild(el); while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.remove(), 2700);
}
// Beast-to-beast fighting (Mack 2026-12-05, item 9; rules in beast-fight.js): in Combat races the
// beasts bite a rival level alongside and kick one pressing from just behind, on their own.
function stepBeastFight(r, dt) {
  r.beastCd = Math.max(0, r.beastCd - dt);
  if (r.beastCd > 0 || r.wrecked || r.spawnT > 0 || r.v < BEAST_FIGHT.minSpeed || !beastFightAllowed({ combat: COMBAT(), joust: JOUST })) return;
  for (const o of racers) {
    if (o === r || o.wrecked || o.finished || o.spawnT > 0 || o.v < BEAST_FIGHT.minSpeed) continue;
    const q = rel(r, o), kind = beastReach(q);
    if (!kind || Math.random() >= strikeChance(r.discipline, dt)) continue;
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
  att.model.beasts.forEach((b, i) => { if (kind === 'kick' || i === near) beastEvent(b.anim, kind, { side: dir, k: i === near ? 1 : 0.7 }); });
  onHit(att, def, 'beast', dmg);
  hurt(def, 'beasts', dmg, dir, 'beast');
  if (kind === 'kick') def.a += dir * 0.03;
  if (att === player || def === player) {
    Sound.hit('gore', 0.7); rumble(0.4, 0.3, 120);
    alertMsg(att === player ? (kind === 'bite' ? 'YOUR BEASTS BITE!' : 'YOUR BEASTS KICK!') : (kind === 'bite' ? 'BITTEN!' : 'KICKED!'), att === player ? '#ffd040' : '#ff6a4a');
  }
}
function startRam(r, dir) {
  if (JOUST || r.wrecked || r.finished || r.ramCd > 0 || r.v < 8) return;
  r.ramT = RAM.time; r.ramDir = dir; r.ramCd = r === player ? RAM.cooldown : rand(RAM.cooldown, RAM.cooldown + 1.9); r.ramHit = false;
  // whoever is about to take it braces
  for (const o of racers) { if (o === r || o.wrecked) continue; const q = rel(r, o); if (q.l * dir > 0.5 && Math.abs(q.l) < 7 && Math.abs(q.f) < 7) animEvent(o.anim, 'brace'); }
  if (r === player) { Sound.brace(); }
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
function useItem(r) {
  if (!r.item || r.itemUsed || r.wrecked || r.finished) return false;
  r.itemUsed = true;
  if (r.item === 'potion') r.hp.driver = Math.min(100, r.hp.driver + ITEMS.potion.heal * (1 + fv(r, 'itemStr')));
  else if (r.item === 'salve') { let k = 0; r.hp.beasts.forEach((b, i) => { if (b < r.hp.beasts[k]) k = i; }); r.hp.beasts[k] = Math.min(100, r.hp.beasts[k] + ITEMS.salve.heal * (1 + fv(r, 'itemStr'))); r.anim.itemBeast = k; }
  else if (r.item === 'stimulant') r.stimT = ITEMS.stimulant.dur * (1 + fv(r, 'itemDur'));
  else if (r.item === 'repair') r.hp.chariot = Math.min(100, r.hp.chariot + ITEMS.repair.heal * (1 + fv(r, 'itemStr')));
  const [use, col] = ITEM_USE[r.item];
  animEvent(r.anim, use); r.model.flaskM.color.set(col); r.anim.itemCol = col;
  if (use === 'drink') itemGlow(r, 'driver', col, 0.6);
  if (r === player) { toast(ITEMS[r.item].name.toUpperCase() + ': ' + ITEMS[r.item].text); Sound.pickup(); }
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
  if (f < -8 || Math.hypot(fx, fz) > 45) { r.lanceHit = false; return; }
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
  const side = r.clDir || 1, fwd = 0.25 + Math.cos(CL_ANGLE) * COMBAT_LANCE_LEN, lat = side * (0.6 + Math.sin(CL_ANGLE) * COMBAT_LANCE_LEN * crossReach(r, side));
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
  const wall = ARENA ? ARENA.free(t.x, -t.z) > 0 : Math.abs(r.d + t.fwd * Math.sin(r.a) + t.lat * Math.cos(r.a)) > HALF + 0.4;
  if (wall) { r.clance = 0.35; r.stamina = Math.max(0, r.stamina - 2); if (nearCam(r)) for (let n = 0; n < 4; n++) poolEmit(GLOW, t.x, 1.4, t.z, rand(-3, 3), rand(1, 4), rand(-3, 3), pick(SPARK), 0.3, 0.8); if (r === player) Sound.clang(0.5); return; }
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
  if (nearCam(att) || nearCam(def)) for (let n = 0; n < 10; n++) emit(t.x, 1.6, t.z, rand(-4, 4), rand(2, 5), rand(-4, 4), pick(['#9e1b1b', '#c0241e', '#ffe070', '#9da1a8']), 0.5, 0.5);
  if (att === player || def === player) { Sound.thump(0.75); Sound.clang(0.9); rumble(0.7, 0.5, 160); if (def === player) shake = Math.max(shake, 0.6); }
}
function landLance(att, def, zone) {
  const dmg = Math.max(2, (6.5 + (att.combat - 50) * 0.12 + (att.v + def.v) * 0.14) * (1 - clamp((def.protection - 50) * 0.005, -0.25, 0.25))) * JOUST_BLOW * (abOn(att, 'savage') ? AB_FX.savage : 1) * att.mods.dealt * (1 + bb(att, 'combat')) * (1 + fv(att, 'weapon'));
  const split = zone === 'front' ? HIT.weaponFront : HIT.weaponRear, dir = 1;
  hurt(def, 'driver', dmg * split.driver, dir, 'weapon'); hurt(def, 'beasts', dmg * split.beasts, dir, 'weapon'); hurt(def, 'chariot', dmg * split.chariot, dir, 'weapon');
  att.st.hits++; att.st.dealt += dmg;
  def.a -= 0.08; def.v *= 0.9;
  onHit(att, def, 'lance', dmg);
  if (att === player || def === player) { Sound.thump(0.9); Sound.hit('metal', 1); rumble(0.8, 0.6, 200); shake = Math.max(shake, def === player ? 0.9 : 0.4); }
}
function startStrike(r, dir) {
  if (ranged(r)) { if (r.ai) throwJav(r, dir); return; } // a player's throw or shot is made on release
  if (r.weapon === 'lance' && !JOUST) return; // the Combat lance is held, not swung
  if (!COMBAT() || JOUST || r.wrecked || r.finished || r.wpnCd > 0 || r.wpnT > 0 || r.stamina < wOf(r).cost) return;
  r.wpnT = WPN_SWING; r.wpnDir = dir; r.wpnHit = false; r.wpnCd = JOUST ? 1.2 : r === player ? SWING.cooldown : rand(SWING.cooldown + 0.2, SWING.cooldown + 1.4);
  r.stamina -= wOf(r).cost;
  if (r === player) Sound.swing();
}
const worldOf = (r) => { const p = tp(r.s + START_S); return { x: p.x + p.nx * r.d, z: p.z + p.nz * r.d, nx: p.nx, nz: p.nz }; };
function strikeTarget(r, dir) {
  if (JOUST) {
    // across the partition: the rival is close, and on our partition side
    const a = worldOf(r);
    for (const o of racers) {
      if (o === r || o.wrecked || o.finished) continue;
      const b = worldOf(o), dx = b.x - a.x, dz = b.z - a.z;
      if (Math.hypot(dx, dz) < JOUST_REACH && (dx * a.nx + dz * a.nz) * dir > 2) return o;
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
    const dist = Math.hypot(q.f, q.l);
    if (dist < bd) { best = o; bd = dist; }
  }
  return best ? { o: best, dist: bd } : null;
}
// a throw: the hit is rolled at once; the javelin flies on to show it. Fast or out-of-control
// throwers miss more.
const JAVS = [];
// holding the attack button marks the target: red out of range, green in range
let aimMark = null;
function updateAim() {
  const j = player && player.javAim && !player.wrecked && player.javs > 0 ? javTarget(player, player.javAim) : null;
  if (!j) { if (aimMark) aimMark.visible = false; return; }
  if (!aimMark) { aimMark = new T.Mesh(new T.RingGeometry(1.1, 1.5, 20), new T.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthTest: false, side: T.DoubleSide, toneMapped: false })); aimMark.rotation.x = -Math.PI / 2; aimMark.renderOrder = 99; scene.add(aimMark); }
  aimMark.visible = true; aimMark.position.set(j.o.wx, 0.4 + (j.o.wy || 0), j.o.wz); aimMark.material.color.set(j.dist <= wOf(player).range ? '#40e060' : '#ff3030'); aimMark.scale.setScalar(1 + 0.12 * Math.sin(raceTime * 12));
}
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
  r.javs--; r.stamina -= W.cost; r.wpnCd = r === player ? W.cd : W.cd + rand(0.4, 1.4); r.wpnT = WPN_SWING; r.wpnDir = dir;
  const wild = r.slide > 1 || (!ARENA && Math.abs(r.a) > 0.3);
  const chance = clamp(0.95 - Math.max(0, r.v - 10) * 0.012 - (wild ? 0.3 : 0) - j.dist * W.falloff + (r.combat - 50) * 0.002, 0.12, 0.95);
  const hit = !j.wild && Math.random() < chance;
  if (r === player) { if (bow) { Sound.thump(0.25); Sound.arrow(); } else Sound.swing(); }
  JAVS.push({ from: r, to: j.o, t: 0, hit, off: rand(-2, 2), bolt: bow, dur: W.flight });
  r.anim.throwT = 0; r.anim.throwSide = dir; r.anim.reload = bow && r.javs > 0 ? 0 : null;
  if (!hit && !j.wild) { animEvent(j.o.anim, 'duck'); const sd = Math.sign(rel(j.o, r).l) || 1; j.o.model.beasts.forEach((b) => beastEvent(b.anim, 'shy', { side: sd, k: 0.5 })); }
  if (hit) landBlow(r, j.o, dir, W, 0);
}
function stepJavs(dt) {
  for (let i = JAVS.length - 1; i >= 0; i--) {
    const q = JAVS[i]; q.t += dt;
    if (!q.mesh) { q.mesh = new T.Mesh(q.bolt ? new T.CylinderGeometry(0.03, 0.03, 0.8, 4) : new T.CylinderGeometry(0.04, 0.04, 2.2, 4), new T.MeshBasicMaterial({ color: '#e8dcb0' })); q.mesh.geometry.rotateX(Math.PI / 2); scene.add(q.mesh); }
    const a = q.from, b = q.to, k = Math.min(1, q.t / (q.dur || 0.28)), arc = q.bolt ? 0.3 : 1.2;
    if (a.wx !== undefined && b.wx !== undefined) {
      const tx = b.wx + (q.hit ? 0 : q.off), tz = b.wz;
      q.mesh.position.set(lerp(a.wx, tx, k), 1.6 + Math.sin(k * Math.PI) * arc - k * 0.4 + lerp(a.wy || 0, b.wy || 0, k), lerp(a.wz, tz, k));
      q.mesh.lookAt(tx, 1.2 + (b.wy || 0), tz);
    }
    if (k >= 1) { scene.remove(q.mesh); q.mesh.geometry.dispose(); q.mesh.material.dispose(); JAVS.splice(i, 1); }
  }
}
function landStrike(att) {
  att.wpnHit = true;
  const def = strikeTarget(att, att.wpnDir);
  if (!def) {
    // a swing that just misses: anyone near that side ducks
    for (const o of racers) { if (o === att || o.wrecked) continue; const q = rel(att, o); if (q.l * att.wpnDir > 0.5 && q.l * att.wpnDir < wOf(att).side * 1.6 && Math.abs(q.f) < 8) animEvent(o.anim, 'duck'); }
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
  const p = tp(def.s + START_S);
  for (let n = 0; n < 10; n++) emit(p.x + p.nx * def.d, 1.8, p.z + p.nz * def.d, rand(-4, 4), rand(2, 5), rand(-4, 4), pick(['#9e1b1b', '#c0241e', '#ffe070', '#9da1a8']), 0.5, 0.5);
  if (att === player || def === player) {
    Sound.thump(0.6); Sound.hit(Math.random() < 0.5 ? 'gore' : 'spear', 0.9); rumble(0.6, 0.4, 140);
    if (def === player) shake = Math.max(shake, 0.5);
  }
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
  else if (r.looseT > 0.3 && r.slide < 0.2 && (ARENA || Math.abs(r.a) < 0.2)) { r.looseT = 0; boonQ(r, 'controlRegained'); }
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
  // whip: extra speed that tires the beasts; tired beasts lose pace
  r.whip = !!inp.whip && r.stamina > 0 && inp.throttle > 0.3;
  if (r.whip) { r.stamina = Math.max(0, r.stamina - STAMINA.whipDrain * WX_DRAIN * (abOn(r, 'secondwind') ? AB_FX.secondWind : 1) * r.mods.drain * dt); r.whipTime += dt; }
  else if (r.lance <= 0 && !(r.clance > 0)) r.stamina = Math.min(100, r.stamina + r.regen * enduranceRegen(r.endUsed) * WX_REGEN * r.mods.regen * dt);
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
  const tired = r.stamina < STAMINA.tiredBelow ? STAMINA.tiredFloor + (1 - STAMINA.tiredFloor) * (r.stamina / STAMINA.tiredBelow) : 1;
  // a battered chariot and hurt beasts lose some pace (strain adds more for a nervy driver)
  const worn = (0.9 + 0.1 * Math.min(1, r.hp.chariot / 60)) * (0.86 + 0.14 * Math.min(1, beastHp(r) / 50));
  if (inp.item) useItem(r);
  if (r.stimT > 0) r.stimT -= dt;
  const burst = abOn(r, 'thunder');
  const top = r.top * ter.top / WX_DRAG * (1 + r.draft * DRIVE.draft * r.mods.draft + (r.whip ? DRIVE.whipTop * whipBurst(liveEnd(r)) : 0)) * tired * worn * enduranceTop(r.endUsed) * wearTop(liveWear(r)) * (burst ? AB_FX.thunderTop : 1) * (r.stimT > 0 ? ITEMS.stimulant.top : 1) * r.mods.top * (1 - 0.06 * r.strain) * (1 + bb(r, 'speed'));
  const accel = r.accel * (r.whip ? DRIVE.whipAccel : 1) * (0.75 + 0.25 * Math.min(1, beastHp(r) / 50)) * (burst ? AB_FX.thunderAccel : 1) * r.mods.accel * (1 + bb(r, 'accel')) * (liveEnd(r) > 75 ? 1 + fv(r, 'surge') : 1);
  r.v += inp.throttle * accel * Math.max(0, 1 - r.v / top) * dt;
  if (r.v > top) r.v -= (r.v - top) * 1.2 * dt;
  r.v -= inp.brake * DRIVE.brake * (1 + fv(r, 'brake')) * dt;
  if (inp.throttle < 0.05) r.v -= DRIVE.coast * dt;
  r.v = Math.max(0, r.v);
  if (ARENA) { arenaMove(r, inp, dt, ter); return; }
  // steering: positive a heads toward the infield
  const kEff = k / Math.max(0.3, 1 - k * r.d);
  const dsC = (r.v * Math.cos(r.a)) / Math.max(0.3, 1 - k * r.d);
  r.a += inp.steer * steerRate(r.v, r) * dt * Math.min(1, r.v / 3);
  r.a -= k * dsC * dt;
  r.a -= r.a * (Math.abs(inp.steer) > 0.1 ? DRIVE.settleSteering : DRIVE.settle) * (abOn(r, 'steady') ? AB_FX.steady : 1) * dt; // Steady the Team: quicker to settle
  r.a = clamp(r.a, -0.8, 0.8);
  r.d += r.v * Math.sin(r.a) * dt;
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
  if (GUST && r.v > 6) r.d += GUST * (0.6 + 0.4 * Math.sin(raceTime * 0.9 + r.phase)) * dt * (r.mods.handle > 1 ? 0.8 : 1);
  if (POOLS.length && r.v > 10) {
    const here2 = (r.s + START_S) % LEN;
    for (const pl of POOLS) if (Math.abs(here2 - pl.s) < pl.r && Math.abs(r.d - pl.d) < pl.r * 0.7) {
      r.v -= (pl.mud ? 9 : 4) * dt * (r.v / 30);
      if (Math.random() < (pl.mud ? 3 : 1.6) * dt) r.a += (Math.random() - 0.5) * (pl.mud ? 0.22 : 0.14) * focus;
      if (nearCam(r) && Math.random() < 30 * dt) for (let i = 0; i < 2; i++) emit(r.wx + rand(-1.2, 1.2), 0.3, r.wz + rand(-1.2, 1.2), rand(-3, 3), rand(2, 5), rand(-3, 3), pl.mud ? '#4a3420' : '#9aa8b4', rand(0.3, 0.6), rand(0.5, 0.9));
      break;
    }
  }
  // rough ground jolts the wheels about
  if (ter.rough > 0.1 && r.v > 8) r.a += (Math.random() - 0.5) * ter.rough * 0.9 * focus * dt * (r.v / 40) * (1 - fv(r, 'rough'));
  // a strained driver makes small errors at the reins
  if (r.strain > 0.15 && r.v > 8) r.a += (Math.random() - 0.5) * r.strain * 0.9 * focus * dt * (r.v / 40);
  // walls
  const lim = HALF - 1.4;
  r.wallHit = 0;
  if (r.d > lim || r.d < -lim) {
    const side = Math.sign(r.d);
    r.d = side * lim;
    const impact = Math.abs(Math.sin(r.a)) * r.v + 2 + (r.ramT > 0 ? 4 : 0);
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
    if (r === player && lapNow >= 1 && !JOUST) onPlayerLap(lt);
    if (lapNow >= 1 && lapNow < totalLaps && !JOUST) { boonQ(r, 'lap'); if (!r.boon.damagedLap) boonQ(r, 'cleanLap'); r.boon.damagedLap = false; }
    if (lapNow === totalLaps - 1 && totalLaps > 1 && !JOUST) { boonQ(r, 'finalLap'); if (r.stamina >= 50) boonQ(r, 'finalLapFresh'); }
    if (lapNow >= totalLaps && !r.finished) {
      r.finished = true; r.finishTime = raceTime; finishOrder.push(r);
      const n = finishOrder.length;
      if (n === 1) { radio.say(r === player ? 'win_player' : 'win', tok(r), raceTime, 3); cheer(1, r); }
      else if (r === player) radio.say(n <= 3 ? 'podium_player' : 'finish_back_player', { ...tok(r), n }, raceTime, 3);
      if (r === player) onPlayerFinish();
    }
  }
}

// gap along the track from a to b; on a closed track, a lap down still counts as alongside
function gap(a, b) { let g = b - a; if (PATH.closed) g = ((g % LAP) + LAP * 1.5) % LAP - LAP / 2; return g; }
function placeDebris(p) {
  const q = tp(p.s + START_S);
  p.mesh.position.set(q.x + q.nx * p.d, (p.size > 1 ? 0.3 : 0.08) + PY(p.s + START_S, p.d), q.z + q.nz * p.d);
  p.mesh.rotation.y = p.spin;
}
function hitDebris() {
  for (const p of debris) {
    if (p.vs || p.vd) { p.s += p.vs * STEP; p.d = ARENA ? p.d + p.vd * STEP : clamp(p.d + p.vd * STEP, -HALF + 0.5, HALF - 0.5); p.vs *= 0.96; p.vd *= 0.96; p.spin += (Math.abs(p.vs) + Math.abs(p.vd)) * 0.02; if (Math.abs(p.vs) + Math.abs(p.vd) < 0.3) { p.vs = p.vd = 0; } placeDebris(p); }
    if (raceTime - p.hit < 0.4) continue;
    for (const r of racers) {
      if (r.wrecked || r.v < 6) continue;
      const { f: ds, l: dd } = rel(r, p);
      if (ds < -1 || ds > 7.5 || Math.abs(dd) > 1.3 + p.size * 0.5) continue;
      // the beasts hit it first, then the wheels
      p.hit = raceTime;
      const hard = r.v / 40 * p.size;
      hurt(r, 'chariot', (COMBAT() ? 4 : 2.5) * hard, undefined, 'debris'); hurt(r, 'beasts', 2 * hard, Math.sign(dd) || 1, 'debris');
      r.v *= 1 - 0.12 * p.size; r.a += (Math.random() - 0.5) * 0.12 * p.size;
      p.vs = r.v * 0.5; p.vd = (Math.sign(dd) || 1) * rand(3, 8);
      if (ARENA) { const c = Math.cos(r.a), n = Math.sin(r.a), fw = p.vs, sd = p.vd; p.vs = c * fw - n * sd; p.vd = n * fw + c * sd; }
      const q = tp(p.s + START_S);
      for (let n = 0; n < 6; n++) emit(q.x + q.nx * p.d, 0.6, q.z + q.nz * p.d, rand(-3, 3), rand(2, 4), rand(-3, 3), pick(['#6b4526', '#3b2416', '#c9a36b']), 0.5, 0.6);
      if (r === player) { Sound.thump(0.5 * p.size); Sound.scrape(0.5); shake = Math.max(shake, 0.35 * p.size); rumble(0.5, 0.6, 150); }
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
          const p = tp(def.s + START_S);
          for (let n = 0; n < 12; n++) emit(p.x + p.nx * def.d, 1, p.z + p.nz * def.d, rand(-5, 5), rand(2, 6), rand(-5, 5), pick(['#ffb030', '#ffe070', '#6b4526', '#9e1b1b']), 0.6, 0.7);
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
    if (A === player || B === player) {
      if (strength > 0.18 && Sound.lastThump < raceTime - 0.2) { Sound.thump(strength); Sound.lastThump = raceTime; rumble(strength, strength * 0.5, 160); }
      shake = Math.max(shake, strength * 0.7);
    }
  }
  for (const r of racers) { r.debrisCd = Math.max(0, (r.debrisCd || 0) - STEP); r.bumpCd = Math.max(0, (r.bumpCd || 0) - STEP); }
}
Sound.lastThump = -9;

function updateDrafts(dt) {
  if (ARENA) { for (const r of racers) r.draft = 0; return; }
  for (const r of racers) {
    let on = 0;
    for (const o of racers) {
      if (o === r) continue;
      const ds = o.s - r.s;
      if (!o.wrecked && !o.mods.blockDraft && ds > 7 && ds < 26 && Math.abs(o.d - r.d) < 2.2 && r.v > 18) on = 1;
    }
    r.draft = lerp(r.draft, on, 1 - Math.exp(-dt * (on ? 1.2 : 3)));
  }
}

// position models in the world and animate them
const _dir = new T.Vector3(), _lanceUp = new T.Vector3(), _lanceDown = new T.Vector3(), _lanceDir = new T.Vector3(), _yAx = new T.Vector3(0, 1, 0);
// ---- beast animation (Mack 2026-11-30): see beast-anim.js for the gaits and poses
const COLD = SNOW || BIOME_ID === 'frost' || TOD === 'night' || TOD === 'dawn' || TOD === 'cavern';
const WXK = WX.mud || WX.wet ? 'wet' : WX.dust ? 'dust' : '';
function animBeast(r, m, b, bi, steerVis) {
  const sig = b.sig || (b.sig = {}), p = r.wrecked ? null : tp(r.s + START_S);
  sig.v = r.wrecked ? 0 : r.v; sig.lean = clamp((r.lat || 0) / Math.max(8, r.grip || 8), -1.4, 1.4) / 1.4; sig.skid = clamp((r.skid || 0) / 3, 0, 1);
  sig.brake = clamp(r.inp?.brake || 0, 0, 1); sig.slope = p && HILLY ? p.gy || 0 : 0; sig.whip = !!r.whip; sig.stim = r.stimT > 0;
  sig.hp = r.hp.beasts[bi] ?? 100; sig.stamina = r.stamina; sig.steer = steerVis;
  sig.mode = r.wrecked ? 'wreck' : r.finished ? 'done' : state === 'race' ? 'race' : 'gate';
  sig.place = r.finished ? finishOrder.indexOf(r) + 1 : 0; sig.doneT = r.finished ? raceTime - r.finishTime : 0;
  sig.call = state === 'countdown' && countdown < 1.2; sig.wreckT = r.wrecked ? raceTime - r.wreckTime : 0; sig.stand = !!b.anim.stand;
  // the beast on the outside of the bend works harder
  sig.outer = Math.sign(sig.lean) === -b.sx ? 1 : 0; sig.weather = WXK;
  const out = poseBeast(b, b.anim, sig, ANIM_DT);
  if (!nearCam(r, 70) || !ANIM_DT) return;
  // snorts, steam on the breath in the cold, lather when spent
  if (out.snort || (COLD && out.breath)) {
    b.head.updateMatrixWorld(true); _hv.set(0, -0.2, 0.55); b.head.localToWorld(_hv);
    const n = out.snort ? 6 : 3;
    for (let i = 0; i < n; i++) emit(_hv.x, _hv.y, _hv.z, (r.dx || 0) * r.v * 0.8 + (r.dx || 0) * rand(1, 2.5) + rand(-0.4, 0.4), rand(-0.2, 0.5), (r.dz || 0) * r.v * 0.8 + (r.dz || 0) * rand(1, 2.5) + rand(-0.4, 0.4), COLD ? '#eef2f6' : '#d8ccb4', rand(0.4, 0.8), rand(0.3, 0.55));
  }
  if (out.lather) {
    b.body.updateMatrixWorld(true); _hv.set(rand(-0.3, 0.3), rand(-0.1, 0.3), rand(0.2, 0.8)); b.body.localToWorld(_hv);
    emit(_hv.x, _hv.y, _hv.z, (r.dx || 0) * r.v * 0.9 + rand(-0.5, 0.5), rand(0.2, 1), (r.dz || 0) * r.v * 0.9 + rand(-0.5, 0.5), '#f4f0e6', rand(0.3, 0.6), rand(0.15, 0.3));
  }
}
// ---- driver animation (Mack 2026-11-30): see driver-anim.js for the poses
let ANIM_DT = 0;
const _hv = new T.Vector3(), _hv2 = new T.Vector3();
const lookYaw = (r, o) => { if (!o || o.wx === undefined || o === r) return 0; const q = rel(r, o); return Math.atan2(q.l, q.f); };
// whom a driver keeps an eye on: the rival being aimed at, one alongside, now and then the chaser
function pickLook(r) {
  if (r.javAim) return javTarget(r, r.javAim)?.o || null;
  let best = null, bd = 14, back = null, bb2 = 30;
  for (const o of racers) {
    if (o === r || o.wrecked || o.wx === undefined) continue;
    const q = rel(r, o), d = Math.hypot(q.f, q.l * 1.5);
    if (q.f > -6 && d < bd) { best = o; bd = d; }
    if (q.f < -6 && -q.f < bb2) { back = o; bb2 = -q.f; }
  }
  if (back && (r.leading || Math.random() < 0.25) && Math.random() < 0.5) return back;
  return Math.random() < 0.75 ? best : null;
}
function animDriver(r, m, dt) {
  const A = r.anim, inp = r.inp || {};
  if (!m.rig) return;
  // a pending gesture (a fist, a beckon, a roar) plays once its moment comes, if the rival is still close
  if (A.pend && raceTime >= A.pend.at) {
    const w = A.pend.who;
    if (!r.wrecked && w && w.wx !== undefined && r.wx !== undefined && Math.hypot(w.wx - r.wx, w.wz - r.wz) < 30) { animEvent(A, A.pend.kind); if (A.act) A.act.who = w; }
    A.pend = null;
  }
  if ((A.lookT -= dt) <= 0) { A.lookT = rand(1.2, 3.2); A.who = pickLook(r); }
  if (A.act?.who) A.act.look = lookYaw(r, A.act.who) || 0.001;
  if (A.shock?.who) A.shock.look = lookYaw(r, A.shock.who);
  if (A.throwT != null) { A.throwT += dt; if (A.throwT > 0.6) A.throwT = null; }
  const sig = A.sig || (A.sig = { out: {} }), wk = JOUST ? 'lance' : r.weapon;
  const wpnOn = (COMBAT() || JOUST) && !r.wrecked && (!ranged(r) || JOUST || r.javs > 0 || A.throwT != null);
  sig.mode = r.wrecked ? 'wreck' : r.finished ? 'done' : state === 'race' ? 'race' : 'gate';
  sig.place = r.finished ? finishOrder.indexOf(r) + 1 : 0; sig.doneT = r.finished ? raceTime - r.finishTime : 0;
  sig.hurt = Math.max(clamp((75 - r.hp.driver) / 60, 0, 1), 0.6 * clamp((60 - Math.min(r.hp.chariot, beastHp(r))) / 50, 0, 1));
  sig.fear = clamp((r.strain - 0.1) / 0.5, 0, 1);
  sig.lean = clamp((r.lat || 0) / Math.max(8, r.grip || 8), -1.4, 1.4) / 1.4;
  sig.skid = clamp((r.skid || 0) / 3, 0, 1);
  sig.brake = clamp(inp.brake || 0, 0, 1);
  sig.speed = r.v; sig.gait = r.phase * 2;
  sig.whip = !!r.whip;
  sig.weapon = wpnOn ? wk : null;
  sig.swing = wpnOn && r.wpnT > 0 && (wk === 'mace' || wk === 'sword') ? { t: 1 - r.wpnT / WPN_SWING, side: r.wpnDir } : null;
  sig.lance = wpnOn && wk === 'lance' ? (JOUST ? r.lance : r.clance || 0) : null;
  sig.aim = wpnOn && (wk === 'javelin' || wk === 'crossbow') && !r.ai ? r.javAim : 0;
  if (A.reload != null) { A.reload += dt / wOf(r).cd; if (A.reload >= 1) A.reload = null; }
  sig.reload = wk === 'crossbow' ? A.reload : null;
  sig.throwT = A.throwT; sig.throwSide = A.throwSide;
  sig.look = A.who && !A.who.wrecked ? lookYaw(r, A.who) : 0;
  const lo = lastOrder;
  sig.mood = ARENA || JOUST || PRACTICE || state !== 'race' ? 0 : r.leading && r.lap >= totalLaps - 1 ? 1 : lo.length > 2 && raceTime > 15 && lo[lo.length - 1] === r ? -1 : 0;
  const out = poseDriver(m.rig, A, sig, dt);
  // the weapon sits in the primary hand
  m.weapon.visible = wpnOn && out.wShow;
  if (m.weapon.userData.bolt) m.weapon.userData.bolt.visible = r.javs > 0 && A.reload == null && A.throwT == null;
  if (m.weapon.visible) { m.weapon.position.copy(out.grip); if (out.wDir && wk !== 'lance') m.weapon.quaternion.setFromUnitVectors(_yAx, out.wDir); }
  m.flask.visible = out.flask; m.hammer.visible = out.hammer;
  // the whip: the stock in the off hand, the lash trailing, or cracking out over the beasts
  m.whip.visible = m.lash.visible = !r.wrecked;
  if (!r.wrecked) {
    const up = _hv.set(-m.ps * 0.15, 0.85, -0.5).lerp(_hv2.set(0, 0.35, 1), out.lash).normalize();
    m.whip.position.copy(out.offHand); m.whip.quaternion.setFromUnitVectors(_yAx, up);
    const tx = out.offHand.x + up.x * 0.7, ty = out.offHand.y + up.y * 0.7, tz = out.offHand.z + up.z * 0.7, L = out.lash;
    // end of the lash: hanging behind, or out over the beasts' backs
    const ex = lerp(tx - m.ps * 0.2, -m.ps * 0.3, L), ey = lerp(ty - 1.1, 0.7, L), ez = lerp(tz - 0.5, 4.2, L), cx = lerp(tx, (tx + ex) / 2, L), cy = lerp(ty - 0.1, ty + 0.5, L), cz = lerp(tz - 0.4, (tz + ez) / 2, L);
    const lp = m.lash.geometry.attributes.position;
    for (let i = 0; i < 10; i++) { const k = i / 9, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k, wob = Math.sin(raceTime * 9 + k * 5) * 0.05 * k * (1 - L); lp.setXYZ(i, a * tx + b * cx + c * ex + wob, a * ty + b * cy + c * ey, a * tz + b * cz + c * ez); }
    lp.needsUpdate = true;
  }
  if (out.crack) { m.beasts.forEach((b) => beastEvent(b.anim, 'crack')); if (r === player) Sound.whip(0.45); }
  // a driver who is thrown flies clear and lands in the dirt beside the tipped car
  if (r.wrecked && r.thrownT != null) {
    r.thrownT += dt;
    const th = m.lean.rotation.z, ly = m.lean.position.y, X = -2.4, Y = 0.25 - ly, k = clamp(r.thrownT / 0.7, 0, 1), e = k * k * (3 - 2 * k);
    const tx = Math.cos(th) * X + Math.sin(th) * Y, ty = -Math.sin(th) * X + Math.cos(th) * Y;
    m.driver.position.set(lerp(m.driverBase.x, tx, e), lerp(m.driverBase.y, ty, e) + Math.sin(k * Math.PI) * 1.4, lerp(m.driverBase.z, 0.6, e));
    m.driver.rotation.z = lerp(0, Math.PI / 2 - th, e);
  }
  // a scared driver sweats: blue drops fly off the head
  if (!r.wrecked && sig.fear > 0.3 && nearCam(r, 70) && Math.random() < sig.fear * 10 * dt) {
    m.driver.updateMatrixWorld(true); _hv.copy(out.head); _hv.y += m.rig.H * 0.3; m.driver.localToWorld(_hv);
    emit(_hv.x, _hv.y, _hv.z, rand(-1.2, 1.2) + (r.dx || 0) * r.v * 0.8, rand(1, 2.5), rand(-1.2, 1.2) + (r.dz || 0) * r.v * 0.8, pick(['#5ab4ff', '#8ad0ff', '#3a90e0']), rand(0.35, 0.6), rand(0.25, 0.4));
  }
  // the consumables: the flask thrown to the beasts, the mallet's blows on the chariot
  if (out.thrown) { m.flask.updateMatrixWorld(true); m.flask.getWorldPosition(_hv); ITEM_FX.push({ kind: 'flask', r, from: _hv.clone(), t: 0, col: A.itemCol, beast: A.itemBeast || 0 }); }
  if (out.blow) {
    m.hammer.updateMatrixWorld(true); _hv.set(0, 0.44, 0); m.hammer.localToWorld(_hv);
    if (nearCam(r, 120)) for (let i = 0; i < 8; i++) poolEmit(GLOW, _hv.x, _hv.y, _hv.z, rand(-3, 3) + (r.dx || 0) * r.v, rand(1, 4), rand(-3, 3) + (r.dz || 0) * r.v, pick(SPARK), rand(0.2, 0.4), rand(0.4, 0.7));
    if (r === player) Sound.clang(0.5);
    itemGlow(r, 'chariot', A.itemCol || '#ffb040', 0);
  }
}
// small glows on whatever a consumable mends, and the flask in flight
const ITEM_FX = [], glowGeo = new T.IcosahedronGeometry(1, 1);
function itemGlow(r, where, color, delay) { ITEM_FX.push({ kind: 'glow', r, where, color, t: -delay, mesh: null }); }
function partPos(r, where, out) {
  const m = r.model;
  if (where === 'driver') { out.set(0, m.rig.H * 1.1, 0); m.driver.localToWorld(out); }
  else if (where === 'chariot') { out.set(0, 0.9, 0.3); m.lean.localToWorld(out); }
  else { const b = m.beasts[+where.slice(5)] || m.beasts[0]; out.set(0, 1.4, 0); b.group.localToWorld(out); }
  return out;
}
function updateItemFx(dt) {
  for (let i = ITEM_FX.length - 1; i >= 0; i--) {
    const f = ITEM_FX[i]; f.t += dt;
    if (f.kind === 'flask') {
      if (!f.mesh) { f.mesh = new T.Mesh(new T.IcosahedronGeometry(0.13, 0), M(f.col || '#58d878')); scene.add(f.mesh); }
      const k = Math.min(1, f.t / 0.4), to = partPos(f.r, 'beast' + f.beast, _hv2);
      f.mesh.position.set(lerp(f.from.x, to.x, k), lerp(f.from.y, to.y, k) + Math.sin(k * Math.PI) * 1.2, lerp(f.from.z, to.z, k)); f.mesh.rotation.x += dt * 14;
      if (k >= 1) {
        scene.remove(f.mesh); f.mesh.geometry.dispose(); ITEM_FX.splice(i, 1);
        for (let n = 0; n < 16; n++) emit(to.x, to.y, to.z, rand(-3, 3), rand(1, 4), rand(-3, 3), pick([f.col || '#58d878', '#e8f0e0', '#9ae0a8']), rand(0.4, 0.8), rand(0.3, 0.6));
        itemGlow(f.r, 'beast' + f.beast, f.col || '#58d878', 0);
        const hb = f.r.model.beasts[f.beast]; if (hb) beastEvent(hb.anim, 'shake'); // the salved beast shakes itself out
      }
      continue;
    }
    if (f.t < 0) continue;
    const D = 1.1, k = f.t / D;
    if (!f.mesh) { f.mesh = new T.Mesh(glowGeo, new T.MeshBasicMaterial({ color: f.color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); scene.add(f.mesh); }
    if (k >= 1 || f.r.wrecked) { scene.remove(f.mesh); f.mesh.material.dispose(); ITEM_FX.splice(i, 1); continue; }
    partPos(f.r, f.where, f.mesh.position);
    const sz = f.where === 'driver' ? 0.6 : f.where === 'chariot' ? 0.75 : 0.8;
    f.mesh.scale.setScalar(sz * (0.7 + 0.5 * k)); f.mesh.material.opacity = 0.3 * Math.sin(Math.min(1, k) * Math.PI);
    if (nearCam(f.r, 120) && Math.random() < 25 * dt) { const p = f.mesh.position; poolEmit(GLOW, p.x + rand(-0.6, 0.6), p.y + rand(-0.4, 0.4), p.z + rand(-0.6, 0.6), (f.r.dx || 0) * f.r.v, rand(1, 2.5), (f.r.dz || 0) * f.r.v, f.color, rand(0.4, 0.7), rand(0.3, 0.5)); }
  }
}
function placeRacers(dt) {
  for (const r of racers) {
    const p = tp(r.s + START_S);
    const x = p.x + p.nx * r.d, z = p.z + p.nz * r.d;
    const ca = Math.cos(r.a), sa = Math.sin(r.a);
    const dx = p.tx * ca + p.nx * sa, dz = p.tz * ca + p.nz * sa;
    r.wx = x; r.wz = z; r.dx = dx; r.dz = dz; r.sxw = p.nx * ca - p.tx * sa; r.szw = p.nz * ca - p.tz * sa;
    const m = r.model;
    if (HILLY) {
      // follow the road: pitch up and down the slope, roll with the bank
      const y = PY(r.s + START_S, r.d), lat = Math.abs(p.b) && PY(r.s + START_S, r.d + 1) - y, fwd = p.gy * ca + lat * sa, side = lat * ca - p.gy * sa;
      r.wy = y; m.root.rotation.order = 'YXZ';
      m.root.rotation.x = lerp(m.root.rotation.x, -Math.atan(fwd), 0.3); m.root.rotation.z = lerp(m.root.rotation.z, Math.atan(side), 0.3);
    } else r.wy = 0;
    m.root.position.set(x, r.wy, z);
    m.root.rotation.y = Math.atan2(dx, dz);
    const steerVis = r === player ? input.steer : (r.lastSteer || 0);
    m.aura.visible = !!(r.abAct && !r.wrecked);
    if (m.aura.visible) { m.aura.material.color.set(ABILITIES[r.abAct.id].color); m.aura.material.opacity = 0.35 + 0.3 * Math.sin(raceTime * 9) ** 2; }
    if (r.wrecked) {
      // tipped chariot, beasts down in the dirt
      m.lean.rotation.z = lerp(m.lean.rotation.z, 1.25, 0.08); m.lean.position.y = lerp(m.lean.position.y, 0.6, 0.08);
      // some beasts stay down; others stagger back up and stand, heads low
      m.beasts.forEach((b, bi) => {
        const up = b.anim.stand && raceTime - r.wreckTime > 2.6;
        b.group.rotation.z = lerp(b.group.rotation.z, up ? 0 : bi ? -1.4 : 1.4, up ? 0.03 : 0.06); b.group.position.y = lerp(b.group.position.y, up ? 0 : 0.5, 0.06);
        animBeast(r, m, b, bi, 0);
      });
      m.reins.visible = false;
      animDriver(r, m, ANIM_DT);
      continue;
    }
    // body roll toward the outside wheel of the bend, more when the beasts slide wide
    const latN = clamp((r.lat || 0) / Math.max(8, r.grip), -1.4, 1.4), bendSign = Math.sign(r.lat || 0);
    m.lean.rotation.z = lerp(m.lean.rotation.z, latN * 0.07 + bendSign * Math.min(4, r.skid || 0) * 0.02 + steerVis * 0.02 * Math.min(1, r.v / 20) - (r.ramT > 0 ? r.ramDir * 0.12 : 0), 0.2);
    animDriver(r, m, ANIM_DT);
    if (!m.weapon.visible) {}
    else if (JOUST) {
      // raised and upright, or lowered diagonally across the partition; it sags if held down too long
      const droop = clamp(((r.lanceHeld || 0) - LANCE_COUCH) / 1.5, 0, 1) * 0.3;
      _lanceUp.set(-m.ps * 0.25, 0.75, -0.65).normalize(); _lanceDown.set(Math.sin(LANCE_ANGLE), 0.02 - droop, Math.cos(LANCE_ANGLE)).normalize();
      _lanceDir.copy(_lanceUp).lerp(_lanceDown, r.lance).normalize();
      m.weapon.quaternion.setFromUnitVectors(_yAx, _lanceDir);
    } else if (m.weapon.visible && r.weapon === 'lance') {
      // the Combat lance: upright, or lowered forward-diagonal to the side it is held
      const sd = r.clDir || 1, droop = clamp(((r.clHeld || 0) - 1.5) / 3, 0, 1) * 0.12;
      _lanceUp.set(-m.ps * 0.25, 0.75, -0.65).normalize(); _lanceDown.set(Math.sin(CL_ANGLE) * sd, 0.05 - droop, Math.cos(CL_ANGLE)).normalize();
      _lanceDir.copy(_lanceUp).lerp(_lanceDown, r.clance || 0).normalize();
      m.weapon.quaternion.setFromUnitVectors(_yAx, _lanceDir);
    }
    r.phase += r.v * dt * 0.42;
    m.beasts.forEach((b, bi) => {
      animBeast(r, m, b, bi, steerVis);
      b.group.rotation.y = lerp(b.group.rotation.y, steerVis * 0.18, 0.15);
    });
    m.wheels.forEach((w) => { w.rotation.x += (r.v * dt) / 0.78; });
    m.cape.rotation.x = 0.15 + Math.min(1.1, r.v / 30) + Math.sin(raceTime * 14 + r.phase) * 0.08;
    // reins from driver's hands to the beasts' heads
    const pos = m.reins.geometry.attributes.position;
    m.root.updateMatrixWorld(true);
    m.beasts.forEach((b, bi) => b.rings.forEach((ring, ri) => {
      const i = (bi * 2 + ri) * 2;
      m.root.worldToLocal(m.hands[bi].getWorldPosition(_rv)); pos.setXYZ(i, _rv.x, _rv.y, _rv.z);
      m.root.worldToLocal(ring.getWorldPosition(_rv)); pos.setXYZ(i + 1, _rv.x, _rv.y, _rv.z);
    }));
    pos.needsUpdate = true; m.reins.geometry.computeBoundingSphere();
    // dust from the hooves
    const camD = Math.hypot(x - camera.position.x, z - camera.position.z), near = camD < 120;
    // detailed models up close, lighter ones further off (with a little slack so they don't flicker)
    const far = m.far ? camD > 34 : camD > 40;
    if (far !== m.far) { m.far = far; setDriverDetail(m.driver, far); m.beasts.forEach((b) => setBeastDetail(b.group, far)); }
    if (near && r.v > 8 && Math.random() < r.v / 60) {
      const bx = x + dx * 4.2 + (Math.random() - 0.5) * 2 * p.nx, bz = z + dz * 4.2 + (Math.random() - 0.5) * 2 * p.nz;
      emit(bx, 0.3, bz, -dx * r.v * 0.15 + rand(-1, 1), rand(1.5, 3.5), -dz * r.v * 0.15 + rand(-1, 1), terrainAt(r.s + START_S).dust, rand(0.5, 1.0), rand(0.7, 1.3));
    }
    if (r.wallHit > 0 && near) {
      for (let i = 0; i < 2; i++) emit(x - p.nx * Math.sign(r.d) * -1.3, 0.8, z - p.nz * Math.sign(r.d) * -1.3, rand(-3, 3), rand(2, 5), rand(-3, 3), pick(['#ffb030', '#ffe070', '#ff7020']), 0.35, 0.5);
    }
    if (r.skid > 1 && near && Math.random() < 0.5) emit(x, 0.2, z, rand(-2, 2), rand(1, 2), rand(-2, 2), '#e0c898', 0.8, 1.2);
    // hoofbeats
    if (near && r.v > 1) {
      const beat = Math.floor((r.phase) / Math.PI);
      if (beat !== r.lastHoof) {
        r.lastHoof = beat;
        const dist = Math.hypot(x - camera.position.x, z - camera.position.z);
        Sound.hoof(clamp(1 - dist / 120, 0, 1) * (r === player ? 1 : 0.6), hoofSurf(r));
      }
    }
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
  const ca = Math.cos(r.a), sa = Math.sin(r.a);
  let ms = r.v * ca, md = r.v * sa;
  // past the grip limit the beasts skid out of the turn and scrub speed
  if (r.slide > 0) { const k = Math.sign(lat) * r.slide * AI.drift * focus; ms += sa * k; md -= ca * k; r.v -= r.slide * AI.scrub * focus * dt; r.stamina = Math.max(0, r.stamina - r.slide * 0.6 * dt); }
  // side ram: a hard lurch to the chosen side
  if (r.ramT > 0) { r.ramT -= dt; ms -= sa * r.ramDir * RAM.lurch; md += ca * r.ramDir * RAM.lurch; }
  if (GUST && r.v > 6) md += GUST * (0.6 + 0.4 * Math.sin(raceTime * 0.9 + r.phase)) * (r.mods.handle > 1 ? 0.8 : 1);
  if (POOLS.length && r.v > 10) for (const pl of POOLS) if (Math.hypot(r.s - pl.s, r.d - pl.d) < pl.r * 0.85) {
    r.v -= (pl.mud ? 9 : 4) * dt * (r.v / 30);
    if (Math.random() < (pl.mud ? 3 : 1.6) * dt) r.a += (Math.random() - 0.5) * (pl.mud ? 0.22 : 0.14) * focus;
    break;
  }
  if (ter.rough > 0.1 && r.v > 8) r.a += (Math.random() - 0.5) * ter.rough * 0.9 * focus * dt * (r.v / 40) * (1 - fv(r, 'rough'));
  if (r.strain > 0.15 && r.v > 8) r.a += (Math.random() - 0.5) * r.strain * 0.9 * focus * dt * (r.v / 40);
  r.s += ms * dt; r.d += md * dt;
  arenaWalls(r, dt);
  r.v = Math.max(0, r.v);
}
// walls and obstacles: the chariot and the beasts are each a solid circle. A glancing hit
// slides along; driving straight in stops you dead and hurts.
function arenaWalls(r, dt) {
  r.wallHit = 0;
  for (const [off, part] of [[0, 'chariot'], [5, 'beasts']]) {
    const ca = Math.cos(r.a), sa = Math.sin(r.a), u = r.s + ca * off, v = r.d + sa * off, rad = 1.5, f = ARENA.free(u, v);
    if (f <= -rad) continue;
    const [nu, nv] = ARENA.grad(u, v), pen = f + rad;
    r.s -= nu * pen; r.d -= nv * pen;
    const vn = r.v * (ca * nu + sa * nv);
    if (vn <= 0.2) continue;
    if (vn > r.v * 0.75) r.v *= 0.3;
    else { const ts = r.v * ca - nu * vn, td = r.v * sa - nv * vn, sp = Math.hypot(ts, td); if (sp > 0.5) r.a = wrapA(r.a + clamp(wrapA(Math.atan2(td, ts) - r.a), -0.5, 0.5)); r.v = sp * 0.94; }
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
  return { s, t, pu, pv, qu, qv, dist: Math.hypot(qu - pu, qv - pv) };
}
const TO_REAR = ZONE.rear[0], TO_FRONT = 6.2, BODY_R = 1.35;
const body = (r) => { const c = Math.cos(r.a), n = Math.sin(r.a); return [[r.s + c * TO_REAR, r.d + n * TO_REAR], [r.s + c * TO_FRONT, r.d + n * TO_FRONT]]; };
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
    const nu = q.dist > 1e-4 ? (q.qu - q.pu) / q.dist : Math.cos(A.a + Math.PI / 2), nv = q.dist > 1e-4 ? (q.qv - q.pv) / q.dist : Math.sin(A.a + Math.PI / 2), pen = rA + rB - q.dist + 0.02;
    const mA = A.wrecked ? 0 : B.wrecked ? 1 : 0.5, mB = 1 - mA;
    A.s -= nu * pen * mA; A.d -= nv * pen * mA; B.s += nu * pen * mB; B.d += nv * pen * mB;
    const vAu = A.v * Math.cos(A.a), vAv = A.v * Math.sin(A.a), vBu = B.v * Math.cos(B.a), vBv = B.v * Math.sin(B.a);
    const intoA = vAu * nu + vAv * nv, intoB = -(vBu * nu + vBv * nv), closing = intoA + intoB;
    let strength = 0.15;
    if (closing > 0) {
      // trade the closing speed: each loses its share along the line between them
      const nAu = vAu - nu * closing * (B.wrecked ? 1 : 0.55), nAv = vAv - nv * closing * (B.wrecked ? 1 : 0.55);
      const nBu = vBu + nu * closing * (A.wrecked ? 1 : 0.55), nBv = vBv + nv * closing * (A.wrecked ? 1 : 0.55);
      if (!A.wrecked) A.v = Math.max(0, nAu * Math.cos(A.a) + nAv * Math.sin(A.a));
      if (!B.wrecked) B.v = Math.max(0, nBu * Math.cos(B.a) + nBv * Math.sin(B.a));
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
          for (let n = 0; n < 12; n++) emit(q.qu, 1, -q.qv, rand(-5, 5), rand(2, 6), rand(-5, 5), pick(['#ffb030', '#ffe070', '#6b4526', '#9e1b1b']), 0.6, 0.7);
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
      const c = Math.cos(att.a), n = Math.sin(att.a); def.s -= n * dir * 1.6; def.d += c * dir * 1.6; def.a = wrapA(def.a + dir * 0.18); def.v *= 0.92;
      strength = 1;
    }
    // a scrape counts toward a kill too: whoever it was with gets the credit if it finishes you
    if (strength < 1 && strength > 0.4) for (const [r, o] of [[A, B], [B, A]]) if (!r.wrecked && (r.bumpCd || 0) <= 0) { if (!o.wrecked && raceTime - r.lastHitAt > 1) { r.lastHitBy = o; r.lastHitAt = raceTime; } hurt(r, 'chariot', strength * 1.4, undefined, 'bump'); r.bumpCd = 0.6; }
    if (strength > 0.3) for (const r of [A, B]) if (!r.wrecked) boonQ(r, 'contact');
    if (A === player || B === player) {
      if (strength > 0.18 && Sound.lastThump < raceTime - 0.2) { Sound.thump(strength); Sound.lastThump = raceTime; rumble(strength, strength * 0.5, 160); }
      shake = Math.max(shake, strength * 0.7);
    }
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
    for (const o of foes) { const d = Math.hypot(o.s - r.s, o.d - r.d), sc = (prey(r, o) * (o === r.lastHitBy && raceTime - r.lastHitAt < 6 ? 1.6 : 1)) / (d + 30); if (sc > bs) { bs = sc; best = o; } }
    if (best !== r.tgt) r.charge = Math.random() < 0.2 + Math.max(0, P.ag) * 0.3 + (ranged(r) && r.javs <= 0 ? 0.3 : 0);
    r.tgt = best;
  }
  const o = r.tgt, hp = Math.min(r.hp.chariot, r.hp.driver, beastHp(r));
  let near = null, nd = 1e9;
  for (const x of foes) { const d = Math.hypot(x.s - r.s, x.d - r.d); if (d < nd) { nd = d; near = x; } }
  if (r.retreatT > 0) r.retreatT -= STEP;
  else if (near && nd < 28 && hp < 30 + Math.max(0, P.ca) * 18 - Math.max(0, P.ag) * 14 && Math.random() < 1.5 * STEP) r.retreatT = rand(2.5, 4.5);
  // a scrum at walking pace helps nobody: if we are stuck, break out and come round again
  r.stuckT = r.v < 5 ? (r.stuckT || 0) + STEP : Math.max(0, (r.stuckT || 0) - STEP * 2);
  if (r.stuckT > 1.2) { r.breakT = rand(1.4, 2.4); r.stuckT = 0; }
  if (r.breakT > 0) r.breakT -= STEP;
  let gu = ARENA.centre[0], gv = ARENA.centre[1], dist = 99, alongside = false;
  if ((r.retreatT > 0 || r.breakT > 0) && near) {
    // break away toward the open ground furthest from the nearest threat
    let bestS = -1e9;
    for (let k = 0; k < 10; k++) {
      const a = r.a + (k - 4.5) * 0.5, u = r.s + Math.cos(a) * 26, v = r.d + Math.sin(a) * 26, sc = Math.min(-ARENA.free(u, v), 18) + Math.hypot(u - near.s, v - near.d) * 0.6;
      if (sc > bestS) { bestS = sc; gu = u; gv = v; }
    }
  } else if (o) {
    dist = Math.hypot(o.s - r.s, o.d - r.d);
    const oc = Math.cos(o.a), on = Math.sin(o.a), side = rel(o, r).l >= 0 ? 1 : -1, lead = Math.min(1, dist / 35) * o.v;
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
  const desired = Math.atan2(gv - r.d, gu - r.s);
  let err = wrapA(desired - r.a);
  // feel ahead for walls and obstacles
  const look = 7 + r.v * 0.7, probe = (a) => -ARENA.free(r.s + Math.cos(a) * look, r.d + Math.sin(a) * look), ahead = probe(r.a);
  if (ahead < 5) { const L = probe(r.a + 0.8), R = probe(r.a - 0.8); err = (L > R ? 1 : -1) * Math.max(Math.abs(err), 1.1); }
  const steer = clamp(err * 2.4, -1, 1);
  let want = r.top * (1 - clamp(Math.abs(err) / 2.6, 0, 0.45)) * (0.92 + r.aggro * 0.1) * (1 + r.dk.pace);
  if (ahead < 2) want *= 0.5;
  // alongside, keep rolling and strike in passing rather than parking next to them
  if (alongside && !r.charge && o && !(r.breakT > 0)) want = Math.max(14, Math.min(want, o.v + 4 + (rel(o, r).f < 0 ? 2 : -1)));
  const throttle = r.v < want ? 1 : r.v < want + 1 ? 0.3 : 0, brake = r.v > want + 4 ? 0.7 : 0;
  const whip = !r.finished && r.stamina > (r.retreatT > 0 ? 12 : 45) && Math.abs(err) < 0.35 && (r.retreatT > 0 || r.charge || (o && dist > 14 && dist < 70));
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
      big(w === player ? 'LAST ONE STANDING!' : w.house.toUpperCase() + ' WINS', 2400); cheer(1, w); if (w === player) { Sound.horn(); Sound.winCry(); rumble(0.6, 0.6, 400); }
      endTimer = 0; return;
    }
    // no stalemates: after ARENA_LIMIT the fittest still standing takes it
    if (raceTime < ARENA_LIMIT || !standing.length) return;
  }
  const ord = arenaStandings().filter((r) => RESPAWN || !r.wrecked);
  ord.forEach((r, i) => { if (RESPAWN) r.wrecked = false; r.finished = true; r.finishTime = raceTime + i * 0.01; finishOrder.push(r); });
  big(ord[0] === player ? 'VICTORY!' : 'TIME!', 2200); Sound.horn(); endTimer = 0;
}
// respawns (test page): back in at the start point furthest from anyone, freshly patched up
function respawn(r) {
  let best = null, bd = -1;
  for (const p of ARENA.spawns(Math.max(8, racers.length + 2))) {
    let d = 999; for (const o of racers) if (o !== r && !o.wrecked) d = Math.min(d, Math.hypot(o.s - p.u, o.d - p.v));
    if (d > bd) { bd = d; best = p; }
  }
  r.wrecked = false; r.s = best.u; r.d = best.v; r.a = best.a; r.v = 0; r.slide = 0; r.skid = 0; r.spawnT = 2;
  r.hp = { driver: 100, chariot: 100, beasts: r.hp.beasts.map(() => 100) }; r.stamina = 100; r.javs = ammoOf(r.weapon); r.clance = 0; r.clHeld = 0; r.lowchariot = r.lowdriver = false;
  r.st.deaths = (r.st.deaths || 0) + 1; r.lastHitBy = null; r.killedBy = null; r.tgt = null; r.retreatT = 0;
  const w = wrecks.indexOf(r); if (w >= 0) wrecks.splice(w, 1);
  const m = r.model; m.lean.rotation.z = 0; m.lean.position.y = 0; m.beasts.forEach((b) => { b.group.rotation.z = 0; b.group.position.y = 0; b.anim.ev = []; }); m.reins.visible = true; m.weapon.visible = COMBAT();
  m.driver.position.copy(m.driverBase); m.driver.rotation.set(0, 0, 0); r.thrownT = null;
  if (r === player) big('BACK IN!', 1200);
}
// a random spot on open ground (f: how far in from any wall)
function arenaPoint(f) {
  const b = PATH.bounds;
  for (let k = 0; k < 40; k++) { const u = rand(b.minX, b.maxX), v = rand(-b.maxZ, -b.minZ); if (ARENA.free(u, v) < f) return [u, v]; }
  return ARENA.centre.slice();
}
let arenaMapImg = null;
function arenaMapCanvas() {
  const c = document.createElement('canvas'); c.width = 300; c.height = 180;
  const g = c.getContext('2d'), img = g.createImageData(300, 180), cx = (MB.minX + MB.maxX) / 2, cz = (MB.minZ + MB.maxZ) / 2;
  for (let py = 0; py < 180; py++) for (let px = 0; px < 300; px++) {
    const x = (px - 150) * MS + cx, z = (py - 90) * MS + cz, reg = ARENA.region(x, -z), i = (py * 300 + px) * 4;
    let col = null;
    if (reg < 0) col = ARENA.solid(x, -z) < 0 ? [40, 28, 20] : [201, 163, 107];
    else if (reg < MS * 2.5) col = [0, 0, 0];
    if (col) { img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 235; }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// The arena's ground, walls, stands and dressing: Wilderness or Urban from the venue system.
function polyRibbon(run, oA, oB, yA, yB, color, mat) {
  const pos = [], col = [], P = run.pts, n = P.length, m = run.closed ? n : n - 1;
  const at = (p, o, y) => [p.u + p.nu * o, y, -(p.v + p.nv * o)];
  for (let i = 0; i < m; i++) {
    const a = P[i], b = P[(i + 1) % n], p1 = at(a, oA, yA), p2 = at(a, oB, yB), p3 = at(b, oA, yA), p4 = at(b, oB, yB);
    pos.push(...p1, ...p3, ...p2, ...p2, ...p3, ...p4);
    tmpC.set(color(i)); for (let v = 0; v < 6; v++) col.push(tmpC.r, tmpC.g, tmpC.b);
  }
  if (!pos.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const mesh = new T.Mesh(g, mat || LM({ vertexColors: true, flatShading: true, side: T.DoubleSide })); mesh.receiveShadow = true; scene.add(mesh);
  return mesh;
}
const runLen = (run) => { let L = 0; for (let i = 1; i < run.pts.length; i++) L += Math.hypot(run.pts[i].u - run.pts[i - 1].u, run.pts[i].v - run.pts[i - 1].v); return L; };
function arenaStand(run, awningA, awningB) {
  const tiers = 5, tw = 2.2, th = 1.3, base = 2.8, back = base + tiers * tw;
  for (let t = 0; t < tiers; t++) {
    const oA = base + t * tw, oB = base + (t + 1) * tw;
    polyRibbon(run, oA, oB, (t + 1) * th, (t + 1) * th, (i) => (i % 2 ? '#bfae88' : '#b3a27c'));
    polyRibbon(run, oA, oA, t * th, (t + 1) * th, () => '#8e7d5d');
  }
  polyRibbon(run, back, back, 0, tiers * th + 6.4, () => '#7a6a4c');
  polyRibbon(run, base - 0.5, back + 0.6, tiers * th + 4.6, tiers * th + 6.6, (i) => (i % 2 ? awningA : awningB));
  for (let i = 0; i < run.pts.length; i += 6) { const p = run.pts[i], post = box(0.4, tiers * th + 4.6, 0.4, M('#5b4630')); post.position.set(p.u + p.nu * (base - 0.5), (tiers * th + 4.6) / 2, -(p.v + p.nv * (base - 0.5))); scene.add(post); }
  // spectators
  const spots = [], gapS = Math.max(1, (runLen(run) * tiers) / 1500);
  const P = run.pts, n = P.length, m = run.closed ? n : n - 1;
  for (let t = 0; t < tiers; t++) for (let i = 0; i < m; i++) {
    const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b.u - a.u, b.v - a.v);
    for (let k = 0; k < L; k += gapS) {
      if (Math.random() < 0.18) continue;
      const f = k / L, u = a.u + (b.u - a.u) * f, v = a.v + (b.v - a.v) * f, o = base + t * tw + 1.1 + rand(-0.2, 0.2);
      spots.push({ x: u + a.nu * o, z: -(v + a.nv * o), y: (t + 1) * th + 0.45, ry: Math.atan2(-a.nu, a.nv), ph: Math.random() * 6.28 });
    }
  }
  if (!spots.length) return;
  const bodies = new T.InstancedMesh(new T.BoxGeometry(0.62, 0.9, 0.5), LM({ flatShading: true }), spots.length), heads = new T.InstancedMesh(new T.BoxGeometry(0.36, 0.36, 0.36), LM({ flatShading: true }), spots.length);
  const cloth = ['#9e1b1b', '#e6dcc4', '#1f4fa8', '#2f6a2c', '#c8781e', '#5e2b82', '#d8c070', '#6b4a2b', '#16756e', '#bbbbbb'], skin = ['#e8c39e', '#c99a6e', '#8d5a3a', '#5c3a24', '#f0d2b4'];
  spots.forEach((sp, i) => { bodies.setColorAt(i, tmpC.set(pick(cloth))); heads.setColorAt(i, tmpC.set(pick(skin))); });
  scene.add(bodies, heads); crowd.push({ spots, bodies, heads }); updateCrowd(0, 0);
}
// cut a run into the stretches that pass a test, keeping a closed loop whole when all of it does
function splitRun(run, ok, min = 6) {
  const keep = run.pts.map(ok), out = [];
  if (keep.every(Boolean)) return [run];
  const n = run.pts.length, start = run.closed ? (keep.findIndex((k, i) => !k && keep[(i + 1) % n]) + 1) % n : 0;
  let cur = [];
  for (let k = 0; k < n; k++) { const i = (start + k) % n; if (keep[i]) cur.push(run.pts[i]); else { if (cur.length >= min) out.push({ pts: cur, closed: false, src: run.src }); cur = []; } }
  if (cur.length >= min) out.push({ pts: cur, closed: false, src: run.src });
  return out;
}
function arenaObstacle(o) {
  const urban = !!SET.street, stone = M(VENUE.stone), stone2 = M(new T.Color(VENUE.stone).multiplyScalar(0.8).getStyle()), wood = M('#6b4a2b'), g = new T.Group();
  if (o.t === 'c') {
    if (urban || SET.cavern) {
      // a column on a plinth, banded in the host's colours
      g.add(at(new T.Mesh(new T.CylinderGeometry(o.r + 0.6, o.r + 0.9, 1.2, 8), stone2), 0, 0.6));
      g.add(at(new T.Mesh(new T.CylinderGeometry(o.r * 0.8, o.r * 0.9, 8, 8), stone), 0, 5));
      g.add(at(new T.Mesh(new T.CylinderGeometry(o.r * 0.82, o.r * 0.82, 0.8, 8), M(VENUE.banners[0])), 0, 6.5));
      g.add(at(new T.Mesh(new T.CylinderGeometry(o.r + 0.5, o.r * 0.8, 1.1, 8), stone2), 0, 9.5));
    } else {
      // a standing stone among boulders
      const rock = M(pick(BIOME.hills)), m = new T.Mesh(new T.DodecahedronGeometry(o.r, 0), rock); m.scale.set(1, 1.3, 1); m.position.y = o.r * 0.7; g.add(m);
      for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.DodecahedronGeometry(o.r * 0.35, 0), rock); const a = i * 2.1; b.position.set(Math.cos(a) * o.r * 0.9, o.r * 0.2, Math.sin(a) * o.r * 0.9); g.add(b); }
    }
  } else {
    const w = o.hu * 2, d = o.hv * 2;
    if (o.kind === 'wall') {
      if (urban || SET.cavern) { g.add(at(box(w, 1.6, d, stone), 0, 0.8)); g.add(at(box(w + 0.3, 0.3, d + 0.3, M(VENUE.banners[0])), 0, 1.75)); }
      else { g.add(at(box(w, 1.1, d, wood), 0, 0.55)); for (let x = -w / 2 + 1; x < w / 2; x += 2.2) g.add(at(box(0.35, 1.9, 0.35, wood), x, 0.95)); }
    } else if (urban || SET.cavern) {
      // a stack of crates under an awning
      g.add(at(box(w, 2.4, d, wood), 0, 1.2)); g.add(at(box(w * 0.6, 1.6, d * 0.6, M('#8a6a42')), 0, 3.2));
      g.add(at(box(w + 1, 0.3, d + 1, M(VENUE.banners[1] || VENUE.banners[0])), 0, 4.4));
    } else {
      const rock = M(pick(BIOME.hills)), m = new T.Mesh(new T.DodecahedronGeometry(Math.max(o.hu, o.hv) * 1.15, 0), rock); m.scale.set(1, 0.75, 1); m.position.y = o.hu * 0.6; g.add(m);
    }
    g.rotation.y = o.ang;
  }
  g.position.set(o.u, 0, -o.v); scene.add(g); statics.push(g);
}
function buildArenaWorld() {
  const A = ARENA, ter = TERRAIN[A.terrain] || TERRAIN.dirt, mat = roadMat(A.terrain);
  let road = new T.Color(ter.road[0]); if (WX.mud) road.lerp(new T.Color(TERRAIN.mud.road[0]), WX.mud); if (WX.wet) road.multiplyScalar(WX.wet);
  // the floor: one piece per shape, textured in world space so they meet without a seam
  const geos = [];
  const put = (geo, x, z, rot = 0) => { geo.rotateX(-Math.PI / 2); if (rot) geo.rotateY(rot); geo.translate(x, 0.02, z); geos.push(geo.toNonIndexed()); };
  for (const sh of A.shapes) {
    if (sh.t === 'c') put(new T.CircleGeometry(sh.r, 64), sh.u, -sh.v);
    else if (sh.t === 'r') put(new T.PlaneGeometry(sh.hu * 2, sh.hv * 2), sh.u, -sh.v);
    else {
      for (let i = 0; i < sh.pts.length - 1; i++) { const [u0, v0] = sh.pts[i], [u1, v1] = sh.pts[i + 1], L = Math.hypot(u1 - u0, v1 - v0); put(new T.PlaneGeometry(L, sh.w * 2), (u0 + u1) / 2, -(v0 + v1) / 2, Math.atan2(v1 - v0, u1 - u0)); }
      for (const [u, v] of sh.pts) put(new T.CircleGeometry(sh.w, 20), u, -v);
    }
  }
  for (const g of geos) {
    const p = g.attributes.position, uv = [], col = [];
    for (let i = 0; i < p.count; i++) { uv.push(p.getX(i) / 12, p.getZ(i) / 12); const k = 0.95 + ((Math.floor(p.getX(i) / 9) + Math.floor(p.getZ(i) / 9)) % 2) * 0.05; col.push(road.r * k, road.g * k, road.b * k); }
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  }
  const floor = new T.Mesh(mergeGeometries(geos), mat); floor.receiveShadow = true; scene.add(floor);
  // walls round the edge, kerbs inside, a verge outside; gate posts where a wall ends
  const runs = A.outline(), kerb = VENUE.banners[0];
  const wallA = new T.Color(VENUE.stone).multiplyScalar(0.85).getStyle(), wallB = new T.Color(VENUE.stone).multiplyScalar(0.75).getStyle();
  for (const run of runs) {
    polyRibbon(run, -1.1, 0, 0.05, 0.05, (i) => (i % 2 ? '#e9e0cc' : kerb));
    polyRibbon(run, 1.3, 3.2, 0.012, 0.012, () => BIOME.verge);
    const w = polyRibbon(run, 0.2, 0.2, 0, 1.5, (i) => (i % 2 ? wallA : wallB)); if (w) w.castShadow = true;
    polyRibbon(run, 0.2, 1.3, 1.5, 1.5, () => wallB);
    polyRibbon(run, 1.3, 1.3, 0, 1.5, () => wallB);
    if (!run.closed) for (const p of [run.pts[0], run.pts.at(-1)]) { const post = box(2, 2.4, 2, M(VENUE.stone)); post.position.set(p.u + p.nu * 0.8, 1.2, -(p.v + p.nv * 0.8)); scene.add(post); statics.push(post); }
  }
  // stands round the open ground (not along the paths), wherever there is room behind the wall
  const [awA, awB] = VENUE.awning, D = 2.8 + 5 * 2.2 + 1.5;
  let standK = 0;
  const hasStand = [];
  for (const run of runs) {
    if (run.src === 'p') continue;
    for (const part of splitRun(run, (p) => A.region(p.u + p.nu * D, p.v + p.nv * D) > D * 0.8 && A.region(p.u + p.nu * D * 0.5, p.v + p.nv * D * 0.5) > D * 0.35)) { arenaStand(part, standK++ % 2 ? awB : awA); hasStand.push(part); }
  }
  // banners on poles behind the wall, and torches when it is dark
  const dark = TOD === 'night' || TOD === 'dusk' || SET.cavern;
  for (const run of runs) for (let i = 2; i < run.pts.length; i += 8) {
    const p = run.pts[i], x = p.u + p.nu * 2, z = -(p.v + p.nv * 2);
    if (i % 16 === 2) { const g = new T.Group(); g.add(at(box(0.3, 9, 0.3, M('#3b2416')), 0, 4.5)); g.add(at(box(0.1, 3.2, 1.8, M(pick(VENUE.banners))), 0, 7.2, 1)); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-p.nu, p.nv); scene.add(g); statics.push(g); }
    else if (dark) brazier(x, 2.6, z);
  }
  for (const o of A.obstacles) arenaObstacle(o);
  // beyond the stands: a street of the host's buildings (Urban) or trees and wild ground
  const away = (x, z) => A.region(x, -z);
  if (SET.street) {
    const placed = [];
    for (const run of runs) for (let i = 0; i < run.pts.length; i += 3) {
      const kind = SET.street[(i / 3 + placed.length) % SET.street.length], foot = FOOT[kind] || 7, p = run.pts[i];
      const off = (run.src === 'p' ? 8 : D + 4) + foot * 0.7, u = p.u + p.nu * off, v = p.v + p.nv * off;
      if (A.region(u, v) < off * 0.8 || placed.some((q) => Math.hypot(q[0] - u, q[1] - v) < q[2] + foot * 1.1)) continue;
      const g = buildArch(kind, VENUE, kind === 'ih_lava' ? LAVA : VC, Math.random);
      if (!g) continue;
      g.position.set(u, 0, -v); g.rotation.y = Math.atan2(-p.nu, p.nv); scene.add(g); ground(g, foot * 0.5); statics.push(g); placed.push([u, v, foot]);
      if (kind === 'ih_lava') glow(g.position.x, g.position.y + 2, g.position.z, 34, '#ff6a20', 1.6);
    }
  }
  const kind = SET.trees === undefined ? BIOME.trees : SET.trees, leafs = (LEAFS[kind] || LEAFS.cypress).map((c) => M(c)), b = PATH.bounds;
  const count = kind ? Math.round(320 * (SET.treeK ?? 1) * (SET.street ? 0.4 : 1)) : 0;
  for (let i = 0, tries = 0; i < count && tries < count * 6; tries++) {
    const x = rand(b.minX - 260, b.maxX + 260), z = rand(b.minZ - 260, b.maxZ + 260), r = away(x, z);
    if (r < (SET.street ? 60 : D + 6)) continue;
    const g = makeTreeHD(kind, LEAFS[kind] || LEAFS.cypress) || (() => { const o = new T.Group(); (TREE[kind] || TREE.cypress)(o, leafs); return o; })(); g.position.set(x, 0, z); scene.add(g); ground(g, 2); g.rotation.y = Math.random() * 6; statics.push(g); i++;
  }
  const DT = DETAIL[BIOME_ID] || DETAIL.plains;
  for (let i = 0, tries = 0; i < 160 && tries < 900; tries++) {
    const x = rand(b.minX - 120, b.maxX + 120), z = rand(b.minZ - 120, b.maxZ + 120), r = away(x, z);
    if (r < 3.5 || r > 90 || (A.connected ? false : r < D + 2)) continue;
    const want = SET.props && Math.random() < 0.6 ? pick(SET.props) : pick(DT.kinds);
    const g = buildProp(want, VENUE, want === 'crystal' ? LAVA : VC) || detailPiece(want, DT); g.position.set(x, 0, z); scene.add(g); ground(g, 1); g.rotation.y = Math.random() * 6; statics.push(g); i++;
  }
  const marks = (SET.marks || CULTURE[BIOME_ID] || CULTURE.plains).filter((k) => k !== 'sd_ship' && k !== 'sd_pier');
  for (let i = 0; i < 3 && marks.length; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6, c = A.centre, rad = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + rand(50, 80);
    const g = landmark(marks[i % marks.length]); g.position.set(c[0] + Math.cos(a) * rad, 0, -(c[1] + Math.sin(a) * rad)); g.rotation.y = -a - Math.PI / 2; scene.add(g); ground(g, 12); statics.push(g);
  }
  buildPools();
  buildSpecial();
  for (const g of brazierLater) { g.updateMatrixWorld(); const w = new T.Vector3(5, 18.5, 0).applyMatrix4(g.matrixWorld); brazier(w.x, w.y, w.z); }
  buildHorizon();
  mergeStatics();
}

// ---------------------------------------------------------------- camera
const camPos = new T.Vector3(), camLook = new T.Vector3();
const introCam = { r: 13, h: 4.2, a: null, look: 3 };
// test aid: line up models beside the start for a look (see the scratch screenshot scripts)
function showcase(kind, list, gap = 2.4) {
  const p = tp(START_S), objs = [];
  for (const o of racers) o.model.root.visible = false;
  list.forEach((who, i) => {
    let obj;
    if (kind === 'driver') obj = (hasHDDriver(who.ancestry, who.sex) && !who.old ? makeDriverHD : makeDriver)({ P: '#7a1f1f', S: '#d8c070', emblem: 'wheel', ...who }, VC, LM).group;
    else if (kind === 'turnout') { obj = makeTurnout(who.colors || { p: '#16756e', s: '#eadfc8' }, who.species, who).root; }
    else obj = SHOWCASE[kind](who);
    const d = (i - (list.length - 1) / 2) * gap;
    obj.position.set(p.x + p.nx * d, PY(START_S, d), p.z + p.nz * d); obj.rotation.y = Math.atan2(p.tx, p.tz) + (who.turn || 0);
    scene.add(obj); objs.push(obj);
  });
  return { x: p.x, z: p.z, tx: p.tx, tz: p.tz, nx: p.nx, nz: p.nz };
}
const SHOWCASE = {
  beast: (w) => (w.old ? buildBeast(w.species || 'B01', w.coat || 0, w.P || '#8e2b22', w.S || '#d8a636', VC) : makeBeastHD(w.species || 'B01', w.coat || 0, w.P || '#8e2b22', w.S || '#d8a636', VC, LM)).group,
};
// camera height on a hilly track: never below the road behind (so it does not sink into a
// rise), and the aim point follows the road ahead, softened so crests do not jerk it
function camY(r, ahead, aim) {
  if (!HILLY) return 0;
  const there = PY(r.s + START_S + ahead, r.d), here = r.wy || 0;
  return aim ? here + (there - here) * 0.7 : Math.max(here, there);
}
function updateCamera(dt, snap) {
  if (state === 'intro') {
    const t = introCam.a ?? performance.now() / 1000 * 0.25;
    if (introCam.at) { const [x, y, z, lx, ly, lz] = introCam.at; camera.position.set(x, y, z); camera.lookAt(lx, ly, lz); camera.fov = introCam.fov || 40; camera.clearViewOffset(); camera.updateProjectionMatrix(); return; }
    const p = player || (() => { const q = tp(START_S); return { wx: q.x + q.nx * HALF * 3, wz: q.z + q.nz * HALF * 3 }; })();
    const cx = p.wx + Math.cos(t) * introCam.r, cz = p.wz + Math.sin(t) * introCam.r;
    camera.position.set(cx, introCam.h + (p.wy || 0), cz); camera.lookAt(p.wx + (p.dx || 1) * introCam.look, 1.8 + (p.wy || 0), p.wz + (p.dz || 0) * introCam.look);
    camera.fov = 52;
    camera.setViewOffset(window.innerWidth, window.innerHeight, window.innerWidth > 800 ? -window.innerWidth * 0.2 : 0, 0, window.innerWidth, window.innerHeight);
    camera.updateProjectionMatrix();
    return;
  }
  if (camera.view && camera.view.enabled) camera.clearViewOffset();
  const r = player;
  const p = tp(r.s + START_S);
  // blend the turnout's heading with the track's so the camera does not whip about
  const hx = ARENA ? r.dx : lerp(p.tx, r.dx, 0.45), hz = ARENA ? r.dz : lerp(p.tz, r.dz, 0.45);
  let want, look;
  if (camMode === 0) {
    // Mack 2026-11-29: the standard chase sits a little closer to the chariot
    // arenas sit a little higher and further back, to see rivals coming from the side
    want = ARENA ? _v.set(r.wx - hx * 9, 5.4, r.wz - hz * 9) : _v.set(r.wx - hx * 7, 3.8 + camY(r, -7), r.wz - hz * 7);
    look = new T.Vector3(r.wx + hx * 11, 1.6 + camY(r, 11, true), r.wz + hz * 11);
  } else if (camMode === 1) {
    // further back and higher, to see the pack around you
    want = _v.set(r.wx - hx * 21, 9.5 + camY(r, -21), r.wz - hz * 21);
    look = new T.Vector3(r.wx + hx * 14, 2.0 + camY(r, 14, true), r.wz + hz * 14);
  } else {
    want = _v.set(r.wx - r.dx * 0.9, 3.7 + (r.wy || 0), r.wz - r.dz * 0.9);
    look = new T.Vector3(r.wx + r.dx * 24, 1.6 + camY(r, 24, true), r.wz + r.dz * 24);
  }
  const f = snap ? 1 : 1 - Math.exp(-dt * (camMode === 2 ? 20 : 7));
  camPos.lerp(want, f); camLook.lerp(look, snap ? 1 : 1 - Math.exp(-dt * 10));
  camera.position.copy(camPos);
  if (shake > 0) { camera.position.x += rand(-1, 1) * shake * 0.5; camera.position.y += rand(-1, 1) * shake * 0.4; shake = Math.max(0, shake - dt * 2.5); }
  camera.lookAt(camLook);
  camera.fov = 60 + Math.min(16, r.v * 0.3 + r.draft * 4);
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- HUD
const ORD = (n) => (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const fmt = (t) => { if (!isFinite(t)) return '--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
function standings() {
  if (ARENA) return arenaStandings();
  const done = finishOrder.slice();
  const rest = racers.filter((r) => !r.finished && !r.wrecked).sort((a, b) => b.s - a.s);
  const out = racers.filter((r) => r.wrecked).sort((a, b) => b.wreckProgress - a.wreckProgress);
  return done.concat(rest, out);
}
function big(text, ms) {
  const el = $('big'); el.textContent = text; el.style.setProperty('--dur', (ms || 900) / 1000 + 's'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  msgTimer = (ms || 900) / 1000;
}
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200); }

const mapCtx = $('map').getContext('2d');
const mapPts = [];
if (!ARENA) for (let s = 0; s <= LEN; s += 10) { const p = tp(s); mapPts.push([p.x, p.z]); }
const MB = PATH.bounds, MS = Math.max((MB.maxX - MB.minX) / 270, (MB.maxZ - MB.minZ) / 150, 1);
function mapXY(x, z) { return [150 + (x - (MB.minX + MB.maxX) / 2) / MS, 90 + (z - (MB.minZ + MB.maxZ) / 2) / MS]; }
function drawMap() {
  const g = mapCtx; g.clearRect(0, 0, 300, 180);
  g.lineJoin = 'round';
  if (ARENA) g.drawImage(arenaMapImg || (arenaMapImg = arenaMapCanvas()), 0, 0);
  else for (const [w, c] of [[15, '#000'], [10, '#c9a36b']]) {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath();
    mapPts.forEach(([x, z], i) => { const [mx, my] = mapXY(x, z); i ? g.lineTo(mx, my) : g.moveTo(mx, my); });
    if (PATH.closed) g.closePath(); g.stroke();
  }
  if (!ARENA) for (const at of PATH.closed ? [START_S] : [START_S, FINISH_S]) { const sp = tp(at); const [fx, fy] = mapXY(sp.x, sp.z); g.fillStyle = '#fff'; g.fillRect(fx - 3, fy - 3, 7, 7); }
  for (const r of racers.filter((x) => x !== player).concat([player])) {
    if (ARENA && r.wrecked && r !== player) continue;
    const [mx, my] = mapXY(r.wx, r.wz);
    g.fillStyle = '#000'; g.fillRect(mx - 6, my - 6, 12, 12);
    g.fillStyle = r.colors.p === '#1b1b1b' ? r.colors.s : r.colors.p; g.fillRect(mx - 4.5, my - 4.5, 9, 9);
    if (r === player) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(mx - 7.5, my - 7.5, 15, 15); }
  }
}
let tagEls = [];
function buildTags() {
  const box = $('tags'); box.innerHTML = '';
  tagEls = racers.filter((r) => r !== player).map((r) => { const el = document.createElement('div'); el.className = 'tag out'; el.textContent = r.house; box.appendChild(el); return { r, el }; });
}
const _pv = new T.Vector3();
function updateStrategyHud() {
  const box = $('strat'), cur = player.strat, hi = player.stratHi !== undefined;
  const next = hi ? (player.stratHi ?? '') : player.stratNext;
  const shown = next !== null ? (next || null) : cur, st = shown ? STRATEGIES[shown] : null;
  const key = (shown || '') + '|' + (next !== null) + hi;
  if (box.dataset.k !== key) {
    box.dataset.k = key;
    $('stratIcon').innerHTML = st ? STRATEGY_ICONS[st.icon] || '' : STRATEGY_ICONS.neutral || '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 10h18v4H3z"/></svg>';
    box.classList.toggle('off', !!st && st.side === 'off'); box.classList.toggle('def', !!st && st.side !== 'off');
  }
  box.classList.toggle('pending', next !== null);
  if (box._cur !== undefined && box._cur !== cur) { const s2 = cur ? STRATEGIES[cur] : null; alertMsg(cur || 'Neutral', !s2 ? '#9fc0e8' : s2.side === 'off' ? '#ff6a4a' : '#7fe0a0'); }
  box._cur = cur;
}
// Ready indicators (Mack 2026-12-02): picture-only pips for the ram, the weapon and the
// consumable, filling as they recover and flashing when ready, in the colour of their text.
const PIPS = {
  ram: { c: '#ffb070', svg: '<svg viewBox="0 0 24 24"><path d="M3 5l8 7-8 7V5zm10 0l8 7-8 7V5z"/></svg>' },
  wpn: { c: '#ffd040', svg: '<svg viewBox="0 0 24 24"><path d="M19 2l3 3-9 9-3-3 9-9zM9 12l3 3-2 2 1 1-2 2-3-3 1-1-1-1 2-2 1 1 1-1-1-1z"/></svg>' },
  item: { c: '#9fe09a', svg: '<svg viewBox="0 0 24 24"><path d="M9 2h6v2h-1v5l5 9a3 3 0 01-2.6 4H7.6A3 3 0 015 18l5-9V4H9V2z"/></svg>' },
};
function pipSet(id, vis, frac, ready, max) {
  const box = id === 'wpn' ? $('wpnPip') : $('ramPip'); let el = box.querySelector('[data-p="' + id + '"]');
  if (!el) { el = document.createElement('div'); el.className = 'pip'; el.dataset.p = id; el.style.setProperty('--c', PIPS[id].c); el.innerHTML = id === 'item' && ITEM_ICONS[player.item] ? '<img alt="" src="' + ITEM_ICONS[player.item] + '">' : PIPS[id].svg; if (id === 'item') el.classList.add('art'); box.appendChild(el); el._was = ready; }
  el.classList.toggle('hidden', !vis);
  el.style.setProperty('--f', Math.round(clamp(frac, 0, 1) * 360) + 'deg');
  el.classList.toggle('ready', !!ready); el.classList.toggle('wait', !ready);
  if (ready && !el._was) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  if (max != null) { let n = el.querySelector('b'); if (!n) { n = document.createElement('b'); el.appendChild(n); } n.textContent = max; n.classList.toggle('none', max <= 0); }
  else el.querySelector('b')?.remove();
  el._was = ready;
}
const pipMax = { ram: 2.6, wpn: 1.4 };
function updatePips() {
  const p = player;
  pipSet('ram', !JOUST, 1 - p.ramCd / pipMax.ram, p.ramCd <= 0.05 && p.v >= 8);
  // text alerts when the ram or the weapon finishes recovering
  if (!JOUST && p._ramCd > 0.05 && p.ramCd <= 0.05) alertMsg('Ram ready', PIPS.ram.c);
  if ((COMBAT() && !JOUST) && p.weapon !== 'lance' && p._wpnCd > 0.05 && p.wpnCd <= 0.05 && (!ranged(p) || p.javs > 0)) alertMsg(wOf(p).name + ' ready', PIPS.wpn.c);
  p._ramCd = p.ramCd; p._wpnCd = p.wpnCd;
  const lance = p.weapon === 'lance' || JOUST, show = COMBAT() || JOUST;
  pipMax.wpn = Math.max(pipMax.wpn, p.wpnCd);
  const can = lance ? p.stamina >= 1 : p.wpnCd <= 0.05 && p.stamina >= wOf(p).cost && (!ranged(p) || p.javs > 0);
  pipSet('wpn', show, lance ? 1 : 1 - p.wpnCd / pipMax.wpn, can && !p.wrecked, ranged(p) && !JOUST ? p.javs : null);
  const has = !!p.item && (!p.itemUsed || p.stimT > 0);
  pipSet('item', has, p.itemUsed ? p.stimT / 6 : 1, has && !p.itemUsed);
}
function updateAbilityHud() {
  const box = $('ability'), list = player.abs;
  box.classList.toggle('hidden', !list.length);
  if (!list.length) return;
  // keep the highlight on one that can still be used
  if (list[player.abSel].uses <= 0 && !list[player.abSel].t) { const i = list.findIndex((a) => a.uses > 0); if (i >= 0) player.abSel = i; }
  const a = list[player.abSel], combatOnly = (x) => ABILITIES[x.id].combat && !(COMBAT() || JOUST);
  const key = list.map((x) => x.id).join(',');
  if (box.dataset.ids !== key) { box.dataset.ids = key; $('abSlots').innerHTML = list.map((x, i) => `<div class="abSlot" data-i="${i}" style="--c:${ABILITIES[x.id].color}">${ABILITIES[x.id].icon}<b></b></div>`).join(''); }
  [...$('abSlots').children].forEach((el, i) => {
    const x = list[i];
    const rdy = x.uses > 0 && !(x.t > 0) && !combatOnly(x) && !(player.abAct && player.abAct !== x);
    el.classList.toggle('ready', rdy);
    if (rdy && el._was === false) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); alertMsg(ABILITIES[x.id].name + ' ready', ABILITIES[x.id].color); }
    el._was = rdy;
    el.classList.toggle('sel', i === player.abSel && list.length > 1); el.classList.toggle('on', x.t > 0); el.classList.toggle('spent', x.t <= 0 && (x.uses <= 0 || combatOnly(x)));
    el.lastChild.textContent = x.uses > 1 ? '×' + x.uses : '';
  });
  box.style.setProperty('--ab', ABILITIES[a.id].color);
  const run = player.abAct, wait = run && run !== a;
  const shown = run || a;
  $('abBar').style.width = (shown.t > 0 && !ABILITIES[shown.id].amount ? (shown.t / shown.max) * 100 : a.uses > 0 && !combatOnly(a) && !wait ? 100 : 0) + '%';
}
function updateHUD() {
  const st = standings();
  const pos = st.indexOf(player) + 1;
  $('posBox').style.display = PRACTICE ? 'none' : ''; $('board').style.display = PRACTICE ? 'none' : '';
  $('pos').textContent = pos; $('posSuf').textContent = ORD(pos);
  if (state === 'race' && pos < lastPos && raceTime > 2) Sound.ui('ok');
  lastPos = pos;
  $('lap').textContent = PRACTICE ? String(player.lap + 1) : ARENA ? (RESPAWN ? fmt(Math.max(0, ARENA_TIME - raceTime)).replace(/\.\d+$/, '') : racers.filter((x) => !x.wrecked).length + '/' + racers.length) : JOUST ? fmt(Math.max(0, JOUST_TIME - raceTime)).replace(/\.\d+$/, '') : Math.min(totalLaps, Math.max(1, player.lap + 1)) + '/' + totalLaps;
  $('time').textContent = fmt(raceTime);
  $('best').textContent = PRACTICE ? 'BEST ' + fmt(player.best) + (player.lastLap ? ' · LAST ' + fmt(player.lastLap) : '') : ARENA ? 'KILLS ' + (player.st.wrecks || 0) + (RESPAWN ? ' · DEATHS ' + (player.st.deaths || 0) : '') : 'BEST ' + fmt(player.best);
  $('spd').textContent = Math.round(player.v * 2.4);
  $('spdBar').style.width = clamp(player.v / 44, 0, 1) * 100 + '%';
  $('stamBar').style.width = player.stamina + '%';
  $('stamBar').style.background = player.stamina < 20 ? '#c0241e' : player.whip ? '#ffe070' : '#7fc6e8';
  const hpBar = (id, v) => { const el = $(id); el.style.width = clamp(v, 0, 100) + '%'; el.style.background = v > 60 ? '#6fbf5a' : v > 30 ? '#e0a526' : '#c0241e'; };
  // Condition (red) and, beside it, Wear / Endurance / Nerve: full to empty, green, then yellow below
  // two thirds and orange below one third (Mack 2026-12-05)
  const cnd = (id, v) => { const el = $(id); if (el) el.style.width = clamp(v, 0, 100) + '%'; };
  const mtr = (id, v) => { const el = $(id); if (!el) return; el.style.width = clamp(v, 0, 100) + '%'; el.style.background = meterColour(v); };
  cnd('hpChariot', player.hp.chariot); cnd('hpBeasts', beastHp(player)); cnd('hpDriver', player.hp.driver);
  mtr('wearChariot', liveWear(player)); mtr('endBeasts', liveEnd(player)); mtr('nerveDriver', liveNerve(player));
  $('dmg').classList.toggle('flash', player.hurtFlash > 0);
  updateAim();
  updatePips(); updateAbilityHud(); updateStrategyHud();
  const lead = st[0];
  $('board').innerHTML = st.map((r, i) => {
    let gap = '';
    if (ARENA) gap = (r.wrecked ? 'DOWN' : Math.round(Math.min(r.hp.chariot, r.hp.driver, beastHp(r))) + '%') + ' · ' + (r.st.wrecks || 0) + 'K';
    else if (JOUST) gap = r.wrecked ? 'DOWN' : Math.round((r.hp.chariot + r.hp.driver + beastHp(r)) / 3) + '%';
    else if (i > 0) { const d = lead.s - r.s; gap = r.finished ? fmt(r.finishTime) : '+' + (d / Math.max(10, r.v)).toFixed(1) + 's'; }
    return `<div class="row ${r === player ? 'me' : ''}"><span>${i + 1}. ${esc(r.house)}</span><span style="min-width:${ARENA ? 76 : 52}px">${gap}</span><span class="chip" style="background:${r.colors.p}"></span></div>`;
  }).join('');
  drawMap();
  const w = window.innerWidth, h = window.innerHeight;
  for (const t of tagEls) {
    _pv.set(t.r.wx + t.r.dx * 1.5, 3.2, t.r.wz + t.r.dz * 1.5);
    const dist = _pv.distanceTo(camera.position);
    _pv.project(camera);
    if (_pv.z > 1 || dist > 90 || dist < 4) { t.el.style.display = 'none'; continue; }
    t.el.innerHTML = esc(t.r.house) + (COMBAT() || t.r.wrecked ? `<i class="tagHp" style="width:${Math.round(clamp(Math.min(t.r.hp.chariot, beastHp(t.r)), 0, 100) * 0.5)}px"></i>` : '');
    t.el.style.display = ''; t.el.style.left = ((_pv.x + 1) / 2) * w + 'px'; t.el.style.top = ((1 - _pv.y) / 2) * h + 'px';
  }
}

function onPlayerLap(lt) {
  if (PRACTICE) { player.lastLap = lt; practiceLaps.push(+lt.toFixed(3)); big('LAP ' + fmt(lt) + (lt <= player.best ? ' · BEST' : ''), 1400); Sound.ui('ok'); return; }
  if (player.lap === totalLaps - 1) { big('FINAL LAP', 1400); Sound.horn('lap'); }
  else if (player.lap < totalLaps) big('LAP ' + fmt(lt), 1200);
}
function onPlayerFinish() {
  const pos = finishOrder.indexOf(player) + 1;
  big(pos === 1 ? 'VICTORY!' : pos + ORD(pos).toUpperCase() + ' PLACE', 2200);
  Sound.horn(); rumble(0.6, 0.6, 400);
  endTimer = 0;
}

// ---------------------------------------------------------------- screens
// abilities and Boons a turnout brings to the race, for the intro table
function kitLine(r) {
  const ab = r.abs.map((a) => ABILITIES[a.id].name + ' ' + TIER_NAMES[a.tier - 1]).join(', ');
  const bn = r.boon.boons.length ? (r.player ? r.boon.boons.map((b) => b.def.name).join(', ') : r.boon.boons.length + (r.boon.boons.length > 1 ? ' Boons' : ' Boon')) : '';
  return [ab, bn].filter(Boolean).join(' · ');
}
function openIntro() {
  state = 'intro';
  setupRace();
  $('introTitle').textContent = PRACTICE ? (PRACTICE === 'combat' ? 'COMBAT PRACTICE' : 'HONORS PRACTICE') : opts.title || 'Race day';
  if (PRACTICE) $('introSub').textContent = 'Practice Track · a solo practice to test your build. Damage and spent Endurance, Nerve and Wear are not kept. Laps run on until you end the practice from the pause menu.' + (PRACTICE === 'combat' ? ' Two sparring turnouts drift round slowly to try your weapons and rams on; they do not fight back.' : ' Clean racing rules: no weapons.');
  else $('introSub').textContent = [opts.trackName, ARENA ? (RESPAWN ? 'Death Match with respawns: most kills in ' + ARENA_TIME / 60 + ' minutes' : 'Death Match: the last turnout standing wins') : JOUST ? 'Duel to a wreck, or on points after ' + JOUST_TIME / 60 + ' minutes' : opts.laps + (opts.laps === 1 ? ' lap' : ' laps'), TOD !== 'day' && TOD !== 'cavern' ? TD.name : null, WEATHER_PICK && WEATHER_PICK !== 'Clear' ? (SNOW ? (WX.mud ? 'Blizzard' : 'Snow') : WEATHER_PICK) : null].filter(Boolean).join(' · ') + (ARENA ? '. No laps and no line: hunt them down. Ram with your beasts or your sides, strike as you pass, and break away when you are hurt.' : '') + (JOUST ? '. Hold X or B (Z or X) to lower the lance across the partition. Couch it just before you meet to take the rider; held down too long, the tip sags into the beasts. A lowered lance drains stamina.' : '');
  $('introField').innerHTML = racers.map((r, i) => `<tr class="${r.player ? 'me' : ''}"><td>${i + 1}</td><td><span class="sw" style="background:${r.colors.p}"></span><span class="sw" style="background:${r.colors.s}"></span></td><td>${esc(r.house)}</td><td>${esc(r.name)}</td><td>${esc((SPECIES[r.species] || SPECIES.B01).label)}</td><td><span class="cond">${esc(kitLine(r))}</span></td></tr>`).join('');
  $('intro').classList.remove('hidden');
}
function startRace() {
  // A gamepad press is not a browser gesture, so the audio context can stay locked until the first click or key press anywhere on the page (the desktop app lifts this rule).
  Sound.init(); setTimeout(() => { if (Sound.ctx?.state === 'suspended') toast('Sound is locked by the browser: click or press any key once to switch it on'); }, 700);
  $('intro').classList.add('hidden'); $('results').classList.add('hidden'); $('pause').classList.add('hidden'); $('hud').classList.remove('hidden');
  setupRace();
  state = 'countdown'; countdown = 3.999; lastBeep = 4;
  placeRacers(0); updateCamera(0, true);
}
let lastBeep = 4;
let pauseFocus = 0;
function pauseOpts() { return [$('pauseResume'), $('pauseShot'), $('pauseControls'), $('pauseDetail'), ...(opts.tuner ? [$('pauseTune')] : []), ...(PRACTICE ? [$('pauseEnd')] : []), ...(opts.onConfigure ? [$('pauseSetup')] : []), ...(opts.onLeave ? [$('pauseLeave')] : [])]; }
function drawPause() { const st = opts.status ? opts.status() : ''; $('pauseStatus').textContent = st || ''; $('pauseStatus').classList.toggle('hidden', !st);
  $('pauseDetail').textContent = 'Detail: ' + (settings.detail === 'medium' ? 'Medium' : 'High') + (settings.detail === (MEDIUM ? 'medium' : 'high') ? '' : ' (from the next race)');
  pauseOpts().forEach((el, i) => el.classList.toggle('focus', i === pauseFocus)); }
function pauseChoose() { const el = pauseOpts()[pauseFocus]; if (el === $('pauseDetail')) { settings.detail = settings.detail === 'medium' ? 'high' : 'medium'; saveSettings(); drawPause(); } else if (el === $('pauseShot')) startPhoto(); else if (el === $('pauseControls')) openControls(); else if (el === $('pauseLeave')) askLeave(); else if (el === $('pauseTune') && opts.tuner) opts.tuner.open(); else if (el === $('pauseEnd')) endPractice(); else if (el === $('pauseSetup') && opts.onConfigure) opts.onConfigure(); else setPause(false); }
// Leave and reset asks use an in-game confirmation (no browser pop-ups).
let ask = null; // { yes: fn, focus: 0 }
function openAsk(title, text, yesLabel, yes) {
  ask = { yes, focus: 1 }; $('askTitle').textContent = title; $('askText').textContent = text; $('askYes').textContent = yesLabel; drawAsk(); $('ask').classList.remove('hidden');
}
function drawAsk() { $('askYes').classList.toggle('focus', ask.focus === 0); $('askNo').classList.toggle('focus', ask.focus === 1); }
function closeAsk(yes) { const f = ask && ask.yes; ask = null; $('ask').classList.add('hidden'); if (yes && f) f(); }
function askLeave() {
  if (PRACTICE) { setPause(false); opts.onLeave(); return; }
  if (opts.altLabel) { openAsk('Leave the race?', 'Return to the Arcade menu. This race is not kept.', 'Leave race', () => opts.onLeave()); return; }
  openAsk('Leave the race?', 'The race is not saved. It restarts from the gate next time, and nothing from it is kept.', 'Leave race', () => opts.onLeave());
}
// Control layout: every key and controller button, one table saved in the settings.
let ctl = null; // { row, col, msg }
const CTL_ROWS = ACTIONS.length + 1; // the actions, then "Reset all"
function openControls() { ctl = { row: 0, col: 'key', msg: '' }; $('pause').classList.add('hidden'); $('controls').classList.remove('hidden'); drawControls(); }
function closeControls() { ctl = null; capture = null; $('controls').classList.add('hidden'); $('pause').classList.remove('hidden'); drawPause(); }
function drawControls() {
  const cell = (a, dev, i) => {
    const wait = capture && capture.id === a.id && capture.device === dev;
    const txt = wait ? (dev === 'key' ? 'Press a key…' : 'Press a button…') : describe(BIND, dev, a.id);
    return `<div class="cell${ctl.row === i && ctl.col === dev ? ' focus' : ''}${wait ? ' wait' : ''}${txt === 'Not set' ? ' dim' : ''}" data-row="${i}" data-dev="${dev}">${esc(txt)}</div>`;
  };
  let html = '<div class="row hd"><span></span><span>Keyboard</span><span>Controller</span></div>', ctx = '';
  ACTIONS.forEach((a, i) => {
    if (a.ctx !== ctx) { ctx = a.ctx; html += `<div class="grp">${ctx === 'race' ? 'IN THE RACE' : 'MENUS'}</div>`; }
    html += `<div class="row"><span>${esc(a.label)}</span>${cell(a, 'key', i)}${cell(a, 'pad', i)}</div>`;
  });
  html += `<div class="row foot"><div class="cell${ctl.row === ACTIONS.length ? ' focus' : ''}" data-row="${ACTIONS.length}" data-dev="reset">Reset every control to default</div></div>`;
  $('ctlRows').innerHTML = html; $('ctlMsg').textContent = ctl.msg || (isDefault(BIND) ? 'Default layout.' : 'Custom layout (saved).');
  const f = $('ctlRows').querySelector('.focus, .wait'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
}
function controlsChoose() {
  if (ctl.row === ACTIONS.length) { openAsk('Reset the layout?', 'Every key and button goes back to its default.', 'Reset', () => { setBindings(defaultBindings()); ctl.msg = 'Back to the default layout.'; drawControls(); }); return; }
  const a = ACTIONS[ctl.row];
  if (ctl.col === 'pad' && a.stick && false) return;
  capture = { id: a.id, device: ctl.col, t: 8, got: null }; ctl.msg = ''; drawControls();
}
function captureStep() {
  if (!capture) return;
  if (capture.got != null) {
    const { id, device, got } = capture; capture = null; capGuard = true;
    const t = JSON.parse(JSON.stringify(BIND)), taken = assign(t, device, id, got);
    setBindings(t);
    ctl.msg = `${ACTION[id].label}: ${describe(BIND, device, id)}` + (taken.length ? ` (taken from ${taken.join(', ')})` : '');
    Sound.ui('click'); drawControls();
  } else if (capture.t <= 0) { capture = null; capGuard = true; ctl.msg = 'Cancelled.'; drawControls(); }
}
$('ctlRows').addEventListener('click', (e) => {
  if (!ctl || ask) return; const c = e.target.closest && e.target.closest('.cell');
  if (!c) { if (capture) { capture = null; ctl.msg = 'Cancelled.'; drawControls(); } return; }
  ctl.row = +c.dataset.row; if (c.dataset.dev !== 'reset') ctl.col = c.dataset.dev; controlsChoose();
});
$('ctlPanel').addEventListener('pointerdown', (e) => { if (capture && !(e.target.closest && e.target.closest('.cell'))) { capture = null; ctl.msg = 'Cancelled.'; drawControls(); } });
$('askYes').addEventListener('click', () => closeAsk(true));
$('askNo').addEventListener('click', () => closeAsk(false));
function setPause(on) {
  if (on && (state === 'race' || state === 'countdown')) { state = 'paused:' + state; pauseFocus = 0; drawPause(); $('pause').classList.remove('hidden'); Sound.set(Sound.rumble, 0); Sound.hush(); }
  else if (!on && state.startsWith('paused:')) { state = state.slice(7); $('pause').classList.add('hidden'); }
}
// Photo mode (from the pause menu): a free camera over the frozen race and a PNG save.
let photo = null, shotReq = false;
const PHOTO_HELP = 'Move: WASD / left stick  -  Look: arrows / right stick  -  Up / down: Q E / LT RT  -  Hold Shift / RB to go faster  -  Enter / controller X: save picture  -  Esc / B: back';
function startPhoto() {
  const e = new T.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  photo = { pos: camera.position.clone(), yaw: e.y, pitch: e.x };
  $('pause').classList.add('hidden'); $('hud').classList.add('hidden'); $('toast').classList.remove('show');
  $('photoHelp').textContent = PHOTO_HELP; $('photoHelp').classList.remove('hidden');
}
function endPhoto() { photo = null; $('photoHelp').classList.add('hidden'); $('pause').classList.remove('hidden'); $('hud').classList.remove('hidden'); drawPause(); }
function photoStep(dt) {
  const k = keys, gp = input.pad, ax = (i) => { const v = gp ? gp.axes[i] || 0 : 0; return Math.abs(v) < 0.14 ? 0 : v; };
  const bv = (i) => (gp && gp.buttons[i] ? gp.buttons[i].value : 0);
  const fast = k.ShiftLeft || k.ShiftRight || bv(5) > 0.5 ? 3 : 1;
  const mv = ((k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)) || -ax(1), st = ((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)) || ax(0);
  const up = ((k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0)) || bv(7) - bv(6);
  const yaw = ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) || -ax(2), pit = ((k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0)) || -ax(3);
  photo.yaw += yaw * dt * 1.6; photo.pitch = clamp(photo.pitch + pit * dt * 1.2, -1.5, 1.5);
  const sp = 14 * fast * dt, sy = Math.sin(photo.yaw), cy = Math.cos(photo.yaw);
  photo.pos.x += (-sy * mv + cy * st) * sp; photo.pos.z += (-cy * mv - sy * st) * sp; photo.pos.y += up * sp;
  camera.position.copy(photo.pos); camera.rotation.set(photo.pitch, photo.yaw, 0, 'YXZ'); camera.updateMatrixWorld(true);
}
function savePhoto() {
  const c = renderer.domElement;
  c.toBlob((b) => {
    if (!b) { toast('Could not save the picture'); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b);
    a.download = 'blood-and-thunder-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Picture saved');
  }, 'image/png');
}
let saving = false, saved = false;
// Practice: lap times in order. Ending the run shows them and hands back a result that changes nothing.
const practiceLaps = [];
function endPractice() { setPause(false); if (state === 'race') showResults(); }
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
  return res;
}
async function submit() {
  if (saving || saved) return;
  saving = true; $('resStatus').textContent = 'Saving the official result…'; $('resAction').classList.add('hidden');
  try {
    await opts.onFinish(outcome());
    saved = true; $('resStatus').textContent = opts.savedLabel ?? 'Official result saved.';
    $('resAction').textContent = opts.continueLabel || 'Return to the stable'; $('resAction').classList.remove('hidden');
    if (opts.altLabel) { $('resAlt').textContent = opts.altLabel; $('resAlt').classList.remove('hidden'); resFocus = 0; drawRes(); }
  } catch (e) {
    $('resStatus').textContent = 'Result not saved: ' + e.message; $('resAction').textContent = 'Try again'; $('resAction').classList.remove('hidden');
    // never a dead end: a career race that cannot be saved can always go back to the stable
    if (!opts.altLabel && opts.onLeave) { failBack = true; $('resAlt').textContent = 'Back to the stable'; $('resAlt').classList.remove('hidden'); resFocus = 0; drawRes(); }
  } finally { saving = false; }
}
// Arcade Mode adds a second result button (opts.altLabel / onAlt): "Race again" and "Return to menu".
let resFocus = 0, failBack = false;
function drawRes() { $('resAction').classList.toggle('focus', resFocus === 0); $('resAlt').classList.toggle('focus', resFocus === 1); }
function resAction() { if (saving) return; if (!saved && failBack && resFocus === 1) { opts.onLeave(); return; } if (saved) (resFocus === 1 && opts.altLabel ? opts.onAlt : opts.onContinue)?.(); else submit(); }
// the joust is decided by a wreck, or on points (least battered) at the time limit
function joustCheck() {
  if (finishOrder.length) return;
  const standing = racers.filter((r) => !r.wrecked);
  const health = (r) => r.hp.chariot + r.hp.driver + beastHp(r);
  if (standing.length === 1) { const w = standing[0], l = racers.find((x) => x !== w); w.finished = true; w.finishTime = raceTime; finishOrder.push(w); big(w === player ? 'VICTORY!' : 'UNHORSED!', 2000); radio.say('joust_wreck', tok(w, l), raceTime, 3); return; }
  if (raceTime >= JOUST_TIME && standing.length === 2) {
    const [w, l] = standing.sort((a, b) => health(b) - health(a));
    w.finished = true; w.finishTime = raceTime; l.finished = true; l.finishTime = raceTime + 5; finishOrder.push(w, l);
    big(w === player ? 'WON ON POINTS' : 'LOST ON POINTS', 2000); radio.say('joust_points', tok(w, l), raceTime, 3);
  }
}
function showResults() {
  state = 'results';
  if (PRACTICE) {
    const laps = practiceLaps, best = laps.length ? Math.min(...laps) : null, avg = laps.length ? laps.reduce((t, x) => t + x, 0) / laps.length : null;
    $('resTitle').textContent = (PRACTICE === 'combat' ? 'COMBAT PRACTICE' : 'HONORS PRACTICE') + ' · DONE';
    $('resTable').innerHTML = `<tr class="hd"><td>Lap</td><td class="n">Time</td><td class="n">Against best</td></tr>` + (laps.length ? laps.map((t, i) => `<tr class="${t === best ? 'me' : ''}"><td>${i + 1}</td><td class="n">${fmt(t)}</td><td class="n">${t === best ? 'BEST' : '+' + (t - best).toFixed(2)}</td></tr>`).join('') : '<tr><td colspan="3">No laps completed.</td></tr>');
    $('resHigh').innerHTML = [best != null ? `<b>Best lap</b> ${fmt(best)}` : null, avg != null ? `<b>Average</b> ${fmt(avg)}` : null, `<b>Time on track</b> ${fmt(raceTime)}`, player.st.hits ? `<b>Hits landed</b> ${player.st.hits}` : null, player.st.passes ? `<b>Passes</b> ${player.st.passes}` : null, `<b>Your top pace</b> ${Math.round(player.st.top * 2.4)}`].filter(Boolean).join(' &middot; ');
    $('results').classList.remove('hidden'); $('hud').classList.add('hidden');
    submit();
    return;
  }
  // anyone still running gets an estimated time from their remaining distance
  if (ARENA) arenaStandings().forEach((r, i) => { if (!r.finished && !r.wrecked) { r.finished = true; r.finishTime = raceTime + 0.5 + i; finishOrder.push(r); } });
  else for (const r of racers) if (!r.finished && !r.wrecked) { r.finished = true; r.finishTime = raceTime + (totalLaps * LAP - r.s) / Math.max(12, r.v); finishOrder.push(r); }
  finishOrder.sort((a, b) => a.finishTime - b.finishTime);
  const order = finishOrder.concat(racers.filter((r) => r.wrecked).sort((a, b) => b.wreckProgress - a.wreckProgress));
  const pos = order.indexOf(player) + 1;
  $('resTitle').textContent = ARENA ? (pos === 1 ? 'LAST ONE STANDING!' : player.wrecked ? 'ELIMINATED · ' + pos + ORD(pos).toUpperCase() : 'FINISHED ' + pos + ORD(pos).toUpperCase()) : player.wrecked ? 'WRECKED' : pos === 1 ? 'VICTORY!' : JOUST ? 'DEFEATED' : 'FINISHED ' + pos + ORD(pos).toUpperCase();
  const cond = (r) => `<span class="cond">Chariot ${Math.round(r.hp.chariot)} · Beasts ${Math.round(beastHp(r))} · Driver ${Math.round(r.hp.driver)}</span>`;
  const head = `<tr class="hd"><td></td><td>Turnout</td><td>Driver</td><td class="n">Time</td><td class="n">Best lap</td><td class="n">Passes</td><td class="n">Hits</td><td class="n">Damage dealt</td></tr>`;
  if (ARENA) {
    $('resTable').innerHTML = `<tr class="hd"><td></td><td>Turnout</td><td>Driver</td><td class="n">Kills</td>${RESPAWN ? '<td class="n">Deaths</td>' : '<td class="n">Survived</td>'}<td class="n">Killed by</td><td class="n">Hits</td><td class="n">Damage dealt</td></tr>` + order.map((r, i) => `<tr class="${r === player ? 'me' : ''}"><td>${i + 1 + ORD(i + 1)}</td><td><span class="sw" style="background:${r.colors.p}"></span> ${esc(r.house)}<br>${cond(r)}</td><td>${esc(r.name)}</td><td class="n">${r.st.wrecks || 0}</td><td class="n">${RESPAWN ? r.st.deaths || 0 : r.wrecked ? fmt(r.wreckTime) : 'STANDING'}</td><td class="n">${r.killedBy ? esc(r.killedBy.house) : r.wrecked ? 'the arena' : '-'}</td><td class="n">${r.st.hits}</td><td class="n">${Math.round(r.st.dealt)}</td></tr>`).join('');
  } else $('resTable').innerHTML = head + order.map((r, i) => `<tr class="${r === player ? 'me' : ''}"><td>${r.wrecked ? 'DNF' : i + 1 + ORD(i + 1)}</td><td><span class="sw" style="background:${r.colors.p}"></span> ${esc(r.house)}<br>${cond(r)}</td><td>${esc(r.name)}</td><td class="n">${r.wrecked ? 'WRECKED' : fmt(r.finishTime)}</td><td class="n">${fmt(r.best)}</td><td class="n">${r.st.passes}</td><td class="n">${r.st.hits}</td><td class="n">${Math.round(r.st.dealt)}</td></tr>`).join('');
  // the night's highlights
  const by = (f) => racers.slice().sort((a, b) => f(b) - f(a))[0];
  const fastest = racers.filter((x) => x.best < Infinity).sort((a, b) => a.best - b.best)[0], butcher = by((x) => x.st.dealt), mover = by((x) => x.st.passes);
  $('resHigh').innerHTML = [
    ARENA ? (() => { const k = by((x) => x.st.wrecks || 0); return k && k.st.wrecks ? `<b>Most kills</b> ${esc(k.house)} (${k.st.wrecks})` : null; })() : null,
    fastest && !JOUST && !ARENA ? `<b>Fastest lap</b> ${esc(fastest.house)} ${fmt(fastest.best)}` : null,
    butcher && butcher.st.dealt > 0 ? `<b>Most damage dealt</b> ${esc(butcher.house)} (${Math.round(butcher.st.dealt)})` : null,
    mover && mover.st.passes > 0 && !JOUST && !ARENA ? `<b>Most passes</b> ${esc(mover.house)} (${mover.st.passes})` : null,
    !JOUST && !ARENA ? `<b>Lead changes</b> ${leadChanges}` : null,
    wrecks.length ? `<b>Wrecked</b> ${wrecks.map((x) => esc(x.house)).join(', ')}` : null,
    `<b>Your top pace</b> ${Math.round(player.st.top * 2.4)} · <b>Abilities used</b> ${player.st.abilities}`,
  ].filter(Boolean).join(' &middot; ');
  $('results').classList.remove('hidden'); $('hud').classList.add('hidden');
  submit();
}
$('introGo').addEventListener('click', () => { Sound.init(); startRace(); });
$('pauseResume').addEventListener('click', () => setPause(false));
$('pauseSetup').addEventListener('click', () => opts.onConfigure?.());
$('pauseShot').addEventListener('click', () => startPhoto());
$('pauseDetail').addEventListener('click', () => { settings.detail = settings.detail === 'medium' ? 'high' : 'medium'; saveSettings(); drawPause(); });
if (opts.tuner) { $('pauseTune').classList.remove('hidden'); $('pauseTune').addEventListener('click', () => opts.tuner.open()); }
$('pauseEnd').addEventListener('click', () => endPractice());
if (PRACTICE) $('pauseEnd').classList.remove('hidden');
$('pauseControls').addEventListener('click', () => openControls());
if (opts.onLeave) { $('pauseLeave').classList.remove('hidden'); $('pauseLeave').textContent = opts.leaveLabel || (PRACTICE ? 'Leave practice' : 'Leave race'); $('pauseLeave').addEventListener('click', () => askLeave()); }
if (opts.onConfigure) { $('pauseSetup').classList.remove('hidden'); }
if (!opts.onLeave && !opts.onConfigure) $('pauseHelp').textContent = 'Leave from the race screen. The race restarts from the gate next time.'; else $('pauseHelp').classList.add('hidden');
$('resAction').addEventListener('click', () => { resFocus = 0; resAction(); });
$('resAlt').addEventListener('click', () => { resFocus = 1; resAction(); });

function handleEvents() {
  const ev = input.events;
  if (ev.has('mute')) toast(Sound.toggle() ? 'Sound off' : 'Sound on');
  if (ev.has('look')) { applyLook(LOOK_IDS[(LOOK_IDS.indexOf(settings.look) + 1) % LOOK_IDS.length]); saveSettings(); toast('Look: ' + LOOKS[settings.look].name); }
  if (ev.has('pic')) { settings.pic = (settings.pic + 1) % PICS.length; saveSettings(); resizeAll(); toast('Picture: ' + PICS[settings.pic].name); }
  if (capture) { captureStep(); return; }
  if (ask) {
    if (ev.has('menuUp') || ev.has('menuDown') || ev.has('menuLeft') || ev.has('menuRight')) { ask.focus = 1 - ask.focus; drawAsk(); }
    if (ev.has('ok')) closeAsk(ask.focus === 0); else if (ev.has('back') || ev.has('pause')) closeAsk(false);
    return;
  }
  if (ctl) {
    if (ev.has('menuUp')) { ctl.row = (ctl.row + CTL_ROWS - 1) % CTL_ROWS; drawControls(); }
    if (ev.has('menuDown')) { ctl.row = (ctl.row + 1) % CTL_ROWS; drawControls(); }
    if (ev.has('menuLeft')) { ctl.col = 'key'; drawControls(); }
    if (ev.has('menuRight')) { ctl.col = 'pad'; drawControls(); }
    if (ev.has('ok')) controlsChoose(); else if (ev.has('back') || ev.has('pause')) closeControls();
    return;
  }
  if (state === 'intro') { if (ev.has('ok') || ev.has('pause')) startRace(); }
  else if (state.startsWith('paused') && photo) {
    if (ev.has('ok') || ev.has('wpnL')) { shotReq = true; } else if (ev.has('pause') || ev.has('back')) endPhoto();
  }
  else if (state.startsWith('paused')) {
    const n = pauseOpts().length;
    if (ev.has('menuUp')) { pauseFocus = (pauseFocus + n - 1) % n; drawPause(); }
    if (ev.has('menuDown')) { pauseFocus = (pauseFocus + 1) % n; drawPause(); }
    if (ev.has('ok')) pauseChoose(); else if (ev.has('pause') || ev.has('back')) setPause(false);
  }
  else if (state === 'results') { if (((saved && opts.altLabel) || (!saved && failBack)) && (ev.has('menuUp') || ev.has('menuDown'))) { resFocus = 1 - resFocus; drawRes(); } if (ev.has('ok')) resAction(); else if (ev.has('back') && saved && opts.altLabel) opts.onAlt?.(); }
  else {
    if (ev.has('pause')) setPause(true);
    if (ev.has('cam')) { camMode = (camMode + 1) % 3; player.model.driver.visible = camMode !== 2; updateCamera(0, true); toast(['Chase view', 'Far chase view', 'Driver view'][camMode]); }
  }
}

// ---------------------------------------------------------------- weather effects
// rain streaks or blowing dust in a box that travels with the camera
let wxMesh = null, wxPos = null, wxVel = null;
const WX_BOX = 90;
if (WX.rain || WX.dust) {
  const n = WX.rain || WX.dust, g = new T.BufferGeometry();
  wxPos = new Float32Array(n * 6); wxVel = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = rand(-WX_BOX, WX_BOX), y = rand(0, 40), z = rand(-WX_BOX, WX_BOX);
    wxPos.set([x, y, z, x, y, z], i * 6); wxVel[i] = WX.rain ? rand(38, 52) : rand(6, 14);
  }
  g.setAttribute('position', new T.BufferAttribute(wxPos, 3));
  wxMesh = SNOW ? new T.Points(g, new T.PointsMaterial({ color: '#ffffff', size: 0.6, transparent: true, opacity: 0.95 })) : new T.LineSegments(g, new T.LineBasicMaterial({ color: SNOW ? '#ffffff' : WX.rain ? '#c8d4e0' : '#9c7c50', transparent: true, opacity: SNOW ? 0.95 : WX.rain ? 0.55 : 0.75, fog: false }));
  wxMesh.frustumCulled = false; scene.add(wxMesh);
}
let flashT = 0, flashNext = rand(6, 14);
function updateWeather(dt, time) {
  for (const s of skyFollow) s.position.set(camera.position.x, 0, camera.position.z);
  // gusts come and go every few seconds
  GUST = WX.wind ? (Math.sin(time * 0.13) > 0 ? 1 : -1) * Math.max(0, Math.sin(time * 0.37) * 0.7 + Math.sin(time * 1.1) * 0.3) * 4.2 : 0;
  // lightning in a downpour: a white flash, then thunder
  if (WX.mud && state === 'race') {
    if ((flashNext -= dt) < 0) { flashT = 0.22; flashNext = rand(8, 20); setTimeout(() => { try { Sound.thunder(); rumble(0.5, 0.8, 500); } catch {} }, rand(300, 1400)); }
    if (flashT > 0) { flashT -= dt; post.uniforms.bright.value = LOOKS[settings.look].post.bright * (1 + (flashT > 0.12 || flashT < 0.05 ? 0.9 : 0.2)); if (flashT <= 0) applyLook(settings.look); }
  }
  Sound.set(Sound.rain, WX.hiss || 0); Sound.set(Sound.wind, WX.wind ? WX.wind * (0.7 + 0.3 * Math.sin(time * 0.7)) : 0);
  if (state === 'race' || state === 'countdown') Sound.bed('wind_loop', WX.wind ? Math.min(0.5, WX.wind * 0.6) : 0.0);
  if (!wxMesh) return;
  const cx = camera.position.x, cz = camera.position.z, n = wxVel.length;
  const gust = WX.dust ? 18 + Math.sin(time * 0.6) * 8 : 4;
  for (let i = 0; i < n; i++) {
    const o = i * 6;
    let x = wxPos[o], y = wxPos[o + 1], z = wxPos[o + 2];
    if (SNOW) { y -= wxVel[i] * 0.12 * dt; x += Math.sin(time + i) * dt * 2 + gust * dt * 0.2; z += Math.cos(time * 0.8 + i) * dt * 1.5; }
    else if (WX.rain) { y -= wxVel[i] * dt; x += gust * dt * 0.3; }
    else { x += (gust + wxVel[i]) * dt; y += Math.sin(time * 2 + i) * dt * 2; z += Math.cos(time + i) * dt * 3; }
    // recycle streaks that leave the box around the camera
    if (y < 0 || y > 45) y = WX.rain ? rand(30, 40) : rand(0.3, 8);
    if (x - cx > WX_BOX) x -= 2 * WX_BOX; else if (x - cx < -WX_BOX) x += 2 * WX_BOX;
    if (z - cz > WX_BOX) z -= 2 * WX_BOX; else if (z - cz < -WX_BOX) z += 2 * WX_BOX;
    wxPos[o] = x; wxPos[o + 1] = y; wxPos[o + 2] = z;
    if (SNOW) { wxPos[o + 3] = x + 0.18; wxPos[o + 4] = y + 0.18; wxPos[o + 5] = z + 0.1; }
    else if (WX.rain) { wxPos[o + 3] = x - gust * 0.02; wxPos[o + 4] = y + 1.6; wxPos[o + 5] = z; }
    else { wxPos[o + 3] = x - 3.5; wxPos[o + 4] = y + 0.3; wxPos[o + 5] = z + 0.4; }
  }
  wxMesh.geometry.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- loop
let last = performance.now(), acc = 0, frame = 0, camHook = null; // camHook: a test-only camera override
const STEP = 1 / 120;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frame++;
  pollInput(dt);
  handleEvents();
  if (state === 'countdown') {
    countdown -= dt;
    const c = Math.ceil(countdown);
    if (c !== lastBeep && c >= 1) { lastBeep = c; big(String(c), 800); Sound.beep(440, 0.15); }
    if (countdown <= 0) { state = 'race'; for (const r of racers) { animEvent(r.anim, 'surge'); r.model.beasts.forEach((b) => beastEvent(b.anim, 'surge')); } big('THUNDER!', 1000); Sound.horn('start'); Sound.snort(1); rumble(0.3, 0.3, 200); radio.say('start', tok(), 0, 3); cheer(0.7); }
  }
  if (state === 'race') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP; raceTime += STEP;
      for (const r of racers) {
        const inp = r.ai || r.finished ? aiInput(r) : input;
        r.lastSteer = inp.steer;
        stepRacer(r, inp, STEP);
      }
      collide(); stepJavs(STEP);
      updateDrafts(STEP);
    }
    watchOrder(dt); radio.tick(raceTime); crowdExcite = Math.max(0, crowdExcite - dt * 0.25);
    if (player.wallHit > 0 && frame % 6 === 0) { Sound.scrape(clamp(player.wallHit / 10, 0.2, 1)); shake = Math.max(shake, 0.2); rumble(0.1, 0.4, 80); }
    if (JOUST) joustCheck();
    if (ARENA) arenaCheck();
    if (player.finished || (player.wrecked && !RESPAWN)) { endTimer += dt; if (endTimer > 6 || finishOrder.length + wrecks.length === racers.length && endTimer > 2.5) showResults(); }
    if (player.whip && !player.wasWhip) { Sound.whip(); if (Math.random() < 0.5) Sound.snort(0.6); }
    if (player.whip && Math.floor(raceTime / 0.55) !== Math.floor((raceTime - dt) / 0.55)) Sound.whip(0.7);
    player.wasWhip = player.whip;
    Sound.set(Sound.rumble, Math.min(0.2, player.v / 200));
    wheelBeds(player);
    const ps = (((player.s + START_S) % LEN) + LEN) % LEN, nearStand = standRanges.some(([a, b]) => ps > a && ps < b);
    Sound.set(Sound.crowd, PRACTICE ? 0 : ((nearStand || ARENA ? 0.12 : 0.04) + (player.finished ? 0.1 : 0) + crowdExcite * 0.06) * 0.5);
    { const cv = PRACTICE ? 0 : (nearStand || ARENA ? 0.5 : 0.12) + (player.finished ? 0.3 : 0) + crowdExcite * 0.25; Sound.bed(SET.cavern ? 'crowd_hall' : 'crowd_loop', cv); Sound.bed(SET.cavern ? 'crowd_loop' : 'crowd_hall', 0); }
    Sound.bed('fire_loop', SET.cavern || TOD === 'night' || TOD === 'dusk' ? 0.22 : 0);
    if ((howlNext -= dt) < 0) { howlNext = rand(30, 70); if (TOD === 'night' || TOD === 'dusk') Sound.howl(); }
  } else if (state === 'results' || state === 'intro') {
    Sound.set(Sound.crowd, 0.03); Sound.set(Sound.rumble, 0);
    Sound.bed('crowd_loop', 0.08); Sound.bed('wheel_gravel', 0); Sound.bed('wheel_roll', 0); Sound.bed('wheel_wood', 0); Sound.bed('wind_loop', 0); Sound.bed('fire_loop', 0);
  }
  if (!state.startsWith('paused')) {
    ANIM_DT = dt;
    placeRacers(state === 'race' ? dt : 0);
    updateItemFx(dt);
    if (state === 'race') fxDriving(dt);
    updateParticles(dt);
    updateWeather(dt, now / 1000);
    flames.forEach((f, i) => { const s = 0.85 + Math.sin(now / 70 + i * 1.7) * 0.15 + Math.random() * 0.1; f.scale.set(1, s, 1); });
    updateGlows(dt, now);
    if (frame % 2 === 0) updateCrowd(now / 1000, state === 'race' ? 0.6 + (player && player.lap === totalLaps - 1 ? 0.4 : 0) + crowdExcite * 0.5 : 0.25);
  }
  if (photo) photoStep(dt); else updateCamera(dt);
  if (camHook) camHook(camera, player);
  if (state !== 'intro' && player) updateHUD();
  camera.getWorldDirection(_sunV); followSun(camera.position.x + _sunV.x * 45, camera.position.z + _sunV.z * 45);
  post.render(scene, camera);
  if (shotReq) { shotReq = false; savePhoto(); }
  requestAnimationFrame(tick);
}

buildWorld();
applyLook(settings.look);
resizeAll();
openIntro();
updateCamera(0, true);
requestAnimationFrame(tick);
// Balance testing: run a race to the end without drawing it. The player's turnout is
// driven by the AI (pace and skill as given), and the race is sampled as it goes.
function simulate({ playerPace = 1, maxTime = 900, sample = 0.1, expert = false, ai = null, trace = 0, difficulty = null } = {}) {
  const tr = [];
  if (ai) Object.assign(AI, ai);
  if (difficulty) DK = typeof difficulty === 'object' ? { ...DIFFICULTY.easy, ...difficulty } : difficultyRules(difficulty); // an object tries out custom tuning
  $('intro').classList.add('hidden'); setupRace(); state = 'race';
  player.ai = true; player.pace = playerPace; player.expert = expert; if (!player.personality) player.pers = { ag: 0.2, ca: 0, pa: 0.2, op: 0.2, sm: 0.5, td: 0.8 };
  const samples = [], total = JOUST ? 1 : totalLaps * LAP;
  let next = sample;
  while (raceTime < maxTime) {
    raceTime += STEP;
    for (const r of racers) { const inp = aiInput(r); r.lastSteer = inp.steer; stepRacer(r, inp, STEP); }
    collide(); stepJavs(STEP); updateDrafts(STEP); placeRacers(0); watchOrder(STEP);
    if (JOUST) joustCheck();
    if (ARENA) arenaCheck();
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
return { simulate, get difficulty() { return DK.id; }, get state() { return state; }, get racers() { return racers; }, get debris() { return debris; }, setLook: (id) => { applyLook(id); }, introCam, post, showcase, info: () => ({ tod: TOD, drawnTris: (() => { const fr = new T.Frustum(), pm = new T.Matrix4(); camera.updateMatrixWorld(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); let n = 0; scene.traverse((o) => { if (!o.isMesh || !o.visible) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const sp = g.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (o.isInstancedMesh || fr.intersectsSphere(sp)) n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return Math.round(n); })(), sceneryTris: (() => { let n = 0, d = 0; const fr = new T.Frustum(), pm = new T.Matrix4(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); scene.traverse((o) => { if (!o.userData.scenery) return; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; n += t; if (fr.intersectsSphere(g.boundingSphere.clone().applyMatrix4(o.matrixWorld))) d += t; }); return [Math.round(n), Math.round(d)]; })(), sceneTris: (() => { let n = 0; scene.traverse((o) => { if (o.isMesh && o.visible) { const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } }); return Math.round(n); })(), ...renderer.info.render, crowd: crowd.reduce((t, c) => t + c.spots.length, 0) }), startRace, input, radioLog, snapCam: () => updateCamera(0, true), set camHook(f) { camHook = f; }, animEvent: (r, k, o) => animEvent(r.anim, k, o), sound: Sound, useItem: (r) => useItem(r), pow: (n, c) => powAlert(n, c), alert: (t, c, s) => alertMsg(t, c, s) };
}
