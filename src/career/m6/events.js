// Trackside Events v2. After each Series closes, one card takes the closure slot. It waits on the
// Home Stable page until you answer it (or the next Series closes and replaces it).
// - Consequence cards (`when`) answer what really happened in that Series (a death, a wreck, a win)
//   and beat ordinary draws: real loss first, then other consequences, then the ordinary deck.
// - Ordinary cards obey eligibility guards (`requires`, `nations`) and never repeat within the last
//   20 draws; if nothing fresh is eligible, the oldest draws are let back in first.
// - Outcomes move Gold, Reputation, the stable, rivals, and (v2) lasting statuses that hit the next
//   Series, items, Market discounts, facility damage and faction quests.
// Card content lives in ./event-catalog/; its format is docs/events-content-schema.md.
import {fingerprint} from '../cycles/contracts.js';
import {addFavor, FACTIONS, FACTION_IDS, takeQuest, questOffers} from './factions.js';
import {bonusReputation, goalAccept, questEffect} from '../renown/career.js';
import {GOALS} from '../renown/goals.js';
import {GRUDGES} from './rivalry.js';
import {GEAR} from '../gear.js';
import {FITTINGS} from './fittings-catalog.js';
import {grantFitting, fittingsOf} from './fittings.js';
import {staffOf} from './staff.js';
import {facilitiesOf, FACILITIES, FACILITY_IDS, levelOf, isSuspended} from './facilities.js';
import {ALL_CARDS, ENDOWMENT_FLAVORS} from './event-catalog/index.js';

export const EVENT_RULES = 'bnt-events-v1'; // seed salt: unchanged so old saves keep their rolls
export const EVENTS_VERSION = 2;
const roll = (...k) => parseInt(fingerprint([EVENT_RULES, ...k]).slice(0, 8), 16) % 100;
const big = (...k) => parseInt(fingerprint([EVENT_RULES, ...k]).slice(0, 8), 16);
const SEEN = 20, LOG = 10, MAX_STATUSES = 8;

// ---- vocabulary (the content schema's closed lists) ----------------------------------------------
export const LOCATIONS = Object.freeze({HS: 'Home Stable', MP: 'Marketplace', RC: 'Recruitment', GD: 'Gambling Den', TS: 'Town', RES: 'After the Series'});
// Consequence triggers, read from the Series that just closed. Tier 2 = a real loss.
export const TRIGGERS = Object.freeze({
  driverDied: {tier: 2, text: 'one of your drivers was killed'},
  beastDied: {tier: 2, text: 'one of your beasts was killed'},
  chariotDestroyed: {tier: 2, text: 'one of your chariots was destroyed'},
  driverInjured: {tier: 2, text: 'your driver came home with a Major or Critical injury'},
  withdrew: {tier: 2, text: 'your Turnout was withdrawn or forced out'},
  wreckedByRival: {tier: 1, text: 'a rival stable wrecked your Turnout'},
  won: {tier: 1, text: 'you won the Series'},
  firstWin: {tier: 1, text: 'your first Series win'},
  lastPlace: {tier: 1, text: 'you finished last in the standings'},
  setpiece: {tier: 1, text: 'a set piece happened in one of your races (when: "setpiece:<key>")'},
});
// Lasting statuses: applied when you enter your next Series, then they count down.
export const STATUS_KINDS = Object.freeze({
  nerve: {meter: 'strain', part: 'driver', bad: 'Crew shaken', good: 'Crew steadied', unit: 'Nerve'},
  endurance: {meter: 'fatigue', part: 'beasts', bad: 'Beasts worn down', good: 'Beasts fresh', unit: 'Endurance'},
  wear: {meter: 'wear', part: 'chariot', bad: 'Chariot strained', good: 'Chariot tuned', unit: 'Wear'},
  purse: {factor: 'gold', bad: 'Backers pull out', good: 'Backers pay up', unit: '% Series Gold'},
  acclaim: {factor: 'reputation', bad: 'The crowd turns', good: 'The crowd is watching', unit: '% Series Reputation'},
  race: {bad: 'Race warning', good: 'Race warning'},
});
// Keys a 'race' status may carry into the race layer (x.m6.events.flags). `live` says whether a
// race rule reads it yet; content may use a key that is not live only if its text does not promise
// a race effect. R1/R2 flip these when their rules land.
export const RACE_KEYS = Object.freeze({
  'setpiece.ironhold-collapse': {live: false, owner: 'R2', up: 'The cavern roof may come down', down: 'The cavern tunnels are shored'},
  'incident.beast-spooked': {live: false, owner: 'R1', up: 'A beast is spooked', down: 'The beasts are settled'},
});
export const VOUCHER_CATS = Object.freeze({beast: 'beast from the Market', chariot: 'chariot from the Market', signing: 'driver signing', service: 'Town service', entry: 'Series entry fee', market: 'Market purchase'});
export const REQUIRES = Object.freeze(['driver', 'beast', 'chariot', 'rival', 'grudge', 'injuredDriver', 'injuredBeast', 'quest']);
export const REQUIRE_PREFIXES = Object.freeze(['staff:', 'facility:', 'gold:']);
export const EFFECT_KINDS = Object.freeze(['gold', 'rep', 'favor', 'beasts', 'drivers', 'chariots', 'injure', 'rivalForm', 'rivalOut', 'grudge', 'status', 'item', 'offer', 'facility', 'quest']);
const TOKENS = ['team', 'driver', 'rival', 'fallen'];

