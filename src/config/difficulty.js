// Difficulty (pending item 33, Mack 2026-12-05): a game preference that scales the rivals.
// Easy is the game as balanced so far and changes nothing. Hard and Champion make rival
// stables stronger (management: their ratings at Series entry) and rival drivers sharper
// (arcade: pace, cornering, whip use, aggression and Active Ability timing).
// The player's own turnout is never touched.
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
export const DIFFICULTY_IDS = Object.freeze(['easy', 'hard', 'champion']);
export const DIFFICULTY = Object.freeze({
  easy: Object.freeze({
    id: 'easy', name: 'Easy', blurb: 'The standard game. Rivals race as they always have.',
    stats: 0, introStats: 0, pace: 0, margin: 0, care: 0, whip: 0, attack: 1, hunt: 0, ability: 1, bandUp: 0, ease: 1, top: 1, accel: 1, grip: 1,
  }),
  hard: Object.freeze({
    id: 'hard', name: 'Hard', blurb: 'Rival stables field better turnouts, and their drivers race closer to the limit and fight harder.',
    stats: 2, introStats: 1, pace: 0.02, margin: -0.02, care: 0.5, whip: -6, attack: 1.2, hunt: 0.12, ability: 1.5, bandUp: 0.01, ease: 0.5, top: 1.02, accel: 1.03, grip: 1.03,
  }),
  champion: Object.freeze({
    id: 'champion', name: 'Champion', blurb: 'Rivals are at their best: stronger turnouts, sharp drivers on the limit, and no mercy in a fight.',
    stats: 3, introStats: 2, pace: 0.04, margin: -0.04, care: 1, whip: -12, attack: 1.4, hunt: 0.25, ability: 2, bandUp: 0.02, ease: 0, top: 1.04, accel: 1.06, grip: 1.06,
  }),
});
export const difficultyId = (v) => (DIFFICULTY_IDS.includes(v) ? v : 'easy');
export const difficultyRules = (v) => DIFFICULTY[difficultyId(v)];
