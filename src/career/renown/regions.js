// Region access and recurring competition clocks (Faction & Renown handoff v1.0, spec "Region progression").
// Pure functions on a career-level `regions` object. A "cycle" is one completed career Series; travel,
// menu actions and withdrawals never count.
//   access      : which regions you may travel to (start region, then six more after a home Championship
//                 win, then Sundaran after all seven ordinary Championships are won)
//   eligibility : 100 race-earned national Renown (see ledger.js), free of Reputation cost
//   availability: until the first victory a Championship is always on offer; after it, one every 5 cycles.
//                 An ordinary faction Invitational (50 total faction Renown) recurs 3 cycles after you ran it.
import {regionUnlocked, invitationalUnlocked} from './ledger.js';
export const ORDINARY = Object.freeze(['N1', 'N2', 'N3', 'N4', 'N6', 'N7', 'N8']);
export const SUNDARAN = 'N5';
export const REGION_IDS = Object.freeze([...ORDINARY, SUNDARAN]);
export const CHAMPIONSHIP_COOLDOWN = 5;
export const INVITATIONAL_COOLDOWN = 3;
export const factionOf = region => 'house-' + region;
const int = v => Number.isSafeInteger(v) && v >= 0;

// start must be ordinary: a Sundaran-origin team picks an ordinary starting region.
export function initialRegions(start) {
  if (!ORDINARY.includes(start)) throw Error('Choose an ordinary starting region');
  return {
    version: 1, start, cycle: 0,
    victories: Object.fromEntries(REGION_IDS.map(id => [id, 0])),
    championshipNext: Object.fromEntries(REGION_IDS.map(id => [id, 0])),   // earliest cycle the next entry is offered
    invitationalNext: Object.fromEntries(REGION_IDS.map(id => [id, 0])),
  };
}
export const homeWon = g => g.victories[g.start] > 0;
export const ordinaryWon = g => ORDINARY.every(id => g.victories[id] > 0);
export function accessible(g, region) {
  if (!REGION_IDS.includes(region)) return false;
  if (region === g.start) return true;
  if (region === SUNDARAN) return ordinaryWon(g);
  return homeWon(g);
}
export const accessibleRegions = g => REGION_IDS.filter(id => accessible(g, id));
export const championshipOffered = (g, region) => g.victories[region] === 0 || g.cycle >= g.championshipNext[region];
export const invitationalOffered = (g, region) => g.cycle >= g.invitationalNext[region];
// Why a Championship can or cannot be entered now (for the interface and the commands).
export function championshipStatus(g, renown, region) {
  if (!accessible(g, region)) return {ok: false, reason: 'This region is not open to you yet.'};
  if (!regionUnlocked(renown, factionOf(region))) return {ok: false, reason: 'Needs 100 race-earned Renown in this region.'};
  if (!championshipOffered(g, region)) return {ok: false, reason: `The next Championship here is offered after cycle ${g.championshipNext[region]}.`};
  return {ok: true, reason: ''};
}
export function invitationalStatus(g, renown, region) {
  if (!accessible(g, region)) return {ok: false, reason: 'This region is not open to you yet.'};
  if (!invitationalUnlocked(renown, factionOf(region))) return {ok: false, reason: 'Needs 50 Renown with this faction.'};
  if (!invitationalOffered(g, region)) return {ok: false, reason: `The next Invitational here is offered after cycle ${g.invitationalNext[region]}.`};
  return {ok: true, reason: ''};
}
// Each completed Series advances the clock by one.
export const completeSeries = g => { g.cycle += 1; return g.cycle; };
// A Championship finished (won or not). A win is permanent; either way the next entry is five cycles on.
export function completeChampionship(g, region, won) {
  if (!REGION_IDS.includes(region)) throw Error('Unknown region');
  if (won) g.victories[region] += 1;
  if (g.victories[region] > 0) g.championshipNext[region] = g.cycle + CHAMPIONSHIP_COOLDOWN;
}
export function completeInvitational(g, region) {
  if (!REGION_IDS.includes(region)) throw Error('Unknown region');
  g.invitationalNext[region] = g.cycle + INVITATIONAL_COOLDOWN;
}
export function validateRegions(g) {
  const keys = o => Object.keys(o).sort().join(), ids = [...REGION_IDS].sort().join();
  if (!g || keys(g) !== 'championshipNext,cycle,invitationalNext,start,version,victories' || g.version !== 1 || !ORDINARY.includes(g.start) || !int(g.cycle)) throw Error('Unsupported region state');
  for (const m of [g.victories, g.championshipNext, g.invitationalNext]) { if (keys(m) !== ids) throw Error('Invalid region map'); if (Object.values(m).some(v => !int(v))) throw Error('Invalid region value'); }
  for (const id of REGION_IDS) if (g.victories[id] > 0 && !accessible(g, id)) throw Error('Victory in a region that is not open');
  return g;
}
