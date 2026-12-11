import {tuneGroup} from '../../config/tuning.js';
// Renown in the career (Step 1 wiring, Mack 2026-12-03). One save section, s.m6.renown, holds the ledger, the
// region clocks, owned faction upgrades and Goals. This file is the only place the career talks to them:
//  - renownAfterSeries: called once per closed Series from compact(), before the board is renewed.
//  - bonusReputation:   every other Reputation source (events, completion card, Nemesis).
//  - commands:          m6.renownBuy, m6.goalAccept, m6.goalDrop.
// championshipFoundation.facts.reputation is kept equal to Overall Renown so older readers (market grade,
// qualification checks, summaries) keep working; nothing may write it directly any more.
import {initialRenown, placementBase, settleSeries, settleBonus, settleGoal, overall, wallet as ledgerWallet, validateRenown, NEUTRAL_IDS, FACTION_IDS} from './ledger.js';
import {initialRegions, validateRegions, completeSeries, completeChampionship, completeInvitational, championshipStatus, invitationalStatus, accessible, accessibleRegions, ORDINARY} from './regions.js';
import {initialUpgrades, validateUpgrades, buy, UPGRADES} from './upgrades.js';
import {applyService} from './effects.js';
import {initialGoals, validateGoals, refreshOffers, accept, drop, progress, grantGoal, lapseGoals, GOALS} from './goals.js';
import {seriesMetrics} from './telemetry.js';
import {initialLevel, validateLevel, requireLevel, opened, levelFor} from './levels.js';

export const RENOWN_STATE_VERSION = 1;
export const NEMESIS_CAP = 6;
export const COMPLETION_REPUTATION = Object.freeze(tuneGroup('economy', 'completion', 'Series completion Reputation', [10, 6, 4], [['0', 'Series champion', 0, 100, 1], ['1', 'Series 2nd', 0, 100, 1], ['2', 'Series 3rd', 0, 100, 1]]));   // 1st, 2nd, 3rd; everyone else 2
export const STANDALONE_BONUS = Object.freeze([3, 2, 1]);
export const GOLD_TIER_FACTOR = Object.freeze([1, 1.5, 2, 3, 4]);

const keys = o => Object.keys(o).sort().join();
export const renownOf = s => s.m6.renown;
const startRegion = s => ORDINARY.includes(s.m6.owner.startingNation) ? s.m6.owner.startingNation : ORDINARY[0];
const goalFactions = s => [...NEUTRAL_IDS, ...accessibleRegions(s.m6.renown.regions).map(id => 'house-' + id)];
const currentRegion = s => s.m6.world?.currentNation ?? s.m6.owner.startingNation;

export function initialRenownState(s) {
  const r = {version: RENOWN_STATE_VERSION, ledger: initialRenown(), regions: initialRegions(startRegion(s)), upgrades: initialUpgrades(), goals: initialGoals(), level: initialLevel()};
  s.m6.renown = r;
  refreshOffers(r.goals, s.career.id, 0, r.ledger, goalFactions(s));
  return r;
}
export function validateRenownState(s) {
  const r = s.m6.renown;
  if (!r || !['goals,ledger,regions,upgrades,version', 'goals,ledger,level,regions,upgrades,version'].includes(keys(r)) || r.version !== RENOWN_STATE_VERSION) throw Error('Unsupported Renown save section');
  validateLevel(r);
  validateRenown(r.ledger); validateRegions(r.regions); validateUpgrades(r.upgrades); validateGoals(r.goals);
  if (r.regions.start !== startRegion(s)) throw Error('Renown start region changed');
  if (s.championshipFoundation.facts.reputation !== overall(r.ledger)) throw Error('Reputation must equal Overall Renown');
  const w = s.m6.world;
  if (w) for (const id of Object.keys(w.nations)) if (w.nations[id].prestigeWon !== (r.regions.victories[id] > 0)) throw Error('Championship victory record mismatch');
}
const sync = s => { s.championshipFoundation.facts.reputation = overall(s.m6.renown.ledger); };

