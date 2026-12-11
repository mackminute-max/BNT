// Rival shadow packages (pre-balance plan S1, audit decision D1 B, Mack 2026-12-10).
// The player's Mastery, Staff and Chariot Fittings multiply their arcade race numbers (top speed can
// reach about +38%), while rivals only had the flat rating offsets of rival-strength.js. Each rival
// stable now races with a hidden package of its own, frozen when a Series is entered:
//  - a Mastery part, in the same 'race.*' keys the player's Mastery sends (arcade/mastery.js
//    masteryEffects, same caps), and
//  - a Staff and Fittings part, in the same race channel as x.m6.staff.race (withStaff, same caps).
// So rivals and player go through the same multiplier groups and the same caps.
//
// Size: a budget by Series tier (what a Stable that invests about as the tier expects would have),
// times the stable's own investment (signature rivals 1.0, Rich ones 1.15, local entrants 0.85),
// times the difficulty's 'shadow' scale (Easy 0.7, Hard 1, Champion 1.15). A focus spreads the
// budget: Speed, Handling, Combat or Endurance. A signature (persistent) rival's focus follows its
// racing style, so "Brutal" teams run a Combat program; a local entrant's focus is drawn from its id.
// The player's investment still counts: a Stable that spends well beats the tier's budget, and the
// next tier's rivals have caught up.
//
// Frozen in x.m6.shadow[entrantId] = {focus, tier, scale, mods, staff}; the race packet carries it per
// entrant (management/career-race/host.js), the arcade applies it in field.js. A Series frozen before
// this rule has no x.m6.shadow and races as before.
import {fingerprint} from '../cycles/contracts.js';
import {difficultyRules} from '../../config/difficulty.js';
import {tuneGroup,tuneValue} from '../../config/tuning.js';
import {isSupply} from '../../arcade/consumables.js';
export const SHADOW_RULES = 'm6-rival-shadow-v1';
// Budgets at 100% (Hard), fractions: mastery = the main Mastery gain, staff = the main Staff/Fittings gain.
// The intro Cup is the player's first Series: nobody has invested yet.
const BUDGET = {
  intro: {mastery: 0, staff: 0},
  dustroad: {mastery: 0.03, staff: 0.02},
  ironwheel: {mastery: 0.06, staff: 0.04},
  bannerfall: {mastery: 0.09, staff: 0.06},
  crownfire: {mastery: 0.13, staff: 0.09},
  'thunder-crown': {mastery: 0.17, staff: 0.12},
};
const INVEST = {signature: 1, rich: 1.15, local: 0.85};
const TIER_NAMES = {intro: 'intro Cup', dustroad: 'Dustroad', ironwheel: 'Ironwheel', bannerfall: 'Bannerfall', crownfire: 'Crownfire', 'thunder-crown': 'Thunder Crown'};
tuneGroup('racing', 'shadow', 'Rival shadow packages (budget by Series tier, at Hard)', BUDGET, Object.keys(BUDGET).filter((k) => k !== 'intro').flatMap((k) => [
  [k + '.mastery', `${TIER_NAMES[k]}: rival Mastery gain`, 0, 0.2, 0.005],
  [k + '.staff', `${TIER_NAMES[k]}: rival Staff and Fittings gain`, 0, 0.15, 0.005],
]));
tuneGroup('racing', 'shadow-invest', 'Rival shadow packages: how much each kind of stable invests (x)', INVEST, [
  ['signature', 'Signature rival stables', 0, 2, 0.05], ['rich', 'Rich signature stables', 0, 2, 0.05], ['local', 'Local entrants', 0, 2, 0.05],
]);
// Each focus: weights on the Mastery budget (race.* keys) and on the Staff/Fittings budget (channel keys).
// Reductions (taken, wear, drain, strain) are positive here, as in the staff channel.
export const SHADOW_FOCUS = Object.freeze({
  speed: {name: 'Speed program', text: 'Light racing fittings, a trainer who drives the beasts for pace, Mastery in top speed.',
    mastery: {'beast.topSpeed.pct': 0.6, 'chariot.topSpeed.pct': 0.4, 'beast.accel.pct': 0.5, 'chariot.accel.pct': 0.3, 'beast.handling.pct': 0.3, 'chariot.handling.pct': 0.2, 'driver.consistency.pct': 0.3},
    staff: {top: 1, accel: 0.8, grip: 0.5, steer: 0.3, drain: 0.3}},
  handling: {name: 'Handling program', text: 'Balanced fittings, a driving coach, Mastery in grip and control.',
    mastery: {'beast.topSpeed.pct': 0.4, 'chariot.topSpeed.pct': 0.3, 'beast.accel.pct': 0.4, 'chariot.accel.pct': 0.2, 'beast.handling.pct': 0.6, 'chariot.handling.pct': 0.5, 'driver.consistency.pct': 0.7},
    staff: {top: 0.7, accel: 0.6, grip: 1.1, steer: 0.8, stability: 0.8}},
  combat: {name: 'Combat program', text: 'Spiked and armoured fittings, a bruiser crew, Mastery in damage.',
    mastery: {'beast.topSpeed.pct': 0.35, 'chariot.topSpeed.pct': 0.25, 'beast.accel.pct': 0.4, 'chariot.accel.pct': 0.3, 'beast.handling.pct': 0.3, 'chariot.handling.pct': 0.3, 'damageDealt.pct': 1.2, 'damageTaken.pct': -0.8},
    staff: {top: 0.6, accel: 0.7, grip: 0.6, dealt: 1.3, taken: 1, protection: 1.2, contact: 1}},
  endurance: {name: 'Endurance program', text: 'Hard-wearing fittings, a beast doctor and a wheelwright, Mastery in stamina.',
    mastery: {'beast.topSpeed.pct': 0.45, 'chariot.topSpeed.pct': 0.3, 'beast.accel.pct': 0.35, 'chariot.accel.pct': 0.25, 'beast.handling.pct': 0.35, 'chariot.handling.pct': 0.3, 'beast.stamina.pct': 1.2, 'chariot.durability.pct': 1, 'driver.strain.pct': -0.6},
    staff: {top: 0.8, accel: 0.6, grip: 0.7, drain: 1.3, wear: 1.3, strain: 1, wearRate: 1}},
});
const FOCUS_IDS = Object.keys(SHADOW_FOCUS);
// Race supplies (pre-balance C1): from this tier up a rival carries the supply its program would
// stock (consumables.js), and uses it under the same rules as the player. Signature (regular) teams
// at Crownfire and above carry a Ward Charm instead. 0 = never; 1 Dustroad ... 5 Thunder Crown.
const TIER_RANK = {intro: 0, dustroad: 1, ironwheel: 2, bannerfall: 3, crownfire: 4, 'thunder-crown': 5};
export const SHADOW_SUPPLY = {speed: 'harness', handling: 'salts', combat: 'straps', endurance: 'grease'};
export const SUPPLY_FROM = tuneValue('racing', 'shadow-supply', 'Rival race supplies', 'fromTier', 2, 'Rivals carry a race supply from Series tier (1 Dustroad to 5 Thunder Crown; 6 = never)', 1, 6, 1);
const supplyFor = (tier, focus, kind) => {
  const n = TIER_RANK[tier] ?? 0;
  if (n < SUPPLY_FROM) return null;
  return kind === 'signature' && n >= 4 ? 'charm' : SHADOW_SUPPLY[focus] ?? null;
};
// a signature rival's racing style (m6/rivalry.js STYLES) picks its program
const STYLE_FOCUS = {brutal: 'combat', precise: 'handling', rich: 'speed', dirty: 'endurance'};
const round = (v) => Math.round(v * 1000) / 1000;
export const shadowTier = (tier, intro = false) => (intro ? 'intro' : Object.hasOwn(BUDGET, tier) ? tier : 'dustroad');
export function shadowFocus(entrantKey, style = null) {
  if (STYLE_FOCUS[style]) return STYLE_FOCUS[style];
  return FOCUS_IDS[parseInt(fingerprint([SHADOW_RULES, 'focus', entrantKey]).slice(0, 8), 16) % FOCUS_IDS.length];
}
// The package for one rival. kind: 'signature' (a nation's regular team), 'local' or 'replacement'.
export function shadowPackage({tier, intro = false, difficulty = 'easy', focus, kind = 'local', style = null}) {
  const t = shadowTier(tier, intro), b = BUDGET[t], f = SHADOW_FOCUS[focus] ?? SHADOW_FOCUS.speed;
  const invest = kind === 'signature' ? (style === 'rich' ? INVEST.rich : INVEST.signature) : INVEST.local;
  const scale = round(invest * (difficultyRules(difficulty).shadow ?? 1));
  const mods = {}, staff = {};
  if (b.mastery > 0 && scale > 0) for (const [k, w] of Object.entries(f.mastery)) { const v = round(b.mastery * w * scale); if (v) mods['race.' + k] = v; }
  if (b.staff > 0 && scale > 0) for (const [k, w] of Object.entries(f.staff)) { const v = round(b.staff * w * scale); if (v) staff[k] = v; }
  const fid = FOCUS_IDS.includes(focus) ? focus : 'speed', item = supplyFor(t, fid, kind);
  return {version: 1, rules: SHADOW_RULES, focus: fid, tier: t, scale, mods, staff, ...(item ? {item} : {})};
}
// Freeze one rival entrant's package into the Series.
export function freezeShadow(x, entrantId, {tier, intro, kind, style = null}) {
  const focus = shadowFocus(kind === 'signature' ? x.m6.names?.[entrantId]?.organizationId ?? entrantId : entrantId, kind === 'signature' ? style : null);
  (x.m6.shadow ??= {})[entrantId] = shadowPackage({tier, intro, difficulty: x.m6.difficulty, focus, kind, style});
  return x.m6.shadow[entrantId];
}
// What the Rival Stables ledger shows: the program and its headline gains (approximate, rounded).
export function shadowSummary(pkg) {
  if (!pkg) return null;
  const f = SHADOW_FOCUS[pkg.focus] ?? SHADOW_FOCUS.speed, m = pkg.mods ?? {}, st = pkg.staff ?? {}, g = (k) => m['race.' + k] ?? 0;
  const pct = (v) => Math.round(v * 100);
  const top = (1 + g('beast.topSpeed.pct') + g('chariot.topSpeed.pct')) * (1 + (st.top ?? 0)) - 1;
  const grip = (1 + g('beast.handling.pct') + g('chariot.handling.pct')) * (1 + (st.grip ?? 0)) - 1;
  return {focus: pkg.focus, name: f.name, text: f.text, top: pct(top), grip: pct(grip), tier: TIER_NAMES[pkg.tier] ?? pkg.tier};
}
export function validateShadow(x) {
  const sh = x?.m6?.shadow;
  if (sh === undefined) return;
  if (!sh || typeof sh !== 'object' || Array.isArray(sh)) throw Error('Invalid rival shadow packages');
  for (const [id, p] of Object.entries(sh)) {
    if (!p || p.version !== 1 || !FOCUS_IDS.includes(p.focus) || !Object.hasOwn(BUDGET, p.tier) || !Number.isFinite(p.scale)) throw Error('Invalid rival shadow package ' + id);
    if (p.item !== undefined && !isSupply(p.item)) throw Error('Invalid rival shadow package ' + id);
    for (const o of [p.mods, p.staff]) if (!o || typeof o !== 'object' || Object.values(o).some((v) => !Number.isFinite(v) || Math.abs(v) > 1)) throw Error('Invalid rival shadow package ' + id);
  }
}
