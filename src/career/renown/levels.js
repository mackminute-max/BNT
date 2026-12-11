import {tuneGroup} from '../../config/tuning.js';
import {overall} from './ledger.js';
// Renown Levels (Mack 2026-12-11, Career Progression & Tutorial handoff v1.1, fitted to the live systems).
// A Renown Level is a lookup on Overall Renown, which is never lowered (spending Reputation changes only the
// wallet), so a level can never go down. Levels open systems one at a time (UNLOCK below) and, from
// MP_FROM on, each new level pays Mastery Points once. The career stores the highest level already paid
// (s.m6.renown.level.paid), so a reload, a replay or several levels crossed at once pay exactly once.
//
// Balance pass focus (Mack 2026-12-11): Mastery Point pace. MP now comes mostly from levels after 10, so
// STEP (Renown per level after the table) is the main dial; it lives in Dev Tools > Progression.
export const LEVEL_RULES = 'bnt-renown-levels-v1';

// Overall Renown needed for Levels 1..10 (index 0 = Level 1). Past the table every level costs STEP more.
export const THRESHOLDS = tuneGroup('progression', 'levels', 'Renown Levels: Overall Renown needed', [3, 12, 25, 40, 60, 80, 105, 130, 160, 200],
  Array.from({length: 10}, (_, i) => [String(i), `Level ${i + 1}`, 0, 2000, 1]));
export const PACE = tuneGroup('progression', 'pace', 'Mastery Points from Renown Levels (balance pass focus)', {step: 30, mpFrom: 10, mpPerLevel: 1, seriesWinMp: 1, longGoalMp: 1, shortGoalMp: 0}, [
  ['step', 'Renown per level after Level 10', 5, 300, 1],
  ['mpFrom', 'First level that pays Mastery Points', 1, 30, 1],
  ['mpPerLevel', 'Mastery Points per level', 0, 5, 1],
  ['seriesWinMp', 'Bonus MP for winning a 9-race Series (completion card choice)', 0, 5, 1],
  ['longGoalMp', 'MP per Long Term Goal', 0, 5, 1],
  ['shortGoalMp', 'MP per Short Term Goal', 0, 5, 1],
]);
// Level each system opens at. Systems not listed here (Town, Infirmary, Recruitment Hall, Alchemy Laboratory,
// Enchanting Chamber, Reputation upgrades, Invitationals, special events, Practice Track) are never level-gated.
export const UNLOCK = tuneGroup('progression', 'unlocks', 'Renown Level each system opens at', {
  goals: 1, series5: 2, renownGoals: 3, bunkhouse: 4, stableStaff: 4, barn: 5, workshop: 6, yard: 7, training: 7,
  fieldStaff: 8, series7: 9, series9: 10, mastery: 10, sponsorships: 15,
}, [
  ['goals', 'Long and Short Term Goals', 0, 30, 1], ['series5', '5-race Series (replaces the 3-race Series)', 0, 30, 1],
  ['renownGoals', 'Renown Goals (faction Goals)', 0, 30, 1], ['bunkhouse', 'Bunk House building', 0, 30, 1],
  ['stableStaff', 'Hiring stable-based Specialists', 0, 30, 1], ['barn', 'Barn building', 0, 30, 1],
  ['workshop', 'Workshop building', 0, 30, 1], ['yard', 'Training Yard building', 0, 30, 1], ['training', 'Training', 0, 30, 1],
  ['fieldStaff', 'Hiring field-based Specialists', 0, 30, 1], ['series7', '7-race Series', 0, 30, 1],
  ['series9', '9-race Series and national Championships', 0, 30, 1], ['mastery', 'Mastery', 0, 30, 1],
  ['sponsorships', 'Sponsorships (held: no system yet)', 0, 60, 1],
]);
export const UNLOCK_NAMES = Object.freeze({
  goals: 'Long and Short Term Goals', series5: '5-race Series', renownGoals: 'Renown Goals', bunkhouse: 'Bunk House',
  stableStaff: 'Stable-based Specialists', barn: 'Barn', workshop: 'Workshop', yard: 'Training Yard', training: 'Training',
  fieldStaff: 'Field-based Specialists', series7: '7-race Series', series9: '9-race Series', mastery: 'Mastery', sponsorships: 'Sponsorships',
});
// Systems actually opened by a level (Sponsorships waits for its system: Mack 2026-12-11).
const LIVE = Object.keys(UNLOCK_NAMES).filter(k => k !== 'sponsorships');
export const FACILITY_UNLOCK = Object.freeze({bunkhouse: 'bunkhouse', barn: 'barn', workshop: 'workshop', yard: 'yard'});