// ---- Championship and Invitational gates used by the world board -----------------------------
export const prestigeOpen = (s, nationId) => !!s.m6.renown && championshipStatus(s.m6.renown.regions, s.m6.renown.ledger, nationId).ok;
export function invitedNational(s, nationId) {
  const r = s.m6.renown;
  if (!r || nationId === 'N5' || !accessible(r.regions, nationId)) return [];
  return invitationalStatus(r.regions, r.ledger, nationId).ok ? ['house-' + nationId] : [];
}

// ---- bonus Reputation ------------------------------------------------------------------------
export function bonusReputation(s, amount, text) {
  const l = s.m6.renown.ledger, out = settleBonus(l, {seq: l.through.bonus + 1, amount: Math.trunc(amount), text});
  sync(s);
  return out.bonus;
}
export const completionReputation = place => COMPLETION_REPUTATION[place - 1] ?? 2;

// ---- after each closed Series ----------------------------------------------------------------
// races: the player's race facts {format, type, place, finished, dnf}. Returns the notes for the summary.
export function renownAfterSeries(s, x, summary, {races = [], nemesis = 0, lost = false, special = null, seriesFormat = true} = {}) {
  const r = s.m6.renown, l = r.ledger, g = r.regions, complete = summary.starts > 0 && !summary.withdrawal;
  if (summary.sequence <= l.through.series) return [];   // already settled: a replay changes nothing
  const before = l.base + l.bonus, host = 'house-' + summary.nationId, notes = [];
  if (seriesFormat) {
    settleSeries(l, {seq: summary.sequence, host, place: summary.placement, complete});
    // Mastery: Renowned Patron adds a quarter of the base Series award as bonus Reputation (rounded down).
    const patron = complete && (s.m6.mastery?.owned['renowned-patron'] ?? 0) > 0 ? Math.floor(placementBase(summary.placement) / 4) : 0;
    if (patron > 0) settleBonus(l, {seq: l.through.bonus + 1, amount: patron, text: 'Renowned Patron'});
  }
  else {
    l.through.series = Math.max(l.through.series, summary.sequence);
    if (complete && summary.placement <= 3) settleBonus(l, {seq: l.through.bonus + 1, amount: STANDALONE_BONUS[summary.placement - 1], text: 'Special event placing'});
  }
  if (nemesis > 0) settleBonus(l, {seq: l.through.bonus + 1, amount: Math.min(NEMESIS_CAP, nemesis), text: 'Beat your nemesis'});
  if (complete) {
    completeSeries(g);
    if (summary.type === 'prestige') completeChampionship(g, summary.nationId, summary.won);
    if (special?.kind === 'invitational') completeInvitational(g, summary.nationId);
  }
  // Goals: every race of the Series, then the Series itself. Events count once (monotonic sequences).
  const region = summary.nationId, done = [];
  races.forEach((e, i) => done.push(...progress(r.goals, {kind: 'race', seq: summary.sequence * 100 + i + 1, region, seriesId: x.id, format: e.format, type: e.type, place: e.place, dnf: !e.finished, tm: e.tm ?? null})));
  if (complete) done.push(...progress(r.goals, {kind: 'series', seq: summary.sequence, region, seriesId: x.id, completed: true, place: summary.placement, dnf: summary.dnf, lost, allRaces: summary.starts === races.length, sm: seriesMetrics(races, summary, lost)}));
  for (const c of done) {
    settleGoal(l, {seq: c.seq, faction: c.faction, renown: c.renown, bonus: c.bonus, text: c.name});
    s.career.treasury += c.gold;
    notes.push(`Goal complete: ${c.name} (+${c.renown} Renown, +${c.bonus} Reputation, +${c.gold} Gold)`);
  }
  // Goals with a deadline (event quests) count every closed Series, finished or not
  for (const c of lapseGoals(r.goals)) notes.push(`Goal lapsed: ${c.name} (no penalty)`);
  if (complete) refreshOffers(r.goals, s.career.id, g.cycle, l, goalFactions(s));
  summary.reputation = l.base + l.bonus - before;
  sync(s);
  return notes;
}

