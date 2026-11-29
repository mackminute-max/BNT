// Strategies in the live race: the same eight as the management game and the sim
// (src/sim/strategies.js), applied as arcade multipliers. Picked with the d-pad
// (up/down) during a race; rival coaches pick theirs by situation and temperament.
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
// one place that turns the active Strategy into arcade multipliers
export function strategyMods(name, {combat = true, drafting = false} = {}) {
  const st = name ? STRATEGIES[name] : null;
  if (!st || (st.combatOnly && !combat)) return NONE;
  const fat = st.fatigue ?? 1;
  return {
    top: 1 + (st.speed ?? 0) + (!drafting ? st.cleanAirSpeed ?? 0 : 0), accel: 1 + (st.accel ?? 0), handle: 1 + (st.handling ?? 0),
    drain: fat * (drafting && st.draftFatigue ? st.draftFatigue : 1), regen: (st.recovery ?? 1) / Math.max(1, fat),
    draft: st.noDraft ? 0 : st.draft ?? 1, blockDraft: !!st.blockDraft,
    taken: 1 - (st.shield ?? 0), dealt: 1 + (st.combat ?? 0), wear: st.wear ?? 1, slide: st.cornerRisk ?? 1, strain: st.strain ?? 1,
  };
}
const NONE = Object.freeze({top: 1, accel: 1, handle: 1, drain: 1, regen: 1, draft: 1, blockDraft: false, taken: 1, dealt: 1, wear: 1, slide: 1, strain: 1});
export const TENDENCIES = ['aggression', 'caution', 'patience', 'opportunism', 'staminaManagement', 'tacticalDiscipline'];
// a random temperament for rivals that come without one (the test page)
export const randomPersonality = () => Object.fromEntries(TENDENCIES.map((k) => [k, Math.round(20 + Math.random() * 65)]));
