import {tuneGroup} from '../config/tuning.js';
// Strategies in the live race. The arcade keeps them simple (Mack 2026-11-29): three
// settings, Offensive, Neutral and Defensive, whose meaning depends on the race type.
// Picked with the d-pad (up/down) during a race; rival coaches use the same three.
import {STRATEGIES,STRATEGY_NAMES} from '../sim/strategies.js';
export {STRATEGIES,STRATEGY_NAMES};
const svg = (body) => `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const STRATEGY_ICONS = {
  flame: svg('<path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-2 4-3 5-1-2-2-3-2-6-3 3-5 7-5 11 0 4 3 7 7 7z"/>'),
  leaf: svg('<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>'),
  arrows: svg('<path d="M4 12h16M14 6l6 6-6 6M10 6 4 12l6 6"/>'),
  wind: svg('<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h8"/>'),
  wall: svg('<rect x="3" y="5" width="18" height="14"/><path d="M3 12h18M9 5v7M15 12v7"/>'),
  shield: svg('<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5l-8-3z"/>'),
  swords: svg('<path d="m4 4 12 12"/><path d="m20 4-12 12"/><path d="m14 18 4 4M10 18l-4 4"/>'),
  anchor: svg('<circle cx="12" cy="5" r="2"/><path d="M12 7v14M6 13H4a8 8 0 0 0 16 0h-2"/>'),
};
// the two non-neutral settings for each race type
export const ARCADE_STRATEGIES = Object.freeze({
  'Push the Pace': { side: 'off', honors: true, icon: 'flame', gain: 'Slipstream doubled, beasts tire 25% slower while drafting; in clean air +9% top speed, +12% acceleration', cost: 'Beasts tire 60% faster in clean air' },
  'Hold Position': { side: 'def', honors: true, icon: 'wall', gain: 'No slipstream for rivals behind, beasts tire 60% slower and recover 50% faster', cost: '−9% top speed, −12% acceleration' },
  'Engage Rivals': { side: 'off', combat: true, icon: 'swords', gain: 'Your hits 30% stronger', cost: 'Take 20% more damage, beasts tire 30% faster' },
  'Race Defensively': { side: 'def', combat: true, icon: 'shield', gain: 'Take 30% less damage', cost: '−5% top speed, your hits 50% weaker' },
});
// the scroll order from Defensive (down) to Offensive (up), Neutral in the middle
export const strategyLadder = (combat) => combat ? ['Race Defensively', null, 'Engage Rivals'] : ['Hold Position', null, 'Push the Pace'];
// the numbers behind each Strategy (Dev Tools, item 46: Racing page); the gain/cost text above is the default
export const STRAT_FX = tuneGroup('racing', 'strategies', 'Strategy effects', {
  pushDraft: 2, pushDraftDrain: 0.75, pushTop: 1.09, pushAccel: 1.12, pushDrain: 1.6,
  holdDrain: 0.4, holdRegen: 1.5, holdTop: 0.91, holdAccel: 0.88,
  engageDealt: 1.3, engageTaken: 1.2, engageDrain: 1.3,
  defendTaken: 0.7, defendTop: 0.95, defendDealt: 0.5,
}, [
  ['pushDraft', 'Push the Pace: slipstream (x) while drafting', 1, 4, 0.05], ['pushDraftDrain', 'Push the Pace: stamina drain (x) while drafting', 0.2, 2, 0.05],
  ['pushTop', 'Push the Pace: top speed (x) in clean air', 0.9, 1.3, 0.005], ['pushAccel', 'Push the Pace: acceleration (x) in clean air', 0.9, 1.5, 0.01], ['pushDrain', 'Push the Pace: stamina drain (x) in clean air', 0.5, 3, 0.05],
  ['holdDrain', 'Hold Position: stamina drain (x)', 0, 2, 0.05], ['holdRegen', 'Hold Position: stamina recovery (x)', 0.5, 3, 0.05], ['holdTop', 'Hold Position: top speed (x)', 0.7, 1.1, 0.005], ['holdAccel', 'Hold Position: acceleration (x)', 0.6, 1.1, 0.01],
  ['engageDealt', 'Engage Rivals: damage dealt (x)', 0.5, 2.5, 0.05], ['engageTaken', 'Engage Rivals: damage taken (x)', 0.5, 2.5, 0.05], ['engageDrain', 'Engage Rivals: stamina drain (x)', 0.5, 2.5, 0.05],
  ['defendTaken', 'Race Defensively: damage taken (x)', 0, 1.5, 0.05], ['defendTop', 'Race Defensively: top speed (x)', 0.7, 1.1, 0.005], ['defendDealt', 'Race Defensively: damage dealt (x)', 0, 1.5, 0.05],
]);
const F = STRAT_FX;
// one place that turns the active setting into arcade multipliers
export function strategyMods(name, {drafting = false} = {}) {
  switch (name) {
    case 'Push the Pace': return drafting ? { ...NONE, draft: F.pushDraft, drain: F.pushDraftDrain } : { ...NONE, top: F.pushTop, accel: F.pushAccel, drain: F.pushDrain };
    case 'Hold Position': return { ...NONE, blockDraft: true, drain: F.holdDrain, regen: F.holdRegen, top: F.holdTop, accel: F.holdAccel };
    case 'Engage Rivals': return { ...NONE, dealt: F.engageDealt, taken: F.engageTaken, drain: F.engageDrain };
    case 'Race Defensively': return { ...NONE, taken: F.defendTaken, top: F.defendTop, dealt: F.defendDealt };
    default: return NONE;
  }
}
const NONE = Object.freeze({top: 1, accel: 1, handle: 1, drain: 1, regen: 1, draft: 1, blockDraft: false, taken: 1, dealt: 1, wear: 1, slide: 1, strain: 1});
export const TENDENCIES = ['aggression', 'caution', 'patience', 'opportunism', 'staminaManagement', 'tacticalDiscipline'];
// a random temperament for rivals that come without one (the test page)
export const randomPersonality = (rng = Math.random) => Object.fromEntries(TENDENCIES.map((k) => [k, Math.round(20 + rng() * 65)]));
