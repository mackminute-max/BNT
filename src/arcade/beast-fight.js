// Beast-to-beast fighting (Mack 2026-12-05, pending item 9). Rules only: the bite and kick
// animations for all nine species come with the Arcade polish step; until then the attacking
// beast uses the existing surge (bite) and buck (kick) motions.
//
// When: Combat races only (Combat Series races, Combat Practice and arena Death Matches).
//   Off in Honors Racing and in jousts. Beasts do it on their own; the player decides by where
//   they put the turnout.
// Where: a rival's beasts alongside in the next lane. Level with yours, your beasts bite.
//   Pressing on your beasts' hindquarters from just behind, your beasts kick.
// How often: each turnout's beasts may strike about once every 2 to 3.5 seconds at most; the
//   urge to strike falls with the pair's Discipline (an unruly pair lashes out more).
// What it hurts: the rival's beasts (the near beast takes most of it), plus a little of their
//   wind (in-race stamina). Damage grows with the attacker's Power and is cut by the target's
//   Toughness. Biters (Crown Boar, Dire Wolf, Wingless Drake) bite harder and kick softer;
//   every other species kicks harder and bites softer. Savage Assault adds 20%.
// What it costs: the attacker's beasts spend Endurance and a little stamina on every strike.
import {tuneGroup} from '../config/tuning.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const BITERS = Object.freeze(['B03', 'B07', 'B08']);
export const BEAST_FIGHT = tuneGroup('combat', 'beasts', 'Beast bites and kicks', {
  lateral: [1.2, 3.6], // lane gap (m) between the two turnouts' centre lines
  bite: 2.2,           // longitudinal gap (m) for "level": |f| up to this
  kick: [-5.2, -2.2],  // the rival's turnout this far behind (m)
  minSpeed: 6,
  urge: 0.7,           // strikes a second while in reach, at Discipline 50 (x temper)
  cooldown: [2, 3.5],
  dmg: 3,
  stamina: 3,          // the attacker's wind spent per strike
  spook: 5,            // the target's wind lost per strike
}, [
  ['dmg', 'Bite or kick damage', 0, 15, 0.1], ['urge', 'Strikes a second while in reach (Discipline 50)', 0, 3, 0.05],
  ['cooldown.0', 'Shortest gap between strikes (s)', 0.2, 10, 0.1], ['cooldown.1', 'Longest gap between strikes (s)', 0.2, 12, 0.1],
  ['bite', 'Bite reach (level, m)', 0, 6, 0.1], ['lateral.0', 'Closest lane gap for a strike (m)', 0, 4, 0.1], ['lateral.1', 'Widest lane gap for a strike (m)', 0.5, 8, 0.1],
  ['minSpeed', 'Lowest speed for a strike', 0, 30, 0.5], ['stamina', 'Attacker stamina per strike', 0, 20, 0.5], ['spook', 'Target stamina lost per strike', 0, 30, 0.5],
]);
Object.freeze(BEAST_FIGHT);

export const beastFightAllowed = ({combat, joust}) => !!combat && !joust;
export const preferredStrike = species => BITERS.includes(species) ? 'bite' : 'kick';
// q = the rival's position relative to the attacker: f ahead (+) or behind (-), l to the side
export function beastReach(q) {
  const l = Math.abs(q.l), B = BEAST_FIGHT;
  if (l < B.lateral[0] || l > B.lateral[1]) return null;
  if (Math.abs(q.f) <= B.bite) return 'bite';
  if (q.f >= B.kick[0] && q.f <= B.kick[1]) return 'kick';
  return null;
}
export const beastTemper = discipline => clamp(1.3 - (Number(discipline) || 50) / 100, 0.4, 1.2);
export const strikeChance = (discipline, dt) => clamp(BEAST_FIGHT.urge * beastTemper(discipline) * dt, 0, 1);
export function strikeDamage(att, def, kind) {
  const style = kind === preferredStrike(att.species) ? 1.25 : 0.8;
  const power = 1 + ((Number(att.power) || 50) - 50) * 0.012;
  const tough = 1 - clamp(((Number(def.toughness) || 50) - 50) * 0.005, -0.25, 0.25);
  return Math.max(1.5, BEAST_FIGHT.dmg * style * power * tough);
}
