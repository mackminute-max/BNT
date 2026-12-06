import {tuneGroup} from '../../config/tuning.js';
// Renown ledger (Mack 2026-12-03, Faction & Renown handoff v1.0). Pure functions on one
// career-level `renown` object; nothing here touches Gold, Legacy/Mastery or the sim.
//
// Three different things are tracked and must never be mixed up:
//  - wallet:   spendable Reputation = base + bonus earned - spent. Spending never lowers anything else.
//  - overall:  Overall Renown = base + bonus + goal. Never lowered.
//  - factions: per faction {total, race}. total = placement base at the host faction + direct Goal
//              Renown at the issuing faction. race = placement base only (it opens the Championship).
// Every award is applied once: awards carry a monotonic sequence per kind and are refused when the
// sequence is not above the highest one already settled, so a reload or replay cannot pay twice.
export const RENOWN_RULES = 'bnt-renown-v1';
export const BASE_AWARD = Object.freeze(tuneGroup('economy', 'renown', 'Reputation from Series results', [20, 10, 5], [['0', 'Series race win: Reputation', 0, 100, 1], ['1', 'Series race 2nd: Reputation', 0, 100, 1], ['2', 'Series race 3rd: Reputation', 0, 100, 1]]));      // 1st, 2nd, 3rd; everyone else gets 1
export const REGION_UNLOCK = 100;                            // race-earned national Renown that opens a Championship
export const INVITATIONAL_UNLOCK = 50;                       // total faction Renown for an ordinary faction Invitational
export const NATIONAL_IDS = Object.freeze(['house-N1', 'house-N2', 'house-N3', 'house-N4', 'house-N5', 'house-N6', 'house-N7', 'house-N8']);
export const NEUTRAL_IDS = Object.freeze(['authority', 'ring']);
export const FACTION_IDS = Object.freeze([...NEUTRAL_IDS, ...NATIONAL_IDS]);
export const STANDINGS = Object.freeze([[0, 'Unknown'], [25, 'Known'], [75, 'Respected'], [150, 'Honoured'], [300, 'Legend']]);
export const standing = n => STANDINGS.filter(([at]) => n >= at).at(-1)[1];
const KINDS = ['series', 'bonus', 'goal'];
const LOG_LIMIT = 40;
const int = v => Number.isSafeInteger(v) && v >= 0;

export const initialRenown = () => ({
  version: 1, rules: RENOWN_RULES,
  base: 0, bonus: 0, goal: 0, spent: 0,
  factions: Object.fromEntries(FACTION_IDS.map(id => [id, {total: 0, race: 0}])),
  through: {series: 0, bonus: 0, goal: 0},
  log: [],
});

// ---- derived values ----------------------------------------------------------------
export const wallet = r => r.base + r.bonus - r.spent;
export const overall = r => r.base + r.bonus + r.goal;
export const factionTotal = (r, id) => r.factions[id].total;
export const raceEarned = (r, id) => r.factions[id].race;
export const regionUnlocked = (r, id) => raceEarned(r, id) >= REGION_UNLOCK;
export const invitationalUnlocked = (r, id) => factionTotal(r, id) >= INVITATIONAL_UNLOCK;
export const placementBase = place => BASE_AWARD[place - 1] ?? 1;

function fresh(r, kind, seq) {
  if (!Number.isSafeInteger(seq) || seq < 1) throw Error('Invalid Renown settlement sequence');
  if (seq <= r.through[kind]) return false;       // already settled: do nothing, never pay twice
  return true;
}
function note(r, kind, seq, text) { r.through[kind] = seq; r.log.push({kind, seq, text}); if (r.log.length > LOG_LIMIT) r.log.shift(); }
const host = id => { if (!NATIONAL_IDS.includes(id)) throw Error('A Series award goes to a national faction'); return id; };
const known = id => { if (!FACTION_IDS.includes(id)) throw Error('Unknown faction'); return id; };

