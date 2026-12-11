// Betting on the arcade race engine (pre-balance plan B1, systems audit gap 2). The bookmaker prices a race by
// running it: the same arcade rules (race-core.js) with every turnout driven by the AI, a handful of times on
// seeds drawn from the event. Everything the race knows is in the price: Mastery, Staff and Fittings on your
// Turnout, the rivals' hidden programs (rival-shadow.js), race supplies, incidents, set pieces and grudges.
// Your own race adds your form: you drive it yourself, so the price on your Turnout leans on how you have
// actually placed against how the AI placed in your seat. Gambling Den spectator races run the same way, and
// their official result is that race run once more on the event's own seed, which the viewer shows.
import {tuneGroup} from '../../config/tuning.js';
import {createRaceCore} from '../../arcade/race-core.js';
import {careerRaceOptions} from '../../arcade/career-options.js';
import {subSeed} from '../../arcade/rng.js';
import {hash} from '../../core/determinism.js';
import {denRacePacket} from './arcade-packet.js';

export const ARCADE_ODDS_RULES = 'm6-arcade-odds-v1';
export const ODDS_TUNE = tuneGroup('den', 'arcade', 'Bookmaker race samples (arcade engine)', {
  samples: 8, sampleCap: 150, softness: 1.8, floor: 0.25, playerPace: 0.97, spectatorCap: 600,
  formWeight: 2.5, formShrink: 4, formCap: 1.4, formSeries: 2, summaryWeight: 0.5,
}, [
  ['samples', 'Races the bookmaker runs per price', 4, 32, 1],
  ['sampleCap', 'Longest sample race (race seconds; later places are estimated)', 60, 900, 10],
  ['softness', 'Credit for near misses (higher = only winners count)', 0.3, 5, 0.1],
  ['floor', 'Outsider floor (share of one race each turnout always gets)', 0, 2, 0.05],
  ['playerPace', 'Your Turnout\'s AI pace in the samples', 0.7, 1.1, 0.01],
  ['spectatorCap', 'Longest Den spectator race (race seconds)', 120, 1200, 10],
  ['formWeight', 'Form: how far your results move your price', 0, 8, 0.1],
  ['formShrink', 'Form: races before your results count in full', 0, 20, 1],
  ['formCap', 'Form: largest shift (log-odds)', 0, 3, 0.05],
  ['formSeries', 'Form: earlier Series counted', 0, 6, 1],
  ['summaryWeight', 'Form: weight of a race from an earlier Series', 0, 1, 0.05],
]);

const RUNNING = ['countdown', 'race'];
// One race to the end, every turnout on the AI. Returns the official order as rows plus the raw core.
export function runArcadeRace(opts, seed, {allAi = false, spectator = false, cap = ODDS_TUNE.sampleCap} = {}) {
  const core = createRaceCore({...opts, seed, allAi, spectator, playerPace: ODDS_TUNE.playerPace, maxTime: cap}, {});
  core.start();
  while (RUNNING.includes(core.state)) core.stepOnce();
  return {core, rows: arcadeRows(core), censored: core.racers.some(r => !r.wrecked && r.finishTime > core.raceTime + 1e-9)};
}
// The arcade's official order as classification rows: finishers by place, then the wrecked (DNF, no place).
export function arcadeRows(core) {
  const order = core.result?.order ?? [];
  let place = 0;
  return order.map(r => r.finished && !r.wrecked ? {id: r.id, status: 'Finished', place: ++place} : {id: r.id, status: 'DNF', place: null});
}
const pct = (row, field) => row?.status === 'Finished' && field > 1 ? (field - row.place) / (field - 1) : 0;

// Win chances from n sample races. A sample gives each finisher exp(-softness * (place - 1)) of its credit, so a
// close second still counts a little and eight samples price a field of eight; every turnout keeps a small floor.
export function sampleOdds(opts, domain, {playerId = null, spectator = false} = {}) {
  const t = performance.now(), ids = opts.entrants.map(e => e.id), n = Math.round(ODDS_TUNE.samples), score = ids.map(() => ODDS_TUNE.floor);
  let censored = 0, wrecks = 0, aiPct = 0;
  for (let i = 0; i < n; i++) {
    const seed = subSeed(hash([ARCADE_ODDS_RULES, 'sample', domain]) >>> 0, i + 1), {rows, censored: cut} = runArcadeRace(opts, seed, {allAi: !spectator, spectator});
    if (cut) censored++;
    const w = rows.map(r => r.status === 'Finished' ? Math.exp(-ODDS_TUNE.softness * (r.place - 1)) : 0), sum = w.reduce((a, b) => a + b, 0) || 1;
    rows.forEach((r, k) => { score[ids.indexOf(r.id)] += w[k] / sum; if (r.status !== 'Finished') wrecks++; });
    if (playerId) aiPct += pct(rows.find(r => r.id === playerId), rows.length) / n;
  }
  const total = score.reduce((a, b) => a + b, 0);
  return {entrantIds: ids, probabilities: score.map(v => v / total), samples: n, completed: n - censored, censored, wrecks, aiPct, preparationMs: performance.now() - t};
}

