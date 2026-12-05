// Endurance, Nerve and Wear (Mack 2026-12-05, pending items 24 and 25).
// The career keeps its old internal fields (beast fatigue, driver strain, chariot wear, all 0 = fresh).
// The player sees each as a meter that starts full at 100 and drains toward empty:
//   Endurance = 100 - fatigue (beasts), Nerve = 100 - strain (driver), Wear = 100 - wear (chariot).
// Their effects keep the same direction and size as before; only the presentation flips.
// What is new is that all three now drain during a live race and carry back to the career,
// The biggest Endurance costs are the whip, being rammed or hit by a rival, and the beast-straining
// Active Abilities (item 48).
import {tuneGroup} from '../config/tuning.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const METER_RULES = tuneGroup('racing', 'meters', 'Endurance, Nerve and Wear', {
  // Endurance spent per second of racing, and extra per second of whipping. Item 48 (Mack 2026-12-05:
  // three ordinary races left the beasts on 24 Endurance) lowers every cost: base 0.04 -> 0.02 and
  // whip 0.9 -> 0.4 (was 0.08 and 0.6 before Step 1). The whip stays the biggest drain.
  endBase: 0.02,
  endWhip: 0.4,
  // one-off Endurance costs: Active Abilities that make the beasts work harder (6 and 4 before item 48),
  // and each bite or kick at a rival's beasts (item 9; 1.5 before item 48)
  endAbility: {thunder: 4, savage: 3},
  endBeastAttack: 1,
  // Endurance lost per point of damage from a rival: rams, bumps, weapon blows and beast bites
  // (item 48: being rammed and being hit in combat cost Endurance as well as health).
  // Walls, debris and wreckage cost health only.
  endHit: 0.06,
  endHitFrom: Object.freeze(['ram', 'bump', 'weapon', 'beast']),
  // Nerve lost per point of damage the turnout takes (scaled by the driver's own steadiness)
  nerveHit: 0.25,
  // Wear per second of racing at full pace, and per point of damage the chariot takes
  wearTime: 0.02,
  wearHit: 0.15,
}, [
  ['endBase', 'Endurance per second of racing', 0, 0.2, 0.005], ['endWhip', 'Extra Endurance per second of whipping', 0, 2, 0.01],
  ['endAbility.thunder', 'Endurance for Thunder Burst', 0, 20, 0.5], ['endAbility.savage', 'Endurance for Savage Assault', 0, 20, 0.5],
  ['endBeastAttack', 'Endurance per bite or kick', 0, 10, 0.1], ['endHit', 'Endurance per point of damage from a rival', 0, 0.5, 0.005],
  ['nerveHit', 'Nerve per point of damage taken', 0, 1.5, 0.01], ['wearTime', 'Wear per second at full pace', 0, 0.2, 0.005], ['wearHit', 'Wear per point of chariot damage', 0, 1, 0.01],
]);
Object.freeze(METER_RULES.endAbility); Object.freeze(METER_RULES);

export const meterOf = internal => clamp(100 - (Number(internal) || 0), 0, 100);
export const endurance = fatigue => meterOf(fatigue);
export const nerve = strain => meterOf(strain);
export const wearLeft = wear => meterOf(wear);
// meter colour: green while above two thirds, yellow to one third, then orange
export const meterColour = v => v > 200 / 3 ? '#6fbf5a' : v > 100 / 3 ? '#e8c832' : '#e8772a';

// the beasts' Stamina rating (the old Endurance attribute) slows the drain: -15% at 80, +15% at 20
export const staminaDrain = rating => clamp(1.25 - (Number(rating) || 50) / 200, 0.75, 1.25);
// how much of a driver's steadiness damage gets past: the driver's own rating cuts the loss
export const nerveLoss = (amount, rating, mod = 1) => Math.max(0, amount) * METER_RULES.nerveHit * clamp(1.3 - (Number(rating) || 50) / 100, 0.3, 1.3) * mod;
// a shaken driver: the in-race wobble (0..1) a drained Nerve adds
export const shaken = liveNerve => 1 - clamp(liveNerve, 0, 100) / 100;
// Endurance spent this race costs pace the same way starting fatigue does (up to -10% at empty),
// and slows getting the wind back (up to -30%)
export const enduranceTop = used => 1 - clamp(used, 0, 100) * 0.001;
export const enduranceRegen = used => clamp(1 - clamp(used, 0, 100) * 0.003, 0.7, 1);
// spent beasts get less from the whip: full burst above 20 Endurance, half at empty
export const whipBurst = liveEnd => liveEnd >= 20 ? 1 : 0.5 + clamp(liveEnd, 0, 20) / 40;
// a worn chariot: up to -5% top speed and +30% damage to the chariot at empty Wear
export const wearTop = liveWear => 1 - 0.05 * shaken(liveWear);
export const wearTaken = liveWear => 1 + 0.3 * shaken(liveWear);
