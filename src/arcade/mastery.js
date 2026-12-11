// Mastery race modifiers (Step 2): management freezes the player's summed 'race.*' Mastery effects
// into the championship (x.m4.terms.race) and sends them in the race packet. This turns them into
// the arcade's own numbers. All inputs are fractions (0.04 = +4%); bounds follow the Mastery rules.
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function masteryEffects(race, {format = 'Pure'} = {}) {
  const m = race && typeof race === 'object' ? race : {}, g = (k) => num(m['race.' + k]);
  const combat = format === 'Combat', best = g('team.best.pct'), team = g('team.cohesion.pct');
  const honors = combat ? 0 : g('honors.handling.pct');
  const out = {
    // handling scales (multiply the arcade handling values)
    top: 1 + clamp(g('beast.topSpeed.pct') + g('chariot.topSpeed.pct') + best, -0.2, 0.2),
    accel: 1 + clamp(g('beast.accel.pct') + g('chariot.accel.pct') + g('team.start.pct') + best, -0.2, 0.25),
    grip: 1 + clamp(g('beast.handling.pct') + g('chariot.handling.pct') + g('beast.pairing.pct') + team + honors + best, -0.2, 0.25),
    steer: 1 + clamp(g('driver.consistency.pct') + g('beast.pairing.pct') + best, -0.2, 0.2),
    // race-time multipliers (applied after Strategy modifiers)
    dealt: 1 + clamp(g('damageDealt.pct') + (combat ? g('combat.damageDealt.pct') : 0), -0.5, 0.5),
    taken: 1 + clamp(g('damageTaken.pct') + g('beast.damageTaken.pct'), -0.4, 0.4),
    wear: 1 - clamp(g('chariot.durability.pct'), -0.3, 0.3),
    strain: 1 + clamp(g('driver.strain.pct'), -0.5, 0.5),
    drain: 1 - clamp(g('beast.stamina.pct'), -0.3, 0.4),
    // late-lap speed bonus and extra Strategy uses are read by the race
    lateLap: clamp(g('team.lateLap.pct'), 0, 0.2),
    stratEffect: clamp(g('strategy.effect.pct') + g('tactics.bonus.pct'), 0, 0.4),
    abilityEffect: clamp(g('ability.effect.pct'), 0, 0.3),
    // the four race keys wired in pre-balance R2: cooldown (negative = shorter ram and weapon recovery),
    // response (a longer incident warning and a surer answer), fatigue onset (beasts tire later),
    // team strategy (a burst of speed after each Active Power; the player no longer changes Strategy in a race)
    cooldown: clamp(g('ability.cooldown.pct'), -0.3, 0),
    response: clamp(g('response.pct'), 0, 0.3),
    fatigueOnset: clamp(g('beast.fatigueOnset.pct'), 0, 0.3),
    teamStrategy: clamp(g('team.strategy.pct'), 0, 0.1),
  };
  out.active = Object.values(m).some((v) => num(v) !== 0);
  return out;
}
export const NO_MASTERY = Object.freeze(masteryEffects(null));

// Staff race modifiers (Stage 3) and Chariot Fittings (Stage 4): resolved and capped in management
// when the Series was entered (x.m6.staff.race, fractions: gains for top/accel/grip/steer/dealt/
// strategy, reductions for drain/strain/wear/taken). Equipment and staff are separate source groups,
// so they multiply with Mastery here. Fittings can carry drawbacks, so values are signed (a negative
// gain slows, a negative reduction costs more), floored at -50%. The other fitting hooks travel in
// m.fit and are read by race.js (fv); absorb and repair are points.
const STAFF_CAPS = {top: 0.15, accel: 0.15, grip: 0.2, steer: 0.2, drain: 0.25, strain: 0.25, wear: 0.25, taken: 0.25, dealt: 0.2, strategy: 0.25};
const FIT_CAPS = {brake: 0.2, rough: 0.2, surge: 0.15, stability: 0.2, rolling: 0.2, protection: 0.25, contact: 0.2, weapon: 0.2, itemStr: 0.25, itemDur: 0.25,
  wearRate: 0.25, wearHealthy: 0.25, collision: 0.25, driverHit: 0.25, beastHit: 0.25, disrupt: 0.25, absorb: 10, repair: 8};
const POINTS = ['absorb', 'repair'];
export function withStaff(m, staff) {
  const s = staff && typeof staff === 'object' ? staff : {}, g = (k) => clamp(num(s[k]), -0.5, STAFF_CAPS[k]);
  const fit = {};
  for (const [k, cap] of Object.entries(FIT_CAPS)) { const v = clamp(num(s[k]), POINTS.includes(k) ? 0 : -0.5, cap); if (v) fit[k] = v; }
  const any = Object.keys(STAFF_CAPS).some((k) => g(k) !== 0) || Object.keys(fit).length > 0;
  if (!any) return m;
  return {...m, top: m.top * (1 + g('top')), accel: m.accel * (1 + g('accel')), grip: m.grip * (1 + g('grip')), steer: m.steer * (1 + g('steer')),
    dealt: m.dealt * (1 + g('dealt')), taken: m.taken * (1 - g('taken')), wear: m.wear * (1 - g('wear')), strain: m.strain * (1 - g('strain')), drain: m.drain * (1 - g('drain')),
    stratEffect: m.stratEffect + Math.max(0, g('strategy')), fit: Object.keys(fit).length ? fit : null, active: true};
}
// Stability, rolling efficiency and protection are chariot ratings: fittings scale the stock rating
// (before the field comparison) for the player's turnout only.
export function fitRatings(ru, fit) {
  if (!fit || !(fit.stability || fit.rolling || fit.protection)) return ru;
  const c = ru?.chariot ?? {}, r = (k, f) => Number.isFinite(Number(c[k])) ? clamp(Number(c[k]) * (1 + (f || 0)), 0, 100) : c[k];
  return {...ru, chariot: {...c, stability: r('stability', fit.stability), rollingEfficiency: r('rollingEfficiency', fit.rolling), protection: r('protection', fit.protection)}};
}
