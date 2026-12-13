// Race Day pages (Game Flow Bible v1.0 GF-006): Race Preparation, Race Results and Series Results as full-screen
// ledger pages on the wood table. Presentation only. The action stamps reuse the Series flow's own button ids
// (hs-career-continue, hs-career-withdraw, hs-e5-settle), so the flow binds them exactly as before. Endowment choice,
// recovery and the Legacy choice stay in the older Race Day layout.
import {ledger, stamp, esc, kv} from './common.js';
import {trackMap, trackCatalog, turnoutLine} from './grounds.js';
import {frozenStaffLines} from '../hq/staff-ui.js';
import {FITTINGS, ENHANCEMENTS} from '../../career/m6/fittings-catalog.js';
import {formatLabel} from '../format-label.js';
import {trackLabel, distanceLabel} from '../../presentation/content/copy.js';
import {venueText} from '../m5-d2.js';
import {raceKind} from '../career-race/host.js';
import {buildEntitlements} from '../../career/championships/e5/rewards.js';
import {ownRaceBetting} from '../m6-betting.js';
import {mustTreat} from '../m4.js';
import {runPreview, previewBoon, rerollsLeft, openTreatmentOffer} from '../../career/m4/progression.js';
import {ownedBoons, pactCost} from '../../career/p3/boons.js';
import {BOONS} from '../../sim/endowments.js';
import {fingerprint} from '../../career/cycles/contracts.js';
import {scoutNotes} from '../../career/m6/scout-notes.js';
import {wrapupScript, fmtTime} from './wrapup.js';
import {GEAR} from '../../career/gear.js';
import {raceLoadout} from '../../career/m6/gear-state.js';
import {supplyPreview} from './race-supplies.js';

const courseOf = e => typeof e?.course === 'string' ? e.course : e?.course?.id ?? null;
// One line per award kind; XP goes to each member of the Turnout, so repeats read "4 each (3)".
const awards = list => { const g = new Map(); for (const q of list) { const e = g.get(q.kind) ?? {n: 0, sum: 0, amt: q.amount}; e.n++; e.sum += q.amount; g.set(q.kind, e); } return [...g].map(([k, e]) => kv(k, e.n > 1 ? `${e.amt} each (${e.n})` : String(e.sum))).join(''); };
// Series totals: one line per kind, all races added together.
const totals = list => { const g = new Map(); for (const q of list) g.set(q.kind, (g.get(q.kind) ?? 0) + q.amount); return [...g].map(([k, n]) => kv(k === 'XP' ? 'XP (whole Turnout)' : k, String(n))).join(''); };
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] ?? ['th', 'st', 'nd', 'rd'][n % 100] ?? 'th');
const TABS = {prep: [['prep', 'Race Preparation']], post: [['settlement', 'Settlement'], ['standings', 'Series']], series: []};

// Which page applies: null leaves the older Race Day layout (recovery and withdrawn Series).
export function racedayStage(s, x, step, seen) {
  if (!x || x.withdrawal || !step) return null;
  const unseen = x.raceResults.length > (seen[x.id] ?? 0);
  if (unseen && ['start', 'resume', 'publish', 'run', 'settle'].includes(step.action)) return 'post';
  if (['settle', 'legacy'].includes(step.action)) return 'series';
  if (['start', 'resume', 'publish'].includes(step.action)) return 'prep';
  return null;
}

export function racedayPage(stage, c) {
  const {s, v, step} = c, x = v.active, names = x.m6?.names ?? {};
  const who = id => id === x.playerId ? s.career.name : names[id]?.organization ?? id;
  const tabs = TABS[stage], tab = tabs.find(([k]) => k === c.ui?.tab)?.[0] ?? tabs[0]?.[0] ?? '';
  const build = {prep, post: q => post(q, tab), series}[stage](c, x, who);
  // Race Day pages carry no section label of their own (Mack 2026-12-05): the tabs say where you are.
  return ledger({label: 'Race Day', tabs, tab, left: build.left, right: build.right});
}

