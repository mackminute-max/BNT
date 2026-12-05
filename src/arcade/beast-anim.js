// Beast animation, first pass (Mack 2026-11-30). Every beast is rigged the same way (see
// makeBeast in beasts.js): four legs that swing at the shoulder or hip and bend at the
// knee or hock, a neck that bends at its base with the head on top, a tail and two ears.
// The race (race.js) feeds in signals each frame; this file turns them into a pose.
//
// Gaits change with speed: a four-beat walk, a two-beat trot, a rocking canter and a
// flat-out gallop, blended across the changes. Each species has its own stride: long and
// reaching (horse, Meadowstrider, elk, Sunhorn), short and bounding (boar, Grun'Jho, ram)
// or low and flowing (wolf, drake).
//
// Body space: +z forward (head), +y up, +x the beast's left. Legs are in the order
// right fore, left fore, right hind, left hind.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;
const fr = (x) => x - Math.floor(x);

// footfall timing of each leg (fraction of a stride) and how long each foot is down
const GAITS = [
  { name: 'walk', at: 0, off: [0.75, 0.25, 0.5, 0], duty: 0.64, amp: 0.26, knee: 0.55, f: 1.0, bob: 0.018, rock: 0.015, nod: 0.07 },
  { name: 'trot', at: 6, off: [0.5, 0, 0, 0.5], duty: 0.5, amp: 0.36, knee: 0.85, f: 1.5, bob: 0.05, rock: 0.01, nod: 0.02 },
  { name: 'canter', at: 13, off: [0.66, 0.33, 0.33, 0], duty: 0.42, amp: 0.5, knee: 1.0, f: 1.7, bob: 0.07, rock: 0.07, nod: 0.08 },
  { name: 'gallop', at: 21, off: [0.6, 0.5, 0.1, 0], duty: 0.34, amp: 0.66, knee: 1.15, f: 2.05, bob: 0.09, rock: 0.09, nod: 0.06 },
];
// species style: stride reach, how much the body bounces and rocks, stride rate, side sway
export const STYLE = {
  B01: { amp: 1, bob: 1, rock: 1, f: 1, sway: 0 },
  B02: { amp: 1, bob: 0.9, rock: 0.9, f: 0.95, sway: 0 },
  B03: { amp: 0.72, bob: 1.6, rock: 0.7, f: 1.3, sway: 0.03 },
  B04: { amp: 1.12, bob: 0.8, rock: 1, f: 0.88, sway: 0 },
  B05: { amp: 0.8, bob: 1.35, rock: 0.8, f: 1.2, sway: 0.02 },
  B06: { amp: 0.7, bob: 1.5, rock: 0.75, f: 1.15, sway: 0.04 },
  B07: { amp: 1.08, bob: 0.55, rock: 1.45, f: 1.1, sway: 0.02 },
  B08: { amp: 0.86, bob: 0.55, rock: 1.1, f: 1.05, sway: 0.09 },
  B09: { amp: 1.06, bob: 0.9, rock: 1, f: 0.95, sway: 0 },
};
export const BEAST_TIME = { hit: 0.55, buck: 0.6, stumble: 0.55, stagger: 1.1, flinch: 0.4, shy: 0.8, crack: 0.35, shake: 0.9, surge: 0.9, bite: 0.7, kick: 0.8 };
// Beast-to-beast strikes (Mack 2026-12-05, item 9). bite: reach (neck swing toward the rival, rad), drop (head dips),
// snaps (jaw-snap head flicks), toss (upward gore/toss at the end); kick: power (hind-leg swing), rump (turn away), pair
// (kick once or twice). Nine species: boars gore with the head low, the wolf snaps, the drake lunges on a long neck,
// ram and bison hit hard, the long-legged species kick high and long.
export const STRIKE = {
  B01: { bite: { reach: 0.5, drop: 0.2, snaps: 1, toss: 0.1 }, kick: { power: 1.25, rump: 0.12, pair: 1 } },
  B02: { bite: { reach: 0.45, drop: 0.15, snaps: 1, toss: 0.25 }, kick: { power: 1.3, rump: 0.14, pair: 1 } },
  B03: { bite: { reach: 0.4, drop: 0.5, snaps: 0, toss: 0.55 }, kick: { power: 0.9, rump: 0.1, pair: 1 } },
  B04: { bite: { reach: 0.5, drop: 0.2, snaps: 1, toss: 0.1 }, kick: { power: 1.3, rump: 0.12, pair: 2 } },
  B05: { bite: { reach: 0.35, drop: 0.45, snaps: 0, toss: 0.4 }, kick: { power: 1.15, rump: 0.1, pair: 1 } },
  B06: { bite: { reach: 0.3, drop: 0.4, snaps: 0, toss: 0.3 }, kick: { power: 1.2, rump: 0.08, pair: 1 } },
  B07: { bite: { reach: 0.55, drop: 0.25, snaps: 3, toss: 0.2 }, kick: { power: 0.8, rump: 0.1, pair: 1 } },
  B08: { bite: { reach: 0.7, drop: 0.3, snaps: 2, toss: 0.3 }, kick: { power: 0.85, rump: 0.12, pair: 1 } },
  B09: { bite: { reach: 0.5, drop: 0.15, snaps: 1, toss: 0.1 }, kick: { power: 1.3, rump: 0.14, pair: 2 } },
};

