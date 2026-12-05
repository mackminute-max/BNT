// Mastery build rules and transactions (Design Bible MAST-008..040). Pure functions.
// A build is {talentId: rank}. The profile-level state keeps earned Mastery Points, the current build,
// the one-time reward claims, saved presets and the Exchange record. Nothing here knows about careers.
import {TALENTS, TALENT_BY_ID, BRANCHES, rankCost, fullCost, isShared, isCapstone, isKeystone, isAdvanced, TIER2_NEEDS, KEYSTONE_NEEDS, CAPSTONE_NEEDS} from './catalog.js';

export const MASTERY_RULES = 'bnt-mastery-v1';
export const PRESET_LIMIT = 8;
export const initialMastery = () => ({version: 1, rules: MASTERY_RULES, earned: 0, spent: 0, owned: {}, claims: [], presets: [], exchange: []});
const int = v => Number.isSafeInteger(v) && v >= 0;

export const buildCost = owned => Object.entries(owned).reduce((s, [id, r]) => s + rankCost(TALENT_BY_ID[id]) * r, 0);
export const available = m => m.earned - m.spent - buildCost(m.owned);
const invested = (owned, branch, pred) => Object.entries(owned).reduce((s, [id, r]) => { const t = TALENT_BY_ID[id]; return t.branch === branch && pred(t) ? s + rankCost(t) * r : s; }, 0);
export const branchInvested = (owned, branch) => invested(owned, branch, t => !isCapstone(t));
const ownedShared = owned => Object.keys(owned).filter(id => isShared(TALENT_BY_ID[id]));
const ownedCapstones = owned => Object.keys(owned).filter(id => isCapstone(TALENT_BY_ID[id]));

// Every rule problem with a build (empty when legal). Affordability is checked separately.
export function buildProblems(owned) {
  const errors = [], ids = Object.keys(owned);
  for (const id of ids) {
    const t = TALENT_BY_ID[id];
    if (!t) { errors.push('Unknown talent ' + id); continue; }
    if (!Number.isInteger(owned[id]) || owned[id] < 1 || owned[id] > t.ranks) errors.push(`${t.name}: invalid rank`);
  }
  if (errors.length) return errors;
  if (ownedShared(owned).length > 1) errors.push('Only one Shared Mastery may be owned.');
  if (ownedCapstones(owned).length > 1) errors.push('Only one Capstone may be owned.');
  const groups = {};
  for (const id of ids) { const g = TALENT_BY_ID[id].group; if (g) (groups[g] ??= []).push(id); }
  for (const [g, list] of Object.entries(groups)) if (list.length > 1) errors.push(`${list.map(i => TALENT_BY_ID[i].name).join(' and ')} cannot be owned together.`);
  const hasShared = ownedShared(owned).length === 1;
  for (const id of ids) {
    const t = TALENT_BY_ID[id];
    if (isShared(t)) continue;
    if (isAdvanced(t) && !hasShared) errors.push(`${t.name} needs a Shared Mastery first.`);
    const lower = branchInvested(owned, t.branch) - (isCapstone(t) ? 0 : rankCost(t) * owned[id]);
    if (t.tier === 2 && invested(owned, t.branch, x => x.tier === 1) < TIER2_NEEDS) errors.push(`${t.name} needs ${TIER2_NEEDS} MP in ${t.branch} foundation talents.`);
    if (isKeystone(t) && invested(owned, t.branch, x => x.tier === 1 || x.tier === 2) < KEYSTONE_NEEDS) errors.push(`${t.name} needs ${KEYSTONE_NEEDS} MP in ${t.branch} talents.`);
    if (isCapstone(t)) {
      if (branchInvested(owned, t.branch) < CAPSTONE_NEEDS) errors.push(`${t.name} needs ${CAPSTONE_NEEDS} MP in ${t.branch} talents.`);
      if (!ids.some(i => TALENT_BY_ID[i].branch === t.branch && isKeystone(TALENT_BY_ID[i]))) errors.push(`${t.name} needs a ${t.branch} Keystone.`);
    }
  }
  return errors;
}
export const isLegal = owned => buildProblems(owned).length === 0;

// The cost of the most expensive complete legal build (every plain talent, the dearest option of each choice,
// the dearest Shared Mastery and Capstone). Exchange spending must never eat into this (MAST-035).
export function maxLegalBuildCost() {
  let total = 0; const best = {};
  for (const t of TALENTS) {
    if (isShared(t)) best.shared = Math.max(best.shared ?? 0, fullCost(t));
    else if (isCapstone(t)) best.capstone = Math.max(best.capstone ?? 0, fullCost(t));
    else if (t.group) best[t.group] = Math.max(best[t.group] ?? 0, fullCost(t));
    else total += fullCost(t);
  }
  return total + Object.values(best).reduce((s, v) => s + v, 0);
}
export const exchangeExcess = m => Math.max(0, m.earned - m.spent - maxLegalBuildCost());
export const exchangeUnlocked = m => m.earned - m.spent >= maxLegalBuildCost();

