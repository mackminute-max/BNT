// Arena Death Match layouts (Mack 2026-11-29): freeform combat grounds with no laps and no
// racing line. The last turnout standing wins.
// Six arenas: three open ones (Circle, Square, Cross), each with a variant that has
// obstacles in it, and three connected ones (open areas joined by winding paths).
// Layouts are original; the references in refs/arenas/ (a hexagonal bowl split into cells
// by low walls, districts linked by winding roads) were for ideas only.
//
// Coordinates are the race engine's s and d: u runs along world x and v = -world z.
// Shapes: c = circle, r = axis-aligned rectangle, p = path (a winding road of capsules),
// o = oriented box (obstacles only).
const C = (u, v, r, kind) => ({ t: 'c', u, v, r, kind });
const R = (u, v, hu, hv) => ({ t: 'r', u, v, hu, hv });
const P = (pts, w = 11) => ({ t: 'p', pts, w });
const O = (u, v, hu, hv, ang, kind) => ({ t: 'o', u, v, hu, hv, ang, kind });
const spokes = (n, r0, r1, thick, off = 0) => Array.from({ length: n }, (_, i) => { const a = off + (i / n) * Math.PI * 2, m = (r0 + r1) / 2; return O(Math.cos(a) * m, Math.sin(a) * m, (r1 - r0) / 2, thick, a, 'wall'); });

export const ARENAS = {
  ring: { name: 'The Ring', group: 'Open', areas: [C(0, 0, 70)], obstacles: [] },
  // the hex-bowl idea: low walls split the bowl into cells, open at the centre and the rim
  'ring-walls': { name: 'The Ring of Walls', group: 'Open, obstacles', areas: [C(0, 0, 72)], obstacles: [C(0, 0, 7, 'pillar'), ...spokes(6, 19, 50, 0.9, Math.PI / 6)] },
  square: { name: 'The Yard', group: 'Open', areas: [R(0, 0, 64, 64)], obstacles: [] },
  'square-blocks': { name: 'The Yard of Blocks', group: 'Open, obstacles', areas: [R(0, 0, 66, 66)], obstacles: [O(-30, -30, 7, 7, 0, 'block'), O(30, -30, 7, 7, 0, 'block'), O(-30, 30, 7, 7, 0, 'block'), O(30, 30, 7, 7, 0, 'block'), C(0, 0, 5, 'pillar')] },
  cross: { name: 'The Crossing', group: 'Open', areas: [R(0, 0, 92, 30), R(0, 0, 30, 92)], obstacles: [] },
  'cross-pillars': { name: 'The Crossing of Pillars', group: 'Open, obstacles', areas: [R(0, 0, 94, 30), R(0, 0, 30, 94)], obstacles: [C(62, 0, 5, 'pillar'), C(-62, 0, 5, 'pillar'), C(0, 62, 5, 'pillar'), C(0, -62, 5, 'pillar'), O(0, 0, 8, 8, Math.PI / 4, 'block')] },
  // connected: open areas joined by winding paths (the linked-districts idea)
  twin: {
    name: 'Twin Rings', group: 'Connected',
    areas: [C(-85, 0, 46), C(85, 0, 46)],
    paths: [P([[-52, 26], [-22, 48], [20, 44], [52, 26]]), P([[-52, -26], [-16, -50], [24, -40], [52, -26]])],
    obstacles: [C(-85, 0, 6, 'pillar'), C(92, 8, 4, 'pillar'), C(78, -10, 4, 'pillar')],
  },
  districts: {
    name: 'Three Districts', group: 'Connected',
    areas: [R(-95, -55, 40, 32), C(95, -50, 44), C(0, 85, 40)],
    paths: [P([[-60, -40], [-25, -62], [12, -30], [55, -45]]), P([[-85, -30], [-78, 15], [-45, 50], [-30, 80]]), P([[75, -15], [70, 25], [36, 55], [24, 72]])],
    obstacles: [C(0, 85, 7, 'pillar'), O(-95, -55, 6, 6, 0, 'block'), O(-120, -40, 4, 4, 0.4, 'block')],
  },
  warrens: {
    name: 'The Warrens', group: 'Connected',
    areas: [C(0, 0, 38), C(0, 115, 30), C(-100, -58, 30), C(100, -58, 30)],
    paths: [P([[0, 30], [20, 62], [0, 92]]), P([[-25, -15], [-55, -15], [-78, -50]]), P([[25, -15], [55, -15], [78, -50]]), P([[-80, -72], [0, -96], [80, -72]])],
    obstacles: [C(0, 0, 6, 'pillar'), O(0, 118, 4, 8, 0, 'block'), O(-104, -60, 5, 5, 0.5, 'block'), O(104, -60, 5, 5, -0.5, 'block')],
  },
};
export const ARENA_IDS = Object.keys(ARENAS);

