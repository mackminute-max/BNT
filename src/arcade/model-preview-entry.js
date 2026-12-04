// Model preview page (Mack 2026-12-03, model upgrade sample): the current and the new
// models side by side under the turnaround they are built from, in the race's Saturday
// Morning look, with view buttons. Built by scripts/build-model-preview.mjs, which also
// embeds the turnaround images (globalThis.__REFS__).
import * as T from 'three';
import {LOOKS,makeRamp,makePost} from './look.js';
import {makeDriver,ANCESTRIES,ANCESTRY_IDS} from './people.js';
import {makeDriverHD} from './people-hd.js';
import {makeBeast,COATS,BEAST_IDS} from './beasts.js';
const BEAST_LABEL = { B01: 'Horse', B02: 'Storm Elk', B03: 'Crown Boar', B04: 'Meadowstrider', B05: 'Racing Ram', B06: 'Grun\u2019Jho', B07: 'Dire Wolf', B08: 'Wingless Drake', B09: 'Sunhorn' };
import {makeBeastHD} from './beasts-hd.js';
import {makeChariot} from './chariots.js';
import {makeChariotHD} from './chariots-hd.js';
import {setSceneryLM,buildArchHD,buildPropHD,HD_ARCH,HD_PROPS} from './venues-hd.js';
import {buildArch,buildProp,SETTINGS,ARCH,PROPS} from './venues.js';

const L = LOOKS.saturday;
const RAMP = makeRamp(); RAMP.set(L.ramp);
const LM = (params) => { const { flatShading, ...rest } = params; const m = new T.MeshToonMaterial(Object.assign({ gradientMap: RAMP }, rest)); m.flatShading = flatShading !== false; return m; };
const VC = LM({ vertexColors: true });

document.body.innerHTML = `
<style>
  :root { --bg:#f3ead8; --ink:#2a1a12; --panel:#fffaf0; --acc:#8e2a1e; --line:#d8c8a8; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#1c1410; --ink:#f3e6cc; --panel:#2a1e16; --acc:#e07050; --line:#4a3a2c; } }
  body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.4 Verdana, sans-serif; }
  header { display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding:10px 16px; border-bottom:1px solid var(--line); }
  header h1 { font-size:18px; margin:0 12px 0 0; }
  button { font:inherit; padding:6px 12px; border-radius:6px; border:1px solid var(--line); background:var(--panel); color:var(--ink); cursor:pointer; }
  button.on { background:var(--acc); color:#fff; border-color:var(--acc); }
  .grp { display:flex; gap:4px; flex-wrap:wrap; margin-right:10px; }
  #ref { display:block; max-width:100%; max-height:28vh; margin:8px auto; background:#fff; border-radius:6px; }
  #wrap { position:relative; }
  #view { display:block; width:100%; height:62vh; }
  .lab { position:absolute; top:8px; font-weight:bold; background:var(--panel); padding:2px 10px; border-radius:12px; border:1px solid var(--line); }
  #note { padding:4px 16px 14px; font-size:13px; opacity:0.8; }
</style>
<header>
  <h1>Model upgrade</h1>
  <div class="grp" id="subj"></div>
  <div class="grp" id="views"></div>
  <div class="grp" id="opts"></div>
</header>
<img id="ref" alt="Turnaround">
<div id="wrap"><canvas id="view"></canvas><span class="lab" style="left:16px">Now</span><span class="lab" style="right:16px">New</span></div>
<div id="note">Left: the model in the game today. Right: the new model. Drag to turn. "Race size" shows them about as big as they appear behind the chariot in a race.</div>`;

const canvas = document.getElementById('view');
const renderer = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const post = makePost(renderer); post.set({ ...L.post, vignette: 0, tilt: 0 }); post.uniforms.inkFar.value = 400;
const scene = new T.Scene(); scene.background = new T.Color('#cfe6ff');
const hemi = new T.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]); scene.add(hemi);
const sun = new T.DirectionalLight(L.sun[0], L.sun[1]); sun.position.set(...L.sunDir).multiplyScalar(20); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 60 }); sun.shadow.bias = -0.0004; scene.add(sun);
const ground = new T.Mesh(new T.CircleGeometry(30, 48).rotateX(-Math.PI / 2), LM({ color: '#a89878' })); ground.receiveShadow = true; scene.add(ground);
const camera = new T.PerspectiveCamera(30, 2, 0.1, 400);

