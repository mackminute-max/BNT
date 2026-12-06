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
  };
  out.active = Object.values(m).some((v) => num(v) !== 0);
  return out;
}
export const NO_MASTERY = Object.freeze(masteryEffects(null));

// Staff race modifiers (Stage 3): resolved and capped in management when the Series was entered
// (x.m6.staff.race, fractions: gains for top/accel/grip/dealt/strategy, reductions for
// drain/strain/wear/taken). A separate source group, so they multiply with Mastery.
const STAFF_CAPS = {top: 0.15, accel: 0.15, grip: 0.2, drain: 0.25, strain: 0.25, wear: 0.25, taken: 0.25, dealt: 0.2, strategy: 0.25};
export function withStaff(m, staff) {
  const s = staff && typeof staff === 'object' ? staff : {}, g = (k) => clamp(num(s[k]), 0, STAFF_CAPS[k]);
  if (!Object.keys(STAFF_CAPS).some((k) => g(k) > 0)) return m;
  return {...m, top: m.top * (1 + g('top')), accel: m.accel * (1 + g('accel')), grip: m.grip * (1 + g('grip')),
    dealt: m.dealt * (1 + g('dealt')), taken: m.taken * (1 - g('taken')), wear: m.wear * (1 - g('wear')), strain: m.strain * (1 - g('strain')), drain: m.drain * (1 - g('drain')),
    stratEffect: m.stratEffect + g('strategy'), active: true};
}
