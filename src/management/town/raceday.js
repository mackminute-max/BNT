// Race Day pages (Game Flow Bible v1.0 GF-006): Race Preparation, Race Results and Series Results as full-screen
// ledger pages on the wood table. Presentation only. The action stamps reuse the Series flow's own button ids
// (hs-career-continue, hs-career-withdraw, hs-e5-settle), so the flow binds them exactly as before. Endowment choice,
// recovery and the Legacy choice stay in the older Race Day layout.
import {ledger, stamp, esc, kv} from './common.js';
import {trackMap, trackCatalog, turnoutLine} from './grounds.js';
import {formatLabel} from '../format-label.js';
import {trackLabel, distanceLabel} from '../../presentation/content/copy.js';
import {venueText} from '../m5-d2.js';
import {raceKind} from '../career-race/host.js';
import {buildEntitlements} from '../../career/championships/e5/rewards.js';
import {ownRaceBetting} from '../m6-betting.js';

const courseOf = e => typeof e?.course === 'string' ? e.course : e?.course?.id ?? null;
// One line per award kind; XP goes to each member of the Turnout, so repeats read "4 each (3)".
const awards = list => { const g = new Map(); for (const q of list) { const e = g.get(q.kind) ?? {n: 0, sum: 0, amt: q.amount}; e.n++; e.sum += q.amount; g.set(q.kind, e); } return [...g].map(([k, e]) => kv(k, e.n > 1 ? `${e.amt} each (${e.n})` : String(e.sum))).join(''); };
// Series totals: one line per kind, all races added together.
const totals = list => { const g = new Map(); for (const q of list) g.set(q.kind, (g.get(q.kind) ?? 0) + q.amount); return [...g].map(([k, n]) => kv(k === 'XP' ? 'XP (whole Turnout)' : k, String(n))).join(''); };
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] ?? ['th', 'st', 'nd', 'rd'][n % 100] ?? 'th');
const TABS = {prep: [['prep', 'Race Preparation']], results: [['results', 'Race Results']], series: [['series', 'Series Results']]};

// Which page applies: null leaves the older Race Day layout (Endowments, recovery, Legacy choice, withdrawn Series).
export function racedayStage(s, x, step, seen) {
  if (!x || x.withdrawal || !step) return null;
  if (x.raceResults.length > (seen[x.id] ?? 0) && ['start', 'resume', 'publish', 'run', 'settle'].includes(step.action)) return 'results';
  if (step.action === 'settle') return 'series';
  if (['start', 'resume', 'publish'].includes(step.action)) return 'prep';
  return null;
}

export function racedayPage(stage, c) {
  const {s, v, step} = c, x = v.active, names = x.m6?.names ?? {};
  const who = id => id === x.playerId ? s.career.name : names[id]?.organization ?? id;
  const build = {prep, results, series}[stage](c, x, who);
  return ledger({label: 'Race Day', tabs: TABS[stage], tab: TABS[stage][0][0], left: build.left, right: build.right});
}

function prep(c, x, who) {
  const {s, step} = c, val = x.offer.value, n = val.schedule.length, e = val.schedule[x.raceIndex], ev = x.m6?.competition?.events?.[x.raceIndex];
  const t = e && trackCatalog().find(t => t.id === courseOf(e)), a = s.management.registries.assignments[x.lockedSelection?.assignmentId];
  const pe = x.eligibility?.find(q => q.entrantId === x.playerId), blocked = pe && !pe.mayStart;
  const left = `<h2 class="hq-title">${esc(raceKind(x))}</h2><p class="hq-muted" style="text-align:center">${esc(val.name)}</p>
    <div class="hq-scroll"><div class="tw-prof">${t ? trackMap(t) : ''}<div><b>${esc(ev?.venueName ?? trackLabel(e))}</b><br>${esc(trackLabel(e))}${kv('Format', esc(formatLabel(e.format)))}${kv('Distance', esc(distanceLabel(e)))}${kv('Weather', esc(e.weather ?? ''))}${kv('Grid', esc(e.grid ?? ''))}</div></div>
    <h3>The Field</h3>${x.eligibility.map(q => `<div class="hq-kv"><span>${esc(who(q.entrantId))}</span><b class="${q.mayStart ? 'hq-ok' : 'hq-cond'}">${q.mayStart ? 'Ready' : 'Cannot start'}</b></div>`).join('')}</div>`;
  const right = `<h2 class="hq-title">Your Turnout</h2><div class="hq-scroll"><p>${esc(turnoutLine(c, a))}</p>
    <p class="hq-muted">Your Turnout is sealed for the whole Series: no substitutions, care or repairs between races.</p>
    ${blocked ? `<p class="hq-reason">${esc(pe.reason)}. Take a Treatment or withdraw. If you do neither, your Series ends when the next race begins.</p>` : '<p class="hq-ok">Your Turnout may start.</p>'}
    <p class="hq-muted">Strategies take effect immediately. Your whole race budget is available from the start, and No Strategy is free. Use your selected Active Ability once per race.</p>
    <p class="hq-muted">Race ${Math.min(x.raceIndex + 1, n)} of ${n}.</p><div>${stamp(step.label === 'Go Race' ? 'To the Starting Line' : step.label, 'go', 'id="hs-career-continue"')}${blocked ? stamp('Take a Treatment', 'nav', 'data-tw-go="services"') + stamp('Withdraw from Series', 'cond', 'id="hs-career-withdraw"') : ''}</div>${blocked ? '' : ownRaceBetting(s)}</div>`;
  return {left, right};
}