const REFS = globalThis.__REFS__ || {};
// the turnaround file names for each ancestry and species
const REF_ANC = { A01: 'Human_%_Sundaran', A02: 'Orc_%_Karthen', A03: 'Goliath_%_Northreach', A04: 'HillDwarf_%_Frosthall', A05: 'MountainDwarf_%_Ironhold', A06: 'Halfling_%_Greenvale', A07: 'ForestElf_%_Greenvale', A08: 'HighElf_%_Zarashi', A09: 'SeaElf_%_Sundaran', A10: 'Gnome_%_Ironhold', A11: 'Goblin_%_Karthen', A12: 'Dragonkin_%_Velmora', A13: 'Tortle_%_Sundaran' };
const REF_BEAST = { B01: 'Horse', B02: 'StormElk', B03: 'CrownBoar', B04: 'Meadowstrider', B05: 'RacingRam', B06: 'GrunJho', B07: 'DireWolf', B08: 'WinglessDrake', B09: 'Sunhorn' };
const COLS = [['#8e2a1e', '#d8a040'], ['#1e5a62', '#e8dcc0'], ['#3e2a6a', '#d8c070'], ['#2a5a2a', '#e0c060']];
const SUBJECTS = {};
SUBJECTS.lineM = { label: 'All drivers (men)', group: 'Lineups', build: () => ANCESTRY_IDS.map((id, i) => makeDriverHD({ ancestry: id, sex: 'male', P: COLS[i % 4][0], S: COLS[i % 4][1], emblem: 'wheel', seed: 11 + i }, VC, LM)), size: 2.6, look: 1.2, head: 2.0, line: true };
SUBJECTS.lineF = { label: 'All drivers (women)', group: 'Lineups', build: () => ANCESTRY_IDS.map((id, i) => makeDriverHD({ ancestry: id, sex: 'female', P: COLS[i % 4][0], S: COLS[i % 4][1], emblem: 'wheel', seed: 31 + i }, VC, LM)), size: 2.6, look: 1.2, head: 2.0, line: true };
SUBJECTS.lineB = { label: 'All beasts', group: 'Lineups', build: () => BEAST_IDS.map((id, i) => makeBeastHD(id, i % 3, COLS[i % 4][0], COLS[i % 4][1], VC, LM)), size: 3.2, look: 1.4, head: 2.4, line: true, beasts: true };
for (const id of ANCESTRY_IDS) for (const sex of ['male', 'female']) SUBJECTS[id + sex] = {
  label: ANCESTRIES[id].label + (sex === 'male' ? ' man' : ' woman'), group: 'Drivers', ref: REFS[REF_ANC[id].replace('%', sex === 'male' ? 'Male' : 'Female')],
  build: () => { const who = { ancestry: id, sex, P: '#8e2a1e', S: '#d8a040', emblem: 'wheel', seed: 7 }; return [makeDriver(who, VC, LM), makeDriverHD(who, VC, LM)]; },
  size: 2.4 * Math.max(0.6, ANCESTRIES[id].h), gap: 1.0 * Math.max(0.7, ANCESTRIES[id].w), look: 1.2 * Math.max(0.6, ANCESTRIES[id].h), head: 2.0 * ANCESTRIES[id].h,
};
for (const id of BEAST_IDS) for (const c of [0, 1, 2]) SUBJECTS[id + c] = {
  label: BEAST_LABEL[id] + ' (' + COATS[id][c].name.toLowerCase() + ')', group: 'Beasts', ref: REFS['Beast_' + REF_BEAST[id] + '_Base'],
  build: () => [makeBeast(id, c, '#8e2a1e', '#d8a040', VC), makeBeastHD(id, c, '#8e2a1e', '#d8a040', VC, LM)],
  size: 3.0, gap: 1.6, look: 1.5, head: 2.6,
};
for (const [id, kind, label, refn] of [['chS', 'speed', 'Speed chariot', 'Chariot_Speed'], ['chC', 'combat', 'Combat chariot', 'Chariot_Combat']]) SUBJECTS[id] = { label, group: 'Chariots', ref: REFS[refn],
  build: () => [0, 1].map((n) => { const g = new T.Group(), lean = new T.Group(); g.add(lean); (n ? makeChariotHD : makeChariot)(kind, '#8e2a1e', '#d8a040', lean, VC, LM); return { group: g }; }),
  size: 5.2, gap: 2.6, look: 1.0, head: 1.0 };
SUBJECTS.chB = { label: 'Basic chariot', group: 'Chariots', ref: REFS.Chariot_Basic,
  build: () => [0, 1].map((n) => { const g = new T.Group(), lean = new T.Group(); g.add(lean); (n ? makeChariotHD : makeChariot)('basic', '#8e2a1e', '#d8a040', lean, VC, LM); return { group: g }; }),
  size: 5.2, gap: 2.6, look: 1.0, head: 1.0 };
