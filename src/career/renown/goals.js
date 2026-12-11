// Faction Goals (handoff 04). Pure engine over the generated catalog.
//  - Three offers per faction, refreshed once per completed Series (deterministic, no travel rerolls).
//  - At most three Goals active; several may come from one faction (owner amendment). Accept and drop only between Series; dropping is free.
//  - National Goals progress only in their own region (counters are kept while away); neutral Goals anywhere.
//  - Only events after acceptance count. Each event is applied once (monotonic event sequence).
//  - A completed Goal returns its reward bundle once; the caller settles it with the ledger.
import {GOAL_CATALOG, GOAL_PROFILES} from './goals.generated.js';
import {factionTotal, NEUTRAL_IDS} from './ledger.js';
import {QUEST_TEMPLATES} from './quests.js';
import {raceMetrics, holds} from './telemetry.js';

// The generated catalog plus the hand-written quest templates (quests.js: telemetry conditions, events).
const CATALOG = [...GOAL_CATALOG, ...QUEST_TEMPLATES];
export const GOALS = Object.freeze(Object.fromEntries(CATALOG.map(g => [g.id, g])));
export const OFFERS_PER_FACTION = 3;
export const ACTIVE_LIMIT = 3;
export const TIERS = Object.freeze({B: {need: 0, renown: 5, bonus: 4, gold: 50}, S: {need: 0, renown: 10, bonus: 8, gold: 100}, A: {need: 50, renown: 15, bonus: 12, gold: 180}, E: {need: 100, renown: 25, bonus: 20, gold: 300}});
export const enabled = g => !g.conditional && g.spec;                 // conditional Goals stay off until their hooks are verified
export const initialGoals = () => ({version: 1, offerCycle: -1, offers: {}, active: [], done: 0, doneIds: []});
const regionOf = faction => faction.startsWith('house-') ? faction.slice(6) : null;
const int = v => Number.isSafeInteger(v) && v >= 0;

// Small deterministic hash so the module stays pure and portable.
function unit(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return (((h ^ (h >>> 16)) >>> 0) + 1) / 4294967297; }
function weight(g) {
  const pref = GOAL_PROFILES[g.faction] ?? '', s = g.spec;
  let w = 1;
  if (s.format && (pref.includes(s.format === 'Pure' ? 'Honors' : 'Combat') || pref.includes('All formats'))) w *= 2;
  if (s.type && new RegExp('\\b' + s.type + '\\b').test(pref)) w *= 2;
  if (g.tags.split(';').map(x => x.trim()).includes('P')) w *= 2;
  return Math.min(4, w);
}
// Offers for one faction: weighted sampling without replacement (Efraimidis-Spirakis), stable for a given
// career, cycle and faction. Tier gates use the issuing faction's total Renown.
export function offersFor(careerId, cycle, renown, faction, busy = []) {
  const total = factionTotal(renown, faction);
  const pool = CATALOG.filter(g => g.faction === faction && enabled(g) && g.offer !== 'event' && total >= TIERS[g.tier].need && !busy.includes(g.id));
  return pool.map(g => [-Math.log(unit(`${careerId}|${cycle}|${faction}|${g.id}`)) / weight(g), g.id]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).slice(0, OFFERS_PER_FACTION).map(x => x[1]);
}
// Refresh every faction once per completed Series; the same cycle never rerolls.
export function refreshOffers(g, careerId, cycle, renown, factions) {
  if (g.offerCycle === cycle) return false;
  const busy = g.active.map(a => a.id);
  g.offers = Object.fromEntries(factions.map(f => [f, offersFor(careerId, cycle, renown, f, busy)]));
  g.offerCycle = cycle;
  return true;
}

