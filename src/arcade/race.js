// Arcade race screen: a live, controller-driven race drawn as low-poly 3D in code.
// startArcade() takes the field (names, colours, species, handling) and reports the
// finish order through opts.onFinish; the career turns that into the official result.
import * as T from 'three';
import {ARCADE_CSS,ARCADE_HTML} from './markup.js';
export function startArcade(opts) {
document.head.insertAdjacentHTML('beforeend', '<style>' + ARCADE_CSS + '</style>');
document.body.insertAdjacentHTML('beforeend', ARCADE_HTML);
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FLAG_COLS = ['#9e1b1b', '#e6dcc4', '#1f4fa8', '#2f6a2c', '#5e2b82', '#c8781e', '#16756e', '#1b1b1b'];
const PICS = [
  { name: 'Arcade 240', h: 240 },
  { name: 'Arcade 360', h: 360 },
  { name: 'Sharp', h: 0 },
];
const settings = { pic: 0 };
try { Object.assign(settings, JSON.parse(localStorage.getItem('bnt-arcade-view') || '{}')); } catch (e) {}
if (!PICS[settings.pic]) settings.pic = 0;
const saveSettings = () => { try { localStorage.setItem('bnt-arcade-view', JSON.stringify(settings)); } catch (e) {} };

// ---------------------------------------------------------------- track
// Stadium oval: two straights joined by two half circles. s is distance
// along the centre line; d is lateral offset, positive toward the infield.
const TRACK = { L: 300, R: 90, W: 26 };
const LEN = 2 * TRACK.L + 2 * Math.PI * TRACK.R;
const START_S = TRACK.L / 2;
const HALF = TRACK.W / 2;

function tp(s) {
  const { L, R } = TRACK;
  s = ((s % LEN) + LEN) % LEN;
  let x, z, tx, tz, k;
  if (s < L) { x = -L / 2 + s; z = -R; tx = 1; tz = 0; k = 0; }
  else if (s < L + Math.PI * R) { const th = -Math.PI / 2 + (s - L) / R; x = L / 2 + R * Math.cos(th); z = R * Math.sin(th); tx = -Math.sin(th); tz = Math.cos(th); k = 1 / R; }
  else if (s < 2 * L + Math.PI * R) { const u = s - L - Math.PI * R; x = L / 2 - u; z = R; tx = -1; tz = 0; k = 0; }
  else { const th = Math.PI / 2 + (s - 2 * L - Math.PI * R) / R; x = -L / 2 + R * Math.cos(th); z = R * Math.sin(th); tx = -Math.sin(th); tz = Math.cos(th); k = 1 / R; }
  // mirror z so every bend is a left-hand turn
  return { x, z: -z, tx, tz: -tz, nx: -tz, nz: -tx, k };
}

// ---------------------------------------------------------------- renderer
const canvas = $('view');
const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
const scene = new T.Scene();
const FOG = new T.Color('#d9c6a0');
scene.fog = new T.Fog(FOG, 260, 1500);
const camera = new T.PerspectiveCamera(64, 16 / 9, 0.5, 4000);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const ph = PICS[settings.pic].h;
  if (ph) { renderer.setPixelRatio(1); renderer.setSize(Math.round(w * ph / h), ph, false); }
  else { renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w, h, false); }
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
function resizeAll() { resize(); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resizeAll);

const matCache = {};
function M(color, extra) {
  const key = color + (extra ? JSON.stringify(extra) : '');
  if (!matCache[key]) matCache[key] = new T.MeshLambertMaterial(Object.assign({ color, flatShading: true }, extra || {}));
  return matCache[key];
}
function box(w, h, d, mat) { return new T.Mesh(new T.BoxGeometry(w, h, d), mat); }

// lights
scene.add(new T.HemisphereLight('#cfe0ff', '#6b5032', 1.6));
const sun = new T.DirectionalLight('#fff1d6', 2.6);
sun.position.set(-300, 500, 200);
scene.add(sun);

// ---------------------------------------------------------------- world
const tmpC = new T.Color();
function ribbon(o) {
  const s0 = o.s0 || 0, s1 = o.s1 == null ? LEN : o.s1, step = o.step || 2;
  const yA = o.yA || 0, yB = o.yB == null ? yA : o.yB;
  const pos = [], col = [];
  const n = Math.ceil((s1 - s0) / step - 1e-6);
  for (let i = 0; i < n; i++) {
    const sa = s0 + i * step, sb = Math.min(s1, sa + step);
    const A = tp(sa), B = tp(sb);
    const p1 = [A.x + A.nx * o.dA, yA, A.z + A.nz * o.dA];
    const p2 = [A.x + A.nx * o.dB, yB, A.z + A.nz * o.dB];
    const p3 = [B.x + B.nx * o.dA, yA, B.z + B.nz * o.dA];
    const p4 = [B.x + B.nx * o.dB, yB, B.z + B.nz * o.dB];
    pos.push(...p1, ...p3, ...p2, ...p2, ...p3, ...p4);
    tmpC.set(o.color(i, sa));
    for (let v = 0; v < 6; v++) col.push(tmpC.r, tmpC.g, tmpC.b);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
  scene.add(m);
  return m;
}
function placeAt(obj, s, d, y, faceOut) {
  const p = tp(s);
  obj.position.set(p.x + p.nx * d, y || 0, p.z + p.nz * d);
  obj.rotation.y = faceOut ? Math.atan2(p.nx, p.nz) : Math.atan2(p.tx, p.tz);
  scene.add(obj);
  return obj;
}

function buildWorld() {
  // sky dome with a vertical gradient
  const skyG = new T.SphereGeometry(3000, 16, 12);
  const sc = [], top = new T.Color('#3f74c4'), mid = new T.Color('#9cc2ea'), hor = new T.Color('#ead9b4');
  const pa = skyG.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const y = pa.getY(i) / 3000;
    const c = y > 0.25 ? mid.clone().lerp(top, (y - 0.25) / 0.75) : hor.clone().lerp(mid, clamp(y / 0.25, 0, 1));
    sc.push(c.r, c.g, c.b);
  }
  skyG.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
  scene.add(new T.Mesh(skyG, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false })));

  // ground
  const ground = new T.Mesh(new T.PlaneGeometry(6000, 6000), M('#9b8a52'));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; scene.add(ground);

  // infield
  const shape = new T.Shape();
  for (let s = 0; s <= LEN; s += 4) {
    const p = tp(s), d = HALF + 1.2;
    const x = p.x + p.nx * d, z = p.z + p.nz * d;
    if (s === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z);
  }
  const inf = new T.Mesh(new T.ShapeGeometry(shape), M('#5f8a3a'));
  inf.rotation.x = -Math.PI / 2; inf.position.y = 0.01; scene.add(inf);

  // racing surface: sand bands give a sense of speed
  ribbon({ dA: -HALF, dB: HALF, yA: 0.02, color: (i) => (Math.floor(i / 5) % 2 ? '#c9a36b' : '#b99260') });
  // kerbs
  ribbon({ dA: HALF - 1.1, dB: HALF, yA: 0.05, color: (i) => (i % 2 ? '#e9e0cc' : '#a3231c') });
  ribbon({ dA: -HALF, dB: -HALF + 1.1, yA: 0.05, color: (i) => (i % 2 ? '#e9e0cc' : '#a3231c') });
  // walls
  ribbon({ dA: HALF + 0.2, dB: HALF + 0.2, yA: 0, yB: 1.3, step: 4, color: (i) => (i % 2 ? '#b7a888' : '#a49474') });
  ribbon({ dA: HALF + 0.2, dB: HALF + 1.2, yA: 1.3, step: 4, color: () => '#8f8166' });
  ribbon({ dA: -HALF - 0.2, dB: -HALF - 0.2, yA: 0, yB: 1.8, step: 4, color: (i) => (i % 2 ? '#7e2a1e' : '#6c2418') });
  ribbon({ dA: -HALF - 0.2, dB: -HALF - 1.4, yA: 1.8, step: 4, color: () => '#d8c9a6' });

  // start / finish chequers
  for (let c = 0; c < 13; c++) for (let r = 0; r < 2; r++) {
    ribbon({ s0: START_S - 1 + r, s1: START_S + r, step: 1, dA: -HALF + c * TRACK.W / 13, dB: -HALF + (c + 1) * TRACK.W / 13, yA: 0.06, color: () => ((r + c) % 2 ? '#111' : '#f4f0e6') });
  }
  buildGantry();
  buildStands(20, TRACK.L - 20, '#a3231c', '#efe2c4');
  buildStands(TRACK.L + Math.PI * TRACK.R + 20, 2 * TRACK.L + Math.PI * TRACK.R - 20, '#1f4fa8', '#efe2c4');
  buildSpina();
  buildScenery();
}