// ---- commands ---------------------------------------------------------------------------------
const between = s => { if (s.championshipFoundation.activeId) throw Error('Do this between Series'); };
export function renownBuy(s, {upgradeId}) {
  between(s);
  const r = s.m6.renown, u = UPGRADES[upgradeId];
  if (!u) throw Error('Unknown upgrade');
  const present = !u.faction.startsWith('house-') || u.faction === 'house-' + currentRegion(s);
  buy(r.ledger, r.upgrades, upgradeId, {present});
  applyService(s, upgradeId);   // regional services restore owned assets at once
  return {upgradeId, cost: u.rep, wallet: ledgerWallet(r.ledger)};
}
export function goalAccept(s, {goalId}) {
  between(s);
  requireLevel(s, 'renownGoals');
  const r = s.m6.renown, tier = s.m6.world?.nations[currentRegion(s)]?.tier ?? 1;
  accept(r.goals, goalId, {renown: r.ledger, region: currentRegion(s), cycle: r.regions.cycle, goldFactor: GOLD_TIER_FACTOR[Math.min(5, tier) - 1] ?? 1});
  return {goalId};
}
// The events engine's `quest` effect (M4a hook): ['quest', goalId] on a card choice. rival: the card's rival
// key (its face in s.m6.rivalry), bound by team name for Goals with bind: 'rival'. Returns the effect line.
export function questEffect(s, goalId, {rival = null} = {}) {
  const r = s.m6.renown;
  if (!r) return null;
  const d = GOALS[goalId];
  if (!d) throw Error('Unknown quest Goal ' + goalId);
  if (!opened(s, 'renownGoals')) return null;   // Renown Levels: no faction Goals before they open
  const tier = s.m6.world?.nations[currentRegion(s)]?.tier ?? 1, target = rival ? s.m6.rivalry?.faces?.[rival]?.team ?? null : null;
  const out = grantGoal(r.goals, goalId, {renown: r.ledger, region: currentRegion(s), cycle: r.regions.cycle, goldFactor: GOLD_TIER_FACTOR[Math.min(5, tier) - 1] ?? 1, target});
  return out.started ? `Goal taken: ${d.name}` : out.offered ? `${d.name} added to the Goal offers (no free slot)` : `${d.name} declined (${out.reason})`;
}
export function goalDrop(s, {goalId}) { between(s); drop(s.m6.renown.goals, goalId); return {goalId}; }
export const renownWallet = s => ledgerWallet(s.m6.renown.ledger);
export const spendReputation = (s, amount) => { const l = s.m6.renown.ledger; if (amount > ledgerWallet(l)) throw Error(`Needs ${amount} Reputation; you have ${ledgerWallet(l)}`); l.spent += amount; };
export {FACTION_IDS};

// Fixtures and the developer console: rebuild the Renown section from the compact Series summaries, as if every
// summary had been settled in order (no Goals, no bonuses). Also sets each entered nation's Championship flag.
export function rebuildRenownFromSummaries(s) {
  const r = initialRenownState(s);
  for (const m of s.m6.summaries) {
    const complete = m.starts > 0 && !m.withdrawal;
    if (['intro', 'local', 'prestige', 'invitational', 'buyin'].includes(m.type)) settleSeries(r.ledger, {seq: m.sequence, host: 'house-' + m.nationId, place: m.placement, complete});
    else r.ledger.through.series = Math.max(r.ledger.through.series, m.sequence);
    if (complete) { completeSeries(r.regions); if (m.type === 'prestige') completeChampionship(r.regions, m.nationId, m.won); }
  }
  refreshOffers(r.goals, s.career.id, r.regions.cycle, r.ledger, goalFactions(s));
  sync(s);
  r.level.base = levelFor(overall(r.ledger));   // no level broadcasts for levels the rebuilt career already holds
  if (s.m6.world) for (const [id, n] of Object.entries(s.m6.world.nations)) if (n.entered) n.prestigeOpen = prestigeOpen(s, id);
  return r;
}
