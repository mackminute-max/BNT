// Difficulty (pending item 33, Mack 2026-12-05): a game preference that scales the rivals.
// Easy is the game as balanced so far (its rivals carry a lighter shadow package, see below). Hard and Champion make rival
// stables stronger (management: their ratings at Series entry) and rival drivers sharper
// (arcade: pace, cornering, whip use, aggression and Active Ability timing).
// The player's own turnout is never touched.
// Shadow packages (plan S1, decision D1, 2026-12-11): every rival stable also races with a hidden
// Staff, Fittings and Mastery package by Series tier (career/m6/rival-shadow.js); difficulty scales
// it: Easy 70%, Hard 100%, Champion 115% ('shadow').
//
// Tuning (2026-12-05, scripts/browser/difficulty-check.cjs, AI-driven player on its best line):
// each step makes the rival field about 1.5 s faster over a 3-lap oval (top x1.02/x1.04, grip and
// acceleration x1.03/x1.06, no easing off when ahead on Champion). Rival stables in a career also
// get +2/+3 to their ratings (+1/+2 in the intro Cup), kept small because those ratings already
// feed arcade speed. A Seasoned turnout wins about 1 in 4 on Easy, podiums on Hard, and needs to
// be built up for Champion; an Elite turnout still wins most Champion races.
//
// The preference is saved in browser storage by src/presentation/difficulty-pref.js, shared by
// the management shell, the race viewer and the arcade test page. A Series locks the setting
// it was entered on: rival stables are frozen with it and every race of the Series uses it.
import {tuneGroup, tuneBase, activeTune} from './tuning.js';
export const DIFFICULTY_IDS = Object.freeze(['easy', 'hard', 'champion']);
export const DIFFICULTY = Object.freeze({
  easy: Object.freeze({
    id: 'easy', name: 'Easy', blurb: 'The standard game. Rival stables invest less in staff, fittings and Mastery than you can.',
    stats: 0, introStats: 0, pace: 0, margin: 0, care: 0, whip: 0, attack: 1, hunt: 0, ability: 1, bandUp: 0, ease: 1, top: 1, accel: 1, grip: 1, shadow: 0.7,
  }),
  hard: Object.freeze({
    id: 'hard', name: 'Hard', blurb: 'Rival stables field better turnouts, and their drivers race closer to the limit and fight harder.',
    stats: 2, introStats: 1, pace: 0.02, margin: -0.02, care: 0.5, whip: -6, attack: 1.2, hunt: 0.12, ability: 1.5, bandUp: 0.01, ease: 0.5, top: 1.02, accel: 1.03, grip: 1.03, shadow: 1,
  }),
  champion: Object.freeze({
    id: 'champion', name: 'Champion', blurb: 'Rivals are at their best: stronger turnouts, sharp drivers on the limit, and no mercy in a fight.',
    stats: 3, introStats: 2, pace: 0.04, margin: -0.04, care: 1, whip: -12, attack: 1.4, hunt: 0.25, ability: 2, bandUp: 0.02, ease: 0, top: 1.04, accel: 1.06, grip: 1.06, shadow: 1.15,
  }),
});
export const difficultyId = (v) => (DIFFICULTY_IDS.includes(v) ? v : 'easy');

// Dev Tools (item 46): the Racing page's "Rival difficulty" sliders start at the current level's
// values. A changed slider replaces that knob for every level (and the difficulty reads Custom).
const KNOB_SPECS = [
  ['top', 'Rival top speed (x)', 0.8, 1.25, 0.005], ['accel', 'Rival acceleration (x)', 0.8, 1.3, 0.01], ['grip', 'Rival grip (x)', 0.8, 1.3, 0.01],
  ['pace', 'Rival pace push (+)', -0.1, 0.15, 0.005], ['margin', 'Rival corner margin (+ is more careful)', -0.15, 0.1, 0.005],
  ['care', 'Rival corner care', 0, 2, 0.05], ['whip', 'Rival whip threshold shift (stamina)', -30, 30, 1],
  ['attack', 'Rival attack urge (x)', 0, 3, 0.05], ['hunt', 'Rival hunting the player', 0, 1, 0.01], ['ability', 'Rival ability use (x)', 0, 4, 0.1],
  ['bandUp', 'Rival catch-up boost when behind', 0, 0.1, 0.005], ['ease', 'Rival easing off when ahead (1 = full)', 0, 1, 0.05],
  ['stats', 'Rival stable ratings bonus (career)', 0, 10, 1], ['introStats', 'Rival ratings bonus in the intro Cup', 0, 10, 1],
  ['shadow', 'Rival shadow package (Staff, Fittings, Mastery) scale (x)', 0, 2, 0.05],
];
const knobs = {...DIFFICULTY.easy};
tuneGroup('racing', 'rivals', 'Rival difficulty (starts at your current difficulty)', knobs, KNOB_SPECS);
tuneBase('racing.rivals.', (e, ctx) => DIFFICULTY[difficultyId(ctx.difficulty)][e.path]);
const tuned = activeTune();
const RIVAL_TUNE = Object.freeze(Object.fromEntries(KNOB_SPECS.map(([k]) => k).filter((k) => Object.hasOwn(tuned, 'racing.rivals.' + k) && Number.isFinite(Number(tuned['racing.rivals.' + k]))).map((k) => [k, knobs[k]])));
const CUSTOM = Object.freeze(Object.fromEntries(DIFFICULTY_IDS.map((id) => [id, Object.freeze({...DIFFICULTY[id], ...RIVAL_TUNE, custom: Object.keys(RIVAL_TUNE).length > 0})])));
export const difficultyRules = (v) => CUSTOM[difficultyId(v)];
