// Plan B1 check: what the arcade bookmaker quotes for your own race and a Gambling Den race, how long it takes,
// and how well the prices match the races they price. Run: node scripts/balance/betting-check.mjs [trials]
// trials > 0 also runs that many fresh races of each field (new seeds, same rules) and compares win rates.
import {fixture} from '../e5-d/m4/fixture.mjs';
import {M6CareerStore} from '../../src/persistence/m6/store.js';
import {makeE5Command} from '../../src/career/championships/e5/contracts.js';
import {validateM6} from '../../src/career/m6/schema.js';
import {createM6} from '../../src/career/m6/current.js';
import {prepareQuote} from '../../src/career/m6/bookmaker.js';
import {runArcadeRace, denRaceOptions, ODDS_TUNE} from '../../src/career/m6/arcade-odds.js';
import {careerRaceOptions} from '../../src/arcade/career-options.js';
import {ownRacePacket} from '../../src/career/m6/arcade-packet.js';
import {bettingEvent} from '../../src/career/m6/bookmaker.js';

const trials = Number(process.argv[2] ?? 0), f = fixture('veteran', 'betting-check'), owner = {version: 1, nationality: 'N1', ancestry: 'A01', sex: 'female', startingNation: 'N1'};
const pct = v => (100 * v).toFixed(1) + '%';
function report(label, q, opts, names, spectator) {
  console.log(`\n${label}: ${q.samples} samples (${q.censored} cut short) in ${(q.preparationMs / 1000).toFixed(1)} s` + (q.form ? ` · form ${JSON.stringify(q.form)}` : ''));
  const wins = q.entrantIds.map(() => 0);
  for (let i = 0; i < trials; i++) { const {rows} = runArcadeRace(opts, 900001 + i, {allAi: !spectator, spectator}); const w = rows.find(r => r.place === 1); if (w) wins[q.entrantIds.indexOf(w.id)]++; }
  q.entrantIds.forEach((id, i) => console.log(`  ${(names[id] ?? id).padEnd(28)} ${pct(q.probabilities[i]).padStart(6)}  odds ${q.odds[i].toFixed(2).padStart(6)}` + (trials ? `  won ${wins[i]}/${trials}` : '')));
}
// your race: the intro Series' first race
{
  const map = new Map(), store = new M6CareerStore({getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k)});
  store.createCurrent(f.store.state, f.store.presentation, owner);
  const a = Object.values(store.current.management.registries.assignments)[0];
  store.transaction(makeE5Command(store.state, 'e5.register', {templateId: 'm6-intro', instanceId: 'ignored', selection: {assignmentId: a.id, driverId: a.driverId, beastIds: a.beastIds, chariotId: a.chariotId}}, 'register'));
  const s = store.state, cap = prepareQuote(s), q = {...cap.quote, preparationMs: cap.preparationMs}, e = bettingEvent(s), x = s.championshipFoundation.instances[e.instanceId];
  report('Your race (intro Series, race 1)', q, careerRaceOptions(ownRacePacket(s, x, e.setup)).opts, Object.fromEntries(Object.entries(x.m6.names).map(([k, v]) => [k, (k === x.playerId ? '* ' : '') + v.organization])), false);
}
// a Gambling Den race
{
  const s = validateM6((() => { const t = createM6(f.store.state, owner); t.career.treasury += 5000; t.m6.finance.credits += 5000; return t; })()), cap = prepareQuote(s, {scope: 'den'}), q = {...cap.quote, preparationMs: cap.preparationMs}, e = s.m6.gambling.den.events[0];
  report('Gambling Den: ' + e.name, q, denRaceOptions(e), Object.fromEntries(Object.entries(e.names).map(([k, v]) => [k, v.organization])), true);
}
console.log('\nTune:', JSON.stringify(ODDS_TUNE));
