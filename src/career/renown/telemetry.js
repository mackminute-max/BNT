// Race-result telemetry for faction Goals (pre-balance item M4a, 2026-12-10).
// The arcade race sends a telemetry record with its result (src/arcade/telemetry.js); it is published
// with the official race proof (x.raceResults[i].proof.telemetry). This file turns the player's row into
// the plain metrics a Goal template can ask about, and sums a Series of them.
//
// Missing telemetry (a sim race, an old save, a client that does not send it) gives metrics: null, and any
// Goal condition that needs a metric then fails safe: the race simply does not count.
//
// Race metrics (one per finished or wrecked race):
//   place        official place (null if wrecked)       field     turnouts that started
//   grid / half / late   place at the start, at half distance, entering the last quarter
//   gainedGrid / gainedHalf / gainedLate   places gained from each of those to the finish (null if unknown or wrecked)
//   worst        worst place held                      leadShare  share of the race spent leading (0-1)
//   attacks      offensive moves started               hits       blows landed      taken  blows taken
//   kills        rivals wrecked                        wrecked    wrecked out (0/1) passes overtakes
//   debris       debris struck                         clean      1 if no attack started and no blow landed
//   chariot / driver   hit points left (0-100)         end / nerve / wear  meters left (0-100)
//   beatTarget   1 if a bound rival team finished behind you (or wrecked while you finished), 0 if not,
//                null if that team did not race
// Series metrics (sums over the Series' races, plus the Series result):
//   races, wins, podiums, finished, wrecked, kills, attacks, hits, taken, passes, cleanRaces,
//   minChariot, minDriver, place (Series placement), dnf, lost (1 if a member of your Turnout died or was destroyed)
export const RACE_METRICS = Object.freeze(['place', 'field', 'grid', 'half', 'late', 'gainedGrid', 'gainedHalf', 'gainedLate', 'worst', 'leadShare', 'attacks', 'hits', 'taken', 'kills', 'wrecked', 'passes', 'debris', 'clean', 'chariot', 'driver', 'end', 'nerve', 'wear', 'beatTarget']);
export const SERIES_METRICS = Object.freeze(['races', 'wins', 'podiums', 'finished', 'wrecked', 'kills', 'attacks', 'hits', 'taken', 'passes', 'cleanRaces', 'minChariot', 'minDriver', 'place', 'dnf', 'lost']);
export const OPS = Object.freeze({'>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '=': (a, b) => a === b, '>': (a, b) => a > b, '<': (a, b) => a < b});

// The player's telemetry row for race i of Series x, with the team names of every rival that started
// (so a bound rival can be found by name across Series). null when the race sent none.
export function raceTelemetry(x, i) {
  const r = x.raceResults?.[i], t = r?.proof?.telemetry;
  if (!t || t.version !== 1 || !Array.isArray(t.racers)) return null;
  const me = t.racers.find(row => row.id === x.playerId);
  if (!me) return null;
  const rows = r.rows ?? [], placeOf = id => { const w = rows.find(q => q.id === id); return w?.status === 'Finished' ? w.place : null; };
  const teams = t.racers.filter(row => row.id !== x.playerId).map(row => ({team: x.m6?.names?.[row.id]?.organization ?? row.id, place: placeOf(row.id), wrecked: row.wrecked}));
  return {...me, place: placeOf(x.playerId), field: t.racers.length, teams};
}

// Metrics for one race. target: a bound rival team name (or null).
export function raceMetrics(tm, target = null) {
  if (!tm) return null;
  const done = tm.place !== null && !tm.wrecked, gain = from => done && from !== null ? from - tm.place : null;
  const time = Math.max(1, tm.time ?? 0);
  let beatTarget = null;
  if (target) { const o = tm.teams?.find(t => t.team === target); if (o) beatTarget = done && (o.place === null || o.place > tm.place) ? 1 : 0; }
  return {
    place: done ? tm.place : null, field: tm.field, grid: tm.grid, half: tm.half, late: tm.late,
    gainedGrid: gain(tm.grid), gainedHalf: gain(tm.half), gainedLate: gain(tm.late), worst: tm.worst,
    leadShare: tm.time ? Math.min(1, tm.lead / time) : null,
    attacks: tm.attacks, hits: tm.hits, taken: tm.taken, kills: tm.kills, wrecked: tm.wrecked ? 1 : 0, passes: tm.passes, debris: tm.debris,
    clean: tm.attacks === 0 && tm.hits === 0 ? 1 : 0, chariot: tm.chariot, driver: tm.driver, end: tm.end, nerve: tm.nerve, wear: tm.wear, beatTarget,
  };
}

// Series sums. races: the player's race facts (each with .tm, or none); summary: the closed Series summary.
export function seriesMetrics(races, summary, lost) {
  const tms = races.map(r => r.tm);
  const out = {races: races.length, wins: races.filter(r => r.finished && r.place === 1).length, podiums: races.filter(r => r.finished && r.place <= 3).length,
    finished: races.filter(r => r.finished).length, wrecked: races.filter(r => r.dnf).length, place: summary.placement ?? null, dnf: summary.dnf ?? 0, lost: lost ? 1 : 0};
  if (!races.length || tms.some(t => !t)) return {...out, kills: null, attacks: null, hits: null, taken: null, passes: null, cleanRaces: null, minChariot: null, minDriver: null};
  const sum = k => tms.reduce((n, t) => n + t[k], 0);
  return {...out, kills: sum('kills'), attacks: sum('attacks'), hits: sum('hits'), taken: sum('taken'), passes: sum('passes'),
    cleanRaces: tms.filter(t => t.attacks === 0 && t.hits === 0).length, minChariot: Math.min(...tms.map(t => t.chariot)), minDriver: Math.min(...tms.map(t => t.driver))};
}

// A Goal condition list: [[metric, op, value], ...]; all must hold. A missing metric fails.
export function holds(when, m) {
  if (!when?.length) return true;
  if (!m) return false;
  return when.every(([k, op, v]) => m[k] !== null && m[k] !== undefined && OPS[op](m[k], v));
}
