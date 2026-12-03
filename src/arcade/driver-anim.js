// Driver animation (Mack 2026-11-30). Every driver, of every ancestry, is rigged the same
// way (see makeDriver in people.js): the torso bends at the hips, the head turns on the
// neck and each arm reaches with two-bone IK. Poses are written for a right-handed driver
// in terms of the primary side (ps) and off side (os) and so mirror exactly for a
// left-handed one. The weapon is held in the primary hand; the reins and the whip in the
// other.
//
// Space: torso space has its origin at the hips, +y up, +z forward (toward the beasts),
// +x the driver's left. The race (race.js) feeds in signals each frame and receives the
// weapon's grip and direction, the hand positions and a few one-off events (whip crack,
// flask thrown, hammer blow).
import * as T from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
// a 0..1..0 bump over [a, b] of t
const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ');

// How long each one-off action lasts (seconds)
export const ANIM_TIME = { hit: 0.45, duck: 0.7, shock: 1.3, ability: 1.0, fist: 1.4, beckon: 1.4, salute: 1.3, roar: 1.6, drink: 1.3, throw: 0.95, hammer: 1.7, brace: 0.5, surge: 1.4 };
export const CRACK = 0.55; // a whip crack every 0.55 s while whipping (matches the sound)

export function makeAnim(hand) {
  return { ps: hand === 'left' ? 1 : -1, t: Math.random() * 10, hit: null, duck: 0, shock: null, act: null, item: null, brace: 0, surge: 0, look: 0, lookT: 0, whipC: 0, crackFired: false, gate: Math.random() * 6, shake: 0, mood: 0, sweat: 0 };
}
// one-off actions: hits and gestures. A gesture already playing is only replaced by a hit.
export function animEvent(A, kind, o = {}) {
  if (kind === 'hit') { A.hit = { t: 0, side: o.side ?? 0, k: clamp(o.k ?? 0.5, 0.2, 1), wall: !!o.wall }; return; }
  if (kind === 'duck') { A.duck = Math.max(A.duck, 1); return; }
  if (kind === 'brace') { A.brace = Math.max(A.brace, 1); return; }
  if (kind === 'surge') { A.surge = 1; return; }
  if (kind === 'shock') { A.shock = { t: 0, look: o.look ?? 0 }; return; }
  if (kind === 'drink' || kind === 'throw' || kind === 'hammer') { A.item = { kind, t: 0, fired: 0 }; return; }
  if (A.act && A.act.t < 0.6 && !o.force) return;
  A.act = { kind, t: 0, look: o.look ?? 0, side: o.side ?? 0 };
}

// Two-bone IK: put the hand at P (torso space) with the elbow bent toward the pole.
function reach(arm, P, pole) {
  const S = arm.S, a = arm.a, b = arm.b;
  _a.copy(P).sub(S);
  const dist = clamp(_a.length(), Math.abs(a - b) + 0.02, a + b - 0.002);
  _a.normalize();
  const cosA = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  _b.copy(pole).addScaledVector(_a, -pole.dot(_a));
  if (_b.lengthSq() < 1e-6) _b.set(0, -1, 0).addScaledVector(_a, -_a.y);
  _b.normalize();
  // elbow and the clamped hand
  _c.copy(S).addScaledVector(_a, cosA * a).addScaledVector(_b, sinA * a);
  _d.copy(S).addScaledVector(_a, dist);
  const du = V().copy(_c).sub(S).normalize(), df = V().copy(_d).sub(_c).normalize();
  arm.u.quaternion.setFromUnitVectors(arm.du, du);
  _q.setFromUnitVectors(arm.df, df);
  _q2.copy(arm.u.quaternion).invert();
  arm.f.quaternion.copy(_q2).multiply(_q);
  return _d;
}

// torso space <-> driver (body) space
function toBody(rig, p, out) { return out.copy(p).applyQuaternion(rig.torso.quaternion).add(rig.torso.position); }
function fromBody(rig, p, out) { _q2.copy(rig.torso.quaternion).invert(); return out.copy(p).sub(rig.torso.position).applyQuaternion(_q2); }

