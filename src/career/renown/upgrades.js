import {tuneValue} from '../../config/tuning.js';
// Faction upgrades: ownership, purchase rules and effect stacking (handoff 01/02/03).
// Pure functions. Prices and prerequisites come from the generated catalog; what an upgrade DOES in
// the game is wired separately (see effects.js) so an unsupported effect can be switched off and
// reported instead of being sold as an inert purchase.
import {UPGRADE_CATALOG} from './upgrades.generated.js';
import {wallet, factionTotal, spend, NATIONAL_IDS} from './ledger.js';

export const UPGRADES = Object.freeze(Object.fromEntries(UPGRADE_CATALOG.map(u => [u.id, u])));
export const HOUSE_STOCK_LIMIT = 3;
export const DISCOUNT_CAP = tuneValue('economy', 'exchange', 'Exchange rates', 'discountCap', 0.4, 'Largest faction discount', 0, 0.9, 0.01);
// House Stock arrives at the next Home Market renewal: `stocked` is the snapshot taken then (stockAtRenewal).
export const stockAtRenewal = st => { st.stocked = st.owned.filter(o => UPGRADES[o].name === 'House Stock').map(o => UPGRADES[o].faction).slice(0, HOUSE_STOCK_LIMIT); };
export const INSURANCE_CAP = tuneValue('economy', 'exchange', 'Exchange rates', 'insuranceCap', 150, 'Largest bookie insurance refund (Gold)', 0, 1000, 5);
export const upgradesOf = faction => UPGRADE_CATALOG.filter(u => u.faction === faction);
export const isRepeatable = u => u.type === 'Repeatable regional' || u.id === 'authority:steward-s-leniency' || u.id === 'ring:bookie-s-insurance';
export const isService = u => u.type === 'Repeatable regional';           // needs presence in the faction's region (neutral: anywhere)
export const initialUpgrades = () => ({version: 1, owned: [], stocked: [], pending: {leniency: false, insurance: false}});
const owns = (st, id) => st.owned.includes(id);

// An upgrade is superseded when an owned upgrade replaces it (directly or through the chain).
export function superseded(st, id) {
  return st.owned.some(o => { let cur = UPGRADES[o].replaces; while (cur) { if (cur === id) return true; cur = UPGRADES[cur]?.replaces; } return false; });
}
export const activeUpgrades = st => st.owned.filter(id => !superseded(st, id));

// Can this be bought right now? `ctx.present` is true when the player is in the faction's region.
export function purchaseCheck(renown, st, id, ctx = {}) {
  const u = UPGRADES[id];
  if (!u) return {ok: false, reason: 'Unknown upgrade.'};
  if (ctx.inChampionship) return {ok: false, reason: 'Purchases are made between Series.'};
  if (!isRepeatable(u) && owns(st, id)) return {ok: false, reason: 'Already owned.'};
  if (id === 'authority:steward-s-leniency' && st.pending.leniency) return {ok: false, reason: 'A refund is already pending.'};
  if (id === 'ring:bookie-s-insurance' && st.pending.insurance) return {ok: false, reason: 'Insurance is already pending.'};
  for (const a of u.after) if (!owns(st, a)) return {ok: false, reason: `Needs ${UPGRADES[a].name} first.`};
  if (u.name === 'House Stock' && st.owned.filter(o => UPGRADES[o].name === 'House Stock').length >= HOUSE_STOCK_LIMIT) return {ok: false, reason: 'House Stock is limited to three nations.'};
  if (factionTotal(renown, u.faction) < u.renown) return {ok: false, reason: `Needs ${u.renown} Renown with this faction.`};
  if (isService(u) && NATIONAL_IDS.includes(u.faction) && !ctx.present) return {ok: false, reason: 'You must be in this region.'};
  if (u.rep > wallet(renown)) return {ok: false, reason: `Costs ${u.rep} Reputation.`};
  return {ok: true, reason: ''};
}
export function buy(renown, st, id, ctx = {}) {
  const c = purchaseCheck(renown, st, id, ctx);
  if (!c.ok) throw Error(c.reason);
  const u = UPGRADES[id];
  spend(renown, u.rep);
  if (u.id === 'authority:steward-s-leniency') st.pending.leniency = true;
  else if (u.id === 'ring:bookie-s-insurance') st.pending.insurance = true;
  else if (!isService(u) && !owns(st, id)) st.owned.push(id);
  return u;
}

// ---- stacking (03_Economy section 6) -----------------------------------------------------------
// Discounts within a category never stack (strongest wins); categories multiply; the total is capped.
export function combineDiscounts(categories) {
  const kept = categories.map(c => Math.max(0, ...c)).filter(v => v > 0);
  const keep = kept.reduce((p, v) => p * (1 - v), 1);
  return Math.min(DISCOUNT_CAP, 1 - keep);
}
// Round the final price up to a whole unit, minimum 1.
export const priced = (base, discount) => Math.max(1, Math.ceil(base * (1 - discount) - 1e-9));
export function validateUpgrades(st) {
  const keys = o => Object.keys(o).sort().join();
  if (!st || keys(st) !== 'owned,pending,stocked,version' || st.version !== 1) throw Error('Unsupported upgrade state');
  if (new Set(st.owned).size !== st.owned.length || st.owned.some(id => !UPGRADES[id])) throw Error('Invalid owned upgrades');
  for (const id of st.owned) for (const a of UPGRADES[id].after) if (!owns(st, a)) throw Error('Upgrade owned without its prerequisite');
  if (keys(st.pending) !== 'insurance,leniency' || typeof st.pending.leniency !== 'boolean' || typeof st.pending.insurance !== 'boolean') throw Error('Invalid pending services');
  if (new Set(st.stocked).size !== st.stocked.length || st.stocked.length > HOUSE_STOCK_LIMIT || st.stocked.some(f => !NATIONAL_IDS.includes(f) || !owns(st, f + ':house-stock'))) throw Error('Invalid House Stock nations');
  if (st.owned.filter(o => UPGRADES[o].name === 'House Stock').length > HOUSE_STOCK_LIMIT) throw Error('House Stock is limited to three nations');
  return st;
}
