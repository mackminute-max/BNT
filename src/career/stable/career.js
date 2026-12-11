// Stable section of the career (Step 2 phase 1, 2026-12-04): the Cycle clock and the Long/Short Term Goals.
// s.m6.stable = {version, cycle, ambitions, tracks, journal}
//  - journal: the last JOURNAL_LIMIT Gold movements {c: cycle, t: command type, d: delta, b: balance after, n: Series number}
//    for Headquarters > Treasury. Older movements are not kept (the bible allows no expanded retention).
//  - Cycles (Game Flow Bible v1.0 section 7): every Series race that is completed advances one Cycle. With no
//    active Series the player may advance one Cycle by hand from Headquarters > Day to Day > Events.
//    A manual Cycle pays one Cycle of salaries, then gives one round of rest: drivers and
//    beasts shed fatigue and injuries ease one step. Facility care comes only when a Series closes (Facilities v2).
//    Contract terms still count Series (unchanged), and the Series close keeps its own wage settlement.
//  - Ambitions: see ambitions.js. Race and Series events are fed at the Series close (like Renown Goals);
//    stable events (training, recruiting, upgrades, facility work, recovery) after each command.
import {initialAmbitions, validateAmbitions, acceptAmbition, dropAmbition, ambitionEvent} from './ambitions.js';
import {RECOVERY} from '../cycles/policy.js';
import {earnMastery} from '../mastery/career.js';
import {trackType} from '../m6/factions.js';
import {masteryWageCut} from '../renown/effects.js';

export const STABLE_VERSION = 1;
export const TRACK_LIMIT = 400;
export const JOURNAL_LIMIT = 200;
export const initialStable = () => ({version: STABLE_VERSION, cycle: 0, ambitions: initialAmbitions(), tracks: [], journal: []});
// Older Step 1 careers have no section; it is created on first use (no migration of anything else).
export const stableOf = s => (s.m6.stable ??= initialStable());
export function validateStable(s) {
  const t = s.m6.stable;
  if (t === undefined) return;
  const keys = Object.keys(t).sort().join();
  if (keys !== 'ambitions,cycle,journal,tracks,version' || t.version !== STABLE_VERSION || !Number.isSafeInteger(t.cycle) || t.cycle < 0) throw Error('Unsupported Stable section');
  if (!Array.isArray(t.tracks) || t.tracks.length > TRACK_LIMIT || t.tracks.some(x => typeof x !== 'string' || x.length > 120)) throw Error('Invalid track history');
  if (!Array.isArray(t.journal) || t.journal.length > JOURNAL_LIMIT || t.journal.some(e => Object.keys(e).sort().join() !== 'b,c,d,n,t' || !Number.isFinite(e.d) || typeof e.t !== 'string' || e.t.length > 40)) throw Error('Invalid Gold journal');
  validateAmbitions(t.ambitions);
}
const inSeries = s => !!s.championshipFoundation.activeId;
export const currentCycle = s => s.m6.stable?.cycle ?? 0;

function settle(s, done, notes) {
  for (const c of done) {
    s.career.treasury += c.gold;
    earnMastery(s, c.mp);
    notes?.push(`Goal achieved: ${c.name} (+${c.gold} Gold${c.mp > 0 ? `, +${c.mp} Mastery Point${c.mp === 1 ? '' : 's'}` : ''})`);
  }
  return done;
}
const event = (s, e, notes) => settle(s, ambitionEvent(stableOf(s).ambitions, e), notes);

// ---- after each closed Series (called from compact, next to renownAfterSeries) ----------------------------
export function seriesRaces(x) {
  const sched = x.offer.value.schedule ?? [];
  return (x.raceResults ?? []).flatMap((r, i) => {
    const row = r.rows?.find(w => w.id === x.playerId), ev = x.m6?.competition?.events?.[i] ?? {};
    if (!row?.started) return [];
    const kind = ev.geometryKind ?? sched[i]?.course?.kind ?? 'Oval';
    const venue = ev.venueName ?? sched[i]?.course?.name ?? ev.geometryId ?? 'course';
    return [{kind, type: trackType(ev.geometryId, kind), finished: row.status === 'Finished', place: row.place ?? null, track: `${x.m6?.nationId ?? ''}:${venue}`.slice(0, 120)}];
  });
}
export function stableAfterSeries(s, x, summary, {nemesis = 0} = {}) {
  const st = stableOf(s), notes = [], races = seriesRaces(x);
  for (const r of races) {
    const firstTrack = !!r.track && !st.tracks.includes(r.track);
    if (r.track && firstTrack) { st.tracks.push(r.track); if (st.tracks.length > TRACK_LIMIT) st.tracks.shift(); }
    event(s, {kind: 'race', place: r.place, finished: r.finished, type: `${r.type ?? ''} ${r.kind ?? ''}`, firstTrack}, notes);
  }
  if (summary.starts > 0) {
    const driverId = x.entrants.find(e => e.player)?.assetIds?.driver ?? null;
    event(s, {kind: 'series', won: !!summary.won, nationId: summary.nationId, driverId}, notes);
  }
  if (nemesis > 0) event(s, {kind: 'rival'}, notes);
  return notes;
}