function textTexture(text, w, h, bg, fg) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg; g.font = `bold ${Math.floor(h * 0.56)}px Impact, Arial Black, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace;
  return t;
}

function buildGantry() {
  const stone = M('#cdbd97');
  for (const side of [-1, 1]) {
    const p = box(1.6, 11, 1.6, stone); placeAt(p, START_S, side * (HALF + 1.8), 5.5);
    const cap = box(2.2, 0.6, 2.2, M('#a3231c')); placeAt(cap, START_S, side * (HALF + 1.8), 11.2);
  }
  const beam = box(TRACK.W + 5.4, 2.6, 1.2, M('#3b2416'));
  placeAt(beam, START_S, 0, 9.6, true);
  beam.rotation.y += Math.PI / 2;
  const tex = textTexture('BLOOD  &  THUNDER', 512, 64, '#a3231c', '#f0c040');
  for (const f of [-1, 1]) {
    const pl = new T.Mesh(new T.PlaneGeometry(TRACK.W + 4, 2.2), new T.MeshBasicMaterial({ map: tex }));
    const p = tp(START_S);
    pl.position.set(p.x - p.tx * 0.62 * f, 9.6, p.z - p.tz * 0.62 * f);
    pl.rotation.y = Math.atan2(-p.tx * f, -p.tz * f);
    scene.add(pl);
  }
}

const crowd = [];
function buildStands(s0, s1, awningA, awningB) {
  const tiers = 6, tw = 2.2, th = 1.3, base = HALF + 2.6;
  for (let t = 0; t < tiers; t++) {
    const dA = -(base + t * tw), dB = -(base + (t + 1) * tw);
    ribbon({ s0, s1, step: 4, dA, dB, yA: (t + 1) * th, color: (i) => (i % 2 ? '#bfae88' : '#b3a27c') });
    ribbon({ s0, s1, step: 4, dA, dB: dA, yA: t * th, yB: (t + 1) * th, color: () => '#8e7d5d' });
  }
  const back = -(base + tiers * tw);
  ribbon({ s0, s1, step: 4, dA: back, dB: back, yA: 0, yB: tiers * th + 6.4, color: () => '#7a6a4c' });
  ribbon({ s0, s1, step: 3, dA: -base + 0.5, dB: back - 0.6, yA: tiers * th + 4.6, yB: tiers * th + 6.6, color: (i) => (i % 2 ? awningA : awningB) });
  for (let s = s0; s <= s1; s += 18) {
    const post = box(0.4, tiers * th + 4.6, 0.4, M('#5b4630')); placeAt(post, s, -base + 0.5, (tiers * th + 4.6) / 2);
  }
  // spectators
  const bodyG = new T.BoxGeometry(0.62, 0.9, 0.5), headG = new T.BoxGeometry(0.36, 0.36, 0.36);
  const spots = [];
  for (let t = 0; t < tiers; t++) for (let s = s0 + 1; s < s1 - 1; s += 0.8) {
    if (Math.random() < 0.18) continue;
    spots.push({ s: s + rand(-0.15, 0.15), d: -(base + t * tw + 1.1 + rand(-0.2, 0.2)), y: (t + 1) * th + 0.45, ph: Math.random() * 6.28 });
  }
  const bodies = new T.InstancedMesh(bodyG, new T.MeshLambertMaterial({ flatShading: true }), spots.length);
  const heads = new T.InstancedMesh(headG, new T.MeshLambertMaterial({ flatShading: true }), spots.length);
  const cloth = ['#9e1b1b', '#e6dcc4', '#1f4fa8', '#2f6a2c', '#c8781e', '#5e2b82', '#d8c070', '#6b4a2b', '#16756e', '#bbbbbb'];
  const skin = ['#e8c39e', '#c99a6e', '#8d5a3a', '#5c3a24', '#f0d2b4'];
  spots.forEach((sp, i) => {
    const p = tp(sp.s);
    sp.x = p.x + p.nx * sp.d; sp.z = p.z + p.nz * sp.d; sp.ry = Math.atan2(p.tx, p.tz);
    bodies.setColorAt(i, tmpC.set(pick(cloth)));
    heads.setColorAt(i, tmpC.set(pick(skin)));
  });
  scene.add(bodies, heads);
  crowd.push({ spots, bodies, heads });
  updateCrowd(0, 0);
}
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _sc = new T.Vector3(1, 1, 1);
function updateCrowd(time, excite) {
  for (const c of crowd) {
    c.spots.forEach((sp, i) => {
      const jump = Math.max(0, Math.sin(time * (6 + (i % 5)) + sp.ph)) * 0.35 * excite;
      _q.setFromEuler(_e.set(0, sp.ry, 0));
      _m.compose(_v.set(sp.x, sp.y + jump, sp.z), _q, _sc); c.bodies.setMatrixAt(i, _m);
      _m.compose(_v.set(sp.x, sp.y + 0.64 + jump, sp.z), _q, _sc); c.heads.setMatrixAt(i, _m);
    });
    c.bodies.instanceMatrix.needsUpdate = true; c.heads.instanceMatrix.needsUpdate = true;
  }
}

const flames = [];
function buildSpina() {
  const stone = M('#cdbd97'), dark = M('#8f8166'), gold = M('#d8a636');
  const spina = box(TRACK.L * 0.92, 1.6, 9, stone); spina.position.set(0, 0.8, 0); scene.add(spina);
  const trim = box(TRACK.L * 0.92 + 0.4, 0.4, 9.4, dark); trim.position.set(0, 1.7, 0); scene.add(trim);
  for (const x of [-TRACK.L * 0.46, 0, TRACK.L * 0.46]) {
    const ped = box(5, 3, 5, stone); ped.position.set(x, 3.2, 0); scene.add(ped);
    const ob = new T.Mesh(new T.CylinderGeometry(0.9, 1.9, x === 0 ? 30 : 20, 4), M('#d6c49a'));
    ob.position.set(x, 4.7 + (x === 0 ? 15 : 10), 0); ob.rotation.y = Math.PI / 4; scene.add(ob);
    const tip = new T.Mesh(new T.ConeGeometry(1.3, 2.4, 4), gold);
    tip.position.set(x, 4.7 + (x === 0 ? 31.2 : 21.2), 0); tip.rotation.y = Math.PI / 4; scene.add(tip);
  }
  for (const x of [-100, -50, 50, 100]) {
    const ped = box(3, 2.4, 3, stone); ped.position.set(x, 2.9, 0); scene.add(ped);
    const statue = makeFigure(gold, gold, gold, gold); statue.scale.setScalar(3.2); statue.position.set(x, 4.1, 0);
    statue.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(statue);
  }
  for (const x of [-125, -75, -25, 25, 75, 125]) for (const z of [-3.4, 3.4]) {
    const bowl = new T.Mesh(new T.CylinderGeometry(1.1, 0.5, 0.9, 6), M('#4a3a2a'));
    bowl.position.set(x, 2.9, z); scene.add(bowl);
    const fl = new T.Mesh(new T.ConeGeometry(0.8, 2.2, 5), new T.MeshBasicMaterial({ color: '#ff8a20' }));
    fl.position.set(x, 4.3, z); scene.add(fl); flames.push(fl);
    const core = new T.Mesh(new T.ConeGeometry(0.45, 1.4, 5), new T.MeshBasicMaterial({ color: '#ffe070' }));
    core.position.set(x, 4.0, z); scene.add(core); flames.push(core);
  }
}

function buildScenery() {
  // cypress and olive trees outside the stands
  const trunk = M('#5b4126');
  const leafs = [M('#2f4a26'), M('#3c5a2c'), M('#4f6b33')];
  for (let i = 0; i < 260; i++) {
    const s = Math.random() * LEN, d = -(HALF + rand(34, 190));
    const g = new T.Group();
    if (Math.random() < 0.65) {
      const h = rand(9, 18);
      const c = new T.Mesh(new T.ConeGeometry(rand(1.4, 2.2), h, 5), pick(leafs)); c.position.y = h / 2 + 1; g.add(c);
      const t = box(0.5, 1.2, 0.5, trunk); t.position.y = 0.6; g.add(t);
    } else {
      const t = box(0.7, 3, 0.7, trunk); t.position.y = 1.5; g.add(t);
      const c = new T.Mesh(new T.IcosahedronGeometry(rand(2.4, 3.6), 0), pick(leafs)); c.position.y = 4.4; g.add(c);
    }
    placeAt(g, s, d, 0);
    g.rotation.y = Math.random() * 6;
  }
  // temples behind each bend
  for (const s of [TRACK.L + Math.PI * TRACK.R / 2, 2 * TRACK.L + Math.PI * TRACK.R * 1.5]) {
    const g = new T.Group(); const stone = M('#dccca6');
    const base = box(26, 2, 16, stone); base.position.y = 1; g.add(base);
    for (let i = 0; i < 6; i++) for (const z of [-6, 6]) {
      const col = new T.Mesh(new T.CylinderGeometry(0.8, 0.9, 10, 6), stone); col.position.set(-10 + i * 4, 7, z); g.add(col);
    }
    const ent = box(26, 1.6, 16, stone); ent.position.y = 12.8; g.add(ent);
    const roof = new T.Mesh(new T.CylinderGeometry(0.1, 9.5, 5, 3, 1), M('#a3231c'));
    roof.rotation.z = Math.PI / 2; roof.rotation.y = 0; roof.scale.set(1, 2.8, 1); roof.position.y = 15.6; g.add(roof);
    placeAt(g, s, -(HALF + 46), 0, true);
  }
  // banner poles around the bends
  const flagCols = FLAG_COLS;
  for (let s = TRACK.L + 8; s < LEN; s += 26) {
    const sl = ((s % LEN) + LEN) % LEN;
    const onCurve = (sl > TRACK.L && sl < TRACK.L + Math.PI * TRACK.R) || sl > 2 * TRACK.L + Math.PI * TRACK.R;
    if (!onCurve) continue;
    const g = new T.Group();
    const pole = box(0.3, 9, 0.3, M('#3b2416')); pole.position.y = 4.5; g.add(pole);
    const flag = box(0.1, 3.2, 1.8, M(pick(flagCols))); flag.position.set(0, 7.2, 1); g.add(flag);
    placeAt(g, s, -(HALF + 2.4), 0);
  }
  // mountains
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rand(-0.05, 0.05), dist = rand(1300, 1800);
    const h = rand(140, 380), r = rand(180, 360);
    const m = new T.Mesh(new T.ConeGeometry(r, h, Math.floor(rand(5, 8))), M(pick(['#8a7d6b', '#7a7060', '#9b8d74', '#6f6a5c'])));
    m.position.set(Math.cos(a) * dist, h / 2 - 10, Math.sin(a) * dist); m.rotation.y = Math.random() * 6; scene.add(m);
    if (h > 260) {
      const cap = new T.Mesh(new T.ConeGeometry(r * 0.28, h * 0.28, m.geometry.parameters.radialSegments), M('#f2efe8'));
      cap.position.set(m.position.x, h - 10 - h * 0.14 + 0.5, m.position.z); cap.rotation.y = m.rotation.y; scene.add(cap);
    }
  }
  // clouds
  for (let i = 0; i < 22; i++) {
    const g = new T.Group(); const a = Math.random() * 6.28, dist = rand(700, 1600);
    for (let j = 0; j < 4; j++) {
      const c = new T.Mesh(new T.IcosahedronGeometry(rand(18, 34), 0), new T.MeshLambertMaterial({ color: '#ffffff', flatShading: true, fog: false, emissive: '#bbbbbb' }));
      c.position.set(j * 26 + rand(-6, 6), rand(-4, 6), rand(-8, 8)); c.scale.y = 0.55; g.add(c);
    }
    g.position.set(Math.cos(a) * dist, rand(260, 420), Math.sin(a) * dist); g.rotation.y = Math.random() * 6; scene.add(g);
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

function makeTurnout(colors, speciesId) {
  const P = colors.p, S = colors.s;
  const root = new T.Group();
  const lean = new T.Group(); root.add(lean);
  const wood = M('#6b4526'), metal = M('#9da1a8');
  // chariot
  const floor = box(1.9, 0.16, 1.4, wood); floor.position.set(0, 0.78, 0); lean.add(floor);
  const guardG = new T.CylinderGeometry(1, 1, 1.15, 8, 1, true, -Math.PI / 2, Math.PI);
  const guard = new T.Mesh(guardG, new T.MeshLambertMaterial({ color: P, flatShading: true, side: T.DoubleSide }));
  guard.scale.set(0.98, 1, 0.75); guard.position.set(0, 1.42, 0.05); lean.add(guard);
  const rail = new T.Mesh(new T.TorusGeometry(0.98, 0.07, 3, 8, Math.PI), M(S)); rail.rotation.x = -Math.PI / 2; rail.rotation.z = -Math.PI; rail.scale.set(1, 0.75, 1); rail.position.set(0, 2.0, 0.05); lean.add(rail);
  const emblem = box(0.5, 0.5, 0.06, M(S)); emblem.position.set(0, 1.45, 0.82); emblem.rotation.z = Math.PI / 4; lean.add(emblem);
  const wheels = [];
  for (const sx of [-1, 1]) {
    const w = new T.Group(); w.position.set(sx * 1.12, 0.78, -0.05);
    const rim = new T.Mesh(new T.CylinderGeometry(0.78, 0.78, 0.16, 9), wood); rim.rotation.z = Math.PI / 2; w.add(rim);
    const tyre = new T.Mesh(new T.TorusGeometry(0.78, 0.07, 3, 9), metal); tyre.rotation.y = Math.PI / 2; w.add(tyre);
    for (let k = 0; k < 3; k++) { const sp = box(0.2, 1.5, 0.08, M('#3b2416')); sp.rotation.x = k * Math.PI / 3; sp.position.x = sx * 0.04; w.add(sp); }
    const hub = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.36, 6), M(S)); hub.rotation.z = Math.PI / 2; hub.position.x = sx * 0.16; w.add(hub);
    const blade = new T.Mesh(new T.ConeGeometry(0.11, 0.7, 4), metal); blade.rotation.z = -sx * Math.PI / 2; blade.position.x = sx * 0.62; w.add(blade);
    lean.add(w); wheels.push(w);
  }
  const pole = box(0.14, 0.14, 3.7, wood); pole.position.set(0, 1.05, 2.4); pole.rotation.x = -0.1; lean.add(pole);
  const yoke = box(2.0, 0.14, 0.14, wood); yoke.position.set(0, 1.4, 4.15); lean.add(yoke);
  // driver
  const driver = makeFigure(M(P), M(S), M(pick(['#e8c39e', '#c99a6e', '#8d5a3a', '#5c3a24'])), M('#3b2a1e'));
  driver.position.set(0, 0.86, -0.1); lean.add(driver);
  const cape = box(0.6, 0.9, 0.05, M(S)); cape.geometry.translate(0, -0.45, 0); cape.position.set(0, 2.22, -0.32); driver.add(cape);
  // flail on a long haft, held upright until it is swung (Combat races only)
  const weapon = new T.Group(); weapon.position.set(0, 1.3, 0.25); driver.add(weapon);
  const haft = box(0.08, 1.7, 0.08, M('#4a3020')); haft.geometry.translate(0, 0.85, 0); weapon.add(haft);
  const spikes = new T.Mesh(new T.IcosahedronGeometry(0.22, 0), M('#9da1a8')); spikes.position.y = 1.8; weapon.add(spikes);
  weapon.rotation.z = -0.25; weapon.visible = COMBAT();
  // beasts
  const beasts = [];
  const coat = pick((SPECIES[speciesId] || SPECIES.B01).coats);
  for (const sx of [-1, 1]) {
    const b = makeBeast(speciesId, coat, P, S);
    b.group.position.set(sx * 0.82, 0, 4.85); root.add(b.group); beasts.push(b);
  }
  // reins
  const reinG = new T.BufferGeometry(); reinG.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(12), 3));
  const reins = new T.LineSegments(reinG, new T.LineBasicMaterial({ color: '#2a1a10' })); root.add(reins);
  // blob shadow
  const sh = new T.Mesh(new T.CircleGeometry(1, 12), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.32, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.scale.set(1.9, 4.2, 1); sh.position.set(0, 0.07, 2.4); root.add(sh);
  return { root, lean, wheels, beasts, driver, cape, reins, weapon };
}

// ---------------------------------------------------------------- particles
const PCOUNT = 260;
const parts = new T.InstancedMesh(new T.TetrahedronGeometry(0.32, 0), new T.MeshLambertMaterial({ flatShading: true }), PCOUNT);
parts.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(parts);
const pData = Array.from({ length: PCOUNT }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, rot: 0 }));
let pNext = 0;
function emit(x, y, z, vx, vy, vz, color, life, size) {
  const idx = pNext, p = pData[idx]; pNext = (pNext + 1) % PCOUNT;
  Object.assign(p, { x, y, z, vx, vy, vz, life, max: life, s: size, rot: Math.random() * 6 });
  parts.setColorAt(idx, tmpC.set(color));
  parts.instanceColor.needsUpdate = true;
}
emit(0, -99, 0, 0, 0, 0, '#c9a36b', 0.01, 0.01);
function updateParticles(dt) {
  pData.forEach((p, i) => {
    if (p.life > 0) {
      p.life -= dt; p.vy -= 6 * dt; p.x += p.vx * dt; p.y = Math.max(0.1, p.y + p.vy * dt); p.z += p.vz * dt;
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

// ---------------------------------------------------------------- audio
const Sound = {
  ctx: null, muted: false,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.55; this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.master); src.start();
      return g;
    };
    this.crowd = loop('bandpass', 750, 0.5);
    this.rumble = loop('lowpass', 150, 0.7);
  },
  set(g, v) { if (this.ctx && g) g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08); },
  toggle() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.55; return this.muted; },
  burst(freq, type, dur, vol, hp) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.02);
  },
  hoof(vol) { this.burst(420, 'lowpass', 0.07, 0.5 * vol); },
  scrape(vol) { this.burst(2400, 'highpass', 0.12, 0.25 * vol); },
  thump(vol) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    g.gain.setValueAtTime(0.9 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.3);
    this.burst(900, 'bandpass', 0.15, 0.4 * vol);
  },
  beep(freq, dur) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  horn() { [196, 247, 294].forEach((f, i) => setTimeout(() => this.beep(f, 0.5), i * 30)); },
};

// ---------------------------------------------------------------- input
const keys = {};
const pressedQ = new Set();
window.addEventListener('keydown', (e) => {
  if (!keys[e.code]) pressedQ.add(e.code);
  keys[e.code] = true; Sound.init();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('pointerdown', () => Sound.init());
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'race' || state === 'countdown') setPause(true); });
window.addEventListener('gamepadconnected', (e) => toast('Controller connected: ' + e.gamepad.id.split('(')[0].trim()));
window.addEventListener('gamepaddisconnected', () => toast('Controller disconnected'));

let prevPad = {};
let kbSteer = 0;
const input = { steer: 0, throttle: 0, brake: 0, events: new Set() };
function pollInput(dt) {
  const ev = input.events; ev.clear();
  const kmap = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Enter: 'ok', Space: 'ok', Escape: 'pause', Backspace: 'back', KeyC: 'cam', KeyP: 'pic', KeyM: 'mute', KeyR: 'restart', KeyQ: 'ramL', KeyE: 'ramR', KeyZ: 'wpnL', KeyX: 'wpnR' };
  for (const c of pressedQ) if (kmap[c]) ev.add(kmap[c]);
  pressedQ.clear();
  let steerK = (keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0);
  kbSteer = steerK === 0 ? kbSteer * Math.pow(0.0001, dt) : clamp(kbSteer + steerK * dt * 6, -1, 1);
  let steer = kbSteer;
  let throttle = keys.ArrowUp || keys.KeyW ? 1 : 0;
  let brake = keys.ArrowDown || keys.KeyS ? 1 : 0;
  let whip = !!(keys.ShiftLeft || keys.ShiftRight || keys.Space);
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = Array.from(pads || []).find((p) => p && p.connected);
  if (gp) {
    const b = (i) => (gp.buttons[i] ? gp.buttons[i].value : 0);
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);
    const sx = dz(ax) - b(14) + b(15);
    if (Math.abs(sx) > Math.abs(steer)) steer = -clamp(sx, -1, 1);
    // RT drive, LT rein in, A whip; X and B swing the weapon left and right
    throttle = Math.max(throttle, b(7));
    brake = Math.max(brake, b(6));
    whip = whip || b(0) > 0.5;
    const now = {
      up: b(12) > 0.5 || ay < -0.6, down: b(13) > 0.5 || ay > 0.6, left: b(14) > 0.5 || ax < -0.6, right: b(15) > 0.5 || ax > 0.6,
      ok: b(0) > 0.5, back: b(1) > 0.5, cam: b(3) > 0.5, pause: b(9) > 0.5, pic: b(8) > 0.5, ramL: b(4) > 0.5, ramR: b(5) > 0.5, wpnL: b(2) > 0.5, wpnR: b(1) > 0.5,
    };
    for (const k in now) if (now[k] && !prevPad[k]) ev.add(k);
    prevPad = now;
    input.pad = gp;
  } else input.pad = null;
  input.steer = steer; input.throttle = throttle; input.brake = brake; input.whip = whip;
  input.ramLeft = ev.has('ramL'); input.ramRight = ev.has('ramR');
  input.wpnLeft = ev.has('wpnL'); input.wpnRight = ev.has('wpnR');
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
    s: 0, d: 0, a: 0, v: 0, draft: 0, slide: 0, phase: Math.random() * 6, lap: 0, lapStart: 0, best: Infinity,
    finished: false, finishTime: 0, lastHoof: 0, wallHit: 0, lane: rand(-6, 6), aggro: rand(0.2, 1),
  }, o, o.handling);
  // live condition starts from the career's condition; fatigue costs some starting stamina
  const st = o.start || { driver: 100, chariot: 100, beasts: [{ condition: 100, fatigue: 0 }, { condition: 100, fatigue: 0 }] };
  r.hp = { driver: st.driver, chariot: st.chariot, beasts: st.beasts.map((b) => b.condition) };
  r.startCond = st;
  const fat = st.beasts.reduce((t, b) => t + b.fatigue, 0) / st.beasts.length;
  r.stamina = clamp(100 - fat * 0.5, 30, 100);
  r.regen = 7 * (0.7 + (o.endurance ?? 50) / 166);
  r.combat = o.combat ?? 50; r.protection = o.protection ?? 50; r.toughness = o.toughness ?? 50;
  r.whipTime = 0; r.ramT = 0; r.ramCd = 0; r.ramDir = 0; r.wpnT = 0; r.wpnCd = 0; r.wpnDir = 0; r.wpnHit = true; r.hurtFlash = 0; r.wrecked = false; r.wallCd = 0;
  r.model = makeTurnout(o.colors, o.species);
  scene.add(r.model.root);
  return r;
}

// Grid: two abreast, in the order the career's setup gives.
function setupRace() {
  for (const r of racers) scene.remove(r.model.root);
  for (const d of debris) scene.remove(d);
  racers = []; wrecks = []; debris = [];
  totalLaps = opts.laps;
  opts.entrants.forEach((e, i) => {
    const row = Math.floor(i / 2), side = i % 2 ? 4.5 : -4.5;
    const r = makeRacer({ ...e, ai: !e.player, s: -8 - row * 11, d: side });
    if (e.player) { r.lane = 0; r.aggro = 0.5; player = r; }
    racers.push(r);
  });
  for (const r of racers) r.lapStart = 0;
  raceTime = 0; finishOrder = []; endTimer = 0; lastPos = racers.length;
  $('posOf').textContent = 'of ' + racers.length;
  buildTags();
  placeRacers(0);
}

function aiInput(r) {
  const look = r.s + START_S + 20 + r.v * 0.7;
  const kA = Math.max(tp(look).k, tp(r.s + START_S + 8).k);
  let target = kA > 0 ? HALF - 3 - (1 - r.aggro) * 3 : r.lane;
  // avoid whoever is just ahead in our line
  for (const o of racers) {
    if (o === r) continue;
    const ds = o.s - r.s;
    if (ds > -2 && ds < 18 && Math.abs(o.d - target) < 3.4) {
      const roomIn = HALF - 1.5 - o.d, roomOut = o.d + HALF - 1.5;
      target = roomIn > roomOut ? o.d + 3.8 : o.d - 3.8;
    }
  }
  if (r.finished) target = r.lane * 0.5;
  target = clamp(target, -HALF + 2, HALF - 2);
  const kEff = kA / Math.max(0.3, 1 - kA * target);
  const safe = kA > 0 ? Math.sqrt(r.grip / kEff) * 0.99 : 999;
  // gentle rubber band so the pack stays close
  let band = 1;
  if (player && !player.finished) { const gap = r.s - player.s; band = clamp(1 - gap * 0.00035, 0.95, 1.05); }
  // whip on the straights when there is stamina to spare, harder on the last lap
  const lastLap = r.lap >= totalLaps - 1;
  const whip = !r.finished && !r.wrecked && kA === 0 && r.stamina > (r.whip ? 2 : lastLap ? 15 : 45 - r.aggro * 15);
  const want = Math.min(r.top * r.pace * band * (1 + r.draft * 0.08) * (whip ? 1.12 : 1), safe);
  const throttle = whip ? 1 : r.v < want ? 1 : r.v < want + 1 ? 0.3 : 0;
  const brake = r.v > want + 3 ? 0.5 : 0;
  const tpk = tp(r.s + START_S).k;
  const desiredA = clamp((target - r.d) * 0.05, -0.22, 0.22);
  const steer = clamp((desiredA - r.a) * 4 + (tpk * r.v) / steerRate(r.v, r), -1, 1);
  if (r.wrecked) return { steer: 0, throttle: 0, brake: 1 };
  // in a Combat race, ram whoever is alongside, as often as nerve allows
  let ramLeft = false, ramRight = false;
  // rivals hold off in the crush off the gate, then pick their moments
  if (COMBAT() && !r.finished && r.ramCd <= 0 && r.ai && raceTime > 4) {
    for (const o of racers) {
      if (o === r || o.wrecked || o.finished) continue;
      const ds = o.s - r.s, dd = o.d - r.d;
      if (Math.abs(ds) < 3.5 && Math.abs(dd) > 1.4 && Math.abs(dd) < 4.4 && Math.random() < (0.15 + r.aggro * 0.5) * (1 + (r.combat - 50) / 100) * STEP) { if (dd > 0) ramLeft = true; else ramRight = true; break; }
    }
  }
  // and swing the weapon at anyone in reach, more often with a good fighter aboard
  let wpnLeft = false, wpnRight = false;
  if (COMBAT() && !r.finished && r.ai && raceTime > 4 && r.wpnCd <= 0 && r.stamina > 25) {
    const chance = (0.2 + r.aggro * 0.6) * (1 + (r.combat - 50) / 100) * STEP;
    if (strikeTarget(r, 1) && Math.random() < chance) wpnLeft = true;
    else if (strikeTarget(r, -1) && Math.random() < chance) wpnRight = true;
  }
  return { steer, throttle, brake, whip, ramLeft, ramRight, wpnLeft, wpnRight };
}
function steerRate(v, r) { return 1.5 * (r?.steer || 1) * (0.35 + 0.65 * Math.min(1, v / 14)); }

// ---- stamina, damage and wrecks
const COMBAT = () => opts.format === 'Combat';
const beastHp = (r) => r.hp.beasts.reduce((t, b) => t + b, 0) / r.hp.beasts.length;
function hurt(r, part, amount, side) {
  if (r.wrecked || amount <= 0 || (r.finished && r !== player)) return;
  if (part === 'chariot') r.hp.chariot = Math.max(0, r.hp.chariot - amount);
  else if (part === 'driver') r.hp.driver = Math.max(0, r.hp.driver - amount);
  else {
    // the beast on the struck side takes most of it; tough beasts shrug some off
    const t = 1 - clamp((r.toughness - 50) * 0.006, -0.3, 0.3);
    r.hp.beasts = r.hp.beasts.map((b, i) => Math.max(0, b - amount * t * (side === undefined ? 0.5 : (i === (side > 0 ? 0 : 1) ? 0.75 : 0.25))));
  }
  r.hurtFlash = 0.4;
  if (r.hp.chariot <= 5 || r.hp.driver <= 5 || r.hp.beasts.every((b) => b <= 10)) wreck(r);
}
function wreck(r) {
  if (r.wrecked || r.finished) return;
  r.wrecked = true; r.wreckTime = raceTime; r.wreckProgress = clamp(r.s / (totalLaps * LEN), 0, 0.999);
  r.v = 0; r.whip = false; r.ramT = 0; r.wpnT = 0;
  wrecks.push(r);
  const p = tp(r.s + START_S);
  const x = p.x + p.nx * r.d, z = p.z + p.nz * r.d;
  for (let i = 0; i < 40; i++) emit(x + rand(-2, 2), rand(0.5, 2), z + rand(-2, 2), rand(-6, 6), rand(3, 9), rand(-6, 6), pick(['#6b4526', '#3b2416', '#9da1a8', r.colors.p, '#ffb030']), rand(0.8, 1.6), rand(0.8, 1.6));
  // splintered planks stay on the track as debris
  for (let i = 0; i < 6; i++) {
    const plank = box(rand(0.2, 0.5), 0.12, rand(0.8, 1.8), M(pick(['#6b4526', '#3b2416', r.colors.p])));
    plank.position.set(x + rand(-3, 3), 0.1, z + rand(-3, 3)); plank.rotation.y = Math.random() * 6; scene.add(plank); debris.push(plank);
  }
  const dist = Math.hypot(x - camera.position.x, z - camera.position.z);
  if (dist < 120) { Sound.thump(1); Sound.scrape(1); shake = Math.max(shake, r === player ? 1.4 : 0.6 * (1 - dist / 120)); }
  if (r === player) { big('WRECKED!', 2400); rumble(1, 1, 700); endTimer = 0; }
  else if (dist < 160) big(r.house.toUpperCase() + ' WRECKED', 1500);
}
function startRam(r, dir) {
  if (!COMBAT() || r.wrecked || r.finished || r.ramCd > 0 || r.v < 8) return;
  r.ramT = 0.38; r.ramDir = dir; r.ramCd = r === player ? 2.6 : rand(3.5, 6); r.ramHit = false;
  if (r === player) Sound.burst(300, 'lowpass', 0.25, 0.5);
}
// weapon strike: a short swing at whoever is alongside on that side
const WPN_SWING = 0.32, WPN_COST = 10;
function startStrike(r, dir) {
  if (!COMBAT() || r.wrecked || r.finished || r.wpnCd > 0 || r.wpnT > 0 || r.stamina < WPN_COST) return;
  r.wpnT = WPN_SWING; r.wpnDir = dir; r.wpnHit = false; r.wpnCd = r === player ? 1.4 : rand(2.5, 4.5);
  r.stamina -= WPN_COST;
  if (r === player) Sound.burst(1400, 'bandpass', 0.18, 0.4);
}
function strikeTarget(r, dir) {
  let best = null, bd = 99;
  for (const o of racers) {
    if (o === r || o.wrecked || o.finished) continue;
    const ds = o.s - r.s, side = (o.d - r.d) * dir;
    if (Math.abs(ds) < 4.5 && side > 0.8 && side < 5.5 && side < bd) { best = o; bd = side; }
  }
  return best;
}
function landStrike(att) {
  att.wpnHit = true;
  const def = strikeTarget(att, att.wpnDir);
  if (!def) return;
  const dir = att.wpnDir;
  const dmg = Math.max(2, (5 + (att.combat - 50) * 0.12 + att.v * 0.05) * (1 - clamp((def.protection - 50) * 0.005, -0.25, 0.25)));
  hurt(def, 'driver', dmg * 0.6); hurt(def, 'beasts', dmg * 0.5, dir); hurt(def, 'chariot', dmg * 0.3);
  def.a += dir * 0.06;
  const p = tp(def.s + START_S);
  for (let n = 0; n < 10; n++) emit(p.x + p.nx * def.d, 1.8, p.z + p.nz * def.d, rand(-4, 4), rand(2, 5), rand(-4, 4), pick(['#9e1b1b', '#c0241e', '#ffe070', '#9da1a8']), 0.5, 0.5);
  if (att === player || def === player) {
    big(att === player ? 'STRUCK!' : 'HIT!', 600);
    Sound.thump(0.6); Sound.burst(2400, 'highpass', 0.08, 0.6); rumble(0.6, 0.4, 140);
    if (def === player) shake = Math.max(shake, 0.5);
  }
}
function ramDamage(att, def) {
  const base = 6 + (att.combat - 50) * 0.1 + att.v * 0.12;
  return Math.max(3, base * (1 - clamp((def.protection - 50) * 0.006, -0.3, 0.3)));
}

function stepRacer(r, inp, dt) {
  const p = tp(r.s + START_S), k = p.k;
  r.ramCd = Math.max(0, r.ramCd - dt); r.hurtFlash = Math.max(0, r.hurtFlash - dt); r.wpnCd = Math.max(0, r.wpnCd - dt);
  if (r.wpnT > 0) { r.wpnT = Math.max(0, r.wpnT - dt); if (!r.wpnHit && r.wpnT <= WPN_SWING / 2) landStrike(r); }
  if (r.wrecked) { r.v = Math.max(0, r.v - 40 * dt); return; }
  // whip: extra speed that tires the beasts; tired beasts lose pace
  r.whip = !!inp.whip && r.stamina > 0 && inp.throttle > 0.3;
  if (r.whip) { r.stamina = Math.max(0, r.stamina - 22 * dt); r.whipTime += dt; }
  else r.stamina = Math.min(100, r.stamina + r.regen * dt);
  if (inp.ramLeft) startRam(r, 1);
  if (inp.ramRight) startRam(r, -1);
  if (inp.wpnLeft) startStrike(r, 1);
  if (inp.wpnRight) startStrike(r, -1);
  const tired = r.stamina < 20 ? 0.88 + 0.12 * (r.stamina / 20) : 1;
  const worn = (0.8 + 0.2 * Math.min(1, r.hp.chariot / 60)) * (0.75 + 0.25 * Math.min(1, beastHp(r) / 50));
  const top = r.top * (1 + r.draft * 0.08 + (r.whip ? 0.12 : 0)) * tired * worn;
  const accel = r.accel * (r.whip ? 1.35 : 1) * (0.75 + 0.25 * Math.min(1, beastHp(r) / 50));
  r.v += inp.throttle * accel * Math.max(0, 1 - r.v / top) * dt;
  if (r.v > top) r.v -= (r.v - top) * 1.2 * dt;
  r.v -= inp.brake * 22 * dt;
  if (inp.throttle < 0.05) r.v -= 2.5 * dt;
  r.v = Math.max(0, r.v);
  // steering: positive a heads toward the infield
  const kEff = k / Math.max(0.3, 1 - k * r.d);
  const dsC = (r.v * Math.cos(r.a)) / Math.max(0.3, 1 - k * r.d);
  r.a += inp.steer * steerRate(r.v, r) * dt * Math.min(1, r.v / 3);
  r.a -= k * dsC * dt;
  r.a -= r.a * (Math.abs(inp.steer) > 0.1 ? 0.35 : 1.4) * dt;
  r.a = clamp(r.a, -0.8, 0.8);
  r.d += r.v * Math.sin(r.a) * dt;
  // side ram: a hard lurch toward the chosen side
  if (r.ramT > 0) { r.ramT -= dt; r.d += r.ramDir * 10 * dt; }
  // beasts slide wide when a bend is taken too fast
  const lat = r.v * r.v * kEff;
  r.slide = Math.max(0, lat - r.grip);
  if (r.slide > 0) { r.d -= r.slide * 0.55 * dt; r.v -= r.slide * 0.25 * dt; }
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
    if (impact > 9 && r.wallCd <= 0) { hurt(r, 'chariot', (impact - 9) * (COMBAT() ? 0.9 : 0.6)); hurt(r, 'driver', (impact - 9) * 0.25); r.wallCd = 0.5; }
  }
  r.wallCd = Math.max(0, (r.wallCd || 0) - dt);
  r.s += dsC * dt;
  // laps
  const lapNow = Math.floor(r.s / LEN);
  if (lapNow > r.lap && r.s > 0) {
    const lt = raceTime - r.lapStart; r.lapStart = raceTime; r.lap = lapNow;
    if (lapNow >= 1) r.best = Math.min(r.best, lt);
    if (r === player && lapNow >= 1) onPlayerLap(lt);
    if (lapNow >= totalLaps && !r.finished) { r.finished = true; r.finishTime = raceTime; finishOrder.push(r); if (r === player) onPlayerFinish(); }
  }
}

function collide() {
  const LENC = 7.6, WID = 2.7;
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const A = racers[i], B = racers[j];
    if (A.wrecked && B.wrecked) continue;
    const ds = B.s - A.s, dd = B.d - A.d;
    if (Math.abs(ds) >= LENC || Math.abs(dd) >= WID) continue;
    const oS = LENC - Math.abs(ds), oD = WID - Math.abs(dd);
    let strength;
    if (A.wrecked || B.wrecked) {
      // running into a wreck: it does not move, you do
      const w = A.wrecked ? A : B, m = A.wrecked ? B : A, sd = Math.sign(m.d - w.d) || 1;
      m.d += sd * (oD + 0.1);
      const hit = m.v;
      m.v *= 0.45;
      if (hit > 8 && (m.debrisCd || 0) <= 0) { hurt(m, 'chariot', hit * (COMBAT() ? 0.35 : 0.2)); hurt(m, 'beasts', hit * 0.15); m.debrisCd = 1; }
      strength = clamp(hit / 20, 0.2, 1);
    } else if (oD < oS * 0.6) {
      const push = oD / 2 + 0.05, sd = Math.sign(dd) || 1;
      A.d -= sd * push; B.d += sd * push;
      const rel = Math.abs(A.a - B.a) * (A.v + B.v) * 0.5 + 1;
      A.a -= sd * 0.08; B.a += sd * 0.08;
      strength = clamp(rel / 10, 0.15, 1);
      // a ram that lands: B is to A's side sd, so A rams B when A.ramDir === sd
      for (const [att, def, dir] of [[A, B, sd], [B, A, -sd]]) {
        if (att.ramT > 0 && !att.ramHit && att.ramDir === dir) {
          att.ramHit = true; att.ramT = 0;
          // wheel to wheel, the hub scythes bite
          const scythe = Math.abs(ds) < 2.6 ? 1.4 : 1;
          const dmg = ramDamage(att, def) * scythe;
          hurt(def, 'chariot', dmg); hurt(def, 'beasts', dmg * 0.45, dir); hurt(def, 'driver', dmg * 0.3);
          hurt(att, 'chariot', dmg * 0.2);
          def.d += dir * 1.6; def.a += dir * 0.18; def.v *= 0.92;
          strength = 1;
          const p = tp(def.s + START_S);
          for (let n = 0; n < 12; n++) emit(p.x + p.nx * def.d, 1, p.z + p.nz * def.d, rand(-5, 5), rand(2, 6), rand(-5, 5), pick(['#ffb030', '#ffe070', '#6b4526', '#9e1b1b']), 0.6, 0.7);
          if (att === player || def === player) big(att === player ? (scythe > 1 ? 'SCYTHED!' : 'RAMMED!') : 'HIT!', 700);
        }
      }
      // a scrape wheel to wheel costs a little, once per contact rather than every frame
      if (strength < 1 && strength > (COMBAT() ? 0.4 : 0.6)) for (const r of [A, B]) if ((r.bumpCd || 0) <= 0) { hurt(r, 'chariot', strength * (COMBAT() ? 2 : 1.2)); r.bumpCd = 0.6; }
    } else {
      const back = ds > 0 ? A : B, front = ds > 0 ? B : A;
      const push = oS / 2 + 0.05;
      back.s -= push; front.s += push;
      const dv = back.v - front.v;
      if (dv > 0) { back.v -= dv * 0.7; front.v += dv * 0.35; }
      strength = clamp(Math.abs(dv) / 10, 0.15, 1);
      if (dv > 8 && (back.bumpCd || 0) <= 0) { hurt(back, 'beasts', dv * 0.4); hurt(front, 'chariot', dv * (COMBAT() ? 0.6 : 0.3)); back.bumpCd = 0.6; }
    }
    if (A === player || B === player) {
      if (strength > 0.18 && Sound.lastThump < raceTime - 0.2) { Sound.thump(strength); Sound.lastThump = raceTime; rumble(strength, strength * 0.5, 160); }
      shake = Math.max(shake, strength * 0.7);
    }
  }
  for (const r of racers) { r.debrisCd = Math.max(0, (r.debrisCd || 0) - STEP); r.bumpCd = Math.max(0, (r.bumpCd || 0) - STEP); }
}
Sound.lastThump = -9;

function updateDrafts(dt) {
  for (const r of racers) {
    let on = 0;
    for (const o of racers) {
      if (o === r) continue;
      const ds = o.s - r.s;
      if (!o.wrecked && ds > 7 && ds < 26 && Math.abs(o.d - r.d) < 2.2 && r.v > 18) on = 1;
    }
    r.draft = lerp(r.draft, on, 1 - Math.exp(-dt * (on ? 1.2 : 3)));
  }
}

// position models in the world and animate them
const _dir = new T.Vector3();
function placeRacers(dt) {
  for (const r of racers) {
    const p = tp(r.s + START_S);
    const x = p.x + p.nx * r.d, z = p.z + p.nz * r.d;
    const ca = Math.cos(r.a), sa = Math.sin(r.a);
    const dx = p.tx * ca + p.nx * sa, dz = p.tz * ca + p.nz * sa;
    r.wx = x; r.wz = z; r.dx = dx; r.dz = dz;
    const m = r.model;
    m.root.position.set(x, 0, z);
    m.root.rotation.y = Math.atan2(dx, dz);
    const steerVis = r === player ? input.steer : (r.lastSteer || 0);
    if (r.wrecked) {
      // tipped chariot, beasts down in the dirt
      m.lean.rotation.z = lerp(m.lean.rotation.z, 1.25, 0.08); m.lean.position.y = lerp(m.lean.position.y, 0.6, 0.08);
      m.beasts.forEach((b, bi) => { b.group.rotation.z = lerp(b.group.rotation.z, bi ? -1.4 : 1.4, 0.06); b.group.position.y = lerp(b.group.position.y, 0.5, 0.06); });
      m.reins.visible = false;
      continue;
    }
    m.lean.rotation.z = lerp(m.lean.rotation.z, -steerVis * 0.06 * Math.min(1, r.v / 20) - r.slide * 0.02 - (r.ramT > 0 ? r.ramDir * 0.12 : 0), 0.2);
    m.driver.rotation.x = r.whip ? Math.sin(raceTime * 18) * 0.12 : 0;
    if (m.weapon.visible) m.weapon.rotation.z = r.wpnT > 0 ? -r.wpnDir * Math.sin((1 - r.wpnT / WPN_SWING) * Math.PI) * 1.75 : lerp(m.weapon.rotation.z, -0.25, 0.2);
    r.phase += r.v * dt * 0.42;
    const amp = 0.12 + 0.6 * Math.min(1, r.v / 22);
    m.beasts.forEach((b, bi) => {
      const ph = r.phase + bi * 0.9;
      const off = [0, 0.35, Math.PI, Math.PI + 0.35];
      b.legs.forEach((l, li) => { l.rotation.x = Math.sin(ph + off[li]) * amp * (r.v > 0.5 ? 1 : 0.1); });
      b.body.position.y = b.baseY + Math.abs(Math.sin(ph)) * 0.16 * amp;
      b.body.rotation.x = Math.sin(ph) * 0.05 * amp;
      b.head.rotation.x = Math.sin(ph + 1) * 0.15 * amp;
      b.group.rotation.y = lerp(b.group.rotation.y, steerVis * 0.18, 0.15);
    });
    m.wheels.forEach((w) => { w.rotation.x += (r.v * dt) / 0.78; });
    m.cape.rotation.x = -0.2 - Math.min(1.1, r.v / 30) + Math.sin(raceTime * 14 + r.phase) * 0.08;
    // reins from driver's hands to the beasts' heads
    const pos = m.reins.geometry.attributes.position;
    m.beasts.forEach((b, bi) => {
      pos.setXYZ(bi * 2, (bi ? 0.3 : -0.3), 2.2, 0.5);
      pos.setXYZ(bi * 2 + 1, b.group.position.x, b.body.position.y + 0.95, b.group.position.z + 1.3);
    });
    pos.needsUpdate = true;
    // dust from the hooves
    const near = Math.hypot(x - camera.position.x, z - camera.position.z) < 120;
    if (near && r.v > 8 && Math.random() < r.v / 60) {
      const bx = x + dx * 4.2 + (Math.random() - 0.5) * 2 * p.nx, bz = z + dz * 4.2 + (Math.random() - 0.5) * 2 * p.nz;
      emit(bx, 0.3, bz, -dx * r.v * 0.15 + rand(-1, 1), rand(1.5, 3.5), -dz * r.v * 0.15 + rand(-1, 1), pick(['#c9a36b', '#b99260', '#d8bb88']), rand(0.5, 1.0), rand(0.7, 1.3));
    }
    if (r.wallHit > 0 && near) {
      for (let i = 0; i < 2; i++) emit(x - p.nx * Math.sign(r.d) * -1.3, 0.8, z - p.nz * Math.sign(r.d) * -1.3, rand(-3, 3), rand(2, 5), rand(-3, 3), pick(['#ffb030', '#ffe070', '#ff7020']), 0.35, 0.5);
    }
    if (r.slide > 1 && near && Math.random() < 0.5) emit(x, 0.2, z, rand(-2, 2), rand(1, 2), rand(-2, 2), '#e0c898', 0.8, 1.2);
    // hoofbeats
    if (near && r.v > 1) {
      const beat = Math.floor((r.phase) / Math.PI);
      if (beat !== r.lastHoof) {
        r.lastHoof = beat;
        const dist = Math.hypot(x - camera.position.x, z - camera.position.z);
        Sound.hoof(clamp(1 - dist / 120, 0, 1) * (r === player ? 1 : 0.6));
      }
    }
  }
}

// ---------------------------------------------------------------- camera
const camPos = new T.Vector3(), camLook = new T.Vector3();
function updateCamera(dt, snap) {
  if (state === 'intro') {
    const t = performance.now() / 1000 * 0.25;
    const p = player || { wx: 0, wz: TRACK.R };
    const cx = p.wx + Math.cos(t) * 13, cz = p.wz + Math.sin(t) * 13;
    camera.position.set(cx, 4.2, cz); camera.lookAt(p.wx + (p.dx || 1) * 3, 1.8, p.wz + (p.dz || 0) * 3);
    camera.fov = 52;
    camera.setViewOffset(window.innerWidth, window.innerHeight, window.innerWidth > 800 ? -window.innerWidth * 0.2 : 0, 0, window.innerWidth, window.innerHeight);
    camera.updateProjectionMatrix();
    return;
  }
  if (camera.view && camera.view.enabled) camera.clearViewOffset();
  const r = player;
  const p = tp(r.s + START_S);
  // blend the turnout's heading with the track's so the camera does not whip about
  const hx = lerp(p.tx, r.dx, 0.45), hz = lerp(p.tz, r.dz, 0.45);
  let want, look;
  if (camMode === 0) {
    want = _v.set(r.wx - hx * 11, 5.4, r.wz - hz * 11);
    look = new T.Vector3(r.wx + hx * 12, 2.0, r.wz + hz * 12);
  } else {
    want = _v.set(r.wx - r.dx * 0.9, 3.7, r.wz - r.dz * 0.9);
    look = new T.Vector3(r.wx + r.dx * 24, 1.6, r.wz + r.dz * 24);
  }
  const f = snap ? 1 : 1 - Math.exp(-dt * (camMode ? 20 : 7));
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
for (let s = 0; s < LEN; s += 10) { const p = tp(s); mapPts.push([p.x, p.z]); }
function mapXY(x, z) { return [100 + x / 3.6, 60 + z / 3.6]; }
function drawMap() {
  const g = mapCtx; g.clearRect(0, 0, 200, 120);
  g.lineJoin = 'round';
  for (const [w, c] of [[11, '#000'], [7, '#c9a36b']]) {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath();
    mapPts.forEach(([x, z], i) => { const [mx, my] = mapXY(x, z); i ? g.lineTo(mx, my) : g.moveTo(mx, my); });
    g.closePath(); g.stroke();
  }
  const sp = tp(START_S); const [fx, fy] = mapXY(sp.x, sp.z); g.fillStyle = '#fff'; g.fillRect(fx - 1, fy - 5, 3, 10);
  for (const r of racers.filter((x) => x !== player).concat([player])) {
    const [mx, my] = mapXY(r.wx, r.wz);
    g.fillStyle = '#000'; g.fillRect(mx - 4, my - 4, 8, 8);
    g.fillStyle = r.colors.p === '#1b1b1b' ? r.colors.s : r.colors.p; g.fillRect(mx - 3, my - 3, 6, 6);
    if (r === player) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(mx - 5, my - 5, 10, 10); }
  }
}
let tagEls = [];
function buildTags() {
  const box = $('tags'); box.innerHTML = '';
  tagEls = racers.filter((r) => r !== player).map((r) => { const el = document.createElement('div'); el.className = 'tag out'; el.textContent = r.house; box.appendChild(el); return { r, el }; });
}
const _pv = new T.Vector3();
function updateHUD() {
  const st = standings();
  const pos = st.indexOf(player) + 1;
  $('pos').textContent = pos; $('posSuf').textContent = ORD(pos);
  if (state === 'race' && pos < lastPos && raceTime > 2) Sound.beep(880, 0.08);
  lastPos = pos;
  $('lap').textContent = Math.min(totalLaps, Math.max(1, player.lap + 1)) + '/' + totalLaps;
  $('time').textContent = fmt(raceTime);
  $('best').textContent = 'BEST ' + fmt(player.best);
  $('spd').textContent = Math.round(player.v * 2.4);
  $('spdBar').style.width = clamp(player.v / 44, 0, 1) * 100 + '%';
  $('stamBar').style.width = player.stamina + '%';
  $('stamBar').style.background = player.stamina < 20 ? '#c0241e' : player.whip ? '#ffe070' : '#7fc6e8';
  const hpBar = (id, v) => { const el = $(id); el.style.width = clamp(v, 0, 100) + '%'; el.style.background = v > 60 ? '#6fbf5a' : v > 30 ? '#e0a526' : '#c0241e'; };
  hpBar('hpChariot', player.hp.chariot); hpBar('hpBeasts', beastHp(player)); hpBar('hpDriver', player.hp.driver);
  $('dmg').classList.toggle('flash', player.hurtFlash > 0);
  $('ramReady').textContent = COMBAT() ? (player.ramCd > 0 ? 'RAM ' + player.ramCd.toFixed(1) : 'RAM READY') + ' · ' + (player.wpnCd > 0 ? 'WEAPON ' + player.wpnCd.toFixed(1) : player.stamina < WPN_COST ? 'WEAPON: NO STAMINA' : 'WEAPON READY') : '';
  $('draft').style.opacity = player.draft > 0.4 ? 1 : 0;
  $('warn').style.opacity = player.slide > 1.2 ? 1 : 0;
  const lead = st[0];
  $('board').innerHTML = st.map((r, i) => {
    let gap = '';
    if (i > 0) { const d = lead.s - r.s; gap = r.finished ? fmt(r.finishTime) : '+' + (d / Math.max(10, r.v)).toFixed(1) + 's'; }
    return `<div class="row ${r === player ? 'me' : ''}"><span>${i + 1}. ${esc(r.house)}</span><span style="min-width:52px">${gap}</span><span class="chip" style="background:${r.colors.p}"></span></div>`;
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
  if (player.lap === totalLaps - 1) { big('FINAL LAP', 1400); Sound.beep(660, 0.15); }
  else if (player.lap < totalLaps) big('LAP ' + fmt(lt), 1200);
}
function onPlayerFinish() {
  const pos = finishOrder.indexOf(player) + 1;
  big(pos === 1 ? 'VICTORY!' : pos + ORD(pos).toUpperCase() + ' PLACE', 2200);
  Sound.horn(); rumble(0.6, 0.6, 400);
  endTimer = 0;
}

// ---------------------------------------------------------------- screens
function openIntro() {
  state = 'intro';
  setupRace();
  $('introTitle').textContent = opts.title || 'Race day';
  $('introSub').textContent = [opts.trackName, opts.laps + (opts.laps === 1 ? ' lap' : ' laps')].filter(Boolean).join(' · ');
  $('introField').innerHTML = racers.map((r, i) => `<tr class="${r.player ? 'me' : ''}"><td>${i + 1}</td><td><span class="sw" style="background:${r.colors.p}"></span><span class="sw" style="background:${r.colors.s}"></span></td><td>${esc(r.house)}</td><td>${esc(r.name)}</td><td>${esc((SPECIES[r.species] || SPECIES.B01).label)}</td></tr>`).join('');
  $('intro').classList.remove('hidden');
}
function startRace() {
  $('intro').classList.add('hidden'); $('results').classList.add('hidden'); $('pause').classList.add('hidden'); $('hud').classList.remove('hidden');
  setupRace();
  state = 'countdown'; countdown = 3.999; lastBeep = 4;
  placeRacers(0); updateCamera(0, true);
}
let lastBeep = 4;
let pauseFocus = 0;
function pauseOpts() { return [$('pauseResume'), ...(opts.onConfigure ? [$('pauseSetup')] : [])]; }
function drawPause() { pauseOpts().forEach((el, i) => el.classList.toggle('focus', i === pauseFocus)); }
function pauseChoose() { if (pauseFocus === 1 && opts.onConfigure) opts.onConfigure(); else setPause(false); }
function setPause(on) {
  if (on && (state === 'race' || state === 'countdown')) { state = 'paused:' + state; pauseFocus = 0; drawPause(); $('pause').classList.remove('hidden'); Sound.set(Sound.rumble, 0); }
  else if (!on && state.startsWith('paused:')) { state = state.slice(7); $('pause').classList.add('hidden'); }
}
let saving = false, saved = false;
// What the career records: finishers in order, then wrecks, each with the
// condition and fatigue the turnout ends on (never better than it started).
function finalCondition(r) {
  const st = r.startCond, used = r.whipTime * 0.6 + (r.wrecked ? r.wreckTime : r.finished ? r.finishTime : raceTime) * 0.08;
  return {
    driver: +Math.min(st.driver, r.hp.driver).toFixed(2), chariot: +Math.min(st.chariot, r.hp.chariot).toFixed(2),
    beasts: st.beasts.map((b, i) => ({ condition: +Math.min(b.condition, r.hp.beasts[i]).toFixed(2), fatigue: +Math.min(100, Math.max(b.fatigue, b.fatigue + used)).toFixed(2) })),
  };
}
function outcome() {
  const done = finishOrder.filter((r) => !r.wrecked).map((r) => ({ id: r.id, time: +Math.max(0.05, r.finishTime).toFixed(3), condition: finalCondition(r) }));
  const out = racers.filter((r) => r.wrecked).sort((a, b) => b.wreckProgress - a.wreckProgress)
    .map((r) => ({ id: r.id, status: 'Retired', progress: +r.wreckProgress.toFixed(4), time: +Math.max(0.05, r.wreckTime).toFixed(3), condition: finalCondition(r) }));
  return { version: 1, placings: done.concat(out) };
}
async function submit() {
  if (saving || saved) return;
  saving = true; $('resStatus').textContent = 'Saving the official result…'; $('resAction').classList.add('hidden');
  try {
    await opts.onFinish(outcome());
    saved = true; $('resStatus').textContent = opts.savedLabel ?? 'Official result saved.';
    $('resAction').textContent = opts.continueLabel || 'Return to the stable'; $('resAction').classList.remove('hidden');
  } catch (e) {
    $('resStatus').textContent = 'Result not saved: ' + e.message; $('resAction').textContent = 'Try again'; $('resAction').classList.remove('hidden');
  } finally { saving = false; }
}
function resAction() { if (saving) return; if (saved) opts.onContinue?.(); else submit(); }
function showResults() {
  state = 'results';
  // anyone still running gets an estimated time from their remaining distance
  for (const r of racers) if (!r.finished && !r.wrecked) { r.finished = true; r.finishTime = raceTime + (totalLaps * LEN - r.s) / Math.max(12, r.v); finishOrder.push(r); }
  finishOrder.sort((a, b) => a.finishTime - b.finishTime);
  const order = finishOrder.concat(racers.filter((r) => r.wrecked).sort((a, b) => b.wreckProgress - a.wreckProgress));
  const pos = order.indexOf(player) + 1;
  $('resTitle').textContent = player.wrecked ? 'WRECKED' : pos === 1 ? 'VICTORY!' : 'FINISHED ' + pos + ORD(pos).toUpperCase();
  const cond = (r) => `<span class="cond">Chariot ${Math.round(r.hp.chariot)} · Beasts ${Math.round(beastHp(r))} · Driver ${Math.round(r.hp.driver)}</span>`;
  $('resTable').innerHTML = order.map((r, i) => `<tr class="${r === player ? 'me' : ''}"><td>${r.wrecked ? 'DNF' : i + 1 + ORD(i + 1)}</td><td><span class="sw" style="background:${r.colors.p}"></span> ${esc(r.house)}<br>${cond(r)}</td><td>${esc(r.name)}</td><td class="n">${r.wrecked ? 'WRECKED' : fmt(r.finishTime)}</td><td class="n">best ${fmt(r.best)}</td></tr>`).join('');
  $('results').classList.remove('hidden'); $('hud').classList.add('hidden');
  submit();
}
$('introGo').addEventListener('click', () => { Sound.init(); startRace(); });
$('pauseResume').addEventListener('click', () => setPause(false));
$('pauseSetup').addEventListener('click', () => opts.onConfigure?.());
if (opts.onConfigure) { $('pauseSetup').classList.remove('hidden'); $('pauseHelp').classList.add('hidden'); }
$('resAction').addEventListener('click', resAction);

function handleEvents() {
  const ev = input.events;
  if (ev.has('mute')) toast(Sound.toggle() ? 'Sound off' : 'Sound on');
  if (ev.has('pic')) { settings.pic = (settings.pic + 1) % PICS.length; saveSettings(); resizeAll(); toast('Picture: ' + PICS[settings.pic].name); }
  if (state === 'intro') { if (ev.has('ok') || ev.has('pause')) startRace(); }
  else if (state.startsWith('paused')) {
    const n = pauseOpts().length;
    if (ev.has('up')) { pauseFocus = (pauseFocus + n - 1) % n; drawPause(); }
    if (ev.has('down')) { pauseFocus = (pauseFocus + 1) % n; drawPause(); }
    if (ev.has('ok')) pauseChoose(); else if (ev.has('pause') || ev.has('back')) setPause(false);
  }
  else if (state === 'results') { if (ev.has('ok')) resAction(); }
  else {
    if (ev.has('pause')) setPause(true);
    if (ev.has('cam')) { camMode = 1 - camMode; player.model.driver.visible = camMode === 0; updateCamera(0, true); }
  }
}

// ---------------------------------------------------------------- loop
let last = performance.now(), acc = 0, frame = 0;
const STEP = 1 / 120;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frame++;
  pollInput(dt);
  handleEvents();
  if (state === 'countdown') {
    countdown -= dt;
    const c = Math.ceil(countdown);
    if (c !== lastBeep && c >= 1) { lastBeep = c; big(String(c), 800); Sound.beep(440, 0.15); }
    if (countdown <= 0) { state = 'race'; big('THUNDER!', 1000); Sound.beep(880, 0.4); rumble(0.3, 0.3, 200); }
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
      collide();
      updateDrafts(STEP);
    }
    if (player.wallHit > 0 && frame % 6 === 0) { Sound.scrape(clamp(player.wallHit / 10, 0.2, 1)); shake = Math.max(shake, 0.2); rumble(0.1, 0.4, 80); }
    if (player.finished || player.wrecked) { endTimer += dt; if (endTimer > 6 || finishOrder.length + wrecks.length === racers.length && endTimer > 2.5) showResults(); }
    if (player.whip && !player.wasWhip) Sound.burst(3200, 'highpass', 0.06, 0.7);
    if (player.whip && Math.floor(raceTime / 0.55) !== Math.floor((raceTime - dt) / 0.55)) Sound.burst(3000, 'highpass', 0.05, 0.5);
    player.wasWhip = player.whip;
    Sound.set(Sound.rumble, Math.min(0.35, player.v / 120));
    const nearStand = Math.abs(player.wz) > TRACK.R - 20 && Math.abs(player.wx) < TRACK.L / 2;
    Sound.set(Sound.crowd, (nearStand ? 0.12 : 0.04) + (player.finished ? 0.1 : 0));
  } else if (state === 'results' || state === 'intro') {
    Sound.set(Sound.crowd, 0.03); Sound.set(Sound.rumble, 0);
  }
  if (!state.startsWith('paused')) {
    placeRacers(state === 'race' ? dt : 0);
    updateParticles(dt);
    flames.forEach((f, i) => { const s = 0.85 + Math.sin(now / 70 + i * 1.7) * 0.15 + Math.random() * 0.1; f.scale.set(1, s, 1); });
    if (frame % 2 === 0) updateCrowd(now / 1000, state === 'race' ? 0.6 + (player && player.lap === totalLaps - 1 ? 0.4 : 0) : 0.25);
  }
  updateCamera(dt);
  if (state !== 'intro' && player) updateHUD();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

buildWorld();
resizeAll();
openIntro();
updateCamera(0, true);
requestAnimationFrame(tick);
return { get state() { return state; }, get racers() { return racers; }, startRace, input };
}