const sdC = (s, u, v) => Math.hypot(u - s.u, v - s.v) - s.r;
const sdBox = (qu, qv, hu, hv) => { const a = Math.abs(qu) - hu, b = Math.abs(qv) - hv; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); };
const sdR = (s, u, v) => sdBox(u - s.u, v - s.v, s.hu, s.hv);
const sdO = (s, u, v) => { const c = Math.cos(s.ang), n = Math.sin(s.ang), du = u - s.u, dv = v - s.v; return sdBox(du * c + dv * n, -du * n + dv * c, s.hu, s.hv); };
function sdSeg(u, v, a, b, w) {
  const bu = b[0] - a[0], bv = b[1] - a[1], pu = u - a[0], pv = v - a[1];
  const h = Math.max(0, Math.min(1, (pu * bu + pv * bv) / (bu * bu + bv * bv)));
  return Math.hypot(pu - bu * h, pv - bv * h) - w;
}
const sdP = (s, u, v) => { let d = Infinity; for (let i = 0; i < s.pts.length - 1; i++) d = Math.min(d, sdSeg(u, v, s.pts[i], s.pts[i + 1], s.w)); return d; };
const SD = { c: sdC, r: sdR, p: sdP, o: sdO };

// The arena as a path object the race engine understands: a straight, flat line along x
// (so s and d are plain world coordinates), plus the arena's own geometry.
export function buildArena(id, terrain = 'dirt') {
  const A = ARENAS[id] || ARENAS.ring, shapes = [...A.areas, ...(A.paths || [])], obst = A.obstacles || [];
  const region = (u, v) => { let d = Infinity; for (const s of shapes) d = Math.min(d, SD[s.t](s, u, v)); return d; };
  const solid = (u, v) => { let d = Infinity; for (const s of obst) d = Math.min(d, SD[s.t](s, u, v)); return d; };
  // free < 0: open ground; > 0: wall or obstacle
  const free = (u, v) => Math.max(region(u, v), -solid(u, v));
  const grad = (u, v, f = free) => { const e = 0.4, gu = f(u + e, v) - f(u - e, v), gv = f(u, v + e) - f(u, v - e), l = Math.hypot(gu, gv) || 1; return [gu / l, gv / l]; };
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const s of shapes) {
    const pts = s.t === 'p' ? s.pts.map(([u, v]) => [u, v, s.w]) : s.t === 'c' ? [[s.u, s.v, s.r]] : [[s.u - s.hu, s.v - s.hv, 0], [s.u + s.hu, s.v + s.hv, 0]];
    for (const [u, v, r] of pts) { minU = Math.min(minU, u - r); maxU = Math.max(maxU, u + r); minV = Math.min(minV, v - r); maxV = Math.max(maxV, v + r); }
  }
  const HALF = 13, LEN = Math.ceil(maxU - minU + 400);
  // the engine's path: a straight line along x, so the point s along it is x = s
  const tpS = (s) => ({ x: s, z: 0, tx: 1, tz: 0, nx: 0, nz: -1, k: 0, terrain });
  return {
    kind: 'Arena', name: A.name, closed: false, width: HALF * 2, LEN, LAP: LEN, START_S: 0, tp: tpS, segs: [], straights: [], samples: [],
    bounds: { minX: minU, maxX: maxU, minZ: -maxV, maxZ: -minV }, outside: -1, squeeze: 0,
    clearance: (x, z) => Math.max(0, region(x, -z)) + HALF,
    arena: { id, def: A, shapes, obstacles: obst, region, solid, free, grad, connected: !!A.paths, terrain, outline: () => outline(shapes, region), spawns: (n) => spawns(A, shapes, free, n), centre: [(minU + maxU) / 2, (minV + maxV) / 2] },
  };
}