// A hired Scout, or Know Your Rivals (Mastery), gives scout notes on every rival in the Series.
const hasScout = s => Object.values(s.management?.registries?.specialists ?? {}).some(p => p.role === 'Scout') || !!s.m6?.mastery?.owned?.['know-your-rivals'];
const wagerLine = w => `${w.lay ? 'Against your Turnout' : 'Your Turnout to win'}: ${w.stake} Gold at ${Number(w.odds).toFixed(2)} · ${w.outcome === 'Won' || w.outcome === 'Dead heat' ? `<span class="hq-ok">${w.outcome}, returned ${w.payout} Gold</span>` : w.outcome === 'Lost' ? '<span class="hq-cond">Lost</span>' : 'Void, stake returned'}`;
const timeOf = q => fmtTime(q.time);

// Compact Endowment / completion-bonus choices. Same data attributes as the older cards, so the flow binds them as before.
function choices(s, x, offer, scope, treatOnly = false) {
  const must = treatOnly ? null : mustTreat(s, x, offer, scope);
  const cards = offer.choices.filter(d => !treatOnly || d.kind === 'treatment').map(d => {
    const tr = d.kind === 'treatment';
    let preview = null, error = '';
    if (scope === 'run') try { preview = runPreview(s, x, d); } catch (e) { error = e.message; }
    if (must && !tr) error = 'Take a Treatment first: without one your Turnout is disqualified from the next race.';
    const tx = preview?.transaction, note = scope !== 'run' ? '' : tr ? (treatOnly ? 'Pay for as many Treatments as you need.' : 'Pay Gold to patch up your Turnout. Any Treatment gives up this race’s Endowment, but you can pay for as many Treatments as you need.') : d.kind === 'boon' ? 'Boon: lasts this Series and fires on its own in every race.' : d.kind === 'ability' ? 'One temporary Active Ability slot; one charge per race.' : ['stat', 'wear'].includes(d.kind) ? 'Persistent until the Series ends.' : 'Applies immediately.';
    const label = tr ? `Pay ${d.price} Gold` : d.pact ? 'Seal the Pact in blood' : 'Choose';
    return `<div class="rd-choice ${d.pact ? 'rd-pact' : ''}"><b>${esc(d.name)}</b>${tr ? ' <small>Treatment</small>' : ''}<p class="hq-muted">${esc(d.description)}</p>${scope === 'run' && !tr ? `<p class="hq-muted">Affects: ${esc(preview?.assets.join(', ') ?? 'your Turnout')}</p>` : ''}<p class="hq-muted">${esc(note)}</p>${tx ? `<p class="hq-muted">${esc(tx.targetName)} · Pay ${tx.price} Gold now (${tx.discount}% off)</p>` : ''}${error ? `<p class="hq-reason">${esc(error)}</p>` : ''}${stamp(label, tr ? 'cond' : 'go', `data-m4-reward="${esc(d.id)}" data-m4-offer="${esc(offer.id)}" data-m4-scope="${scope}" data-m4-quote="${preview ? fingerprint(preview) : ''}" data-reward-scope="${scope}"`, !!error)}</div>`;
  });
  // Second Thoughts / Grand Strategist (Mastery): reroll the whole offer a limited number of times per Series.
  const left = scope === 'run' && !treatOnly ? rerollsLeft(x) : 0, reroll = left ? `<div class="rd-choice"><b>Second Thoughts</b><p class="hq-muted">Throw these cards back and draw a fresh offer. ${left} reroll${left === 1 ? '' : 's'} left this Series.</p>${stamp('Reroll the offer', 'nav', `data-m4-reroll="${esc(offer.id)}"`, !!must)}</div>` : '';
  return `<div data-bt-focus="reward-${scope}-${x.raceIndex}">${cards.join('')}${reroll}</div>`;
}