// ---- awards (each returns the amounts actually paid, or null when already settled) ---------
// A completed, classified Series pays the placement base to the wallet, Overall Renown and the host
// national faction (total and race-earned). Withdrawn or incomplete Series pay nothing.
export function settleSeries(r, {seq, host: faction, place, complete}) {
  if (!fresh(r, 'series', seq)) return null;
  host(faction);
  if (!complete) { note(r, 'series', seq, 'No award: Series not completed'); return {base: 0}; }
  if (!Number.isSafeInteger(place) || place < 1) throw Error('Invalid Series placement');
  const b = placementBase(place);
  r.base += b; r.factions[faction].total += b; r.factions[faction].race += b;
  note(r, 'series', seq, `Series place ${place}: +${b} Reputation and Renown`);
  return {base: b};
}
// Bonus Reputation (completion cards, Nemesis, events, Goal bonuses): wallet and Overall only.
// A negative amount spends from the wallet, capped at the balance; it never lowers Renown.
export function settleBonus(r, {seq, amount, text = 'Bonus Reputation'}) {
  if (!fresh(r, 'bonus', seq)) return null;
  if (!Number.isSafeInteger(amount)) throw Error('Invalid bonus amount');
  let paid = amount;
  if (amount >= 0) r.bonus += amount;
  else { paid = -Math.min(-amount, wallet(r)); r.spent += -paid; }
  note(r, 'bonus', seq, `${text}: ${paid >= 0 ? '+' : ''}${paid}`);
  return {bonus: paid};
}
// Direct Goal Renown: the issuing faction and Overall only. The Goal's bonus Reputation (wallet and
// Overall) is paid in the same settlement. Neither touches the race-earned total.
export function settleGoal(r, {seq, faction, renown, bonus = 0, text = 'Goal complete'}) {
  if (!fresh(r, 'goal', seq)) return null;
  known(faction);
  if (!int(renown) || !int(bonus)) throw Error('Invalid Goal reward');
  r.goal += renown; r.bonus += bonus; r.factions[faction].total += renown;
  note(r, 'goal', seq, `${text}: +${renown} Renown, +${bonus} Reputation`);
  return {renown, bonus};
}
// Spending Reputation changes only the wallet.
export function spend(r, amount) {
  if (!int(amount) || amount < 1) throw Error('Invalid Reputation cost');
  if (amount > wallet(r)) throw Error('Not enough Reputation');
  r.spent += amount;
}
export const canSpend = (r, amount) => int(amount) && amount >= 1 && amount <= wallet(r);

// ---- validation (used by the career save validator) ---------------------------------------
export function validateRenown(r) {
  const keys = o => Object.keys(o).sort().join();
  if (!r || keys(r) !== keys(initialRenown()) || r.version !== 1 || r.rules !== RENOWN_RULES) throw Error('Unsupported Renown state');
  for (const k of ['base', 'bonus', 'goal', 'spent']) if (!int(r[k])) throw Error('Invalid Renown ' + k);
  if (r.spent > r.base + r.bonus) throw Error('Reputation spent exceeds earned');
  if (keys(r.factions) !== [...FACTION_IDS].sort().join()) throw Error('Invalid Renown factions');
  let total = 0, race = 0;
  for (const id of FACTION_IDS) {
    const f = r.factions[id];
    if (keys(f) !== 'race,total' || !int(f.total) || !int(f.race) || f.race > f.total) throw Error('Invalid faction Renown ' + id);
    if (NEUTRAL_IDS.includes(id) && f.race !== 0) throw Error('Neutral factions have no race-earned Renown');
    total += f.total; race += f.race;
  }
  if (race !== r.base) throw Error('Race-earned Renown must equal base awards');
  if (total !== r.base + r.goal) throw Error('Faction totals must equal base plus Goal Renown');
  if (keys(r.through) !== 'bonus,goal,series' || KINDS.some(k => !int(r.through[k]))) throw Error('Invalid Renown settlement markers');
  if (!Array.isArray(r.log) || r.log.length > LOG_LIMIT || r.log.some(e => keys(e) !== 'kind,seq,text' || !KINDS.includes(e.kind) || !int(e.seq) || typeof e.text !== 'string')) throw Error('Invalid Renown log');
  return r;
}
