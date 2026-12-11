// WBNT broadcast cameras (Mack 2026-12-11): a spectator race should look like a TV broadcast, not a
// follow cam. A camera director picks shots the way a broadcast would: static trackside cameras that
// pan with a turnout as it passes, then hand off to a chase camera, an aerial (blimp) shot, an incident
// camera, the finish-line gantry, and a grid shot before the start.
// Pure data in, pure data out: no THREE, no DOM, no race state is touched. The director has its own
// seeded stream and its own clock, so it can never change a race result. The browser view
// (race.js) turns a shot into a camera; Godot builds the same director from docs/broadcast-cameras.md.
//
// Shot: { kind, label, cut, pos:[x,y,z], look:[x,y,z], fov, rate:{pos,look} }
//   kind: grid | static | follow | aerial | incident | finish | results
//   cut: true on the first frame of a new shot (snap there, no easing)
//   rate: easing per second for the camera position and its aim; Infinity = locked on
export const BROADCAST = Object.freeze({
  stationStep: 130,       // m of centre line between trackside cameras (jittered)
  stationSide: [4, 7],    // m beyond the track edge a trackside camera stands
  stationHeight: [2.2, 4.8],
  staticAhead: [70, 250], // a static camera is picked this far ahead of the subject
  staticPassed: 38,       // m past the camera the subject is before the shot ends
  maxHold: { static: 11, follow: 8, aerial: 10, incident: 5.5, finish: 12, grid: 8 },
  minHold: 2.6,           // s before a shot may be ended by ordinary rules
  incidentMin: 5,         // interest an event needs to cut away for it (wrecks, wheels, set pieces; plain hits only feed the battle score)
  incidentMinAge: 1.2,    // s before an incident may cut away from a shot
  battleGap: 11,          // m between neighbours for a battle
  eventLife: 7,           // s an event stays worth showing
  featuredBonus: 1.3,     // extra interest in the turnout the viewer backs
  aerialHeight: 52, aerialBack: 22, aerialSide: 16, cavernHeight: 8,
  lensHalfWidth: 13,      // m of the scene the telephoto lens frames at any distance
  fov: { min: 14, max: 60, follow: 54, aerial: 46, grid: 52, incident: 42 },
});

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const NO_VIEW_KINDS = ['Arena', 'Joust', 'Practice'];

// Camera positions for a track: beside the road (on the outside of bends, so the corner is in
// front of the lens) and clear of every other stretch of road, so a camera never stands on the
// track where it crosses itself. Arenas get a ring of stand cameras. Deterministic from the seed.
export function buildStations(path, { seed = 1, cavern = false, ground: groundAt = null, stands = [] } = {}) {
  const rnd = mulberry(seed ^ 0x57424e54), out = [], B = BROADCAST, rr = (r) => r[0] + rnd() * (r[1] - r[0]);
  const ground = groundAt || ((x, z) => (path.surfY ? path.surfY(x, z) : 0));
  if (path.arena || path.kind === 'Arena') {
    const b = path.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, rx = (b.maxX - b.minX) / 2 * 1.02, rz = (b.maxZ - b.minZ) / 2 * 1.02;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz; out.push({ s: i, x, y: 11, z, kind: 'stand', corner: false, side: 0, arena: true }); }
    return out;
  }
  const half = path.width / 2, LEN = path.LEN, closed = !!path.closed, from = 0, to = closed ? LEN : LEN - 40;
  let flip = rnd() < 0.5 ? 1 : -1;
  for (let s = from + 20; s < to; s += B.stationStep * (0.75 + rnd() * 0.5)) {
    const q = path.tp(s), a = path.tp(closed ? (s - 28 + LEN) % LEN : Math.max(0, s - 28)), c = path.tp(closed ? (s + 28) % LEN : Math.min(LEN, s + 28));
    const cross = a.tx * c.tz - a.tz * c.tx, corner = Math.abs(cross) > 0.28;
    // cross < 0 turns toward +normal (the left), so the outside of the bend is the other way
    const want = corner ? (cross < 0 ? -1 : 1) : (flip = -flip);
    for (const side of [want, -want]) {
      if (stands.some((k) => k.side === side && s > k.a - 8 && s < k.z + 8)) continue; // the grandstand is in the way
      const off = half + rr(B.stationSide), x = q.x + q.nx * side * off, z = q.z + q.nz * side * off;
      if (path.clearance && path.clearance(x, z) < half + 3.5) continue;
      out.push({ s, x, y: ground(x, z) + rr(B.stationHeight) * (cavern ? 0.7 : 1), z, kind: corner ? 'corner' : 'trackside', corner, side });
      break;
    }
  }
  // the finish gantry: a lower camera on the line itself, on the left of the road
  const fs = path.closed ? path.START_S : path.START_S + path.LAP, fq = path.tp(fs % LEN);
  for (const side of [1, -1]) {
    const off = half + 6, x = fq.x + fq.nx * side * off, z = fq.z + fq.nz * side * off;
    if (path.clearance && path.clearance(x, z) < half + 3) continue;
    out.push({ s: fs % LEN, x, y: ground(x, z) + 2.6, z, kind: 'finish', corner: false, side }); break;
  }
  return out;
}

