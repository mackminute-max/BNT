// Model preview page (Mack 2026-12-03, model upgrade sample): the current and the new
// models side by side under the turnaround they are built from, in the race's Saturday
// Morning look, with view buttons. Built by scripts/build-model-preview.mjs, which also
// embeds the turnaround images (globalThis.__REFS__).
import * as T from 'three';
import {LOOKS,makeRamp,makePost} from './look.js';
import {makeDriver} from './people.js';
import {makeDriverHD} from './people-hd.js';
import {makeBeast} from './beasts.js';
import {makeBeastHD} from './beasts-hd.js';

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
  <h1>Model upgrade sample</h1>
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
const SUBJECTS = {
  orc: {
    label: 'Orc driver', ref: REFS.orc,
    build: () => {
      const who = { ancestry: 'A02', sex: 'male', P: '#8e2a1e', S: '#d8a040', emblem: 'wheel', seed: 7 };
      return [makeDriver(who, VC, LM), makeDriverHD(who, VC, LM)];
    },
    size: 2.4, gap: 1.0, look: 1.2, head: 2.0,
  },
  horse: {
    label: 'Horse', ref: REFS.horse,
    build: () => [makeBeast('B01', 0, '#8e2a1e', '#d8a040', VC), makeBeastHD('B01', 0, '#8e2a1e', '#d8a040', VC, LM)],
    size: 3.0, gap: 1.6, look: 1.5, head: 2.6,
  },
};
const state = { subj: 'orc', view: 'three', pose: 'stand', race: false, spin: 0, zoom: false };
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
    p.group.position.set((i ? 1 : -1) * S.gap, 0, 0);
    p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(p.group);
    if (p.rig) poseArms(p, state.pose === 'stand');
  });
  document.getElementById('ref').src = S.ref || '';
  render();
  updButtons();
}
const VIEWS = { front: ['Front', 0], three: ['Three-quarter', -0.65], side: ['Side', -Math.PI / 2], back: ['Back', Math.PI], chase: ['Chase cam', Math.PI * 0.92] };
function frame() {
  const S = SUBJECTS[state.subj], [, yaw] = VIEWS[state.view];
  // the camera stays put and the models turn, so the two always stand side by side
  for (const p of pair) p.group.rotation.y = -(yaw + state.spin);
  const chase = state.view === 'chase';
  const fit = (S.size * 0.5 + S.gap * (state.zoom ? 0 : 0.35)) * (state.race ? 7 : 1) * (state.zoom ? 0.32 : 1);
  const dist = fit / Math.tan(camera.fov * Math.PI / 360);
  const ty = state.zoom ? S.head : S.look;
  const tx = state.zoom ? S.gap : 0;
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
for (const [id, S] of Object.entries(SUBJECTS)) buttons.push([btn('subj', S.label, '', () => setSubject(id)), () => state.subj === id]);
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
setSubject('orc');
globalThis.__pv = { setSubject, set: (o) => { Object.assign(state, o); for (const p of pair) if (p.rig) poseArms(p, state.pose === 'stand'); render(); updButtons(); }, render, renderer, scene, pair: () => pair };