export const EVENTS = ALL_CARDS;
export const EVENT_IDS = Object.freeze(Object.keys(EVENTS));
export const familyOf = id => EVENTS[id]?.family ?? id;
const tierOf = card => !card.when ? 0 : TRIGGERS[card.when.split(':')[0]]?.tier ?? 1;

// ---- state ----------------------------------------------------------------------------------------
export const initialEvents = () => ({version: EVENTS_VERSION, rules: EVENT_RULES, pending: null, seen: [], log: [], statuses: []});
// v1 saves (no statuses, pending without `bound`) upgrade in place the first time they are touched.
function ensure(s) {
  const v = (s.m6.events ??= initialEvents());
  if (v.version === 1) { v.version = EVENTS_VERSION; v.statuses = []; if (v.pending) v.pending.bound = null; }
  return v;
}
function note(v, text) { v.log.unshift(text.slice(0, 240)); v.log = v.log.slice(0, LOG); }

// ---- facts about the Series that just closed -------------------------------------------------------
// Everything is read from the closed championship; missing pieces simply mean "did not happen".
export function seriesFacts(s, x, summary) {
  const f = {triggers: new Set(), bound: {}, culprit: null};
  if (!x) return f;
  const mine = (x.m6?.casualties ?? []).filter(c => c.player);
  const died = m => mine.find(c => m(c.member));
  const d = died(m => m === 'driver'), b = died(m => m.startsWith('beast')), c = died(m => m === 'chariot');
  if (d) { f.triggers.add('driverDied'); f.bound.fallen = d.name; }
  if (b) { f.triggers.add('beastDied'); f.bound.beast = b.name; f.bound.fallen ??= b.name; }
  if (c) { f.triggers.add('chariotDestroyed'); f.bound.chariot = c.name; }
  if (!d && ['Major', 'Critical'].includes(x.conditionState?.[x.playerId]?.driver?.injury)) f.triggers.add('driverInjured');
  if (summary?.withdrawal) f.triggers.add('withdrew');
  if (summary?.won) { f.triggers.add('won'); if (!s.m6.summaries.slice(0, -1).some(q => q.won)) f.triggers.add('firstWin'); }
  if (summary?.starts > 0 && x.standings?.length > 1 && x.standings.at(-1)?.id === x.playerId) f.triggers.add('lastPlace');
  // The rival stable that wrecked you most this Series, if it has a face.
  const hits = {};
  for (const [by, victim] of x.m6?.feud?.wrecks ?? []) if (victim === x.playerId && by) hits[by] = (hits[by] ?? 0) + 1;
  const top = Object.entries(hits).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([id]) => x.m6?.names?.[id]?.organizationId).find(org => org && s.m6.rivalry?.faces?.[org]);
  if (top) { f.culprit = top; f.triggers.add('wreckedByRival'); }
  for (const key of x.m6?.setPieces ?? []) f.triggers.add('setpiece:' + key); // written by R2
  return f;
}