// Mack 2026-12-12: the post-race screen leads with the whole Turnout, member by member: who they are, condition, injury,
// endurance and integrity, and a plain note that tiredness only slows a Turnout (it never stops it racing).
function turnoutPanel(s, x) {
  const e = x.entrants.find(q => q.player), cs = e && x.conditionState?.[e.id];
  if (!e || !cs) return '';
  const a = s.management?.registries?.assignments?.[x.lockedSelection?.assignmentId], reg = s.management?.registries ?? {};
  const nm = (kind, id, fallback) => reg[kind]?.[id]?.name ?? fallback;
  const bar = v => { const n = Math.max(0, Math.min(100, Math.round(v))); return `<span class="rd-bar" style="display:inline-block;width:6rem;height:.55rem;background:#3a2a22;border:1px solid #6a4a3a;vertical-align:middle;margin:0 .4rem"><i style="display:block;height:100%;width:${n}%;background:${n >= 60 ? '#6fae5a' : n >= 30 ? '#d9a441' : '#c0452f'}"></i></span>${n}`; };
  const row = (role, name, cond, extra) => `<div class="hq-kv"><span><b>${esc(role)}</b> ${esc(name)}</span><span>Condition ${bar(cond)}${extra ? ' · ' + extra : ''}</span></div>`;
  const rows = [row('Driver', nm('personnel', a?.driverId, 'Driver'), e.native.driver.condition, esc(cs.driver.injury))];
  e.native.beasts.forEach((q, i) => rows.push(row('Beast ' + (i + 1), nm('beasts', a?.beastIds?.[i], 'Beast ' + (i + 1)), q.condition, 'Endurance ' + Math.round(100 - q.fatigue) + (cs.beasts?.[i]?.injury && cs.beasts[i].injury !== 'Healthy' ? ' · ' + esc(cs.beasts[i].injury) : ''))));
  rows.push(row('Chariot', nm('chariots', a?.chariotId, 'Chariot'), e.native.chariot.condition, 'Integrity ' + Math.round(cs.chariot.integrity)));
  const tired = e.native.beasts.some(q => 100 - q.fatigue < 70);
  return `<section class="rd-turnout" style="border:2px solid #d9a441;background:rgba(40,20,10,.35);padding:.5rem .8rem;margin:.4rem 0"><h3 style="margin:.1rem 0 .3rem">Your Turnout</h3>${rows.join('')}${tired ? '<p class="hq-muted">Tired beasts run slower in later races. They do not stop your Turnout from racing.</p>' : ''}</section>`;
}
function conditionRows(s, x, who, only) {
  return x.entrants.filter(e => !only || e.player).map(e => `<div class="rd-cond"><b>${esc(who(e.id))}</b>
    ${kv('Driver', `${e.native.driver.condition.toFixed(0)}${x.conditionState[e.id].driver.injury !== 'Healthy' ? ' · ' + esc(x.conditionState[e.id].driver.injury) : ''}`)}
    ${kv('Beasts · Endurance', e.native.beasts.map(q => `${q.condition.toFixed(0)}/${(100 - q.fatigue).toFixed(0)}`).join(' · '))}
    ${kv('Chariot · Integrity', `${e.native.chariot.condition.toFixed(0)}/${x.conditionState[e.id].chariot.integrity.toFixed(0)}`)}</div>`).join('');
}


// Active Ability uses, the weapon in a Combat race, and Boons earned so far this Series.
export function loadoutLines(s, x, e) {
  const m = s.e5?.instances?.[x.id], act = (m?.runSelections ?? []).filter(r => r.active && r.definition), out = [];
  const abil = [...new Map(act.filter(r => r.definition.kind === 'ability').map(r => [r.definition.abilityId ?? r.definition.name, r.definition.name])).values()];
  // Boons come from the Series' own list, so a free Boon (Master Planner) shows too.
  const boons = ownedBoons(x).map(b => (BOONS[b.boonId]?.name ?? b.boonId) + ['', '', ' II', ' III', ' IV'][b.level]);
  let lo = {weapon: 'mace', item: null}; try { lo = raceLoadout(s); } catch { /* no gear yet */ }
  if (abil.length) out.push(['Active Abilities', abil.map(n => `${n} (1 use per race)`).join(', ')]);
  if (e?.format === 'Combat' && GEAR[lo.weapon]) out.push(['Weapon', GEAR[lo.weapon].name]);
  if (boons.length) out.push(['Active Boons', boons.join(', ')]);
  return out;
}

