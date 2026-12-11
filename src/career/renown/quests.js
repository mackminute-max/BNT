// Faction quest templates from the sponsorship objectives (pre-balance item M4a, 2026-12-10).
// These are faction Goals like the generated catalog (goals.generated.js) and run on the same engine
// (goals.js): three offers per faction, three active Goals, same Tier rewards. What they add is telemetry:
// a condition on HOW a race or Series went (see telemetry.js for every metric). M4b (Codex brief X3) adds
// about 12 more templates here, in this exact format; validateTemplate below checks each one at import.
//
// Template format:
//   id        'faction:CODE', unique. faction: 'authority', 'ring' or 'house-N1'..'house-N8'
//   tier      'B' | 'S' | 'A' | 'E' (reward and Renown gate: TIERS in goals.js)
//   name, text  player-facing. Use Series, Turnout, Reputation, Renown. {rival} is replaced by the bound rival's team.
//   tags      '; '-separated words that weight the offer like the catalog's ('Honors', 'Combat', a track type, 'P')
//   spec      kind 'race': {kind, result: 'win'|'podium'|'finish', n, format?: 'Pure'|'Combat', type?, when?}
//               n races must match format/type, reach result, and pass every `when` condition
//             kind 'series': {kind, n, result?: 'win', when?}   a completed Series that passes `when`
//             when: [[metric, op, value], ...]  op: '>=' '<=' '=' '>' '<'. Race metrics: RACE_METRICS,
//               Series metrics: SERIES_METRICS (telemetry.js). A missing metric never counts.
//   offer     'board' (default: drawn into the faction's offers) or 'event' (only an event card's `quest`
//               effect gives it, see questEffect in goals.js)
//   bind      'rival' (event only): the card's rival team is bound to the Goal; use metric beatTarget
//   within    Series allowed before the Goal lapses (no penalty); omit for no deadline
//   conditional  always null here (the catalog uses it for Goals whose hooks are not built)
import {RACE_METRICS, SERIES_METRICS, OPS} from './telemetry.js';

export const QUEST_TEMPLATES = [
  {id: 'authority:SPN-01', faction: 'authority', tier: 'S', name: 'The Clean Victory', text: 'Win a race without starting a single attack or landing a blow.', tags: 'Honors',
    spec: {kind: 'race', result: 'win', n: 1, when: [['clean', '=', 1]]}, conditional: null},
  {id: 'ring:SPN-01', faction: 'ring', tier: 'S', name: 'The Comeback', text: 'In one race, gain at least three places between half distance and the finish.', tags: 'P',
    spec: {kind: 'race', result: 'finish', n: 1, when: [['gainedHalf', '>=', 3]]}, conditional: null},
  {id: 'house-N4:SPN-01', faction: 'house-N4', tier: 'A', name: 'The Iron Chariot', text: 'Complete a Series with no wreck, your chariot never below 70 at a finish line.', tags: 'Combat',
    spec: {kind: 'series', n: 1, when: [['wrecked', '=', 0], ['minChariot', '>=', 70]]}, conditional: null},
  {id: 'ring:SPN-02', faction: 'ring', tier: 'S', name: 'The Duel', text: 'The Ring has money on it: finish ahead of {rival} in a race of your next Series.', tags: 'P',
    spec: {kind: 'race', result: 'finish', n: 1, when: [['beatTarget', '=', 1]]}, offer: 'event', bind: 'rival', within: 1, conditional: null},
  {id: 'ring:SPN-03', faction: 'ring', tier: 'S', name: 'The Underdog', text: 'Start fifth or farther back on the grid and finish in the top three in the same race.', tags: 'P',
    spec: {kind: 'race', result: 'podium', n: 1, when: [['grid', '>=', 5]]}, conditional: null},
  {id: 'house-N4:SPN-02', faction: 'house-N4', tier: 'S', name: 'The Survivor', text: 'Finish a Combat race with your chariot at 30% health or less.', tags: 'Combat',
    spec: {kind: 'race', result: 'finish', n: 1, format: 'Combat', when: [['chariot', '<=', 30]]}, conditional: null},
  {id: 'authority:SPN-02', faction: 'authority', tier: 'B', name: 'Honors Patron', text: 'Finish two Honors races without starting an attack or landing a blow in either race.', tags: 'Honors',
    spec: {kind: 'race', result: 'finish', n: 2, format: 'Pure', when: [['clean', '=', 1]]}, conditional: null},
  {id: 'authority:SPN-03', faction: 'authority', tier: 'A', name: 'Perfect Attendance', text: 'Complete a Series with at least three official race finishes and zero DNFs.', tags: 'P',
    spec: {kind: 'series', n: 1, when: [['finished', '>=', 3], ['dnf', '=', 0]]}, conditional: null},
  {id: 'house-N1:SPN-01', faction: 'house-N1', tier: 'S', name: 'The Unbroken Team', text: 'Complete a Series without losing a driver, beast or chariot from your Turnout to death or destruction.', tags: 'P',
    spec: {kind: 'series', n: 1, when: [['lost', '=', 0]]}, conditional: null},
  {id: 'house-N3:SPN-01', faction: 'house-N3', tier: 'B', name: 'The Efficient Racer', text: 'Finish a race in Greenvale with at least 35% Endurance remaining before your next two Series close.', tags: 'P',
    spec: {kind: 'race', result: 'finish', n: 1, when: [['end', '>=', 35]]}, offer: 'event', within: 2, conditional: null},
  {id: 'house-N5:SPN-01', faction: 'house-N5', tier: 'A', name: 'The Closing Charge', text: 'Finish a race at least two places higher than you were entering its final quarter.', tags: 'P',
    spec: {kind: 'race', result: 'finish', n: 1, when: [['gainedLate', '>=', 2]]}, conditional: null},
  {id: 'house-N7:SPN-01', faction: 'house-N7', tier: 'E', name: 'The Front Runner', text: 'Win two races, spending at least half of each race in the lead.', tags: 'P',
    spec: {kind: 'race', result: 'win', n: 2, when: [['leadShare', '>=', 0.5]]}, conditional: null},
  {id: 'ring:SPN-04', faction: 'ring', tier: 'S', name: 'The Combat Patron', text: 'Finish a Combat race in your next two Series after landing at least three blows in that race.', tags: 'Combat',
    spec: {kind: 'race', result: 'finish', n: 1, format: 'Combat', when: [['hits', '>=', 3]]}, offer: 'event', within: 2, conditional: null},
  {id: 'house-N2:SPN-01', faction: 'house-N2', tier: 'S', name: 'The Consistent Racer', text: 'Complete a Series with at least two top-three race finishes.', tags: 'P',
    spec: {kind: 'series', n: 1, when: [['podiums', '>=', 2]]}, conditional: null},
  {id: 'house-N8:SPN-01', faction: 'house-N8', tier: 'A', name: 'The Preservation Challenge', text: 'Complete two Series with zero wrecks in each.', tags: 'P',
    spec: {kind: 'series', n: 2, when: [['wrecked', '=', 0]]}, conditional: null},
  {id: 'house-N6:SPN-01', faction: 'house-N6', tier: 'E', name: 'Victory Purse', text: 'Win a Series with at least two race wins in that Series.', tags: 'P',
    spec: {kind: 'series', result: 'win', n: 1, when: [['wins', '>=', 2]]}, conditional: null},
];