// ---- eligibility ------------------------------------------------------------------------------------
const live = o => Object.values(o ?? {}).filter(x => x.available !== false && x.status !== 'Destroyed');
const drivers = s => live(s.management.registries.personnel).filter(x => x.role === 'driver');
const beasts = s => live(s.management.registries.beasts);
// The rival a card is about: one from the current nation, the most hated first.
function pickRival(s, needGrudge, salt) {
  const faces = Object.entries(s.m6.rivalry?.faces ?? {}).filter(([, f]) => f.nationId === s.m6.world?.currentNation && (!needGrudge || f.grudge > 0));
  if (!faces.length) return null;
  const top = Math.max(...faces.map(([, f]) => f.grudge)), best = faces.filter(([, f]) => f.grudge === top);
  return best[roll(salt, 'rival') % best.length][0];
}
// Is one guard met? ctx.rival is the rival already bound to the card (or null).
export function guardMet(s, req, ctx = {}) {
  const r = s.management.registries;
  if (req === 'driver') return drivers(s).length > 0;
  if (req === 'beast') return beasts(s).length > 0;
  if (req === 'chariot') return live(r.chariots).length > 0;
  if (req === 'rival') return !!ctx.rival;
  if (req === 'grudge') return (s.m6.rivalry?.faces?.[ctx.rival]?.grudge ?? 0) > 0;
  if (req === 'injuredDriver') return drivers(s).some(x => x.injury && x.injury !== 'Healthy');
  if (req === 'injuredBeast') return beasts(s).some(x => x.injury && x.injury !== 'Healthy');
  if (req === 'quest') return s.m6.renown ? s.m6.renown.goals.active.length < 3 : Object.keys(s.m6.factions?.quests ?? {}).length < 3;
  if (req.startsWith('staff:')) { const st = staffOf(s), want = req.slice(6); return !!st && Object.values(st.people).some(p => p.profile?.profession === want); }
  if (req.startsWith('facility:')) { const id = req.slice(9); return levelOf(facilitiesOf(s)?.levels, id) > 0 && !isSuspended(s, id); }
  if (req.startsWith('gold:')) return s.career.treasury >= Number(req.slice(5));
  return false;
}
const allMet = (s, reqs, ctx) => (reqs ?? []).every(q => guardMet(s, q, ctx));
// Bind a rival to the card for these facts: the culprit for consequence cards, else a face from here.
function bindRival(s, card, facts, salt) {
  if (!card.rival) return null;
  if (card.rival === 'culprit') return facts.culprit ?? null;
  return pickRival(s, (card.requires ?? []).includes('grudge') || card.grudge, salt);
}
function cardEligible(s, id, facts, salt) {
  const card = EVENTS[id];
  if (card.nations && !card.nations.includes(s.m6.world?.currentNation)) return null;
  if (card.when && !facts.triggers.has(card.when)) return null;
  const rival = bindRival(s, card, facts, salt);
  if (card.rival && card.rival !== 'culprit' && !rival) return null;
  if (!allMet(s, card.requires, {rival})) return null;
  // Every card needs at least one choice the player can take.
  if (!card.choices.some(c => allMet(s, c.requires, {rival}))) return null;
  return {rival};
}
function weightedPick(ids, salt) {
  const total = ids.reduce((n, id) => n + (EVENTS[id].weight ?? 1), 0);
  let pick = big(...salt, 'draw', ids.length) % total;
  for (const id of ids) { pick -= EVENTS[id].weight ?? 1; if (pick < 0) return id; }
  return ids.at(-1);
}

// ---- draw (called when a Series closes) -------------------------------------------------------------
// ctx = {x, summary}: the closed championship. Old callers pass nothing: ordinary cards only.
export function drawEvent(s, sequence, ctx = {}) {
  const v = ensure(s), salt = [s.career.id, sequence];
  const facts = seriesFacts(s, ctx.x, ctx.summary), ok = {};
  for (const id of EVENT_IDS) { const e = cardEligible(s, id, facts, salt); if (e) ok[id] = e; }
  let id = null;
  // Consequences: highest tier that has a card. They ignore the no-repeat list (the loss is real).
  for (const tier of [2, 1]) {
    const pool = Object.keys(ok).filter(k => EVENTS[k].when && tierOf(EVENTS[k]) === tier);
    if (pool.length) { id = weightedPick(pool, [...salt, 'tier' + tier]); break; }
  }
  if (!id) {
    const ordinary = Object.keys(ok).filter(k => !EVENTS[k].when);
    // Fresh cards first; if none, let the oldest draws back in one at a time. Guards never relax.
    let pool = ordinary.filter(k => !v.seen.includes(familyOf(k)));
    for (let i = 0; !pool.length && i < v.seen.length; i++) pool = ordinary.filter(k => !v.seen.slice(i + 1).includes(familyOf(k)));
    if (!pool.length) { v.pending = null; return null; }
    id = weightedPick(pool, salt);
  }
  const bound = Object.keys(facts.bound).length && EVENTS[id].when ? {...facts.bound} : null;
  v.pending = {id, sequence, rival: ok[id].rival, bound};
  const fam = familyOf(id);
  v.seen = [...v.seen.filter(x => x !== fam), fam].slice(-SEEN);
  return v.pending;
}