// After a Treatment the turnout may still be unable to start: say so beside the remaining Treatments.
function blockedNote(x) {
  const pe = x.eligibility?.find(q => q.entrantId === x.playerId);
  return pe && !pe.mayStart ? `<p class="hq-reason">${esc(pe.reason)}. Your Turnout still cannot start the next race. Pay for more Treatment or withdraw.</p>` : '';
}

// Item 59: after an Endowment is chosen, the page shows which one and what it does.
function chosenReward(m, r) {
  const offer = m?.runOffers.find(o => o.source?.sourceId === r.resultId), list = offer ? m.runSelections.filter(q => q.offerId === offer.id && q.definition).map(q => q.definition) : [];
  if (!list.length) return '<p class="hq-muted">No Endowment to choose after this race.</p>';
  const kindOf = d => ({boon: 'Boon', ability: 'Active Ability', stat: 'Attribute', wear: 'Wear', treatment: 'Treatment'}[d.kind] ?? 'Endowment');
  const treated = list.every(d => d.kind === 'treatment');
  return `<h3>${treated ? 'Treatments taken' : 'Endowment selected'}</h3>${treated ? '<p class="hq-muted">No Endowment this race: you chose Treatment instead.</p>' : ''}${list.map(d => `<div class="rd-choice"><b>${esc(d.name)}</b> <small>${esc(kindOf(d))}</small><p class="hq-muted">${esc(d.description ?? '')}</p></div>`).join('')}`;
}

const fitName = id => { const [d, e] = id.split('+'); return [FITTINGS[d]?.name ?? d, e && ENHANCEMENTS[e]?.name].filter(Boolean).join(' · '); };
function prep(c, x, who) {
  const {s, step} = c, val = x.offer.value, n = val.schedule.length, e = val.schedule[x.raceIndex], ev = x.m6?.competition?.events?.[x.raceIndex];
  const t = e && trackCatalog().find(t => t.id === courseOf(e)), a = s.management.registries.assignments[x.lockedSelection?.assignmentId];
  const pe = x.eligibility?.find(q => q.entrantId === x.playerId), blocked = pe && !pe.mayStart, treat = blocked && openTreatmentOffer(s, x);
  const left = `<h2 class="hq-title">${esc(raceKind(x))}</h2><p class="hq-muted" style="text-align:center">${esc(val.name)}</p>
    <div class="hq-scroll"><div class="tw-prof">${t ? trackMap(t) : ''}<div><b>${esc(ev?.venueName ?? trackLabel(e))}</b><br>${esc(trackLabel(e))}${kv('Format', esc(formatLabel(e.format)))}${kv('Distance', esc(distanceLabel(e)))}${kv('Weather', esc(e.weather ?? ''))}${kv('Grid', esc(e.grid ?? ''))}</div></div>
    <h3>The Field</h3>${x.eligibility.map(q => `<div class="hq-kv"><span>${esc(who(q.entrantId))}</span><b class="${q.mayStart ? 'hq-ok' : 'hq-cond'}">${q.mayStart ? 'Ready' : 'Cannot start'}</b></div>`).join('')}</div>`;
  const right = `<h2 class="hq-title">Your Turnout</h2><div class="hq-scroll"><p>${esc(turnoutLine(c, a))}</p>
    <p class="hq-muted">Your Turnout is sealed for the whole Series: no substitutions, care or repairs between races.</p>
    ${blocked ? `<p class="hq-reason">${esc(pe.reason)}. Take a Treatment or withdraw. If you do neither, your Series ends when the next race begins.</p>${treat ? `<h3>Treatment</h3>${choices(s, x, treat, 'run', true)}` : ''}` : '<p class="hq-ok">Your Turnout may start.</p>'}
    ${loadoutLines(s, x, e).map(([k, v]) => kv(k, esc(v))).join('')}
    ${supplyPreview(s, n - x.raceIndex)}
    ${(d => d ? kv('Next Endowment Boon', esc(`${d.name} (${d.rarity}${d.pact ? `, Blood Pact: ${pactCost(x)} condition` : ''}), if still on offer after this race`)) : '')(previewBoon(s, x))}
    ${x.m6?.staff?.fittings?.length ? kv('Chariot fittings', esc(x.m6.staff.fittings.map(id => fitName(id)).join(', '))) : ''}
    ${(l => l.length ? `<h3>Staff and fitting effects (fixed for this Series)</h3>${l.map(([k, v]) => kv(k, esc(v))).join('')}` : '')(frozenStaffLines(x))}
    <p class="hq-muted">Race ${Math.min(x.raceIndex + 1, n)} of ${n}.</p><div>${stamp(step.label === 'Go Race' ? 'To the Starting Line' : step.label, 'go', 'id="hs-career-continue"')}${blocked ? (treat ? '' : stamp('Take a Treatment', 'nav', 'data-tw-go="services"')) + stamp('Withdraw from Series', 'cond', 'id="hs-career-withdraw"') : ''}</div>${blocked ? '' : ownRaceBetting(s)}</div>`;
  return {left, right};
}