function results(c, x, who) {
  const {s} = c, r = x.raceResults.at(-1), m = s.e5.instances[x.id], terms = m?.terms;
  const earned = terms ? buildEntitlements(s, {...x, officialFinal: x.officialFinal ?? {championId: null}}, terms).filter(q => q.entrantId === x.playerId && q.source === r.resultId) : [];
  const ev = x.m6?.competition?.events?.[r.eventIndex], e = x.offer.value.schedule[r.eventIndex], me = r.rows.find(q => q.id === x.playerId);
  const pts = id => r.effects.find(q => q.entrantId === id)?.points ?? 0;
  const lost = (x.m6?.casualties ?? []).filter(q => q.raceIndex === r.eventIndex);
  const last = x.raceIndex >= x.offer.value.schedule.length;
  const headline = r.kind === 'NoStarters' ? 'No starters: no places were awarded.' : me?.place ? `You finished ${ord(me.place)}.` : `Your Turnout: ${esc(me?.status ?? 'did not finish')}.`;
  const left = `<h2 class="hq-title">Race ${r.eventIndex + 1} Results</h2><p class="hq-muted" style="text-align:center">${esc(ev?.venueName ?? (e ? trackLabel(e) : ''))}</p>
    <div class="hq-scroll">${r.rows.map(q => `<div class="hq-kv ${q.id === x.playerId ? 'tw-me' : ''}"><span>${q.place ?? '—'}. ${esc(who(q.id))}${q.place ? '' : ' (' + esc(q.status) + ')'}</span><b>${pts(q.id)} pts</b></div>`).join('')}</div>`;
  const right = `<h2 class="hq-title">${esc(headline)}</h2><div class="hq-scroll">
    ${lost.length ? `<h3>Lost on the track</h3>${lost.map(q => `<p class="hq-reason"><b>${esc(q.name)}</b> of ${esc(q.team)} ${q.kind === 'destroyed' ? 'was destroyed' : 'was killed'}.${q.player ? (q.member === 'chariot' ? ' Your chariot is gone.' : ' They will be remembered in the Hall of Records.') : ''}</p>`).join('')}${lost.some(q => q.player) ? '<p class="hq-reason">Your Turnout cannot race again this Series.</p>' : ''}` : ''}
    <h3>Earned this race</h3>${earned.length ? awards(earned) : '<p class="hq-muted">No performance award.</p>'}
    <p class="hq-muted">Awards are credited once at final Series settlement.</p>
    <h3>Series standings</h3>${x.standings.slice(0, 6).map((q, i) => `<div class="hq-kv ${q.id === x.playerId ? 'tw-me' : ''}"><span>${i + 1}. ${esc(who(q.id))}</span><b>${q.points} pts</b></div>`).join('')}
    ${stamp(last ? 'Continue to Series Results' : 'Continue', 'go', 'data-tw-results-seen')}</div>`;
  return {left, right};
}

function series(c, x, who) {
  const {s} = c, m = s.e5.instances[x.id], terms = m?.terms, fin = x.officialFinal;
  const earned = terms ? buildEntitlements(s, {...x, officialFinal: fin ?? {championId: null}}, terms).filter(q => q.entrantId === x.playerId) : [];
  const place = x.standings.findIndex(q => q.id === x.playerId) + 1, champ = fin?.championId;
  const won = champ === x.playerId;
  const left = `<h2 class="hq-title">${esc(x.offer.value.name)}</h2><p class="hq-muted" style="text-align:center">Final standings</p>
    <div class="hq-scroll">${x.standings.map((q, i) => `<div class="hq-kv ${q.id === x.playerId ? 'tw-me' : ''}"><span>${i + 1}. ${esc(who(q.id))}</span><b>${q.points} pts</b></div>`).join('')}</div>`;
  const right = `<h2 class="hq-title">${won ? 'Series Champions' : place ? `You finished ${ord(place)}` : 'Series Complete'}</h2><div class="hq-scroll">
    <p>${champ ? (won ? 'Your stable takes the title.' : `${esc(who(champ))} take the title.`) : 'No eligible champion.'}</p>
    <h3>Rewards waiting</h3>${earned.length ? totals(earned) : '<p class="hq-muted">No rewards.</p>'}
    <p class="hq-muted">Collecting settles wages, recovery and contracts once. Permanent choices follow.</p>
    ${stamp('Collect Reward', 'go', 'id="hs-e5-settle"')}</div>`;
  return {left, right};
}