// ---- words --------------------------------------------------------------------------------------------
export function eventWords(s, text, rivalId, bound = null) {
  const f = rivalId ? s.m6.rivalry?.faces?.[rivalId] : null;
  return text.replace(/\{team\}/g, f?.team ?? 'a rival stable').replace(/\{driver\}/g, f?.driver ?? 'their driver')
    .replace(/\{rival\}/g, f ? `${f.driver} of ${f.team}` : 'a rival').replace(/\{fallen\}/g, bound?.fallen ?? 'your fallen');
}
export const choiceCost = c => c.cost ?? 0;
export const riskBand = chance => chance >= 67 ? 'low risk' : chance >= 40 ? 'moderate risk' : 'high risk';
// The choices the player may take right now (guards on choices hide them, they never retarget).
export function openChoices(s, p) {
  const card = EVENTS[p.id];
  return card.choices.map((c, i) => ({c, i})).filter(({c}) => allMet(s, c.requires, {rival: p.rival}));
}

// ---- answer -------------------------------------------------------------------------------------------
export function chooseEvent(s, {choice}) {
  const v = s.m6.events, p = v?.pending;
  if (!p) throw Error('No event to answer');
  ensure(s);
  const card = EVENTS[p.id], c = card.choices[choice];
  if (!c) throw Error('Unknown choice');
  if (!allMet(s, c.requires, {rival: p.rival})) throw Error('That choice is not open to you');
  const cost = choiceCost(c);
  if (s.career.treasury < cost) throw Error(`Needs ${cost} Gold`);
  s.career.treasury -= cost;
  let effects = c.effects ?? [], text = c.text ?? '';
  if (c.risk) {
    const won = roll(s.career.id, p.sequence, p.id, choice, 'risk') < c.risk.chance;
    effects = [...effects, ...(won ? c.risk.win : c.risk.lose)];
    text = (text ? text + ' ' : '') + (won ? c.risk.winText : c.risk.loseText);
  }
  const lines = effects.map(e => apply(s, e, p, card.title)).filter(Boolean);
  const outcome = eventWords(s, text, p.rival, p.bound);
  note(v, `${card.title}: ${outcome}${lines.length ? ' (' + lines.join(', ') + ')' : ''}`);
  v.pending = null;
  return {eventId: p.id, choice, outcome, effects: lines};
}

const signed = n => `${n >= 0 ? '+' : ''}${n}`;
export function statusLabel(st) {
  const k = STATUS_KINDS[st.kind];
  if (st.kind === 'race') { const r = RACE_KEYS[st.key]; return st.value > 0 ? r?.up ?? st.key : r?.down ?? st.key; }
  const bad = k.meter ? st.amount > 0 : st.amount < 0;
  return `${bad ? k.bad : k.good} (${k.meter ? signed(-st.amount) : signed(st.amount)}${k.meter ? ' ' + k.unit : k.unit})`;
}
function addStatus(v, st) {
  v.statuses = [...v.statuses, st].slice(-MAX_STATUSES);
  return `${statusLabel(st)}, next ${st.series > 1 ? st.series + ' Series' : 'Series'}`;
}