export function acceptCheck(g, id, ctx) {
  const d = GOALS[id];
  if (!d || !enabled(d)) return {ok: false, reason: 'This Goal is not available.'};
  if (ctx.inChampionship) return {ok: false, reason: 'Accept Goals between Series.'};
  if (!(g.offers[d.faction] ?? []).includes(id)) return {ok: false, reason: 'This Goal is not on offer.'};
  if (g.active.length >= ACTIVE_LIMIT) return {ok: false, reason: 'You already have three active Goals.'};
  // Owner amendment (HQ completion spec 1.0): several active Goals may come from the same faction.
  if (g.active.some(a => a.id === id)) return {ok: false, reason: 'This Goal is already active.'};
  const reg = regionOf(d.faction);
  if (reg && ctx.region !== reg) return {ok: false, reason: 'Accept this Goal in its own region.'};
  if (factionTotal(ctx.renown, d.faction) < TIERS[d.tier].need) return {ok: false, reason: `Needs ${TIERS[d.tier].need} Renown with this faction.`};
  return {ok: true, reason: ''};
}
export function accept(g, id, ctx) {
  const c = acceptCheck(g, id, ctx);
  if (!c.ok) throw Error(c.reason);
  const d = GOALS[id], s = d.spec;
  push(g, d, ctx);
  g.offers[d.faction] = (g.offers[d.faction] ?? []).filter(x => x !== id);
}
function push(g, d, ctx) {
  g.active.push({id: d.id, faction: d.faction, cycle: ctx.cycle, region: ctx.region ?? null, goldFactor: ctx.goldFactor ?? 1,
    count: 0, honors: 0, combat: 0, types: [], series: [], last: {race: 0, series: 0},
    ...(d.bind ? {target: ctx.target} : {}), ...(d.within ? {left: d.within} : {})});
}
// Player-facing objective text, with a bound rival's team named.
export const goalText = (id, a) => (GOALS[id]?.text ?? '').replace('{rival}', a?.target ?? 'a rival');

// The `quest` effect of an event card (M4a): the player took a faction's challenge on the card.
// It starts at once if a Goal slot is free; otherwise a board Goal joins that faction's offers (replacing
// the last one) and a bound or event-only Goal lapses. Returns {started, offered, reason}.
export function grantGoal(g, id, ctx) {
  const d = GOALS[id];
  if (!d || !enabled(d)) throw Error('Unknown quest Goal ' + id);
  if (d.bind === 'rival' && typeof ctx.target !== 'string') return {started: false, offered: false, reason: 'no rival to bind'};
  if (g.active.some(a => a.id === id)) return {started: false, offered: false, reason: 'already active'};
  if (g.active.length < ACTIVE_LIMIT) { push(g, d, ctx); g.offers[d.faction] = (g.offers[d.faction] ?? []).filter(x => x !== id); return {started: true, offered: false, reason: ''}; }
  if (d.offer === 'event') return {started: false, offered: false, reason: 'no free Goal slot'};
  const list = (g.offers[d.faction] ?? []).filter(x => x !== id);
  g.offers[d.faction] = [...list.slice(0, OFFERS_PER_FACTION - 1), id];
  return {started: false, offered: true, reason: 'no free Goal slot'};
}
// After every closed Series (complete or not): Goals with a deadline count down; lapsed ones leave quietly.
export function lapseGoals(g) {
  const out = [];
  for (const a of [...g.active]) if (a.left !== undefined && --a.left <= 0) { g.active.splice(g.active.indexOf(a), 1); out.push({id: a.id, name: GOALS[a.id].name}); }
  return out;
}
export function drop(g, id, ctx = {}) {
  if (ctx.inChampionship) throw Error('Drop Goals between Series.');
  const i = g.active.findIndex(a => a.id === id);
  if (i < 0) throw Error('That Goal is not active.');
  g.active.splice(i, 1);                    // free: no penalty, and it does not return to the offers until the next refresh
}
export const suspended = (a, region) => { const r = regionOf(a.faction); return !!r && r !== region; };