// Post-race ledger: Settlement (results, betting, Turnout condition | Endowments) and Series (standing, schedule | condition,
// scouting, withdraw).
function post(c, tab) {
  const {s, v, step} = c, x = v.active, names = x.m6?.names ?? {};
  const who = id => id === x.playerId ? s.career.name : names[id]?.organization ?? id;
  const r = x.raceResults.at(-1), m = s.e5.instances[x.id], terms = m?.terms, sched = x.offer.value.schedule;
  const final = r.eventIndex + 1 >= sched.length, pending = m?.runOffers.find(o => !m.runSelections.some(q => q.offerId === o.id));
  const e = sched[r.eventIndex], ev = x.m6?.competition?.events?.[r.eventIndex], venue = ev?.venueName ?? (e ? trackLabel(e) : '');
  const me = r.rows.find(q => q.id === x.playerId), pts = id => r.effects.find(q => q.entrantId === id)?.points ?? 0;
  const lost = (x.m6?.casualties ?? []).filter(q => q.raceIndex === r.eventIndex);
  const wager = s.m6?.gambling?.participated?.[r.raceId]?.status === 'RESOLVED' ? s.m6.gambling.participated[r.raceId] : null;
  const earned = terms ? buildEntitlements(s, {...x, officialFinal: x.officialFinal ?? {championId: null}}, terms).filter(q => q.entrantId === x.playerId && q.source === r.resultId) : [];
  const treatOffer = !pending && openTreatmentOffer(s, x);
  const label = pending ? 'Choose an Endowment first' : final ? 'Continue to Series Results' : 'Continue';
  const go = stamp(label, 'go', 'data-tw-results-seen', !!pending);
  // The wrap-up data rides on the page; the WBNT broadcaster (hq/wbnt.js) opens it once per race.
  const script = wrapupScript({seed: x.id + ':' + r.eventIndex, meName: s.career.name, driver: names[x.playerId]?.driver, earned: earned.length, race: r.eventIndex + 1, of: sched.length, venue, final, seriesName: x.offer.value.name, wager, lost,
    rows: r.rows.map(q => ({...q, name: who(q.id)})), me: me && {...me, name: who(me.id)}, champion: x.officialFinal?.championId ? who(x.officialFinal.championId) : null, won: x.officialFinal?.championId === x.playerId,
    standings: x.standings.map(q => ({name: who(q.id), points: q.points, me: q.id === x.playerId}))});
  const data = `<div hidden data-wrapup="${esc(JSON.stringify(script))}" data-wrapup-key="${esc(x.id + ':' + x.raceResults.length)}" data-wbnt-tab="${tab === 'settlement' ? 'settlement' : 'standings'}"></div>`;
  if (tab === 'standings') {
    const rows = x.standings.map((q, i) => `<div class="hq-kv ${q.id === x.playerId ? 'tw-me' : ''}"><span>${i + 1}. ${esc(who(q.id))}</span><b>${q.points} pts</b></div>`).join('');
    const sch = sched.map((q, i) => { const ev2 = x.m6?.competition?.events?.[i]; return `<div class="hq-kv ${i === x.raceIndex ? 'tw-me' : ''}"><span>${i + 1}. ${esc(ev2?.venueName ?? trackLabel(q))}</span><b>${x.raceResults[i] ? 'Run' : i === x.raceIndex ? 'Next' : 'Ahead'}</b></div>`; }).join('');
    const scout = hasScout(s) ? x.entrants.filter(q => !q.player).map(q => { const n = x.m6?.names?.[q.id] ?? {}, notes = scoutNotes(s, {team: n.organization, ru: q.native, x, id: q.id}); return `<p><b>${esc(n.organization)}</b><br><small>${notes.length ? notes.map(esc).join(' · ') : 'Nothing known yet.'}</small></p>`; }).join('') : '<p class="hq-muted">Hire a Scout to learn how your rivals race.</p>';
    const canWithdraw = ['INTERMISSION_READY', 'AI_CONTINUATION'].includes(x.phase) && !x.withdrawal && !final;
    return {left: `${data}<h2 class="hq-title">Series Standing</h2><p class="hq-muted" style="text-align:center">${esc(x.offer.value.name)}</p><div class="hq-scroll">${rows}<h3>Schedule</h3>${sch}</div>`,
      right: `<h2 class="hq-title">Participants</h2><div class="hq-scroll"><h3>Condition</h3>${conditionRows(s, x, who)}<h3>Scouting Report</h3>${scout}${canWithdraw ? '<h3>Withdraw</h3><p class="hq-muted">Pull your Turnout out of this Series. The rivals race on without you, and you get no further rewards from it.</p>' + stamp('Withdraw from Series', 'cond', 'id="hs-career-withdraw"') : ''}</div><div class="tw-foot">${go}</div>`};
  }
  const order = r.rows.map(q => `<div class="hq-kv ${q.id === x.playerId ? 'tw-me' : ''}"><span>${q.place ?? '—'}. ${esc(who(q.id))}${q.place ? '' : ' (' + esc(q.status) + ')'}</span><b>${timeOf(q) ? esc(timeOf(q)) + ' · ' : ''}${pts(q.id)} pts</b></div>`).join('');
  const left = `${data}<h2 class="hq-title">Race ${r.eventIndex + 1} Settlement</h2><p class="hq-muted" style="text-align:center">${esc(venue)}</p>
    <div class="hq-scroll">${turnoutPanel(s, x)}<p><b>${esc(r.kind === 'NoStarters' ? 'No starters: no places were awarded.' : me?.place ? `You finished ${ord(me.place)}.` : `Your Turnout: ${me?.status ?? 'did not finish'}.`)}</b></p>${order}
    <h3>Betting</h3>${wager ? `<p>${wagerLine(wager)}</p>` : '<p class="hq-muted">You placed no wager on this race.</p>'}
    <h3>Turnout Condition</h3>${conditionRows(s, x, who, true)}
    ${earned.length ? `<h3>Earned this race</h3>${awards(earned)}<p class="hq-muted">Awards are credited once at final Series settlement.</p>` : ''}</div>`;
  const right = `<h2 class="hq-title">${pending ? 'Endowments' : 'Settled'}</h2><div class="hq-scroll">
    ${lost.length ? `<h3>Lost on the track</h3>${lost.map(q => `<p class="hq-reason"><b>${esc(q.name)}</b> of ${esc(q.team)} ${q.kind === 'destroyed' ? 'was destroyed' : 'was killed'}.${q.player ? (q.member === 'chariot' ? ' Your chariot is gone.' : ' They will be remembered in the Hall of Records.') : ''}</p>`).join('')}${lost.some(q => q.player) ? '<p class="hq-reason">Your Turnout cannot race again this Series.</p>' : ''}` : ''}
    ${pending ? `<p class="hq-muted">Choose one. Endowments last for the rest of this Series; caps still apply.</p>${choices(s, x, pending, 'run')}` : chosenReward(m, r)}
    ${!pending && treatOffer ? `${blockedNote(x)}<h3>More Treatment</h3>${choices(s, x, treatOffer, 'run', true)}` : ''}
    </div><div class="tw-foot">${go}</div>`;
  return {left, right};
}