export function applyEffect(s, effect, p, title) { return apply(s, effect, p, title); }
function apply(s, [kind, a, b, c, d], p, title) {
  const r = s.management.registries, cap = n => Math.max(0, Math.min(100, Math.round(n))), face = p.rival ? s.m6.rivalry?.faces?.[p.rival] : null;
  const v = s.m6.events;
  switch (kind) {
    case 'gold': { const n = Math.max(-s.career.treasury, a); s.career.treasury += n; return `${signed(n)} Gold`; }
    case 'rep': { if (s.m6.renown) { const n = bonusReputation(s, a, title ?? 'Event'); return `${signed(n)} Reputation`; } s.championshipFoundation.facts.reputation = Math.max(0, s.championshipFoundation.facts.reputation + a); return `${signed(a)} Reputation`; }
    case 'favor': { if (s.m6.renown) { const n = bonusReputation(s, Math.max(-5, Math.min(5, b)), title ?? 'Event'); return `${signed(n)} Reputation`; } const id = a === 'house' ? 'house-' + s.m6.world.currentNation : a; addFavor(s, id, b, title); return `${signed(b)} Reputation with ${FACTIONS[id].name}`; }
    case 'beasts': for (const x of live(r.beasts)) x.condition = cap(x.condition + a); return `beasts ${signed(a)} condition`;
    case 'drivers': for (const x of drivers(s)) x.condition = cap((x.condition ?? 100) + a); return `drivers ${signed(a)} condition`;
    case 'chariots': for (const x of live(r.chariots)) { x.condition = cap(x.condition + a); x.integrity = cap(x.integrity + a); x.status = x.integrity >= 80 ? 'Functional' : x.integrity >= 60 ? 'Light' : x.integrity >= 30 ? 'Moderate' : 'Critical'; } return `chariots ${signed(a)} condition`;
    case 'injure': {
      const pool = (a === 'beast' ? beasts(s) : drivers(s)).sort((x, y) => x.id.localeCompare(y.id));
      if (!pool.length) return null;
      const x = pool[roll(s.career.id, p.sequence, p.id, 'victim') % pool.length], order = ['Healthy', 'Minor', 'Major', 'Critical'];
      if (order.indexOf(b) > order.indexOf(x.injury ?? 'Healthy')) x.injury = b; // never downgrades
      return `${x.name ?? a} hurt (${b})`;
    }
    case 'rivalForm': if (!face) return null; face.form = Math.max(-8, Math.min(10, face.form + a)); return `${face.team} form ${a}`;
    case 'rivalOut': if (!face) return null; face.out = Math.max(face.out, 1); return `${face.driver} sits out a Series`;
    case 'grudge': if (!face) return null; face.grudge = Math.max(0, Math.min(3, face.grudge + a)); return `${face.team}: ${GRUDGES[face.grudge]}`;
    // ['status', kind, amount, series] or ['status', 'race', key, value, series]
    case 'status': return a === 'race' ? addStatus(v, {kind: 'race', key: b, value: c, series: d ?? 1, source: p.id})
      : addStatus(v, {kind: a, amount: b, series: c ?? 1, source: p.id});
    // ['item', 'gear', gearId, count] or ['item', 'fitting', defId]
    case 'item': {
      if (a === 'gear') { const g = (s.m6.gear ??= {version: 1, weapons: [], items: {}, equipped: {weapon: 'mace', item: null}}); const n = b && GEAR[b]?.kind === 'consumable' ? Math.min(99 - (g.items[b] ?? 0), c ?? 1) : 0; if (n <= 0) return null; g.items[b] = (g.items[b] ?? 0) + n; g.equipped.item ??= b; return `${n} × ${GEAR[b].name}`; }
      if (a === 'fitting') { if (!fittingsOf(s) || !FITTINGS[b]) return null; grantFitting(s, b, 'event'); return `${FITTINGS[b].name} added to your fittings store`; }
      return null;
    }
    // ['offer', voucherCategory, pct]: a one-off discount on the next purchase of that kind.
    case 'offer': {
      const st = staffOf(s); if (!st || !VOUCHER_CATS[a]) return null;
      if ((st.vouchers[a]?.pct ?? 0) < b) st.vouchers[a] = {pct: b, by: 'event'};
      return `next ${VOUCHER_CATS[a]} ${b}% off`;
    }
    // ['facility', facilityId|'any', gold]: damage shuts a built facility until you pay for repairs.
    case 'facility': {
      const f = facilitiesOf(s); if (!f) return null;
      const built = FACILITY_IDS.filter(id => levelOf(f.levels, id) > 0 && (a === 'any' || id === a));
      if (!built.length) return null;
      const id = built[roll(s.career.id, p.sequence, p.id, 'facility') % built.length];
      f.owed[id] = (f.owed[id] ?? 0) + b;
      return `${FACILITIES[id].name} shut until repaired (${f.owed[id]} Gold)`;
    }
    // ['quest', factionId|'house', questId|null]: the faction hands you a Goal (Renown careers) or a
    // quest (older careers): the named one, else the first on offer. Nothing happens if none can start.
    // A named Goal goes through questEffect (M4a): it may be event-only (renown/quests.js), binds the
    // card's rival for bind: 'rival' Goals, and joins the offers when every slot is full.
    case 'quest': {
      const fid = a === 'house' ? 'house-' + s.m6.world?.currentNation : a;
      if (!FACTIONS[fid]) return null;
      try {
        if (s.m6.renown && b) { if (GOALS[b]?.faction !== fid) return null; return questEffect(s, b, {rival: p.rival ?? null}); }
        if (s.m6.renown) { const id = s.m6.renown.goals.offers[fid]?.[0]; if (!id) return null; goalAccept(s, {goalId: id}); return `${FACTIONS[fid].name} hands you a Goal: ${GOALS[id]?.name ?? id}`; }
        takeQuest(s, {questId: b ?? questOffers(s, fid)[0]?.id, factionId: fid});
      } catch { return null; }
      return `quest taken for ${FACTIONS[fid].name}`;
    }
    default: return null;
  }
}