const matchRace = (s, e) => (!s.format || s.format === e.format) && (!s.type || s.type === e.type);
const raceHit = (s, e) => s.result === 'win' ? e.place === 1 && !e.dnf : s.result === 'podium' ? e.place <= 3 && !e.dnf : !e.dnf;
function needed(s) { return s.kind === 'mixed' ? 6 : s.n; }
export function progressOf(a) {
  const s = GOALS[a.id].spec;
  return s.kind === 'mixed' ? {have: Math.min(3, a.honors) + Math.min(3, a.combat), need: 6}
    : s.kind === 'distinctTypes' ? {have: a.types.length, need: s.n} : {have: a.count, need: s.n};
}
function done(a) {
  const s = GOALS[a.id].spec;
  if (s.kind === 'mixed') return a.honors >= 3 && a.combat >= 3;
  if (s.kind === 'distinctTypes') return a.types.length >= s.n;
  if (s.kind === 'race') return a.count >= s.n && (!s.series || a.series.length >= s.series);
  return a.count >= s.n;
}
// Apply one finished race or one settled Series to every active Goal. event = {kind:'race'|'series', seq, region, ...}.
export function progress(g, e) {
  const out = [];
  for (const a of [...g.active]) {
    if (suspended(a, e.region) || e.seq <= a.last[e.kind] || a.cycle > (e.cycle ?? Infinity)) continue;
    a.last[e.kind] = e.seq;
    const s = GOALS[a.id].spec;
    if (e.kind === 'race' && ['race', 'mixed', 'distinctTypes'].includes(s.kind)) {
      if (s.kind === 'race' && matchRace(s, e) && raceHit(s, e) && holds(s.when, raceMetrics(e.tm, a.target))) { a.count++; if (!a.series.includes(e.seriesId)) a.series.push(e.seriesId); }
      else if (s.kind === 'mixed' && e.place === 1 && !e.dnf) { if (e.format === 'Pure') a.honors++; if (e.format === 'Combat') a.combat++; }
      else if (s.kind === 'distinctTypes' && e.place === 1 && !e.dnf && e.type && !a.types.includes(e.type)) a.types.push(e.type);
    } else if (e.kind === 'series' && s.kind === 'series' && e.completed) {
      const ok = s.result === 'win' ? e.place === 1 : true;
      const clean = !s.clean || (e.dnf === 0 && !e.lost);
      const noDnf = !s.noDnf || (e.dnf === 0 && e.allRaces);
      if (ok && clean && noDnf && holds(s.when, e.sm) && (!s.distinct || !a.series.includes(e.seriesId))) { a.count++; a.series.push(e.seriesId); }
    }
    if (done(a)) out.push(complete(g, a));
  }
  return out;
}
function complete(g, a) {
  const d = GOALS[a.id], t = TIERS[d.tier];
  g.active.splice(g.active.indexOf(a), 1);
  g.done += 1; g.doneIds.push(a.id); if (g.doneIds.length > 50) g.doneIds.shift();
  return {id: a.id, faction: d.faction, name: d.name, seq: g.done, renown: t.renown, bonus: t.bonus, gold: Math.round(t.gold * a.goldFactor)};
}
export function validateGoals(g) {
  const keys = o => Object.keys(o).sort().join();
  if (!g || keys(g) !== 'active,done,doneIds,offerCycle,offers,version' || g.version !== 1 || !int(g.done) || !Number.isSafeInteger(g.offerCycle)) throw Error('Unsupported Goal state');
  if (g.active.length > ACTIVE_LIMIT || new Set(g.active.map(a => a.id)).size !== g.active.length) throw Error('Too many active Goals');
  for (const a of g.active) { if (!GOALS[a.id] || !enabled(GOALS[a.id]) || GOALS[a.id].faction !== a.faction || !int(a.count) || (a.target !== undefined && typeof a.target !== 'string') || (a.left !== undefined && !(Number.isInteger(a.left) && a.left >= 1))) throw Error('Invalid active Goal'); }
  for (const [f, ids] of Object.entries(g.offers)) if (ids.length > OFFERS_PER_FACTION || ids.some(id => !GOALS[id] || GOALS[id].faction !== f)) throw Error('Invalid Goal offers');
  return g;
}
export const isNeutral = f => NEUTRAL_IDS.includes(f);