// groundAt(x, z): the height of the ground (the view's terrain); stands(): [{a, z, side}] grandstand runs.
// Both are read when the first shot is made, after the view has built its world.
export function createDirector({ path, seed = 1, cavern = false, featuredId = null, laps = 3, groundAt = null, stands = null } = {}) {
  const B = BROADCAST, rnd = mulberry((seed ^ 0xB0ADCA57) >>> 0);
  let stationList = null; const sts = () => stationList || (stationList = buildStations(path, { seed, cavern, ground: groundAt, stands: stands ? stands() : [] }));
  const arena = !!(path.arena || path.kind === 'Arena'), LEN = path.LEN, closed = !!path.closed, START_S = path.START_S || 0, LAP = path.LAP || LEN;
  const hasFinish = !arena && !NO_VIEW_KINDS.includes(path.kind), finishAbs = closed ? START_S : START_S + LAP;
  const ground = (x, z) => (groundAt ? groundAt(x, z) : path.surfY ? path.surfY(x, z) : 0);
  let clock = 0, cur = null, events = [], recent = [], seq = 0, lastKinds = [], finishShown = false, lastState = '', winner = null, winnerAt = null, side = rnd() < 0.5 ? 1 : -1, featured = featuredId;
  const finishStation = () => sts().find((s) => s.kind === 'finish') || null;

  // metres from `from` forward to station `st` along the road (negative once passed)
  function ahead(from, st) {
    if (arena) return 0;
    let d = st.s - ((from + START_S) % LEN + LEN) % LEN;
    if (closed) { d = ((d % LEN) + LEN) % LEN; if (d > LEN / 2) d -= LEN; }
    return d;
  }
  const dirOf = (r) => { const m = Math.hypot(r.dx || 0, r.dz || 0) || 1; return [(r.dx || 1) / m, (r.dz || 0) / m]; };
  const rank = (alive) => alive.slice().sort((a, b) => b.s - a.s);
  const gap = (a, b) => Math.abs(a.s - b.s);

  function note(type, e = {}) {
    let w = 0, x = null, z = null, r = e.r || null, keep = 0, kind = type;
    switch (type) {
      case 'wreck': w = 9; break;
      case 'incident.wheelOff': w = 7; break;
      case 'hazard.hit': w = 5; break;
      case 'incident.start': w = e.kind === 'bolt' ? 6 : 3; break;
      case 'ramHit': r = e.def || e.att; x = e.x; z = e.z; w = 2.5; break;
      case 'blow': r = e.def || e.att; x = e.x ?? null; z = e.z ?? null; w = 2.5; break;
      case 'hurt': if ((e.amount || 0) >= 18) w = 3; break;
      case 'setpiece.warn': { const p = e.setpiece || {}; x = p.x; z = p.z; r = null; w = 11; keep = (p.left || 4) + 6; kind = 'setpiece'; break; }
      case 'setpiece.fall': { const p = e.setpiece || {}; x = p.x; z = p.z; r = null; w = 11; keep = 6; kind = 'setpiece'; break; }
      case 'finish': if (e.place === 1) { winner = e.r; winnerAt = clock; } return;
      default: return;
    }
    if (!w) return;
    if (x == null && r) { x = r.wx; z = r.wz; }
    if (x == null) return;
    events.push({ id: ++seq, t: clock, until: clock + Math.max(B.eventLife, keep), type: kind, r, x, z, w, shown: false });
  }

  function station(_, want, avoid = []) {
    // want(st) -> score or null; pick among the best three by seeded draw
    const c = [];
    for (const st of sts()) { if (avoid.includes(st)) continue; const v = want(st); if (v != null) c.push([v, st]); }
    c.sort((a, b) => b[0] - a[0]);
    const top = c.slice(0, 3); if (!top.length) return null;
    return top[Math.floor(rnd() * top.length * 0.999)][1];
  }

  function focusOf(alive, ordered) {
    let best = null, bs = -1;
    for (const r of alive) {
      const k = ordered.indexOf(r);
      let sc = k === 0 ? 3 : k === 1 ? 1.5 : k === 2 ? 1 : 0.3;
      if (featured && r.id === featured) sc += B.featuredBonus;
      for (const o of ordered) if (o !== r && gap(r, o) < B.battleGap && Math.abs((r.d || 0) - (o.d || 0)) < 9) sc += 0.9 * (1 - gap(r, o) / B.battleGap) * (k < 3 || ordered.indexOf(o) < 3 ? 1.4 : 0.6);
      for (const ev of events) if (ev.r === r && clock < ev.until) sc += ev.w * 0.25;
      sc += rnd() * 0.15;
      if (sc > bs) { bs = sc; best = r; }
    }
    return best;
  }
  const battleOf = (r, ordered) => ordered.some((o) => o !== r && gap(r, o) < B.battleGap && Math.abs((r.d || 0) - (o.d || 0)) < 9);

  function pickKind(prio, battling) {
    const wts = battling ? { follow: 0.5, static: 0.35, aerial: 0.15 } : { static: 0.52, follow: 0.2, aerial: 0.28 };
    if (cavern) { wts.aerial *= 0.4; }
    if (arena) { wts.static *= 0.8; wts.follow *= 0.6; wts.aerial *= 1.3; }
    // a static shot is followed by a chase or an aerial; the others hand back to a trackside camera
    const prev = lastKinds[lastKinds.length - 1];
    if (prev === 'static') { wts.static *= 0.3; wts.follow *= 1.4; }
    if (prev === 'follow' || prev === 'aerial') wts.static *= 1.5;
    for (const k of Object.keys(wts)) if (lastKinds.length >= 2 && lastKinds.slice(-2).every((x) => x === k)) wts[k] *= 0.15;
    const tot = Object.values(wts).reduce((a, b) => a + b, 0); let t = rnd() * tot;
    for (const [k, v] of Object.entries(wts)) { if ((t -= v) <= 0) return k; }
    return 'static';
  }

  function start(kind, props, v) {
    cur = { kind, born: clock, until: clock + (props.hold ?? B.maxHold[kind] ?? 8), cut: true, prio: props.prio ?? 1, ...props };
    lastKinds.push(kind === 'incident' ? 'static' : kind); if (lastKinds.length > 6) lastKinds.shift();
    if (cur.st) { recent.push(cur.st); if (recent.length > 4) recent.shift(); }
  }

  function chooseNext(v, alive, ordered, battling, prioFloor = 0) {
    const leader = ordered[0] || v.racers[0];
    // 1. grid, before and just after the start
    if (v.state === 'intro' || v.state === 'countdown') return start('grid', { prio: 5, hold: 60, label: 'THE GRID' }, v);
    if (v.state === 'results' || (alive.length === 0 && v.racers.length)) return start('results', { prio: 5, hold: 999, label: 'WBNT' }, v);
    // 2. the finish, once, as the leader comes up to the line
    const total = v.raceLength ?? laps * LAP;
    if (hasFinish && finishStation() && !finishShown && leader && total - leader.s < 190 && total - leader.s > -1) {
      finishShown = true; return start('finish', { prio: 6, st: finishStation(), focus: leader, hold: B.maxHold.finish, label: 'FINISH LINE' }, v);
    }
    // 3. events worth cutting to: the biggest not yet shown
    const ev = events.filter((e) => !e.shown && clock < e.until).sort((a, b) => b.w - a.w)[0];
    if (ev && ev.w >= B.incidentMin) {
      ev.shown = true;
      const p = ev.type === 'setpiece';
      const near = station(null, (st) => { if (arena) return 1; const d = Math.hypot(st.x - ev.x, st.z - ev.z); return d > 22 && d < (p ? 95 : 80) ? 100 - Math.abs(d - 48) : null; }, recent);
      const kind = near ? 'static' : 'follow';
      const label = p ? 'ROCKFALL!' : ev.type === 'wreck' ? 'WRECK!' : 'INCIDENT';
      return start('incident', { prio: p ? 8 : 7, hold: p ? Math.max(6.5, ev.until - clock) : B.maxHold.incident, st: near, site: [ev.x, ev.z], focus: ev.r || null, mode: kind, label, evId: ev.id, aer: !near }, v);
    }
    // 4. ordinary coverage
    const focus = focusOf(alive, ordered) || leader, batt = focus && battleOf(focus, ordered), kind = pickKind(1, batt || battling);
    if (!focus) return start('results', { prio: 1, hold: 999, label: 'WBNT' }, v);
    if (kind === 'static' && !arena) {
      const st = station(null, (s) => { const d = ahead(focus.s, s); if (s.kind === 'finish' || d < B.staticAhead[0] || d > B.staticAhead[1]) return null; return (s.corner ? 30 : 0) - Math.abs(d - 150) * 0.2; }, recent);
      if (st) return start('static', { prio: 1, st, focus, label: 'TRACKSIDE ' + (sts().indexOf(st) + 1), hold: B.maxHold.static }, v);
    }
    if (kind === 'static' && arena) { const st = station(null, () => rnd(), recent); if (st) return start('static', { prio: 1, st, focus, label: 'STAND ' + (sts().indexOf(st) + 1), hold: B.maxHold.static }, v); }
    if (kind === 'aerial') return start('aerial', { prio: 1, focus, label: cavern ? 'CRANE' : 'BLIMP', hold: B.maxHold.aerial, drift: rnd() * Math.PI * 2 }, v);
    side = -side;
    return start('follow', { prio: batt ? 3 : 1, focus, side, label: batt ? 'BATTLE' : 'CHASE', hold: B.maxHold.follow }, v);
  }

  function shouldEnd(v, alive, ordered) {
    if (!cur) return true;
    const age = clock - cur.born;
    if (clock >= cur.until) return true;
    // the subject went out of play
    if (cur.focus && (cur.focus.wrecked || cur.focus.finished) && cur.kind !== 'incident' && cur.kind !== 'finish') return age > 0.5;
    if (cur.kind === 'static' && cur.focus && cur.st && !arena && ahead(cur.focus.s, cur.st) < -B.staticPassed) return age > 1.2;
    if (cur.kind === 'grid') return v.state === 'race' && v.raceTime > 0.6;
    if (cur.kind === 'results') return v.state !== 'results' && alive.length > 0;
    if (cur.kind === 'finish') { const done = v.racers.every((r) => r.finished || r.wrecked); return done || (winnerAt !== null && clock - winnerAt > 3.5); }
    // something bigger happened
    if (age >= B.incidentMinAge) {
      const ev = events.find((e) => !e.shown && clock < e.until && e.w >= B.incidentMin && (e.w >= 9 ? 8 : 7) > cur.prio);
      if (ev) return true;
    }
    if (age < B.minHold) return false;
    return false;
  }

  function update(dt, v) {
    clock += dt;
    events = events.filter((e) => clock < e.until + 1);
    const racers = v.racers || [], alive = racers.filter((r) => !r.wrecked && !r.finished), ordered = rank(alive);
    if (v.featuredId !== undefined) featured = v.featuredId;
    if (v.state !== lastState) { if (lastState === 'countdown' || lastState === 'intro') { if (cur && cur.kind === 'grid') cur = null; } lastState = v.state; }
    if (shouldEnd(v, alive, ordered)) chooseNext(v, alive, ordered, false);
    return frame(dt, v, alive, ordered);
  }

  // ---- geometry of each kind of shot
  function lens(dist) { return clamp(2 * Math.atan2(B.lensHalfWidth, Math.max(10, dist)) * 180 / Math.PI, B.fov.min, B.fov.max); }
  function target(r, lead = 0) { const [dx, dz] = dirOf(r), l = lead * clamp((r.v || 0) / 35, 0, 1.3); return [r.wx + dx * l, (r.wy || 0) + 1.7, r.wz + dz * l]; }
  function centre(v, ordered, focus) {
    const pts = [focus, ...ordered.filter((o) => o !== focus && Math.hypot(o.wx - focus.wx, o.wz - focus.wz) < 60).slice(0, 3)];
    const n = pts.length, c = [0, 0, 0]; for (const p of pts) { c[0] += p.wx / n; c[1] += (p.wy || 0) / n; c[2] += p.wz / n; }
    return c;
  }
  function frame(dt, v, alive, ordered) {
    const c = cur, racers = v.racers || [], focus = c.focus && racers.includes(c.focus) ? c.focus : (ordered[0] || racers[0]);
    let pos, look, fov, rate;
    switch (c.kind) {
      case 'grid': {
        const pts = racers.length ? racers : [{ wx: 0, wz: 0, wy: 0 }], n = pts.length, m = [0, 0, 0];
        for (const p of pts) { m[0] += p.wx / n; m[1] += (p.wy || 0) / n; m[2] += p.wz / n; }
        const a = (clock - c.born) * 0.12 + 1.2, R = 17 + n * 0.5, H = cavern ? B.cavernHeight : 9;
        pos = [m[0] + Math.cos(a) * R, 0, m[2] + Math.sin(a) * R]; pos[1] = Math.max(m[1] + H, ground(pos[0], pos[2]) + 5); look = [m[0], m[1] + 1.5, m[2]]; fov = B.fov.grid; rate = { pos: 3, look: 3 };
        break;
      }
      case 'results': {
        const fs = path.tp(((finishAbs % LEN) + LEN) % LEN), a = (clock - c.born) * 0.15, R = 38, H = cavern ? B.cavernHeight : 20;
        const m = arena ? [focus ? focus.wx : 0, focus ? focus.wy || 0 : 0, focus ? focus.wz : 0] : [fs.x, ground(fs.x, fs.z), fs.z];
        pos = [m[0] + Math.cos(a) * R, 0, m[2] + Math.sin(a) * R]; pos[1] = Math.max(m[1] + H, ground(pos[0], pos[2]) + 6); look = [m[0], m[1] + 2, m[2]]; fov = B.fov.grid; rate = { pos: 2, look: 3 };
        break;
      }
      case 'static': case 'finish': {
        const st = c.st, f = focus; pos = [st.x, st.y, st.z]; const t = f ? target(f, 6) : [st.x, st.y, st.z + 1];
        if (c.kind === 'finish' && winner && racers.includes(winner)) { const w = target(winner, 0); look = w; } else look = t;
        fov = lens(Math.hypot(look[0] - pos[0], look[2] - pos[2])); rate = { pos: Infinity, look: c.kind === 'finish' ? 9 : 6 };
        break;
      }
      case 'incident': {
        const [sx, sz] = c.site, f = c.focus && racers.includes(c.focus) ? c.focus : null, sy = f ? f.wy || 0 : ground(sx, sz);
        if (c.st && !c.aer) { pos = [c.st.x, c.st.y, c.st.z]; look = f && !f.finished ? [f.wx, (f.wy || 0) + 1.5, f.wz] : [sx, sy + 2, sz]; fov = lens(Math.hypot(look[0] - pos[0], look[2] - pos[2])) + 6; rate = { pos: Infinity, look: 8 }; }
        else if (f) { const [dx, dz] = dirOf(f); { const gx = f.wx - dx * 13 - dz * 5 * (c.evId % 2 ? 1 : -1), gz = f.wz - dz * 13 + dx * 5 * (c.evId % 2 ? 1 : -1); pos = [gx, Math.max((f.wy || 0) + 4.5, ground(gx, gz) + 2.4), gz]; } look = [f.wx, (f.wy || 0) + 1.2, f.wz]; fov = B.fov.incident; rate = { pos: 5, look: 9 }; }
        else { const H = cavern ? B.cavernHeight : 30; pos = [sx - 18, Math.max(sy + H, ground(sx - 18, sz + 18) + 5), sz + 18]; look = [sx, sy + 1.5, sz]; fov = B.fov.incident + 6; rate = { pos: 3, look: 6 }; }
        break;
      }
      case 'aerial': {
        const f = focus, m = f ? centre(v, ordered, f) : [0, 0, 0], [dx, dz] = f ? dirOf(f) : [1, 0], H = cavern ? B.cavernHeight : B.aerialHeight, a = c.drift + (clock - c.born) * 0.08;
        const back = cavern ? 16 : B.aerialBack, sd = (cavern ? 6 : B.aerialSide) * Math.sin(a);
        pos = [m[0] - dx * back - dz * sd, 0, m[2] - dz * back + dx * sd]; pos[1] = Math.max(m[1] + H, ground(pos[0], pos[2]) + (cavern ? 3 : 10)); look = [m[0] + dx * 12, m[1] + 1.2, m[2] + dz * 12]; fov = B.fov.aerial; rate = { pos: 1.7, look: 3 };
        break;
      }
      default: { // follow: a low chase camera off the shoulder, never straight behind
        const f = focus, [dx, dz] = f ? dirOf(f) : [1, 0], sg = c.side || 1, big = (v.state === 'race' && f && battleOf(f, ordered));
        const back = big ? 11 : 14, lat = big ? 5.5 : 4;
        const gx = f.wx - dx * back - dz * lat * sg, gz = f.wz - dz * back + dx * lat * sg;
        pos = [gx, Math.max((f.wy || 0) + 3.6, ground(gx, gz) + 2.4), gz]; look = [f.wx + dx * 9, (f.wy || 0) + 1.6, f.wz + dz * 9]; fov = B.fov.follow; rate = { pos: 5, look: 8 };
      }
    }
    const out = { kind: c.kind === 'incident' && c.st && !c.aer ? 'incident' : c.kind, label: c.label, cut: !!c.cut, pos, look, fov, rate, prio: c.prio, focusId: focus ? focus.id : null };
    c.cut = false;
    return out;
  }

  return { update, note, get stations() { return sts(); }, get shot() { return cur; }, get clock() { return clock; }, setFeatured: (id) => { featured = id; } };
}