// ---- next Series entry --------------------------------------------------------------------------------
// Called once when the player registers for a Series (after the field is frozen). Meter statuses hit
// the entered Turnout; purse/acclaim scale this Series' rewards; race keys go to x.m6.events.flags
// for the race layer. Each status then loses one Series.
export function eventsAtEntry(s, x, assetIds) {
  const v = s.m6.events;
  if (!v || v.version !== EVENTS_VERSION || !v.statuses?.length || !x?.m6) return null;
  const r = s.management.registries, out = {flags: {}, notes: []};
  const parts = {driver: [r.personnel[assetIds.driver]], beasts: assetIds.beasts.map(id => r.beasts[id]), chariot: [r.chariots[assetIds.chariot]]};
  for (const st of v.statuses) {
    const k = STATUS_KINDS[st.kind];
    if (st.kind === 'race') out.flags[st.key] = Math.max(-1, Math.min(1, (out.flags[st.key] ?? 0) + st.value));
    else if (k.meter) for (const a of parts[k.part]) { if (a) a[k.meter] = Math.max(0, Math.min(100, (a[k.meter] ?? 0) + st.amount)); }
    else if (k.factor && x.m6.rewardFactor) x.m6.rewardFactor[k.factor] = Math.max(0, Math.round(x.m6.rewardFactor[k.factor] * (100 + st.amount) / 100));
    out.notes.push(statusLabel(st));
    st.series--;
  }
  v.statuses = v.statuses.filter(st => st.series > 0);
  x.m6.events = out;
  return out;
}

// ---- Endowment flavor ---------------------------------------------------------------------------------
export function endowmentFlavor(endowmentId, nationId, seed = '') {
  const lines = ENDOWMENT_FLAVORS.filter(f => f.endowment === endowmentId && (!f.nations || f.nations.includes(nationId)));
  return lines.length ? lines[big('flavor', endowmentId, nationId, seed) % lines.length].text : null;
}

// ---- validation ---------------------------------------------------------------------------------------
export function validateEvents(s) {
  const v = s.m6.events;
  if (v === undefined) return;
  const keys = v?.version === 1 ? 'log,pending,rules,seen,version' : 'log,pending,rules,seen,statuses,version';
  if (!v || ![1, EVENTS_VERSION].includes(v.version) || v.rules !== EVENT_RULES || Object.keys(v).sort().join(',') !== keys || !Array.isArray(v.seen) || v.seen.length > SEEN || v.seen.some(id => !EVENT_IDS.some(e => familyOf(e) === id)) || !Array.isArray(v.log) || v.log.length > LOG) throw Error('Invalid trackside events');
  if (v.pending !== null && (!EVENTS[v.pending.id] || !Number.isInteger(v.pending.sequence) || (v.pending.rival !== null && typeof v.pending.rival !== 'string') || (v.version === 2 && v.pending.bound != null && (typeof v.pending.bound !== 'object' || Object.values(v.pending.bound).some(t => typeof t !== 'string'))))) throw Error('Invalid pending event');
  if (v.version === 2) for (const st of v.statuses) {
    const ok = STATUS_KINDS[st.kind] && Number.isInteger(st.series) && st.series > 0 && st.series <= 5 && typeof st.source === 'string'
      && (st.kind === 'race' ? RACE_KEYS[st.key] && [-1, 1].includes(st.value) : Number.isInteger(st.amount) && Math.abs(st.amount) <= 100);
    if (!ok || v.statuses.length > MAX_STATUSES) throw Error('Invalid event status');
  }
}

