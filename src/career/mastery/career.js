// Mastery in the career (Step 1 wiring, 2026-12-03). Mastery replaces the Legacy page.
//  - Mastery belongs to the career only (Game Flow Bible v1.0 section 9): every new career starts with an empty
//    build in s.m6.mastery. A cross-career Player Profile is future work.
//  - Mastery Points are earned through the old Legacy Point rule (completion card: 2 for a win, 1 for a podium).
//  - The build is changed with m6.masteryCommit between championships; it is frozen into each championship at
//    registration (freezeProgression) by mapping talents onto the existing Legacy effect hooks.
import {initialMastery, validateMastery, commit, earn, buyExchange, buildCost, savePreset, deletePreset, renamePreset} from './build.js';
import {bonusReputation} from '../renown/career.js';
import {TALENT_BY_ID} from './catalog.js';

export const GRANT_GOLD = Object.freeze({'gold-300': 300, 'gold-500': 500});
// Talents that reuse an existing Legacy effect hook. Permanent ones change stats; active ones are loadout flags.
export const LEGACY_PERMANENT = Object.freeze({'master-engineers': 'engineers', 'beastmasters-legacy': 'beastmaster', 'elite-coaching': 'distinguished', 'racing-dynasty': 'dynasty'});
export const LEGACY_ACTIVE = Object.freeze({'influential-patron': 'patron', 'master-strategist': 'strategist', 'battle-proven': 'ironhide'});

export const masteryOf = s => s?.m6?.mastery ?? null;
export const ownsTalent = (s, id) => (masteryOf(s)?.owned[id] ?? 0) > 0;

export const newCareerMastery = () => initialMastery();

// Sum of every owned effect, rank-scaled: {key: value}.
export function masteryEffects(m) {
  const out = {};
  for (const [id, rank] of Object.entries(m?.owned ?? {})) for (const [k, v] of TALENT_BY_ID[id].effect) out[k] = (out[k] ?? 0) + v * rank;
  return out;
}
export const effect = (s, key) => masteryEffects(masteryOf(s))[key] ?? 0;

// What the championship freezes at registration, in the Legacy vocabulary the effect hooks already read.
export function legacyFreeze(m) {
  const owned = Object.keys(m.owned);
  const permanent = owned.map(id => LEGACY_PERMANENT[id]).filter(Boolean).sort();
  const active = owned.map(id => LEGACY_ACTIVE[id]).filter(Boolean).sort();
  return {permanent, loadout: [...active, null, null, null].slice(0, Math.max(3, active.length))};
}
export const hasRecruiters = s => masteryOf(s) ? ownsTalent(s, 'veteran-recruiters') : !!s.e5.m4.owned.recruiters;

// ---- commands -------------------------------------------------------------------------------
const between = s => { if (s.championshipFoundation.activeId) throw Error('Mastery cannot be changed during a championship.'); };
export function masteryCommit(s, {owned}, hooks = {}) {
  between(s);
  const m = masteryOf(s);
  if (!m) throw Error('This career has no Mastery');
  if (!owned || typeof owned !== 'object' || Array.isArray(owned)) throw Error('Invalid Mastery build');
  const hadRecruiters = ownsTalent(s, 'veteran-recruiters');
  const {grants} = commit(m, owned, {inChampionship: false});
  let gold = 0;
  for (const g of grants) gold += GRANT_GOLD[g] ?? 0;
  s.career.treasury += gold;
  if (!hadRecruiters && ownsTalent(s, 'veteran-recruiters')) hooks.addRecruiter?.(s);
  return {cost: buildCost(m.owned), grants, gold};
}
export function masteryExchange(s, {itemId}) {
  between(s);
  const item = buyExchange(masteryOf(s), itemId);
  if (item.gold) s.career.treasury += item.gold;
  if (item.reputation && s.m6.renown) bonusReputation(s, item.reputation, item.name);
  return {itemId, cost: item.cost};
}
// Presets store configurations only (never points). Loading one is an ordinary masteryCommit of its build.
export function masteryPresetSave(s, {name, owned}) { between(s); savePreset(masteryOf(s), String(name ?? '').trim(), owned); return {name}; }
export function masteryPresetDelete(s, {name}) { between(s); deletePreset(masteryOf(s), name); return {name}; }
export function masteryPresetRename(s, {name, newName}) { between(s); renamePreset(masteryOf(s), name, String(newName ?? '').trim()); return {name, newName}; }
export function earnMastery(s, amount) { const m = masteryOf(s); if (m && amount > 0) earn(m, amount); }
export {validateMastery};