setSceneryLM(LM);
const VEN = { banners: ['#8e2a1e', '#d8a040', '#2a4a7a', '#3a6a3a'] };
const seeded = (n) => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
const LONGS = { nr_hall: 18, nr_tower: 6, nr_cottage: 11, nr_store: 7, hay: 3, cart: 4, crates: 3.4, banner: 2.4, barrel: 1.2, trough: 2.5 };
const NR = ['nr_cottage', 'nr_hall', 'nr_store', 'nr_tower'], PR = ['barrel', 'crates', 'cart', 'hay', 'banner', 'trough'];
const BIG = { nr_cottage: [14, 6], nr_hall: [24, 7], nr_store: [11, 4.5], nr_tower: [18, 8] };
for (const k of NR) SUBJECTS[k] = { label: k.replace('nr_', 'Northreach ').replace(/^./, (c) => c.toUpperCase()), group: 'Northreach buildings',
  build: () => [{ group: buildArch(k, VEN, VC, seeded(7), true) }, { group: buildArchHD(k, VEN, seeded(7)) }],
  size: BIG[k][0], gap: BIG[k][0] * 0.62, look: BIG[k][1], head: BIG[k][1] };
for (const k of PR) SUBJECTS['p_' + k] = { label: 'Prop: ' + k, group: 'Props', build: () => [{ group: buildProp(k, VEN, VC, seeded(5), true) }, { group: buildPropHD(k, VEN, seeded(5)) }],
  size: 4.2, gap: 2.4, look: 1.2, head: 1.2 };
SUBJECTS.propsAll = { label: 'All six props', group: 'Props', build: () => PR.map((k) => ({ group: buildPropHD(k, VEN, seeded(5)) })), size: 7, look: 1.3, head: 1.3, line: true, gapL: 4.2 };

// every HD building and prop, old beside new where an old one exists (sized from its bounds)
const NATION = { nr: 'Northreach', fh: 'Frosthall', gv: 'Greenvale', ih: 'Ironhold', sd: 'Sundaran', kt: 'Karthen', vm: 'Velmora', zs: 'Zarashi', cv: 'Ironhold caverns', sp: 'Sundaran prestige' }; NATION.lighthouse = 'Sundaran';
const addGallery = (kind, isProp) => {
  const id = (isProp ? 'p_' : 'v_') + kind; if (SUBJECTS[id] && isProp === false && NR.includes(kind)) return;
  const pre = kind.slice(0, 2), grp = isProp ? 'Props' : (NATION[pre] && kind[2] === '_' ? NATION[pre] + ' buildings' : 'Shared buildings');
  const S = SUBJECTS[id] = { label: (isProp ? 'Prop: ' : '') + kind, group: grp, size: 10, gap: 6, look: 3, head: 3 };
  S.build = () => {
    const hd = isProp ? buildPropHD(kind, VEN, seeded(5)) : buildArchHD(kind, VEN, seeded(7)); if (!hd) return [];
    const old = (isProp ? PROPS : ARCH)[kind] ? { group: (isProp ? buildProp : buildArch)(kind, VEN, VC, seeded(isProp ? 5 : 7), true) } : null;
    const b = new T.Box3().setFromObject(hd), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), h = b.max.y;
    S.size = Math.max(w * 1.05, h * 1.4); S.gap = w * 0.62 + 1; S.look = h * 0.45; S.head = h * 0.5;
    return old ? [old, { group: hd }] : [{ group: hd }];
  };
};
for (const k of Object.keys(HD_ARCH)) addGallery(k, false);
for (const k of Object.keys(HD_PROPS)) if (!SUBJECTS['p_' + k]) addGallery(k, true);
const state = { subj: 'lineM', view: 'three', pose: 'stand', race: false, spin: 0, zoom: false };
let pair = [];