// ---- transactions ---------------------------------------------------------------------------
// Review a draft: what is gained, lost, and the points before and after. Changes nothing.
export function review(m, draft) {
  const gained = [], lost = [];
  for (const [id, r] of Object.entries(draft)) if ((m.owned[id] ?? 0) < r) gained.push({id, from: m.owned[id] ?? 0, to: r});
  for (const [id, r] of Object.entries(m.owned)) if ((draft[id] ?? 0) < r) lost.push({id, from: r, to: draft[id] ?? 0});
  const problems = buildProblems(draft), cost = buildCost(draft), pool = m.earned - m.spent;
  if (cost > pool) problems.push(`The build costs ${cost} MP but you have ${pool}.`);
  const grants = Object.keys(draft).map(id => TALENT_BY_ID[id].grant).filter(g => g && !m.claims.includes(g));
  return {gained, lost, problems, cost, pool, remaining: pool - cost, grants, ok: problems.length === 0};
}
// Confirm a draft. All changes, refunds and shared/capstone swaps happen here, outside championships (MAST-019).
// One-time direct grants are paid only the first time they are ever owned and are never repeated (MAST-009).
export function commit(m, draft, ctx = {}) {
  if (ctx.inChampionship) throw Error('Mastery cannot be changed during a championship.');
  const r = review(m, draft);
  if (!r.ok) throw Error(r.problems[0]);
  m.owned = structuredClone(draft);
  for (const g of r.grants) m.claims.push(g);
  return {grants: r.grants};
}
// Earned MP only goes up through the existing Legacy Point rules.
export function earn(m, amount) { if (!int(amount)) throw Error('Invalid Mastery Points'); m.earned += amount; }

// ---- presets (store configurations, never points or rewards) -----------------------------------
export function savePreset(m, name, owned) {
  if (typeof name !== 'string' || !name.trim() || name.length > 30) throw Error('Give the preset a short name.');
  const problems = buildProblems(owned);
  if (problems.length) throw Error(problems[0]);
  const i = m.presets.findIndex(p => p.name === name);
  if (i < 0 && m.presets.length >= PRESET_LIMIT) throw Error('You can save up to ' + PRESET_LIMIT + ' presets.');
  const entry = {name, build: structuredClone(owned)};
  if (i >= 0) m.presets[i] = entry; else m.presets.push(entry);
}
export function deletePreset(m, name) { if (!m.presets.some(p => p.name === name)) throw Error('No such preset.'); m.presets = m.presets.filter(p => p.name !== name); }
export function renamePreset(m, name, newName) {
  const p = m.presets.find(x => x.name === name);
  if (!p) throw Error('No such preset.');
  if (typeof newName !== 'string' || !newName.trim() || newName.length > 30) throw Error('Give the preset a short name.');
  if (newName !== name && m.presets.some(x => x.name === newName)) throw Error('A preset already has that name.');
  p.name = newName;
}
// Recalling a preset only produces a draft; it changes nothing until confirmed. Obsolete talents are dropped.
export function recallPreset(m, name) {
  const p = m.presets.find(x => x.name === name);
  if (!p) throw Error('No such preset.');
  const draft = Object.fromEntries(Object.entries(p.build).filter(([id]) => TALENT_BY_ID[id]));
  return {draft, review: review(m, draft)};
}

// ---- Mastery Exchange ---------------------------------------------------------------------------
export const EXCHANGE = Object.freeze([
  {id: 'supply-cache', name: 'Supply Cache', text: '300 Gold paid into the Stable treasury at once.', cost: 6, repeatable: true, gold: 300},
  {id: 'reputation-writ', name: 'Reputation Writ', text: '25 Reputation to spend, paid at once.', cost: 10, repeatable: true, reputation: 25},
  {id: 'founders-mark', name: 'Founder’s Mark', text: 'A permanent mark of mastery on this Stable, shown in Headquarters.', cost: 25, repeatable: false},
]);
export function buyExchange(m, id, ctx = {}) {
  if (ctx.inChampionship) throw Error('The Exchange is closed during a championship.');
  const item = EXCHANGE.find(e => e.id === id);
  if (!item) throw Error('Unknown Exchange item.');
  if (!item.repeatable && m.exchange.includes(id)) throw Error('Already owned.');
  if (!exchangeUnlocked(m)) throw Error('Fully develop a legal build first.');
  if (item.cost > exchangeExcess(m)) throw Error('Only genuinely spare Mastery Points can be spent here.');
  m.spent += item.cost; m.exchange.push(id);
  return item;
}

export function validateMastery(m) {
  const keys = o => Object.keys(o).sort().join();
  if (!m || keys(m) !== 'claims,earned,exchange,owned,presets,rules,spent,version' || m.version !== 1 || m.rules !== MASTERY_RULES) throw Error('Unsupported Mastery state');
  if (!int(m.earned) || !int(m.spent) || m.spent > m.earned) throw Error('Invalid Mastery Points');
  const problems = buildProblems(m.owned);
  if (problems.length) throw Error(problems[0]);
  if (buildCost(m.owned) > m.earned - m.spent) throw Error('Mastery build costs more than the points held');
  if (new Set(m.claims).size !== m.claims.length) throw Error('Duplicate reward claims');
  for (const id of Object.keys(m.owned)) { const g = TALENT_BY_ID[id].grant; if (g && !m.claims.includes(g)) throw Error('Granting talent owned without its claim'); }
  if (m.presets.length > PRESET_LIMIT || m.presets.some(p => keys(p) !== 'build,name' || buildProblems(p.build).length)) throw Error('Invalid presets');
  const spent = m.exchange.reduce((s, id) => s + (EXCHANGE.find(e => e.id === id)?.cost ?? NaN), 0);
  if (spent !== m.spent) throw Error('Exchange spending does not match');
  return m;
}
export {BRANCHES};