// Pose the rig for one frame. sig: signals from the race (see race.js animDriver).
// Returns where the weapon is held and which way it points (driver space), and events.
export function poseDriver(rig, A, sig, dt) {
  A.t += dt;
  const t = A.t, ps = A.ps, os = -ps, mr = -ps, H = rig.H, W = rig.W, U = rig.sh, C = rig.chest, out = sig.out || {};
  const armP = rig.arms[ps], armO = rig.arms[os], L = armP.a + armP.b;
  // timers
  for (const k of ['hit', 'shock', 'act', 'item']) if (A[k]) { A[k].t += dt; const dur = ANIM_TIME[A[k].kind || k]; if (A[k].t >= dur) A[k] = null; }
  A.duck = Math.max(0, A.duck - dt / ANIM_TIME.duck); A.brace = Math.max(0, A.brace - dt / ANIM_TIME.brace); A.surge = Math.max(0, A.surge - dt / ANIM_TIME.surge);
  // smooth the states so the body eases between them
  const k6 = 1 - Math.exp(-dt * 6), k3 = 1 - Math.exp(-dt * 3);
  A.hurtS = lerp(A.hurtS ?? sig.hurt, sig.hurt, k3); A.fearS = lerp(A.fearS ?? sig.fear, sig.fear, k3);
  A.leanS = lerp(A.leanS ?? 0, sig.lean, k6); A.skidS = lerp(A.skidS ?? 0, sig.skid, k6); A.brakeS = lerp(A.brakeS ?? 0, sig.brake, k6);
  A.moodS = lerp(A.moodS ?? 0, sig.mood || 0, k3);
  const hurt = A.hurtS, fear = A.fearS, lean = A.leanS, skid = A.skidS, brake = A.brakeS, mood = A.moodS;
  const wrecked = sig.mode === 'wreck', done = sig.mode === 'done', gate = sig.mode === 'gate';
  // where the driver looks: a target given by the race, darting about when scared
  let look = sig.look ?? 0;
  if (fear > 0.25 && !done) look += mr * (Math.sin(t * 6.3) * 0.5 * fear + (Math.sin(t * 1.7) > 0.8 ? 2.2 * Math.sign(Math.sin(t * 0.9) || 1) * fear : 0));
  if (A.shock) look = A.shock.look;
  if (A.act && A.act.look) look = A.act.look;
  A.look = lerp(A.look, clamp(look, -2.6, 2.6), 1 - Math.exp(-dt * 7));

  // ---- torso
  let pitch = 0.06, roll = 0, yaw = 0, dip = 0, pitchH = 0, rollH = 0, yawH = 0;
  pitch += hurt * 0.42 + fear * 0.22 + skid * 0.14 + A.brace * 0.18 - brake * 0.14 + A.surge * 0.38 - mood * 0.08 + Math.max(0, -mood) * 0.18;
  roll += -lean * 0.2 + mr * (Math.sin(t * 1.1) * 0.07 * hurt + (fear > 0.3 ? Math.sin(t * 31) * 0.012 * fear : 0));
  dip -= hurt * 0.05 + fear * 0.06 + A.brace * 0.05 + A.duck * 0.12;
  pitch += A.duck * 0.45;
  pitchH += hurt * 0.32 + Math.max(0, -mood) * 0.25 - mood * 0.12 + A.duck * 0.35 - fear * 0.1;
  rollH += mr * Math.sin(t * 1.3) * 0.22 * hurt * hurt;
  if (gate) { roll += mr * Math.sin(t * 2.2 + A.gate) * 0.05; yaw += mr * Math.sin(t * 0.7 + A.gate) * 0.12; pitchH += 0.15 + Math.sin(t * 1.9 + A.gate) * 0.1; }
  // a hit throws the body away from the blow; a wall or a ram from behind jolts it
  if (A.hit) {
    const e = bump(A.hit.t, 0, ANIM_TIME.hit) * A.hit.k;
    if (A.hit.wall || !A.hit.side) { pitch -= 0.35 * e; pitchH -= 0.4 * e; }
    else { roll += -A.hit.side * 0.45 * e; rollH += -A.hit.side * 0.5 * e; yaw += A.hit.side * 0.2 * e; dip -= 0.06 * e; }
  }
  if (A.shock) { const e = bump(A.shock.t, 0, ANIM_TIME.shock); roll += Math.sign(A.shock.look || 1) * 0.12 * e; pitch -= 0.15 * e; }
  // the torso helps the head round when it looks far back
  yaw += clamp(A.look * 0.4, -0.7, 0.7);
  yawH = A.look - yaw;
  if (fear > 0.3) yawH += mr * Math.sin(t * 13) * 0.05 * fear;
  let bounce = 0;
  // the plain driving loop (Mack 2026-11-30): never stood rigid. The body rides the beats of
  // the hooves, sways with the car, breathes, shifts its weight now and then, and the rein
  // hand works with the gait.
  const gait = sig.gait ?? t * 6, spd = clamp((sig.speed ?? 0) / 25, 0, 1), alive = !wrecked;
  let ride = 0;
  if (alive) {
    ride = Math.abs(Math.sin(gait)) * (0.012 + 0.03 * spd) * H;
    dip -= ride / H;
    pitch += Math.sin(gait * 2) * 0.025 * spd + Math.sin(t * 1.6) * 0.012; // breathing and the jolt of the stride
    roll += mr * (Math.sin(gait * 0.5 + 0.4) * 0.03 * spd + Math.sin(t * 0.37 + A.gate) * 0.035); // the car's sway, a slow weight shift
    yaw += mr * Math.sin(t * 0.23 + A.gate * 2) * 0.06;
    pitchH += -Math.sin(gait * 2 + 0.6) * 0.03 * spd + Math.sin(t * 0.5) * 0.04;
    rollH += mr * Math.sin(t * 0.41 + A.gate) * 0.05;
  }

  // ---- hands (torso space unless noted)
  const pHand = V(), oHand = V();
  // the off hand: reins, pulled to the chest to rein in, flicked with a tug now and then
  const restO = armO.H;
  oHand.set(restO.x * (1 - fear * 0.25), restO.y + fear * 0.06 - brake * 0.02, restO.z - brake * 0.28 + Math.sin(t * 2.4 + A.gate) * 0.02);
  oHand.y -= skid * 0.06 + A.brace * 0.05; oHand.z += skid * 0.04;
  if (alive) { oHand.y += Math.sin(gait * 2 + 1.1) * 0.025 * spd; oHand.z += Math.sin(gait * 2) * 0.03 * spd; }
  if (brake > 0.05) { oHand.y = lerp(oHand.y, C - 0.02 * H, brake); oHand.x = lerp(oHand.x, os * 0.16 * W, brake); }
  // the whip: wind up and snap forward over the beasts' backs every CRACK seconds
  let lash = 0, crack = false;
  if (sig.whip && !wrecked) {
    A.whipC += dt / CRACK;
    if (A.whipC >= 1) { A.whipC -= 1; A.crackFired = false; }
    const c = A.whipC, up = ease(seg(c, 0, 0.45)) * (1 - ease(seg(c, 0.45, 0.6))), fwd = ease(seg(c, 0.45, 0.6)) * (1 - ease(seg(c, 0.75, 1)));
    oHand.lerp(V(os * 0.32 * W, U + 0.32 * H, -0.12), up);
    oHand.lerp(V(os * 0.26 * W, U + 0.02 * H, armO.H.z + 0.32), fwd);
    lash = fwd; if (c > 0.52 && !A.crackFired) { A.crackFired = true; crack = true; }
    yaw += os * 0.1 * up; pitch += 0.08 * fwd;
  } else A.whipC = 0.3;
  // the primary hand: weapon, rail or gesture
  let wDir = null, wShow = true;
  const restP = armP.H, w = sig.weapon;
  if (w) pHand.set(ps * 0.3 * W, C + 0.02 * H, 0.32);
  else pHand.set(restP.x + ps * 0.04, restP.y - 0.04, restP.z - 0.04); // gripping the front rail
  // hurt badly with nothing to do: the free hand clutches the side
  if (hurt > 0.55 && !sig.swing && !sig.lance && !sig.aim) pHand.lerp(V(ps * 0.17 * W, C - 0.28 * H, 0.17 * W), seg(hurt, 0.55, 0.9) * (w ? 0.5 : 1));
  if (w === 'mace' || w === 'sword') wDir = V(ps * 0.28, 0.95, 0.12);
  if (w === 'javelin') wDir = V(ps * 0.12, 0.92, 0.35);
  if (w === 'crossbow') { wDir = V(ps * 0.08, 0.3, 1); pHand.set(ps * 0.28 * W, C - 0.02 * H, 0.34); } // resting forward on the rail
  // strikes: a forehand on the primary side, a shorter backhand across the body
  if (sig.swing && (w === 'mace' || w === 'sword')) {
    const st = sig.swing.t, side = sig.swing.side, fore = side === ps;
    const wind = ease(seg(st, 0, 0.35)), hitk = ease(seg(st, 0.35, 0.6)), back = ease(seg(st, 0.65, 1));
    const slash = w === 'sword';
    const pW = fore ? V(ps * 0.26 * W, U + (slash ? 0.12 : 0.32) * H, slash ? 0.05 : -0.08) : V(-side * 0.05, U + (slash ? 0.1 : 0.3) * H, slash ? 0.2 : 0.02);
    const pS = fore ? V(side * (0.27 * W + 0.8 * L), U - (slash ? 0.02 : 0.14) * H, slash ? 0.55 : 0.32) : V(side * (0.15 * W + 0.45 * L), U - 0.05 * H, slash ? 0.6 : 0.42);
    const dW = slash ? V(-side * 0.5, 0.55, -0.2) : V(-side * 0.15, 0.75, -0.65), dS = slash ? V(side * 0.85, 0.05, 0.55) : V(side * 0.85, -0.25, 0.4);
    const base = pHand.clone(), bdir = wDir.clone();
    pHand.copy(base).lerp(pW, wind).lerp(pS, hitk).lerp(base, back);
    wDir.copy(bdir).lerp(dW.normalize(), wind).lerp(dS.normalize(), hitk).lerp(bdir, back);
    yaw += side * 0.38 * hitk * (1 - back) - side * 0.15 * wind * (1 - hitk); pitch += 0.1 * hitk * (1 - back);
  }
  // the Combat or jousting lance: up at the primary side, couched under the arm when lowered
  if (sig.lance != null) pHand.lerp(V(ps * 0.27 * W, C - 0.06 * H, 0.18), sig.lance);
  // javelins: drawn back over the shoulder while aiming, then flung forward
  if (w === 'javelin' && (sig.aim || sig.throwT != null)) {
    const side = sig.aim || sig.throwSide || ps, draw = V(ps * 0.3 * W, U + 0.32 * H, -0.32), rel = V(side * 0.25 + ps * 0.12, U + 0.08 * H, 0.62);
    const dA = V(side * 0.45, 0.35, 0.82).normalize();
    if (sig.aim && sig.throwT == null) { pHand.copy(draw); wDir = dA; yaw += -side * 0.18; }
    else { const k = ease(seg(sig.throwT, 0, 0.35)); pHand.copy(draw).lerp(rel, k); wDir = dA; wShow = sig.throwT < 0.3; yaw += side * 0.3 * k; pitch += 0.1 * k; }
  }
  // the crossbow (Mack 2026-12-02): raised to the shoulder and turned to the side to aim, a kick
  // as it is loosed, then tipped nose down and wound back while it reloads
  if (w === 'crossbow') {
    const side = sig.aim || sig.throwSide || ps;
    const aimP = V(side * (0.2 * W + 0.25) + ps * 0.04, U + 0.14 * H, 0.3), aimD = V(side * 0.88, 0.06, 0.48).normalize();
    if (sig.aim && sig.throwT == null) { pHand.copy(aimP); wDir = aimD; yaw += side * 0.32; pitchH += 0.05; }
    else if (sig.throwT != null && sig.throwT < 0.3) {
      const kick = bump(sig.throwT, 0, 0.3);
      pHand.copy(aimP).add(V(-side * 0.06 * kick, 0.05 * kick, -0.08 * kick)); wDir = aimD.clone().add(V(0, 0.35 * kick, 0)).normalize(); yaw += side * 0.32 * (1 - sig.throwT / 0.3);
    } else if (sig.reload != null) {
      const k = Math.min(1, Math.min(sig.reload, 1 - sig.reload) / 0.15), cr = sig.reload * Math.PI * 8;
      pHand.lerp(V(ps * (0.22 * W + Math.cos(cr) * 0.05), C - 0.12 * H + Math.sin(cr) * 0.05, 0.3), k);
      wDir.lerp(V(ps * 0.05, -0.55, 0.85).normalize(), k).normalize(); pitch += 0.08 * k; pitchH += 0.12 * k;
    }
  }
  // gestures: an ability's shout, a fist shaken at a rival, a beckon, a salute, a roar
  if (A.act) {
    const a = A.act, k = bump(a.t, 0, ANIM_TIME[a.kind]) > 0 ? Math.min(1, Math.min(a.t, ANIM_TIME[a.kind] - a.t) / 0.25) : 0, ls = Math.sign(a.look || ps);
    if (a.kind === 'ability') { pHand.lerp(V(ps * 0.2 * W, U + 0.55 * H, 0.15), k); pitchH -= 0.35 * k; pitch -= 0.08 * k; if (wDir) wDir.lerp(V(0, 1, 0.1), k); }
    if (a.kind === 'fist') { pHand.lerp(V(ps * 0.22 * W + ls * 0.25, U + 0.32 * H + Math.sin(a.t * 22) * 0.07, 0.15), k); if (wDir) wDir.lerp(V(ls * 0.3, 1, -0.2), k); }
    if (a.kind === 'beckon') { const c = Math.sin(a.t * 9); pHand.lerp(V(ps * 0.3 * W, U + 0.25 * H + c * 0.05, -0.05 + c * 0.1), k); pitchH -= 0.1 * k; }
    if (a.kind === 'salute') { pHand.lerp(V(ps * 0.12 * W, rig.neck + 0.12 * H, 0.22), k); pitchH += 0.18 * k * Math.max(0, Math.sin(a.t * 3)); }
    if (a.kind === 'roar') { pHand.lerp(V(ps * 0.18 * W, U + 0.6 * H + Math.sin(a.t * 14) * 0.05, 0.05), k); oHand.lerp(V(os * 0.3 * W, U + 0.15 * H, 0.2), k * 0.6); pitchH -= 0.45 * k; pitch -= 0.15 * k; if (wDir) wDir.lerp(V(0, 1, -0.15), k); }
  }
  // consumables: drink it, throw it to the beasts, or hammer the chariot back together
  let flask = false, hammer = false, thrown = false, blow = false;
  if (A.item) {
    const it = A.item, D = ANIM_TIME[it.kind], s = it.t / D, k = Math.min(1, Math.min(it.t, D - it.t) / 0.22);
    wShow = false;
    if (it.kind === 'drink') { flask = true; const up = ease(seg(s, 0.15, 0.4)); pHand.lerp(V(ps * 0.08 * W, rig.neck + 0.05 * H, 0.2 + 0.04 * H), k); pitchH -= 0.5 * up * k; pitch -= 0.1 * up * k; }
    if (it.kind === 'throw') {
      const wind = ease(seg(s, 0, 0.4)), go = ease(seg(s, 0.4, 0.6));
      pHand.lerp(V(ps * 0.3 * W, U + 0.25 * H, -0.25), wind * k).lerp(V(ps * 0.1, U + 0.05 * H, 0.75), go * k);
      flask = s < 0.5; if (s >= 0.5 && !it.fired) { it.fired = 1; thrown = true; }
      yaw += -ps * 0.15 * wind + ps * 0.25 * go;
    }
    if (it.kind === 'hammer') {
      hammer = true; const bend = Math.min(1, Math.min(s, 1 - s) / 0.15);
      pitch += 0.65 * bend; dip -= 0.1 * bend; pitchH += 0.3 * bend;
      const n = Math.max(0, (s - 0.15) / 0.7) * 3, ph = n % 1, hits = Math.floor(n);
      const yHit = C - 0.45 * H, yUp = U + 0.05 * H;
      pHand.lerp(V(ps * 0.18 * W, s > 0.15 && s < 0.85 ? lerp(yUp, yHit, ph < 0.6 ? (1 - Math.cos((ph / 0.6) * Math.PI)) / 2 : 1 - ease((ph - 0.6) / 0.4)) : yUp, 0.42), bend);
      if (s > 0.15 && s < 0.85 && hits >= it.fired && ph > 0.55) { it.fired = hits + 1; blow = true; }
    }
  }
  // winning, losing and the run in after the line
  if (done) {
    if (sig.place === 1) {
      const pump = Math.sin(t * 7);
      pHand.set(ps * 0.32 * W, U + 0.58 * H + pump * 0.08, 0.1); oHand.set(os * 0.32 * W, U + 0.55 * H - pump * 0.08, 0.1);
      pitch = -0.08; pitchH = -0.4; bounce = Math.abs(Math.sin(t * 7)) * 0.08; if (wDir) wDir.set(ps * 0.15, 1, 0); yawH += mr * Math.sin(t * 1.3) * 0.5;
    } else if (sig.place && sig.place <= 3) {
      const pump = Math.max(0, Math.sin(t * 5));
      pHand.set(ps * 0.25 * W, U + 0.2 * H + pump * 0.32 * H, 0.2); pitchH -= 0.2; if (wDir) wDir.set(0, 1, 0.1);
    } else {
      // a shake of the head, then a slump
      yawH += mr * Math.sin(t * 7) * 0.35 * Math.max(0, 1 - (sig.doneT || 0) / 2.5); pitch += 0.2; pitchH += 0.35;
    }
  }
  // a wreck: limp, slumped over the rail with the arms hanging
  if (wrecked) {
    pitch = 0.85; roll = mr * 0.25; pitchH = 0.6; rollH = mr * 0.35; yaw = 0; yawH = 0; dip = -0.1;
    pHand.set(ps * 0.28 * W, C - 0.7 * H, 0.32); oHand.set(os * 0.25 * W, C - 0.75 * H, 0.28);
    wShow = false;
  }

  // ---- apply
  rig.torso.position.copy(rig.rest.torso); rig.torso.position.y += dip * H + bounce;
  _e.set(pitch, yaw, roll); rig.torso.quaternion.setFromEuler(_e);
  _e.set(clamp(pitchH, -0.7, 0.8), clamp(yawH, -1.5, 1.5), clamp(rollH, -0.5, 0.5)); rig.head.quaternion.setFromEuler(_e);
  // reins and the rail stay with the chariot while the body moves: those targets are
  // fixed in driver space, so take them back through the torso's pose
  const anchorO = !sig.whip && !A.item && !done && !wrecked, anchorP = !w && !A.act && !A.item && !done && !wrecked && hurt < 0.55;
  if (anchorO) { toBody({ torso: { quaternion: _q.identity(), position: rig.rest.torso } }, oHand, _a); fromBody(rig, _a, oHand); }
  if (anchorP) { toBody({ torso: { quaternion: _q.identity(), position: rig.rest.torso } }, pHand, _a); fromBody(rig, _a, pHand); }
  const poleP = V(ps * 0.7, -0.55, -0.35), poleO = V(os * 0.7, -0.55, -0.35);
  const gotP = reach(armP, pHand, poleP).clone(), gotO = reach(armO, oHand, poleO).clone();
  // results in driver space
  out.grip = toBody(rig, gotP, out.grip || V());
  out.offHand = toBody(rig, gotO, out.offHand || V());
  out.wDir = wDir ? wDir.normalize().applyQuaternion(rig.torso.quaternion) : null;
  out.wShow = wShow; out.flask = flask; out.hammer = hammer; out.thrown = thrown; out.blow = blow; out.crack = crack; out.lash = lash;
  out.head = toBody(rig, rig.head.position, out.head || V());
  return out;
}