export function makeBeastAnim(i) {
  return { cyc: Math.random(), t: Math.random() * 10, ev: [], limp: Math.floor(Math.random() * 4), tmr: { stamp: 1 + Math.random() * 2, flick: Math.random() * 2, swish: 0, snort: 2 + Math.random() * 3, paw: 3 + Math.random() * 3, toss: 3 + Math.random() * 4, shakeMane: 6 + Math.random() * 6 }, stamp: null, paw: 0, earF: [0, 0], i, breath: 0 };
}
// one-off reactions: a hit (buck, stumble or stagger), a flinch, a shy, the whip's crack,
// a shake after salve, the lunge off the line
export function beastEvent(A, kind, o = {}) {
  if (kind === 'hit') {
    if (!o.struck) kind = 'flinch';
    else kind = (o.k ?? 0.5) > 0.7 ? 'stagger' : Math.random() < 0.5 ? 'buck' : 'stumble';
  }
  A.ev = A.ev.filter((e) => e.kind !== kind);
  A.ev.push({ kind, t: 0, side: o.side ?? 0, k: clamp(o.k ?? 0.6, 0.2, 1) });
}
const evK = (A, kind) => { const e = A.ev.find((x) => x.kind === kind); return e ? { e, s: e.t / BEAST_TIME[kind] } : null; };
const bump = (s) => (s <= 0 || s >= 1 ? 0 : Math.sin(s * Math.PI));

function legStep(p, g, amp, knee) {
  // stance: the foot is down and sweeps back; swing: it lifts and reaches forward
  if (p < g.duty) { const u = p / g.duty; return [lerp(-amp, amp, u), Math.sin(u * Math.PI) * 0.08]; }
  const u = (p - g.duty) / (1 - g.duty);
  return [lerp(amp, -amp, ease(u)), Math.sin(u * Math.PI) * knee];
}