// ---- after every command (called from transactM6 before compact) ----------------------------------------
const injured = a => a && a.injury && a.injury !== 'Healthy';
export function stableAfterCommand(before, s, t) {
  const st = stableOf(s), was = before.championshipFoundation.instances ?? {};
  // One Cycle per newly completed Series race.
  for (const [id, x] of Object.entries(s.championshipFoundation.instances ?? {})) {
    const added = (x.raceResults?.length ?? 0) - (was[id]?.raceResults?.length ?? 0);
    if (added > 0) st.cycle += added;
  }
  const r0 = before.management.registries, r1 = s.management.registries;
  for (const kind of ['personnel', 'beasts']) {
    for (const [id, a] of Object.entries(r1[kind])) {
      if (!r0[kind][id] && a.economics?.sourceOfferId) event(s, {kind: 'recruit'});
      else if (injured(r0[kind][id]) && !injured(a)) event(s, {kind: 'recovered'});
    }
  }
  if (['m6.buildFacility', 'm6.buildImprovement'].includes(t.type)) event(s, {kind: 'facility'});
  if (['engineering.apply', 'equipment.install'].includes(t.type)) event(s, {kind: 'upgrade'});
  if (t.type === 'm6.train') {
    const d = r1.personnel[t.payload.assetId];
    event(s, {kind: 'training', driverId: d ? d.id : null, recruited: !!d?.economics?.sourceOfferId});
  }
}

// After the Series close too (called after compact): one journal line for the whole command.
export function stableJournal(before, s, t) {
  const st = stableOf(s), delta = s.career.treasury - before.career.treasury;
  if (delta === 0) return;
  st.journal.push({c: st.cycle, t: String(t.type).slice(0, 40), d: delta, b: s.career.treasury, n: s.m6.instanceSequence});
  if (st.journal.length > JOURNAL_LIMIT) st.journal.splice(0, st.journal.length - JOURNAL_LIMIT);
}

// ---- commands -------------------------------------------------------------------------------------------
export function ambitionAccept(s, {goalId}) { return acceptAmbition(stableOf(s).ambitions, goalId, {inSeries: inSeries(s)}); }
export function ambitionDrop(s, {goalId}) { return dropAmbition(stableOf(s).ambitions, goalId, {inSeries: inSeries(s)}); }

export const cycleSalaries = s => Object.values(s.management.registries.contracts ?? {}).filter(c => c.lifecycle === 'active').reduce((n, c) => n + Number(c.wage || 0), 0);
// What one Cycle's salaries cost after the Professional Organization (Mastery) cut.
export const cycleWages = s => Math.ceil(cycleSalaries(s) * (1 - masteryWageCut(s)));
export function advanceCycleCheck(s) {
  if (inSeries(s)) return {ok: false, reason: 'A Series is under way. Each race you complete advances one Cycle; manual advance returns when the Series is over.'};
  const wages = cycleWages(s);
  if (wages > s.career.treasury) return {ok: false, wages, reason: `Salaries for one Cycle are ${wages} Gold; you have ${s.career.treasury}.`};
  return {ok: true, wages, reason: ''};
}
export function advanceCycle(s) {
  const c = advanceCycleCheck(s);
  if (!c.ok) throw Error(c.reason);
  const st = stableOf(s), r = s.management.registries;
  s.career.treasury -= c.wages;
  for (const k of ['personnel', 'beasts', 'specialists']) for (const p of Object.values(r[k])) {
    if (k === 'personnel') { p.fatigue = Math.max(0, p.fatigue - RECOVERY.driverFatigue); if (Number.isFinite(p.strain)) p.strain = Math.max(0, p.strain - RECOVERY.driverStrain); }
    if (k === 'beasts') p.fatigue = Math.max(0, p.fatigue - RECOVERY.beastFatigue);
    if (p.injury === 'Minor') p.injury = 'Healthy'; else if (p.injury === 'Major') p.injury = 'Minor';
  }
  st.cycle += 1;
  return {cycle: st.cycle, wages: c.wages};
}
