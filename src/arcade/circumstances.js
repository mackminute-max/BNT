// Race circumstances (plan M5, audit "adopt 9"): EV-CIR-001..012 minus 005, 008 and 011 (dust and
// loose-surface ones wait for the dust mechanic). A circumstance is a pre-race notice (Race Day ledger
// plus a radio call) that also nudges the race through weather that already exists. Every effect
// reaches the whole field alike. Pure: the career picks them (pickCircumstances), the race applies them.
import {tuneGroup} from '../config/tuning.js';

export const CIRCUMSTANCE = tuneGroup('racing', 'circumstances', 'Race circumstances', {
  chance: 0.5, dryGrip: 1.02, coldFatigue: 0.92, coldGrip: 0.97, heatFatigue: 1.12, heatRecovery: 0.92, freshGrip: 1.04,
  windGust: 1, crowdRoar: 1.5, rivalUrge: 1.1, arcaneRecovery: 1.08,
}, [
  ['chance', 'Chance a Clear-weather race gets a circumstance', 0, 1, 0.05],
  ['dryGrip', 'Dry Track: grip (x)', 0.9, 1.2, 0.01], ['coldFatigue', 'Cold Morning: stamina drain (x)', 0.5, 1.5, 0.01], ['coldGrip', 'Cold Morning: grip (x)', 0.8, 1.1, 0.01],
  ['heatFatigue', 'Summer Heat: stamina drain (x)', 0.8, 2, 0.01], ['heatRecovery', 'Summer Heat: stamina recovery (x)', 0.5, 1.2, 0.01],
  ['freshGrip', 'Freshly Prepared Track: grip (x)', 0.9, 1.2, 0.01], ['crowdRoar', 'Packed Grandstand: Crowd Roar strength and length (x)', 1, 3, 0.05],
  ['rivalUrge', 'Rivalry Meeting: grudge rivals\' attack urge (x)', 1, 2, 0.05], ['arcaneRecovery', 'Arcane Atmosphere: stamina recovery (x)', 0.8, 1.5, 0.01],
]);

// weathers: the scheduled weather it fits. 'notice' circumstances only name weather the race already has.
export const CIRCUMSTANCES = Object.freeze({
  'EV-CIR-001': {name: 'Heavy Rain', weathers: ['Rain', 'Heavy Rain/Mud'], note: 'Heavy rain: slick turns, and the beasts tire sooner.'},
  'EV-CIR-002': {name: 'Dry Track', weathers: ['Clear'], note: 'A dry track: a little more grip all round.'},
  'EV-CIR-003': {name: 'Cold Morning', weathers: ['Clear', 'Rain'], note: 'A cold morning: the beasts hold their wind, but grip is thinner.'},
  'EV-CIR-004': {name: 'Summer Heat', weathers: ['Clear', 'Extreme Heat'], note: 'Summer heat: the beasts tire faster and recover slower.'},
  'EV-CIR-006': {name: 'Freshly Prepared Track', weathers: ['Clear', 'Dust/Wind', 'Extreme Heat'], note: 'The crew has dressed the track: a little more grip all round.'},
  'EV-CIR-007': {name: 'Crosswind', weathers: ['Clear', 'Dust/Wind'], note: 'A crosswind shoves turnouts across the open stretches.'},
  'EV-CIR-009': {name: 'Packed Grandstand', weathers: null, note: 'A packed grandstand: a Crowd Roar lifts a turnout further.'},
  'EV-CIR-010': {name: 'Rivalry Meeting', weathers: null, needs: 'rival', note: 'Old rivals share the grid: they will press you harder.'},
  'EV-CIR-012': {name: 'Arcane Atmosphere', weathers: ['Clear'], needs: 'arcane', note: 'An arcane hum over the course: beasts recover their wind faster.'},
});
export const CIRCUMSTANCE_IDS = Object.freeze(Object.keys(CIRCUMSTANCES));
const ARCANE_NATIONS = ['N8'], ARCANE_SETTINGS = ['pwild', 'prural', 'purban'];
const hashOf = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };

// The weather itself is always announced: rain, heat and wind races name it, certain.
const WEATHER_NOTICE = {Rain: 'EV-CIR-001', 'Heavy Rain/Mud': 'EV-CIR-001', 'Extreme Heat': 'EV-CIR-004', 'Dust/Wind': 'EV-CIR-007'};

export const circumstanceNote = (id) => CIRCUMSTANCES[id]?.note ?? '';
export const circumstanceName = (id) => CIRCUMSTANCES[id]?.name ?? id;

// key: stable per Series race (the pick never changes on a retry). ctx: {weather, nationId, setting, format, rival}.
export function pickCircumstances(key, ctx = {}) {
  const weather = ctx.weather || 'Clear', arcane = ARCANE_NATIONS.includes(ctx.nationId) || ARCANE_SETTINGS.includes(ctx.setting);
  if (ctx.nationId === 'N4' && /^c/.test(ctx.setting || '')) return []; // under the mountain there is no weather
  if (WEATHER_NOTICE[weather]) return [WEATHER_NOTICE[weather]];
  if (hashOf('circ-chance:' + key) / 4294967296 >= CIRCUMSTANCE.chance) return [];
  const ok = CIRCUMSTANCE_IDS.filter((id) => {
    const c = CIRCUMSTANCES[id];
    if (WEATHER_NOTICE[weather] === id) return true;
    if (c.weathers && !c.weathers.includes(weather)) return false;
    if (c.needs === 'rival') return !!ctx.rival && ctx.format === 'Combat';
    if (c.needs === 'arcane') return arcane;
    return true;
  });
  return ok.length ? [ok[hashOf('circ-pick:' + key) % ok.length]] : [];
}

// What the race does with them. Returns multipliers on the weather factors plus a few flags.
export function circumstanceEffects(ids = [], weather = 'Clear') {
  const T = CIRCUMSTANCE, fx = {grip: 1, fatigue: 1, recovery: 1, wind: false, roar: 1, urge: 1};
  for (const id of ids) {
    switch (id) {
      case 'EV-CIR-002': fx.grip *= T.dryGrip; break;
      case 'EV-CIR-003': fx.fatigue *= T.coldFatigue; fx.grip *= T.coldGrip; break;
      case 'EV-CIR-004': if (weather !== 'Extreme Heat') { fx.fatigue *= T.heatFatigue; fx.recovery *= T.heatRecovery; } break;
      case 'EV-CIR-006': fx.grip *= T.freshGrip; break;
      case 'EV-CIR-007': if (weather !== 'Dust/Wind') fx.wind = T.windGust > 0; break;
      case 'EV-CIR-009': fx.roar *= T.crowdRoar; break;
      case 'EV-CIR-010': fx.urge *= T.rivalUrge; break;
      case 'EV-CIR-012': fx.recovery *= T.arcaneRecovery; break;
      default: break; // 001 is the weather itself
    }
  }
  return fx;
}