// standing pose: the arms hang at the sides (the race pose holds the reins)
function poseArms(dv, stand) {
  for (const sx of [-1, 1]) {
    const a = dv.rig.arms[sx];
    if (!stand) { a.u.quaternion.identity(); a.f.quaternion.identity(); continue; }
    const down = new T.Vector3(sx * 0.22, -1, 0.06).normalize();
    const qu = new T.Quaternion().setFromUnitVectors(a.du, down); a.u.quaternion.copy(qu);
    const dfRot = a.df.clone().applyQuaternion(qu), down2 = new T.Vector3(sx * 0.12, -1, 0.18).normalize();
    const qf = new T.Quaternion().setFromUnitVectors(dfRot, down2); a.f.quaternion.copy(qu.clone().invert().multiply(qf).multiply(qu));
  }
}
function setSubject(id) {
  state.subj = id;
  for (const p of pair) scene.remove(p.group);
  const S = SUBJECTS[id];
  pair = S.build();
  pair.forEach((p, i) => {
    if (S.line) { const gapL = S.gapL || (S.beasts ? 2.2 : 1.25); p.group.position.set((i - (pair.length - 1) / 2) * gapL, 0, 0); S.width = (pair.length - 1) * gapL + gapL; }
    else p.group.position.set(pair.length === 1 ? 0 : (i ? 1 : -1) * S.gap, 0, 0);
    p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(p.group);
    if (p.rig) poseArms(p, state.pose === 'stand');
  });
  const ref = document.getElementById('ref'); ref.style.display = S.ref ? 'block' : 'none'; ref.src = S.ref || '';
  for (const l of document.querySelectorAll('.lab')) l.style.display = S.line || pair.length === 1 ? 'none' : '';
  document.getElementById('pick').value = id;
  render();
  updButtons();
}
const VIEWS = { front: ['Front', 0], three: ['Three-quarter', -0.65], side: ['Side', -Math.PI / 2], back: ['Back', Math.PI], chase: ['Chase cam', Math.PI * 0.92] };
function frame() {
  const S = SUBJECTS[state.subj], [, yaw] = VIEWS[state.view];
  // the camera stays put and the models turn, so the two always stand side by side
  for (const p of pair) p.group.rotation.y = -(yaw + state.spin);
  const chase = state.view === 'chase';
  const fit = (S.line ? Math.max(S.size * 0.5, S.width * 0.5 / camera.aspect * 1.05) : S.size * 0.5 + S.gap * (state.zoom ? 0 : 0.35)) * (state.race ? 7 : 1) * (state.zoom ? 0.32 : 1);
  const dist = fit / Math.tan(camera.fov * Math.PI / 360);
  const ty = state.zoom ? S.head : S.look;
  const tx = state.zoom && !S.line && pair.length > 1 ? S.gap : 0;
  camera.position.set(tx, ty + (chase ? dist * 0.25 : 0.1), dist);
  camera.lookAt(tx, ty, 0);
}
function render() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); }
  camera.aspect = w / h; camera.updateProjectionMatrix();
  frame();
  if (state.race) {
    // render small and blow it up with hard pixels, like the race's chase camera at 1080p
    renderer.setPixelRatio(0.5);
  } else renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  canvas.style.imageRendering = state.race ? 'pixelated' : 'auto';
  post.render(scene, camera);
}
function btn(parent, label, on, fn) { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; b.dataset.on = on; document.getElementById(parent).appendChild(b); return b; }
const buttons = [];
{ const sel = document.createElement('select'); sel.id = 'pick'; sel.style.font = 'inherit'; sel.style.padding = '6px'; const groups = {};
  for (const [id, S] of Object.entries(SUBJECTS)) { let og = groups[S.group]; if (!og) { og = groups[S.group] = document.createElement('optgroup'); og.label = S.group; sel.appendChild(og); } const op = document.createElement('option'); op.value = id; op.textContent = S.label; og.appendChild(op); }
  sel.onchange = () => setSubject(sel.value); document.getElementById('subj').appendChild(sel); }
for (const [id, [label]] of Object.entries(VIEWS)) buttons.push([btn('views', label, '', () => { state.view = id; state.spin = 0; render(); updButtons(); }), () => state.view === id]);
buttons.push([btn('opts', 'Arms at the reins', '', () => { state.pose = state.pose === 'stand' ? 'race' : 'stand'; for (const p of pair) if (p.rig) poseArms(p, state.pose === 'stand'); render(); updButtons(); }), () => state.pose === 'race']);
buttons.push([btn('opts', 'Close-up', '', () => { state.zoom = !state.zoom; render(); updButtons(); }), () => state.zoom]);
buttons.push([btn('opts', 'Race size', '', () => { state.race = !state.race; render(); updButtons(); }), () => state.race]);
function updButtons() { for (const [b, f] of buttons) b.classList.toggle('on', f()); }
// drag to turn
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (drag == null) return; state.spin -= (e.clientX - drag) * 0.01; drag = e.clientX; render(); });
canvas.addEventListener('pointerup', () => { drag = null; });
addEventListener('resize', render);
setSubject('lineM');
globalThis.__pv = { setSubject, set: (o) => { Object.assign(state, o); for (const p of pair) if (p.rig) poseArms(p, state.pose === 'stand'); render(); updButtons(); }, render, renderer, scene, pair: () => pair };
