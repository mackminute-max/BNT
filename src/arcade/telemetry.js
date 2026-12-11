// Race telemetry (pre-balance item M4a, 2026-12-10): a small record of how each turnout's race went,
// sent to the career beside the placings so faction Goals (and later events) can ask questions like
// "came back from behind", "led most of the race", "won without striking a blow" or "finished on a
// broken chariot". It only watches: it never draws a random number, never changes a racer and never
// feeds back into the rules, so the race is bit-identical with or without it (parity holds).
//
// Record (outcome.telemetry, version 1). One row per starter, ranks are 1-based places on the road
// (finished turnouts count ahead; wrecked ones are not ranked). null = never measured (an arena, or a
// turnout wrecked before that point).
//   grid     place at the start                    half    place on reaching half the race distance
//   late     place on reaching the last quarter     best / worst  best and worst place held
//   lead     seconds spent leading the race         attacks  offensive moves started (ram, swing, throw,
//                                                            beast strike, Combat lance blow)
//   hits     blows landed on rivals                 taken    blows taken from rivals (ram, weapon, beast)
//   kills    rivals wrecked by this turnout         wrecked  wrecked out of the race; wreckedBy: who did it
//   passes   overtakes made                         debris   debris struck
//   abilities / items: Active Powers and items used     time  seconds raced (to the finish or the wreck)
//   chariot / driver: hit points left at the end (0-100). end / nerve / wear: Endurance, Nerve and the
//   chariot's Wear meter left at the end (0-100, higher is better for all three).
export const TELEMETRY_VERSION = 1;
const OFFENSIVE = { ram: 'r', swing: 'r', throw: 'r', beastStrike: 'att' };
const FROM_RIVAL = ['ram', 'weapon', 'beast'];
const LATE = 0.75;

export function createTelemetry() {
  const rows = new Map();
  const row = (r) => {
    let t = rows.get(r.id);
    if (!t) rows.set(r.id, t = { grid: null, half: null, late: null, best: null, worst: null, lead: 0, attacks: 0, taken: 0, debris: 0, items: 0, wreckedBy: null });
    return t;
  };
  const place = (t, n) => { if (t.best === null || n < t.best) t.best = n; if (t.worst === null || n > t.worst) t.worst = n; };
  return {
    // the grid: racers in road order at the start
    grid(racers) {
      rows.clear();
      racers.map((r, i) => [r, i]).sort((a, b) => b[0].s - a[0].s || a[1] - b[1]).forEach(([r], i) => { const t = row(r); t.grid = i + 1; place(t, i + 1); });
    },
    // every events the rules emit pass through here (see race-core.js emit)
    event(type, d) {
      const who = OFFENSIVE[type];
      if (who && d[who]) row(d[who]).attacks++;
      else if (type === 'blow' && d.weapon === 'lance' && d.att) row(d.att).attacks++;
      else if (type === 'hurt' && d.r && FROM_RIVAL.includes(d.src) && d.amount > 0) row(d.r).taken++;
      else if (type === 'debrisHit' && d.r) row(d.r).debris++;
      else if (type === 'item' && d.r) row(d.r).items++;
      else if (type === 'wreck' && d.r) row(d.r).wreckedBy = d.by ? d.by.id : null;
    },
    // a sample of the running order (racers still on the road, leader first). ahead: turnouts already
    // finished. frac(r): share of the race distance covered. dt: time since the last sample. leading:
    // whether the race still has a leader on the road (nobody has finished yet).
    order(order, ahead, frac, dt, leading) {
      order.forEach((r, i) => {
        const t = row(r), n = ahead + i + 1, f = frac(r);
        place(t, n);
        if (t.half === null && f >= 0.5) t.half = n;
        if (t.late === null && f >= LATE) t.late = n;
        if (i === 0 && leading) t.lead += dt;
      });
    },
    // the record sent to the career; meters(r) gives the end values the core already knows
    report(racers, meters) {
      const pct = (v) => Math.max(0, Math.min(100, Math.floor(v)));
      return {
        version: TELEMETRY_VERSION,
        racers: racers.map((r) => {
          const t = row(r), m = meters(r);
          return {
            id: r.id, time: +Math.max(0, r.finished ? r.finishTime : r.wrecked ? r.wreckTime : 0).toFixed(2), grid: t.grid, half: t.half, late: t.late, best: t.best, worst: t.worst, lead: +t.lead.toFixed(1),
            attacks: t.attacks, hits: r.st.hits, taken: t.taken, kills: r.st.wrecks || 0, wrecked: !!r.wrecked, wreckedBy: r.wrecked ? t.wreckedBy : null,
            passes: r.st.passes, debris: t.debris, abilities: r.st.abilities, items: t.items,
            chariot: pct(r.hp.chariot), driver: pct(r.hp.driver), end: pct(m.end), nerve: pct(m.nerve), wear: pct(m.wear),
          };
        }),
      };
    },
  };
}
