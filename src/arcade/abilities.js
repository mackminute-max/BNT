import {tuneGroup} from '../config/tuning.js';
// Active Abilities for the live race. Each turnout carries at most one; it can be
// fired a set number of times (1 by default; the management layer can raise it).
// Tiers I-III set the duration, or for Catch Your Breath the stamina restored.
const svg = (body) => `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const TIER_LABEL = ['I', 'II', 'III'];
export const ABILITIES = {
  thunder: { name: 'Thunder Burst', text: '+10% top speed, +15% acceleration', dur: [5, 7.5, 10], color: '#ffd040',
    icon: svg('<path d="M13 2 5 13h6l-1 9 8-12h-6l1-8z" fill="currentColor" stroke="none"/>') },
  secondwind: { name: 'Second Wind', text: 'Beasts tire at half the rate', dur: [8, 12, 16], color: '#7fd6ff',
    icon: svg('<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h8"/>') },
  brace: { name: 'Brace for Impact', text: '30% less collision damage', dur: [6, 9, 12], color: '#c8d0d8',
    icon: svg('<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5l-8-3z"/>') },
  perfectline: { name: 'Perfect Line', text: '+15% handling and lateral movement', dur: [6, 9, 12], color: '#80ff90',
    icon: svg('<path d="M4 20c0-8 6-8 8-12s1-5 1-6"/><path d="m9 4 4-2 3 4"/>') },
  savage: { name: 'Savage Assault', text: '+20% offensive combat', dur: [5, 7.5, 10], color: '#ff4a30', combat: true,
    icon: svg('<path d="m4 4 12 12"/><path d="m20 4-12 12"/><path d="m14 18 4 4M10 18l-4 4"/>') },
  focus: { name: 'Absolute Focus', text: 'Driver errors half as likely', dur: [8, 12, 16], color: '#c890ff',
    icon: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3" fill="currentColor"/>') },
  breath: { name: 'Catch Your Breath', text: 'Restores stamina to both beasts at once', amount: [10, 20, 30], color: '#9fffe0',
    icon: svg('<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z"/><path d="M12 9v6M9 12h6"/>') },
  steady: { name: 'Steady the Team', text: '+25% control recovery', dur: [6, 9, 12], color: '#ffa860',
    icon: svg('<circle cx="12" cy="5" r="2"/><path d="M12 7v14M6 13H4a8 8 0 0 0 16 0h-2"/>') },
};
tuneGroup('abilities', 'tiers', 'Active Ability lengths by tier', ABILITIES, Object.entries(ABILITIES).flatMap(([id, a]) => [0, 1, 2].map((t) =>
  [id + (a.amount ? '.amount.' : '.dur.') + t, a.name + ' ' + TIER_LABEL[t] + (a.amount ? ': stamina restored' : ': seconds'), 0, a.amount ? 100 : 40, a.amount ? 1 : 0.5])));
export const ABILITY_IDS = Object.keys(ABILITIES);
export const TIER_NAMES = ['I', 'II', 'III'];
// what one use gives at a tier: seconds of effect, or stamina restored
export const abilityValue = (id, tier) => { const a = ABILITIES[id]; const t = Math.max(1, Math.min(3, tier || 1)) - 1; return a.amount ? a.amount[t] : a.dur[t]; };