const FACTIONS = ['authority', 'ring', ...Array.from({length: 8}, (_, i) => 'house-N' + (i + 1))];
export function validateTemplate(g) {
  const bad = why => { throw Error(`Quest template ${g?.id ?? '?'}: ${why}`); };
  if (!g || typeof g.id !== 'string' || !FACTIONS.includes(g.faction) || !g.id.startsWith(g.faction + ':')) bad('id and faction');
  if (!['B', 'S', 'A', 'E'].includes(g.tier) || typeof g.name !== 'string' || !g.name || typeof g.text !== 'string' || !g.text || typeof g.tags !== 'string') bad('tier, name, text or tags');
  if (g.conditional !== null) bad('conditional must be null');
  const s = g.spec, metrics = s?.kind === 'race' ? RACE_METRICS : s?.kind === 'series' ? SERIES_METRICS : null;
  if (!metrics || !Number.isInteger(s.n) || s.n < 1) bad('spec kind and n');
  if (s.kind === 'race' && !['win', 'podium', 'finish'].includes(s.result)) bad('race result');
  if (s.kind === 'series' && s.result !== undefined && s.result !== 'win') bad('series result');
  if (s.format !== undefined && !['Pure', 'Combat'].includes(s.format)) bad('format');
  for (const c of s.when ?? []) if (!Array.isArray(c) || c.length !== 3 || !metrics.includes(c[0]) || !OPS[c[1]] || typeof c[2] !== 'number') bad('when ' + JSON.stringify(c));
  if (g.offer !== undefined && !['board', 'event'].includes(g.offer)) bad('offer');
  if (g.bind !== undefined && (g.bind !== 'rival' || g.offer !== 'event')) bad('bind needs offer: event');
  if ((s.when ?? []).some(c => c[0] === 'beatTarget') !== (g.bind === 'rival')) bad('beatTarget and bind go together');
  if (g.text.includes('{rival}') !== (g.bind === 'rival')) bad('{rival} text needs bind');
  if (g.within !== undefined && !(Number.isInteger(g.within) && g.within >= 1 && g.within <= 5)) bad('within');
  return g;
}
for (const g of QUEST_TEMPLATES) validateTemplate(g);
if (new Set(QUEST_TEMPLATES.map(g => g.id)).size !== QUEST_TEMPLATES.length) throw Error('Duplicate quest template id');