// ---- pure level maths ----------------------------------------------------------------------------
export const thresholdOf = level => level <= 0 ? 0 : level <= THRESHOLDS.length ? THRESHOLDS[level - 1] : THRESHOLDS.at(-1) + (level - THRESHOLDS.length) * Math.max(1, PACE.step);
export function levelFor(renown) {
  let lv = 0;
  for (let i = 0; i < THRESHOLDS.length; i++) if (renown >= THRESHOLDS[i]) lv = i + 1;
  if (lv === THRESHOLDS.length) lv += Math.floor((renown - THRESHOLDS.at(-1)) / Math.max(1, PACE.step));
  return lv;
}
export const mpForLevel = level => level >= PACE.mpFrom ? PACE.mpPerLevel : 0;
export const mpBetween = (from, to) => { let n = 0; for (let l = from + 1; l <= to; l++) n += mpForLevel(l); return n; };
export const unlocksAt = level => LIVE.filter(k => UNLOCK[k] === level);

// ---- career reads (s is a career state; careers without the Renown section count as fully open) ----------
export const renownLevel = s => s?.m6?.renown ? levelFor(overall(s.m6.renown.ledger)) : Infinity;
export const opened = (s, key) => renownLevel(s) >= UNLOCK[key];
export const lockText = key => `${UNLOCK_NAMES[key]} opens at Renown Level ${UNLOCK[key]}.`;
export function requireLevel(s, key) { if (!opened(s, key)) throw Error(lockText(key)); }
export function levelProgress(s) {
  const r = s.m6.renown, have = overall(r.ledger), level = levelFor(have), from = thresholdOf(level), to = thresholdOf(level + 1);
  return {level, renown: have, from, to, need: to - have, next: unlocksAt(level + 1), paid: r.level?.paid ?? 0};
}

// Series length gates. Local Series: the 3-race Series is offered only until the 5-race Series opens
// (it replaces it); 7 and 9-race Series are added beside it. Every 9-race Series (local or national
// Championship) needs series9. The First Dustroad Cup and special events are never level-gated.
export function seriesGate(s, d) {
  const type = d?.m6?.type, races = d?.offer?.value?.schedule?.length ?? 0;
  if (!s?.m6?.renown || !['local', 'prestige'].includes(type)) return null;
  if (type === 'local' && races <= 3) return opened(s, 'series5') ? 'The 3-race Series is replaced by the 5-race Series.' : null;
  const key = races >= 9 ? 'series9' : races >= 7 ? 'series7' : 'series5';
  return opened(s, key) ? null : lockText(key);
}
// Board entries the player should see: the replaced 3-race Series is hidden; locked longer ones stay
// visible (marked by the caller with seriesGate) so the player can see what is coming.
export const seriesShown = (s, d) => !(d?.m6?.type === 'local' && (d.offer?.value?.schedule?.length ?? 0) <= 3 && opened(s, 'series5'));

// Specialist employment: stable-based (a workplace facility) from stableStaff, field-based from fieldStaff.
export const staffKey = workplace => workplace ? 'stableStaff' : 'fieldStaff';

// ---- save section: s.m6.renown.level = {version, rules, paid, base} ---------------------------------
// paid: highest level whose MP has been paid. base: the level the career held when the section was made
// (0 for new careers). The WBNT level broadcasts play for levels above base only, so an older career is
// not flooded with announcements for levels it reached before this update.
export const initialLevel = () => ({version: 1, rules: LEVEL_RULES, paid: 0, base: 0});
export function validateLevel(r) {
  const v = r.level;
  if (v === undefined) return;
  const ok = n => Number.isSafeInteger(n) && n >= 0;
  if (!v || Object.keys(v).sort().join() !== 'base,paid,rules,version' || v.version !== 1 || v.rules !== LEVEL_RULES || !ok(v.paid) || !ok(v.base)) throw Error('Invalid Renown Level section');
}
// Called after every command (transactM6). Older careers get the section on first use: they are paid the
// MP for every level they already hold from MP_FROM on, once (no retroactive MP below MP_FROM).
export function levelAfterCommand(s, earn) {
  const r = s.m6?.renown;
  if (!r) return null;
  const now = levelFor(overall(r.ledger));
  if (!r.level) r.level = {version: 1, rules: LEVEL_RULES, paid: 0, base: now};
  const v = r.level;
  if (now <= v.paid) return null;
  const mp = mpBetween(v.paid, now), from = v.paid;
  v.paid = now;
  if (mp > 0) earn(s, mp);
  return {from, to: now, mp};
}