// Your form: your place in each recent race as a share of the field beaten (1 = won, 0 = last or wrecked), the
// races of this Series in full and up to formSeries earlier Series approximated from their wins and podiums.
export function playerForm(state, x) {
  let n = 0, sum = 0;
  for (const r of x?.raceResults ?? []) {
    const rows = (r.rows ?? []).filter(q => q.started !== false && q.status !== 'DNS'), me = rows.find(q => q.id === x.playerId);
    if (!me || rows.length < 2) continue;
    n++; sum += pct(me, rows.length);
  }
  const past = (state?.m6?.summaries ?? []).filter(v => v.starts > 0 && !v.withdrawal).slice(-Math.round(ODDS_TUNE.formSeries)), w = ODDS_TUNE.summaryWeight;
  for (const v of past) {
    const wins = v.raceWins, pods = Math.max(0, v.podiums - wins), rest = Math.max(0, v.starts - v.podiums - v.dnf);
    n += v.starts * w; sum += (wins + pods * 0.7 + rest * 0.35) * w;
  }
  return {races: n, mean: n ? sum / n : null};
}
// Shades your Turnout's win chance by your form against the AI in your seat: the log-odds move by
// formWeight x (your form - the AI's), shrunk while there are few races, capped at formCap.
export function applyForm(ids, probs, playerId, form, aiPct) {
  const i = ids.indexOf(playerId);
  if (i < 0 || !form || form.mean === null || !form.races) return {probabilities: probs, shift: 0};
  const shrink = form.races / (form.races + ODDS_TUNE.formShrink), cap = ODDS_TUNE.formCap;
  const shift = Math.max(-cap, Math.min(cap, ODDS_TUNE.formWeight * (form.mean - aiPct) * shrink));
  const p = Math.min(0.97, Math.max(0.01, probs[i])), q = 1 / (1 + Math.exp(-(Math.log(p / (1 - p)) + shift))), rest = 1 - probs[i];
  return {probabilities: probs.map((v, k) => k === i ? q : rest > 0 ? v * (1 - q) / rest : (1 - q) / (probs.length - 1)), shift};
}

// ---- Gambling Den spectator races ------------------------------------------------------------------------
export function denRaceOptions(event) { return careerRaceOptions(denRacePacket(event)).opts; }
export const denRaceSeed = event => subSeed(hash([ARCADE_ODDS_RULES, 'official', event.id]) >>> 0, 1);
export const denCap = () => ODDS_TUNE.spectatorCap;
// A fresh core for the event's official race, at the start line (the viewer builds the same one).
export function denCore(event) {
  return createRaceCore({...denRaceOptions(event), seed: denRaceSeed(event), spectator: true, maxTime: denCap()}, {});
}
const official = new Map();
// The official result: the event's race run once on its own seed. Memoised by event and tune.
export function denOfficialRows(event) {
  const key = event.fingerprint + ':' + denCap();
  if (!official.has(key)) {
    const core = denCore(event); core.start();
    while (RUNNING.includes(core.state)) core.stepOnce();
    official.set(key, arcadeRows(core));
    if (official.size > 8) official.delete(official.keys().next().value);
  }
  return structuredClone(official.get(key));
}
// The race as the betting rail and the in-race price read it (parlor.js liveOdds): q is the distance run,
// a lap is the track's cell count, so the gap scale is a tenth of a lap.
export function arcadeLiveView(core) {
  const done = new Map(core.finishOrder.map((r, i) => [r.id, i + 1])), total = core.totalLaps * core.LAP;
  return {tick: core.step, status: core.state === 'results' ? 'Ended' : 'Running',
    entrants: core.racers.map(r => ({id: r.id, q: r.finished ? total : Math.max(0, Math.min(total, r.s)), status: r.finished ? 'Finished' : r.wrecked ? 'DNF' : 'Racing', place: done.get(r.id) ?? null, completedLaps: Math.max(0, Math.min(core.totalLaps, Math.floor(Math.max(0, r.s) / core.LAP))), finishTime: r.finished ? r.finishTime : null})),
    track: {cells: core.LAP, closed: true}, laps: core.totalLaps, config: {laps: core.totalLaps}};
}
// The official race at a given step (an in-race bet is checked against it).
export function denViewAt(event, tick) {
  const core = denCore(event); core.start();
  while (core.step < tick && RUNNING.includes(core.state)) core.stepOnce();
  return core.step === tick ? arcadeLiveView(core) : null;
}