// The arena's edge as runs of points with outward normals: every shape's outline, kept
// only where it is the edge of the whole arena (where shapes overlap, there is no wall).
function outline(shapes, region, step = 3) {
  const runs = [];
  const arc = (u, v, r, closed) => { const n = Math.max(12, Math.ceil((Math.PI * 2 * r) / step)), pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pts.push({ u: u + c * r, v: v + s * r, nu: c, nv: s }); } return { pts, closed }; };
  const line = (u0, v0, u1, v1, nu, nv) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.ceil(L / step)), pts = []; for (let i = 0; i <= n; i++) pts.push({ u: u0 + ((u1 - u0) * i) / n, v: v0 + ((v1 - v0) * i) / n, nu, nv }); return { pts, closed: false }; };
  const raw = [];
  for (const s of shapes) {
    const n0 = raw.length;
    if (s.t === 'c') raw.push(arc(s.u, s.v, s.r, true));
    else if (s.t === 'r') {
      const a = s.u - s.hu, b = s.u + s.hu, c = s.v - s.hv, d = s.v + s.hv;
      raw.push(line(a, c, b, c, 0, -1), line(b, c, b, d, 1, 0), line(b, d, a, d, 0, 1), line(a, d, a, c, -1, 0));
    } else {
      for (let i = 0; i < s.pts.length - 1; i++) {
        const [u0, v0] = s.pts[i], [u1, v1] = s.pts[i + 1], L = Math.hypot(u1 - u0, v1 - v0), pu = -(v1 - v0) / L, pv = (u1 - u0) / L;
        raw.push(line(u0 + pu * s.w, v0 + pv * s.w, u1 + pu * s.w, v1 + pv * s.w, pu, pv), line(u0 - pu * s.w, v0 - pv * s.w, u1 - pu * s.w, v1 - pv * s.w, -pu, -pv));
      }
      for (const [u, v] of s.pts) raw.push(arc(u, v, s.w, true));
    }
    for (let i = n0; i < raw.length; i++) raw[i].src = s.t;
  }
  for (const r of raw) {
    const keep = r.pts.map((p) => Math.abs(region(p.u, p.v)) < 0.6);
    if (keep.every(Boolean) && r.closed) { runs.push({ pts: r.pts, closed: true, src: r.src }); continue; }
    // start just after a gap so a closed run that wraps is not cut in two
    const n = r.pts.length, start = r.closed ? (keep.findIndex((k, i) => !k && keep[(i + 1) % n]) + 1) % n : 0;
    let cur = [];
    for (let k = 0; k < n; k++) {
      const i = (start + k) % n;
      if (keep[i]) cur.push(r.pts[i]); else { if (cur.length > 1) runs.push({ pts: cur, closed: false, src: r.src }); cur = []; }
    }
    if (cur.length > 1) runs.push({ pts: cur, closed: false, src: r.src });
  }
  return runs;
}

// Start points: spread round the open ground, facing in, and clear of walls and obstacles.
function spawns(A, shapes, free, n) {
  const out = [], areas = A.areas;
  if (!A.paths && areas.length) {
    // open arenas: a ring, facing the centre
    const s = areas[0], R = (s.t === 'c' ? s.r : Math.min(s.hu, s.hv)) * 0.66;
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2 + 0.3, u = Math.cos(a) * R, v = Math.sin(a) * R;
      for (let k = 0; k < 12 && free(u, v) > -8; k++) { a += 0.12; u = Math.cos(a) * R; v = Math.sin(a) * R; }
      out.push({ u, v, a: Math.atan2(-v, -u) });
    }
    return out;
  }
  // connected arenas: turn about through the open areas
  for (let i = 0; i < n; i++) {
    const s = areas[i % areas.length], round = Math.floor(i / areas.length), rad = (s.t === 'c' ? s.r : Math.min(s.hu, s.hv)) * 0.55;
    let a = round * 2.3 + 0.7, u = s.u + Math.cos(a) * rad, v = s.v + Math.sin(a) * rad;
    for (let k = 0; k < 16 && free(u, v) > -7; k++) { a += 0.4; u = s.u + Math.cos(a) * rad; v = s.v + Math.sin(a) * rad; }
    out.push({ u, v, a: Math.atan2(s.v - v, s.u - u) + 1.2 });
  }
  return out;
}

// Arenas offered on the race test page.
export const TEST_ARENAS = ARENA_IDS.map((id) => ({ id: 'arena-' + id, label: 'Arena: ' + ARENAS[id].name + ' (' + ARENAS[id].group + ')' }));