// The content validator: every rule in docs/events-content-schema.md that code can check.
// Returns a list of problems (empty = the catalog is good). tests/events-v2.test.js runs it.
const BANNED = [[/\bracing units?\b/i, 'say Turnout'], [/\bpure rac/i, 'say Honors Racing or clean racing'], [/\blegacy\b/i, 'say Mastery'], [/\bthe run\b|\bthis run\b|\bnext run\b/i, 'say Series'], [/\bboons?\b/i, 'say Endowment']];
export function validateCatalog(cards = EVENTS, flavors = ENDOWMENT_FLAVORS, sources = null) {
  const errs = [], err = (id, m) => errs.push(`${id}: ${m}`);
  if (sources) { const seen = new Set(); for (const [file, set] of Object.entries(sources)) for (const id of Object.keys(set)) { if (seen.has(id)) err(id, `id used twice (again in ${file})`); seen.add(id); } }
  const text = (id, t, where, ctx) => {
    if (typeof t !== 'string' || !t.trim()) return err(id, `${where} is empty`);
    if (t.length > 320) err(id, `${where} is over 320 characters`);
    for (const m of t.matchAll(/\{(\w+)\}/g)) {
      if (!TOKENS.includes(m[1])) err(id, `${where} uses unknown token {${m[1]}}`);
      if (['team', 'driver', 'rival'].includes(m[1]) && !ctx.rival) err(id, `${where} uses {${m[1]}} but the card has no rival`);
      if (m[1] === 'fallen' && !ctx.when) err(id, `${where} uses {fallen} but the card is not a consequence card`);
    }
    if (!ctx.legacy) for (const [re, fix] of BANNED) if (re.test(t)) err(id, `${where}: player wording (${fix})`);
  };
  const req = (id, list, where) => {
    if (list === undefined) return;
    if (!Array.isArray(list)) return err(id, `${where} must be a list`);
    for (const q of list) if (!REQUIRES.includes(q) && !REQUIRE_PREFIXES.some(pf => typeof q === 'string' && q.startsWith(pf) && q.length > pf.length)) err(id, `${where}: unknown guard ${q}`);
    for (const q of list) if (typeof q === 'string' && q.startsWith('facility:') && !FACILITY_IDS.includes(q.slice(9))) err(id, `${where}: unknown facility ${q}`);
  };
  const effect = (id, e, ctx, where) => {
    if (!Array.isArray(e) || !EFFECT_KINDS.includes(e[0])) return err(id, `${where}: unknown effect ${JSON.stringify(e)}`);
    const [k, a, b, c, d] = e, int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
    const bad = m => err(id, `${where}: ${k} ${m}`);
    if (['gold'].includes(k) && !int(a, -500, 500)) bad('amount must be -500..500');
    if (['rep'].includes(k) && !int(a, -20, 20)) bad('amount must be -20..20');
    if (k === 'favor' && (!(a === 'house' || FACTION_IDS.includes(a)) || !int(b, -25, 25))) bad('needs a faction id or house and -25..25');
    if (['beasts', 'drivers', 'chariots'].includes(k) && !int(a, -40, 40)) bad('amount must be -40..40');
    if (k === 'injure' && (!['beast', 'driver'].includes(a) || !['Minor', 'Major', 'Critical'].includes(b))) bad('needs beast|driver and Minor|Major|Critical');
    if (['rivalForm', 'rivalOut', 'grudge'].includes(k) && !ctx.rival) bad('needs a card with a rival');
    if (k === 'rivalForm' && !int(a, -4, 4)) bad('amount must be -4..4');
    if (k === 'grudge' && !int(a, -3, 3)) bad('amount must be -3..3');
    if (k === 'status') {
      if (a === 'race') { if (!RACE_KEYS[b] || ![-1, 1].includes(c) || !int(d ?? 1, 1, 3)) bad('race needs a known key, -1 or 1, and 1..3 Series'); }
      else if (!STATUS_KINDS[a] || !int(b, -50, 50) || b === 0 || !int(c ?? 1, 1, 3)) bad('needs a kind, -50..50 (not 0), and 1..3 Series');
    }
    if (k === 'item' && !(a === 'gear' && GEAR[b]?.kind === 'consumable' && int(c ?? 1, 1, 5) || a === 'fitting' && FITTINGS[b]?.live)) bad('needs gear <consumable id> 1..5 or fitting <live fitting id>');
    if (k === 'offer' && (!VOUCHER_CATS[a] || !int(b, 5, 50))) bad('needs a voucher category and 5..50 %');
    if (k === 'facility' && (!(a === 'any' || FACILITY_IDS.includes(a)) || !int(b, 10, 400))) bad('needs a facility id or any and 10..400 Gold');
    if (k === 'quest' && !(a === 'house' || FACTION_IDS.includes(a))) bad('needs a faction id or house');
  };
  // A cost, a loss, a lasting harm, or a gamble: what makes a choice "cost something".
  const harmful = e => (['gold', 'rep', 'favor', 'beasts', 'drivers', 'chariots'].includes(e[0]) && (e[0] === 'favor' ? e[2] : e[1]) < 0)
    || ['injure', 'facility'].includes(e[0]) || (e[0] === 'grudge' && e[1] > 0)
    || (e[0] === 'status' && (e[1] === 'race' ? e[3] > 0 : STATUS_KINDS[e[1]]?.meter ? e[2] > 0 : e[2] < 0));
  for (const [id, card] of Object.entries(cards)) {
    const ctx = {rival: !!card.rival, when: !!card.when, legacy: !!card.legacy};
    if (!/^[a-z][A-Za-z0-9]{2,31}$/.test(id)) err(id, 'id must be camelCase letters and digits, 3..32 long');
    text(id, card.title, 'title', ctx); if (card.title?.length > 40) err(id, 'title is over 40 characters');
    text(id, card.text, 'text', ctx);
    if (!LOCATIONS[card.location ?? 'HS']) err(id, `unknown location ${card.location}`);
    if (card.when !== undefined && !(TRIGGERS[card.when] && card.when !== 'setpiece' || /^setpiece:/.test(card.when) && RACE_KEYS['setpiece.' + card.when.slice(9)])) err(id, `unknown trigger ${card.when}`);
    if (card.rival !== undefined && card.rival !== true && card.rival !== 'culprit') err(id, 'rival must be true or "culprit"');
    if (card.rival === 'culprit' && !card.when) err(id, 'rival "culprit" needs a consequence trigger');
    if (card.nations !== undefined && (!Array.isArray(card.nations) || !card.nations.length || card.nations.some(n => !/^N[1-8]$/.test(n)))) err(id, 'nations must list N1..N8');
    if (card.weight !== undefined && !(Number.isInteger(card.weight) && card.weight >= 1 && card.weight <= 5)) err(id, 'weight must be 1..5');
    if (card.family !== undefined && !(typeof card.family === 'string' && cards[card.family])) err(id, 'family must name another card id');
    req(id, card.requires, 'requires');
    if (!Array.isArray(card.choices) || card.choices.length < 2 || card.choices.length > 3) { err(id, 'needs 2 or 3 choices'); continue; }
    if (!card.choices.some(c => !c.requires?.length)) err(id, 'at least one choice must have no guard');
    card.choices.forEach((c, i) => {
      const w = `choice ${i + 1}`;
      text(id, c.label, w + ' label', ctx); if (c.label?.length > 70) err(id, `${w} label is over 70 characters`);
      if (c.cost !== undefined && !(Number.isInteger(c.cost) && c.cost > 0 && c.cost <= 500)) err(id, `${w} cost must be 1..500`);
      if (c.cost && !c.label?.includes(`(${c.cost} Gold)`)) err(id, `${w} label must show "(${c.cost} Gold)"`);
      if (c.text !== undefined) text(id, c.text, w + ' text', ctx);
      req(id, c.requires, w + ' requires');
      if ((c.requires ?? []).includes('rival') && !card.rival) err(id, `${w} requires a rival but the card has none`);
      for (const e of c.effects ?? []) effect(id, e, ctx, w);
      if (c.risk) {
        const r = c.risk;
        if (!(Number.isInteger(r.chance) && r.chance >= 5 && r.chance <= 95)) err(id, `${w} risk chance must be 5..95`);
        text(id, r.winText, w + ' winText', ctx); text(id, r.loseText, w + ' loseText', ctx);
        for (const e of [...(r.win ?? []), ...(r.lose ?? [])]) effect(id, e, ctx, w + ' risk');
        if (!Array.isArray(r.win) || !Array.isArray(r.lose)) err(id, `${w} risk needs win and lose lists`);
      } else if (!c.text) err(id, `${w} needs text (or a risk)`);
      if (!ctx.legacy && !(c.cost > 0 || c.risk || (c.effects ?? []).some(harmful))) err(id, `${w} costs nothing: every v2 choice needs a cost, a loss or a gamble`);
    });
  }
  for (const [i, f] of flavors.entries()) {
    const id = 'flavor ' + (i + 1);
    if (typeof f.endowment !== 'string' || !f.endowment) err(id, 'needs an endowment id');
    if (f.nations !== undefined && (!Array.isArray(f.nations) || f.nations.some(n => !/^N[1-8]$/.test(n)))) err(id, 'nations must list N1..N8');
    text(id, f.text, 'text', {});
    if (f.text?.length > 160) err(id, 'text is over 160 characters');
  }
  return errs;
}