function series(c, x, who) {
  const {s, step} = c, m = s.e5.instances[x.id], terms = m?.terms, fin = x.officialFinal, r = x.raceResults.at(-1);
  const earned = terms ? buildEntitlements(s, {...x, officialFinal: fin ?? {championId: null}}, terms).filter(q => q.entrantId === x.playerId) : [];
  const place = x.standings.findIndex(q => q.id === x.playerId) + 1, champ = fin?.championId, won = champ === x.playerId;
  const t = m?.settlementId && s.e5.terminalRegistry[m.settlementId], legacy = t?.legacyOffer && !t.legacySelection ? t.legacyOffer : null;
  const wagers = Object.values(s.m6?.gambling?.participated ?? {}).filter(w => w.instanceId === x.id);
  const staked = wagers.reduce((n, w) => n + w.stake, 0), back = wagers.reduce((n, w) => n + (w.payout ?? 0), 0);
  const betting = wagers.length ? kv('Wagers', String(wagers.length)) + kv('Staked', staked + ' Gold') + kv('Returned', back + ' Gold') + kv('Net', `<span class="${back - staked >= 0 ? 'hq-ok' : 'hq-cond'}">${back - staked >= 0 ? '+' : ''}${back - staked} Gold</span>`) : '<p class="hq-muted">You placed no wagers this Series.</p>';
  const left = `<div hidden data-wbnt-tab="series"></div><h2 class="hq-title">${won ? 'Series Champions' : place ? `You finished ${ord(place)}` : 'Series Complete'}</h2><p class="hq-muted" style="text-align:center">${esc(x.offer.value.name)}</p>
    <div class="hq-scroll"><p>${champ ? (won ? 'Your stable takes the title.' : `${esc(who(champ))} take the title.`) : 'No eligible champion.'}</p>
    ${legacy ? `<h3>Choose your Series completion bonus</h3><p class="hq-muted">Choose one. This choice finalizes championship awards, payroll and this bonus together.</p>${choices(s, x, legacy, 'legacy')}`
      : `<h3>Rewards waiting</h3>${earned.length ? totals(earned) : '<p class="hq-muted">No rewards.</p>'}<p class="hq-muted">Collecting settles wages, recovery and contracts once. A permanent choice follows.</p>${stamp('Collect Reward', 'go', 'id="hs-e5-settle"')}`}
    <h3>Betting Results</h3>${betting}</div>`;
  const right = `<h2 class="hq-title">Final Race</h2><div class="hq-scroll">${r ? r.rows.map(q => `<div class="hq-kv ${q.id === x.playerId ? 'tw-me' : ''}"><span>${q.place ?? '—'}. ${esc(who(q.id))}${q.place ? '' : ' (' + esc(q.status) + ')'}</span><b>${timeOf(q) ? esc(timeOf(q)) : ''}</b></div>`).join('') : ''}
    <h3>Series Standing</h3>${x.standings.map((q, i) => `<div class="hq-kv ${q.id === x.playerId ? 'tw-me' : ''}"><span>${i + 1}. ${esc(who(q.id))}</span><b>${q.points} pts</b></div>`).join('')}</div>`;
  return {left, right};
}