// sig: v, top, lean (-1..1, + bends toward +x), skid 0..1, brake 0..1, slope (+ uphill),
// whip, stim, hp (0..100), stamina, mode ('gate'|'race'|'done'|'wreck'), place, doneT,
// call (the start is imminent), wreckT, stand, outer (0..1: on the outside of the bend),
// steer, cold, weather. Returns { snort, breath, lather } for the race's effects.
export function poseBeast(rig, A, sig, dt) {
  A.t += dt;
  const t = A.t, st = STYLE[rig.species] || STYLE.B01, legL = rig.plan?.legL || 1.2;
  const out = A.out || (A.out = {}); out.snort = out.breath = out.lather = false;
  for (const e of A.ev) e.t += dt;
  A.ev = A.ev.filter((e) => e.t < BEAST_TIME[e.kind]);
  for (const k in A.tmr) A.tmr[k] -= dt;
  const v = Math.max(0, sig.v || 0), mode = sig.mode || 'race';
  const k3 = 1 - Math.exp(-dt * 3), k6 = 1 - Math.exp(-dt * 6);
  A.leanS = lerp(A.leanS ?? 0, sig.lean || 0, k6); A.skidS = lerp(A.skidS ?? 0, sig.skid || 0, k6); A.brakeS = lerp(A.brakeS ?? 0, sig.brake || 0, k6);
  A.slopeS = lerp(A.slopeS ?? 0, sig.slope || 0, k3);
  const hurt = clamp((55 - (sig.hp ?? 100)) / 45, 0, 1), tired = clamp((40 - (sig.stamina ?? 100)) / 35, 0, 1);
  A.hurtS = lerp(A.hurtS ?? hurt, hurt, k3); A.tiredS = lerp(A.tiredS ?? tired, tired, k3);
  const lean = A.leanS, skid = A.skidS, brake = A.brakeS, slope = A.slopeS, H = A.hurtS, Tr = A.tiredS;
  const up = Math.max(0, slope) * 4, down = Math.max(0, -slope) * 4;
  const wreck = mode === 'wreck', gate = mode === 'gate', done = mode === 'done';

  // ---- gait: the two gaits either side of this speed, blended
  let gi = 0; while (gi < GAITS.length - 1 && v >= GAITS[gi + 1].at) gi++;
  const g0 = GAITS[gi], g1 = GAITS[Math.min(GAITS.length - 1, gi + 1)];
  const bl = g1 === g0 ? 0 : clamp((v - (g1.at - 2)) / 4, 0, 1);
  const mv = clamp(v / 3, 0, 1); // standing still to moving
  let rate = lerp(g0.f, g1.f, bl) * st.f * Math.sqrt(1.2 / legL) * (0.85 + 0.3 * clamp(v / 30, 0, 1)) * (sig.whip ? 1.06 : 1) * (sig.stim ? 1.12 : 1) * (1 - 0.15 * H);
  A.cyc = fr(A.cyc + dt * rate * mv);
  let amp = st.amp * (sig.whip ? 1.12 : 1) * (1 - 0.4 * skid) * (1 - 0.45 * up - 0.3 * down) * (1 + 0.15 * (sig.outer || 0) * Math.abs(lean)) * (1 - 0.25 * H) * mv;
  let kneeK = 1 + (done && sig.place === 1 && v > 3 ? 0.6 : 0); // a winner prances, high-kneed

  // ---- body
  let pitch = 0, roll = 0, yaw = 0, dip = 0, bob = 0, bz = 0;
  const c = A.cyc;
  const bobAmt = lerp(g0.bob, g1.bob, bl) * st.bob * mv, rockAmt = lerp(g0.rock, g1.rock, bl) * st.rock * mv;
  const twoBeat = (gi === 0 && bl < 0.5) || (gi === 1 && bl < 0.5);
  bob = twoBeat ? Math.abs(Math.sin(c * TAU * 2)) * bobAmt : (0.5 + 0.5 * Math.sin(c * TAU)) * bobAmt;
  pitch += Math.sin(c * TAU + 0.6) * rockAmt;
  yaw += Math.sin(c * TAU) * st.sway * mv;
  roll += -lean * 0.12 + Math.sin(c * TAU * (twoBeat ? 2 : 1)) * 0.015 * mv;
  pitch += -down * 0.12 + up * 0.04 - brake * 0.06 - skid * 0.06;
  // ---- neck and head
  let neckX = 0.18 * clamp(v / 28, 0, 1) + up * 0.12 + (sig.whip ? 0.12 : 0) - brake * 0.28 + H * 0.22 + Tr * 0.15;
  let neckY = (sig.steer || 0) * 0.15 + lean * 0.12, headX = brake * 0.3 + H * 0.15 + Tr * 0.1, headY = 0, headZ = 0;
  const nodAmt = lerp(g0.nod, g1.nod, bl) * mv;
  neckX += Math.sin(c * TAU * (twoBeat ? 2 : 1) + 1.2) * nodAmt;
  // a lame leg: the head comes up as it lands, the body drops on it
  const limpPh = fr(c + (g0.off[A.limp] ?? 0));
  if (H > 0.05 && limpPh < g0.duty) { const w = Math.sin((limpPh / g0.duty) * Math.PI); dip -= 0.04 * H * w; neckX -= 0.18 * H * w; }
  // ---- ears and tail
  let pin = (sig.whip ? 0.7 : 0) + (sig.stim ? 0.6 : 0) + clamp((v - 24) / 10, 0, 0.4) + H * 0.3 + Tr * 0.2;
  let tailX = clamp(v / 30, 0, 1) * 0.9 - H * 0.35 - Tr * 0.2, tailZ = Math.sin(t * 2.3 + A.i) * (v < 3 ? 0.3 : 0.08);

  // ---- legs
  const legs = rig.legs, legPose = [];
  for (let li = 0; li < 4; li++) {
    const lg = legs[li], front = lg.userData.front, sx = lg.userData.sx;
    const a0 = legStep(fr(c + g0.off[li]), g0, g0.amp * amp, g0.knee * kneeK), a1 = legStep(fr(c + g1.off[li]), g1, g1.amp * amp, g1.knee * kneeK);
    let hip = lerp(a0[0], a1[0], bl), knee = lerp(a0[1], a1[1], bl) * mv, splay = 0;
    if (li === A.limp) { hip *= 1 - 0.4 * H; knee *= 1 - 0.5 * H; }
    // skids splay the legs and brace the front feet; downhill the fronts brake ahead
    splay += sx * 0.16 * skid;
    if (front) hip -= 0.22 * skid + 0.18 * down + 0.1 * brake;
    else hip += 0.12 * up;
    legPose.push([hip, knee * (front ? 1 : 0.75), splay]);
  }

  // ---- at the gate: stamping, pawing, snorting, then straining for the off
  if (gate || (v < 1.5 && !wreck)) {
    if (A.tmr.stamp <= 0) { A.tmr.stamp = 1 + Math.random() * 2.5; A.stamp = { leg: Math.floor(Math.random() * 4), t: 0 }; }
    if (A.stamp) { A.stamp.t += dt; const s = A.stamp.t / 0.35; if (s >= 1) A.stamp = null; else { legPose[A.stamp.leg][1] += Math.sin(s * Math.PI) * 0.9; legPose[A.stamp.leg][0] -= Math.sin(s * Math.PI) * 0.2; } }
    if (gate && A.tmr.paw <= 0) { A.tmr.paw = 3 + Math.random() * 4; A.paw = 1.3; }
    if (A.paw > 0) { A.paw -= dt; const lp = A.i ? 1 : 0, s = Math.sin(A.paw * 11); legPose[lp][0] = -0.35 + s * 0.35; legPose[lp][1] = 0.9 + s * 0.3; neckX += 0.15; }
    if (A.tmr.snort <= 0) { A.tmr.snort = 2 + Math.random() * 4; out.snort = true; beastEvent(A, 'flinch', { k: 0.3 }); }
    if (sig.call) { pitch += 0.1; neckX += 0.25; for (let li = 2; li < 4; li++) legPose[li][0] += 0.22; for (let li = 0; li < 2; li++) legPose[li][0] -= 0.12; pin += 0.5; }
    else if (gate) { neckX += Math.sin(t * 0.9 + A.i * 2) * 0.12; neckY += Math.sin(t * 0.6 + A.i) * 0.25; }
  }
  // the occasional toss of the head, shake of the mane, flick of an ear
  if (A.tmr.toss <= 0) { A.tmr.toss = (sig.stim ? 0.9 : 3) + Math.random() * 4; A.toss = 0.45; }
  if (A.toss > 0) { A.toss -= dt; headX -= Math.sin((A.toss / 0.45) * Math.PI) * 0.35; }
  if (A.tmr.shakeMane <= 0) { A.tmr.shakeMane = (sig.weather === 'wet' || sig.weather === 'dust' ? 3 : 8) + Math.random() * 8; A.maneT = 0.6; }
  if (A.maneT > 0) { A.maneT -= dt; neckY += Math.sin(A.maneT * 30) * 0.2 * (A.maneT / 0.6); headZ += Math.sin(A.maneT * 30 + 1) * 0.25 * (A.maneT / 0.6); }
  if (A.tmr.flick <= 0) { A.tmr.flick = 0.8 + Math.random() * 2.5; A.earF[Math.random() < 0.5 ? 0 : 1] = 0.3; }
  A.earF = A.earF.map((x) => Math.max(0, x - dt));

  // ---- reactions
  let r;
  if ((r = evK(A, 'buck'))) { const b = bump(r.s) * r.e.k; pitch += 0.3 * b; dip += 0.08 * b; legPose[2][0] += 1.1 * b; legPose[3][0] += 1.1 * b; legPose[2][1] -= 0.3 * b; legPose[3][1] -= 0.3 * b; neckX += 0.3 * b; pin += 1; }
  if ((r = evK(A, 'stumble'))) { const b = bump(r.s) * r.e.k; pitch += 0.22 * b; dip -= 0.18 * b; legPose[0][1] += 1.2 * b; legPose[1][1] += 1.0 * b; neckX += 0.35 * b; headX += 0.2 * b; }
  if ((r = evK(A, 'stagger'))) { const b = bump(r.s) * r.e.k, w = Math.sin(r.e.t * 14) * (1 - r.s); roll += (0.25 * w - r.e.side * 0.15 * b); yaw += 0.15 * w; dip -= 0.1 * b; for (const lp of legPose) lp[2] += 0.12 * w; neckX += 0.25 * b; pin += 1; }
  if ((r = evK(A, 'flinch'))) { const b = bump(r.s) * r.e.k; headX -= 0.35 * b; neckX -= 0.15 * b; pin += 1.2 * b; dip -= 0.03 * b; }
  if ((r = evK(A, 'shy'))) { const b = bump(r.s) * r.e.k; yaw -= r.e.side * 0.3 * b; roll += r.e.side * 0.1 * b; neckY -= r.e.side * 0.35 * b; headX -= 0.25 * b; pin += 1.3 * b; }
  if ((r = evK(A, 'crack'))) { const b = bump(r.s); headX -= 0.4 * b; neckX += 0.1 * b; pin += 1.2 * b; dip += 0.04 * b; }
  if ((r = evK(A, 'shake'))) { const fade = 1 - r.s, w = Math.sin(r.e.t * 28); roll += w * 0.18 * fade; neckY += Math.sin(r.e.t * 28 + 0.8) * 0.35 * fade; headZ += w * 0.3 * fade; }
  if ((r = evK(A, 'surge'))) { const s = r.s; pitch += s < 0.3 ? -0.18 * ease(s / 0.3) : -0.18 * (1 - ease((s - 0.3) / 0.7)); legPose[2][0] += 0.35 * bump(s); legPose[3][0] += 0.35 * bump(s); neckX += 0.3 * bump(s); pin += 1; }

  // a bite: the neck coils back, then the head lunges at the rival beside it (side > 0: toward -x), snaps, and recovers
  if ((r = evK(A, 'bite'))) {
    const q = (STRIKE[rig.species] || STRIKE.B01).bite, s = r.s, sd = r.e.side || 1, k = r.e.k;
    const coil = s < 0.25 ? ease(s / 0.25) : 0, lunge = s < 0.25 ? 0 : s < 0.5 ? ease((s - 0.25) / 0.25) : 1 - ease((s - 0.5) / 0.5);
    const snap = q.snaps && s > 0.4 && s < 0.7 ? Math.max(0, Math.sin(((s - 0.4) / 0.3) * Math.PI * q.snaps)) : 0;
    neckX += (-0.25 * coil + q.reach * 0.55 * lunge) * k; neckY += -sd * (0.15 * -coil + q.reach * 1.1 * lunge) * k; headX += (-0.2 * coil + q.drop * lunge - 0.45 * snap) * k;
    headZ += -sd * 0.25 * lunge * k - q.toss * Math.sin(s * Math.PI * 2) * 0.25 * sd * k; yaw += -sd * 0.1 * lunge * k; pitch += 0.12 * lunge * k; pin += 1.4 * lunge;
    if (q.toss && s > 0.55) headX -= q.toss * Math.sin(((s - 0.55) / 0.45) * Math.PI) * 0.6 * k;
    for (let li = 0; li < 2; li++) legPose[li][0] -= 0.18 * lunge; // the forefeet plant
  }
  // a kick: the rump drops and the hind legs tuck, then drive back (and up) at the rival behind; some species kick twice
  if ((r = evK(A, 'kick'))) {
    const q = (STRIKE[rig.species] || STRIKE.B01).kick, s = r.s, sd = r.e.side || 1, k = r.e.k;
    const pulse = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI));
    const wind = s < 0.3 ? ease(s / 0.3) : 0, hit = q.pair === 2 ? Math.max(pulse((s - 0.3) / 0.28), pulse((s - 0.55) / 0.28)) : pulse((s - 0.3) / 0.4);
    pitch += (-0.12 * wind + 0.34 * hit * q.power) * k; dip += (-0.06 * wind + 0.05 * hit) * k; yaw += sd * q.rump * (wind + hit) * k; roll += sd * 0.05 * hit * k;
    for (let li = 2; li < 4; li++) { const near = (li === 2) === (sd > 0) ? 1 : 0.75; legPose[li][0] += (-0.3 * wind + 1.5 * hit * q.power * near) * k; legPose[li][1] += (0.8 * wind - 0.55 * hit) * k; }
    neckX += (0.1 * wind + 0.3 * hit) * k; headX += 0.15 * hit * k; pin += 1.3 * Math.max(wind, hit);
  }

  // ---- the finish: the winners rear and prance, the beaten blow hard and hang their heads
  if (done) {
    if (sig.place === 1) {
      const dT = (sig.doneT || 0) - A.i * 0.25, rs = clamp(dT / 1.5, 0, 1), rear = bump(rs);
      if (rear > 0) { pitch -= 0.7 * rear; bob += 0.55 * rear; bz -= 0.5 * rear; legPose[0] = [-0.5 * rear, 1.3 * rear * (0.7 + 0.3 * Math.sin(t * 14)), 0]; legPose[1] = [-0.6 * rear, 1.3 * rear * (0.7 + 0.3 * Math.sin(t * 14 + 1)), 0]; legPose[2][0] += 0.65 * rear; legPose[3][0] += 0.65 * rear; neckX -= 0.4 * rear; }
      neckX -= 0.25; headX += 0.15; tailX += 0.3;
    } else if (!sig.place || sig.place > 3) { neckX += 0.3; headX += 0.15; A.tiredS = Math.max(A.tiredS, 0.7); }
  }

  // ---- down in a wreck: thrashing, then lying still, or staggering back up
  if (wreck) {
    const wt = sig.wreckT || 0;
    if (!sig.stand || wt < 2.6) {
      const thr = clamp(1 - (wt - 0.2) / 1.6, 0, 1);
      for (let li = 0; li < 4; li++) { legPose[li][0] = -0.3 + Math.sin(t * (13 + li * 3) + li) * 0.7 * thr + (li < 2 ? -0.2 : 0.3) * (1 - thr); legPose[li][1] = 0.5 + Math.sin(t * (11 + li * 2)) * 0.5 * thr; legPose[li][2] = 0; }
      neckX = -0.3 + Math.sin(t * 9) * 0.4 * thr + (1 - thr) * (0.5 + (Math.sin(t * 0.7 + A.i * 3) > 0.85 ? -0.6 : 0)); neckY = Math.sin(t * 7) * 0.3 * thr; headX = 0.2; pin = 1.2;
      pitch = 0; roll = 0; yaw = 0; bob = 0; tailX = -0.2; tailZ = Math.sin(t * 9) * 0.3 * thr;
    } else {
      for (const lp of legPose) { lp[0] = 0; lp[1] = 0.05; } legPose.forEach((lp, li) => { lp[2] = legs[li].userData.sx * 0.12; });
      roll = Math.sin(t * 1.4 + A.i) * 0.05; neckX = 0.55; headX = 0.25; pin = 0.6; tailX = -0.3; bob = 0; pitch = 0;
    }
    A.tiredS = 1;
  }

  // ---- breathing: heavy and quick when blown or hurt; steam in the cold, lather when spent
  const heavy = clamp(Math.max(A.tiredS, H) + (wreck ? 0.6 : 0), 0, 1), bf = lerp(1.6, 5.5, heavy);
  const prevB = A.breath; A.breath = fr(A.breath + dt * bf / TAU * 2.2);
  if (A.breath < prevB) out.breath = true;
  const chest = 1 + Math.sin(A.breath * TAU) * (0.008 + 0.03 * heavy);
  if (A.tiredS > 0.4 && Math.random() < A.tiredS * 6 * dt) out.lather = true;

  // ---- apply
  const B = rig.body;
  B.position.y = rig.baseY + bob + dip; B.position.z = bz;
  B.rotation.set(pitch, yaw, roll, 'YXZ');
  B.scale.set(1, chest, 1 + (chest - 1) * 0.6);
  for (let li = 0; li < 4; li++) { const lg = legs[li], [hp, kn, sp] = legPose[li]; lg.rotation.set(hp, 0, sp); lg.userData.lower.rotation.x = kn; }
  if (rig.neck) rig.neck.rotation.set(clamp(neckX, -0.7, 0.9), clamp(neckY, -0.6, 0.6), 0);
  rig.head.rotation.set(clamp(headX, -0.6, 0.6), headY, headZ);
  if (rig.tail) rig.tail.rotation.set(clamp(tailX, -0.5, 1.2), 0, tailZ);
  if (rig.ears) for (let e = 0; e < rig.ears.length; e++) { const E = rig.ears[e], fl = A.earF[e % 2] > 0 ? Math.sin(A.earF[e % 2] * 30) * 0.4 : 0; E.g.rotation.set(E.rx - clamp(pin, 0, 1.2) * 0.85 + fl * 0.3, 0, E.rz + fl * E.sx * 0.3); }
  out.cyc = A.cyc; out.gait = GAITS[bl > 0.5 ? Math.min(gi + 1, 3) : gi].name;
  // feet that strike the ground this frame (for hoofbeats)
  return out;
}
