// Gambling Den (Game Flow Bible v1.0 GF-004.06, restyled to the Simple SMC ledger): an open crimson ledger with
// right-edge tabs Overview, Race Book, My Wagers and Parlor (the two parlor games, Bones and Beast Pit, kept from the
// systems phase). Wagering mechanics are unchanged: prices, slips, in-race bets and settlement all come from
// src/career/m6/parlor.js and the career commands. Den races run on the arcade engine (plan B1) and play in the arcade race
// viewer as a spectator race (Mack 2026-12-04, overriding the bible's Den section): see race-host.js.
import {esc, stamp, NATION_NAME} from '../hq/text.js';
import {art} from '../hq/shell.js';
import {scoutNotes} from '../../career/m6/scout-notes.js';
import {formatLabel} from '../format-label.js';
import {distanceLabel} from '../../presentation/content/copy.js';
import {teamIdentity} from '../../presentation/identity.js';
import {insideOdds} from '../../career/m6/factions.js';
import {confirmAction} from '../startup/dialogs.js';
import {BET_TYPES, SLIP_LIMIT, LIVE_CLOSE, betOdds, betLabel, payoutOf, parlorState, gameCap, bonesName, pitView} from '../../career/m6/parlor.js';
import {DenRaceHost} from './race-host.js';
import {ownRaceBetting} from '../m6-betting.js';

export const DEN_TABS = Object.freeze([['overview', 'Overview'], ['book', 'Race Book'], ['wagers', 'My Wagers'], ['parlor', 'Parlor']]);
const DIE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const QUICK = [5, 10, 25, 50, 100];
const FLAVOR = 'Away from the roar of the grandstands, racing enthusiasts gather to debate the fortunes of their favorite competitors. Behind the bookmaker’s counter, the odds are recorded, wagers accepted and sporting fortunes settled. Here, a Stable Owner may follow the fortunes of the racing circuit without taking the reins.';
const kinds = n => Object.entries(BET_TYPES).filter(([, t]) => n >= t.minField);
// Fractional form only where it is exact and simple (5.00 is 4/1); otherwise decimal odds alone.
export const fractional = d => { const x = d - 1; for (const q of [1, 2, 4, 5]) { const p = Math.round(x * q); if (p > 0 && Math.abs(p / q - x) < .005) return `${p}/${q}`; } return ''; };
const oddsText = d => d.toFixed(2) + (fractional(d) ? ` (${fractional(d)})` : '');

// Read-only view of the career's betting records. Nothing here changes the career.
export function denLedger(s) {
  const g = s.m6.gambling, den = g.den, a = den.active, x = s.championshipFoundation.activeId ? s.championshipFoundation.instances[s.championshipFoundation.activeId] : null;
  const events = den.events.map((e, i) => {
    if (e) return {i, event: e, name: e.name, status: x ? 'restricted' : i === den.cursor && !a ? 'open' : 'upcoming'};
    if (a && i === den.cursor - 1) return {i, event: a.event, name: a.event.name, status: 'running'};
    return {i, event: null, name: i === den.cursor - 1 && den.last ? den.last.name : `Card race ${i + 1}`, status: 'concluded'};
  });
  const outstanding = [];
  if (a) for (const [k, b] of [...(a.slip ?? []), ...(a.live ? [a.live] : [])].entries()) outstanding.push({id: 'den:' + k, origin: 'Gambling Den', event: a.event.name, label: betLabel(b, a.event.names), type: BET_TYPES[b.type].name, stake: b.stake, odds: b.odds, inRace: !!b.tick, status: 'Awaiting result', possible: payoutOf(b.stake, b.odds)});
  if (a && !a.slip && a.stake) outstanding.push({id: 'den:single', origin: 'Gambling Den', event: a.event.name, label: 'Win: ' + a.event.names[a.entrantId].organization, type: 'Win', stake: a.stake, odds: a.odds, status: 'Awaiting result', possible: payoutOf(a.stake, a.odds)});
  for (const w of Object.values(g.participated)) {
    const inst = s.championshipFoundation.instances[w.instanceId], series = inst?.m6?.competition?.name ?? inst?.offer?.value?.name ?? 'Series';
    outstanding.push({id: 'own:' + w.eventId, origin: 'Racing Grounds', event: `${series} · race ${w.eventIndex + 1}`, label: (w.lay ? 'Against your turnout' : 'Your turnout to win'), type: w.lay ? 'Lay' : 'Win', stake: w.stake, odds: w.odds, status: w.status === 'STAKED' ? 'Awaiting result' : `${w.outcome}: ${w.payout} Gold paid at the end of the Series`, possible: w.status === 'STAKED' ? payoutOf(w.stake, w.odds) : w.payout});
  }
  const last = den.last, settled = last ? (last.bets?.length ? last.bets : last.stake ? [{type: 'win', picks: [], stake: last.stake, odds: last.race?.odds ?? 1, outcome: last.outcome, payout: last.payout, single: last.race?.backedTeam}] : []).map((b, k) => {
    const names = Object.fromEntries((last.race?.rows ?? []).map(r => [r.id, {organization: r.team}]));
    return {id: 'last:' + k, origin: 'Gambling Den', event: last.name, label: b.single ? 'Win: ' + b.single : betLabel(b, names), type: BET_TYPES[b.type]?.name ?? 'Win', stake: b.stake, odds: b.odds, inRace: !!b.tick, outcome: b.outcome, payout: b.payout, net: b.payout - b.stake};
  }) : [];
  const outStake = outstanding.filter(w => w.status === 'Awaiting result').reduce((n, w) => n + w.stake, 0);
  const settledStake = g.totals.staked - outStake;
  return {events, outstanding, settled, last, outStake, totals: g.totals, settledStake, net: g.totals.paid - settledStake, nation: NATION_NAME[s.m6.world?.currentNation] ?? 'Home Region', series: x};
}

export function createDen(port, {run, navigate, render, openHq = () => navigate('overview')}) {
  // Transient presentation memory only: never part of the career.
  const ui = {tab: 'overview', sub: {wagers: 'Outstanding'}, event: null, type: 'win', picks: [], stake: 10, slip: [], slipEvent: null, overlay: null, sel: {}, hold: [true, true, true]};
  const host = new DenRaceHost(port, {run, onReturn: () => { ui.tab = 'wagers'; ui.sub.wagers = port.store.state?.m6?.gambling?.den?.active ? 'Outstanding' : 'Settled'; render(); }});
  const $ = (root, sel) => root.querySelector(sel);

  // ---------------------------------------------------------------- shared pieces
  const money = (L, s) => `<div class="hq-kv"><span>Treasury</span><b>${s.career.treasury} Gold</b></div><div class="hq-kv"><span>Outstanding wagers</span><b>${L.outstanding.length}</b></div><div class="hq-kv"><span>Stakes awaiting a result</span><b>${L.outStake} Gold</b></div>`;
  const num = (id, ids) => { const t = teamIdentity(id, null, ids); return `<span class="den-num" style="background:${t.color}">${esc(t.number)}</span>`; };
  const statusName = {open: 'Open', upcoming: 'Opens after the race before it', restricted: 'Closed while your Series runs', running: 'Race under way', concluded: 'Concluded'};
  const eventKind = e => e ? `${formatLabel(e.setup.format)} · ${distanceLabel({course: e.setup.course, laps: e.setup.overrides?.laps ?? e.setup.config?.laps})}` : '';
  const quoteValid = (s, e) => { const q = s.m6.gambling.quote; return !!e && q?.scope === 'den' && q.eventId === e.id && q.issuedRevision + 1 === s.revision; };

  // ---------------------------------------------------------------- Overview (GF-004.06.01)
  function overview(s, L) {
    const left = `<h2 class="hq-title">The Local Race Book</h2><p class="hq-muted" style="text-align:center">${esc(L.nation)}</p>
      <img class="den-tavern" src="${art('ov-den')}" alt="The Gambling Den"><p class="hq-feature">${esc(FLAVOR)}</p>
      <h3>Your purse</h3>${money(L, s)}
      <div>${stamp('My Wagers', 'nav', 'data-den-tab="wagers"')}${stamp('View Treasury', 'nav', 'data-den-treasury')}${stamp('Understanding Odds', 'nav', 'data-den-overlay="odds"')}</div>`;
    const events = L.events.filter(e => e.status !== 'concluded').slice(0, 3);
    const right = `<h2 class="hq-title">Tonight’s Card</h2><div class="hq-scroll">
      ${events.length ? events.map(e => `<div class="hq-row"><span><b>${esc(e.name)}</b><br><small>${esc(eventKind(e.event))} · <em class="${e.status === 'open' ? 'hq-ok' : e.status === 'running' ? 'hq-here' : 'hq-cond'}">${esc(statusName[e.status])}</em></small></span>${stamp(e.status === 'running' ? 'Watch' : 'Review', 'nav', `data-den-review="${e.i}"`)}</div>`).join('') : '<p class="hq-empty">No races left on the card. Race your next Series to bring in a new card.</p>'}
      ${stamp('Open Race Book', 'go', 'data-den-tab="book"')}
      <h3>Outstanding wagers</h3>${L.outstanding.length ? L.outstanding.slice(0, 3).map(w => `<div class="hq-kv"><span>${esc(w.label)} <small>(${esc(w.event)})</small></span><b>${w.stake} Gold · ${esc(w.status)}</b></div>`).join('') + stamp('View All Wagers', 'nav', 'data-den-tab="wagers"') : '<p class="hq-muted">No outstanding wagers.</p>'}
      <h3>Recent settlement</h3>${L.last ? `<div class="hq-kv"><span>${esc(L.last.name)}</span><b>${L.last.stake ? `${L.last.payout} Gold returned · net ${L.last.netGold >= 0 ? '+' : ''}${L.last.netGold}` : 'Watched without a bet'}</b></div>${stamp('Review Settlement', 'nav', 'data-den-settled')}` : '<p class="hq-muted">Nothing settled yet.</p>'}
      ${L.series ? `<h3>Your Series</h3><p>${esc(L.series.m6?.competition?.name ?? 'Your Series')} is under way. Spectator races reopen when it ends; meanwhile the Race Book takes bets on your own race.</p>` : ''}</div>`;
    return [left, right];
  }

  function raceBookLeft(s, L, choice, own) {
    return `<h2 class="hq-title">Race Book</h2>${money(L, s)}<h3>Events</h3><div class="hq-list">${own ? `<button type="button" class="hq-item ${ui.event === 'own' ? 'hq-sel' : ''}" data-den-event="own"><span><b>Your race: ${esc(own.m6?.competition?.name ?? 'Your Series')}</b><br><small>Race ${Math.min(own.raceIndex + 1, own.offer.value.schedule.length)} of your Series</small></span><small class="hq-ok">Bets only</small></button>` : ''}${L.events.map(e => `<button type="button" class="hq-item ${e.i === ui.event ? 'hq-sel' : ''}" data-den-event="${e.i}"><span><b>${esc(e.name)}</b><br><small>${esc(eventKind(e.event))}</small></span><small class="${e.status === 'open' ? 'hq-ok' : e.status === 'running' ? 'hq-here' : ''}">${esc(statusName[e.status])}</small></button>`).join('')}</div>
      ${choice?.event ? `<h3>${esc(choice.event.venue.venueName)}</h3><div class="hq-kv"><span>Format</span><b>${esc(formatLabel(choice.event.setup.format))}</b></div><div class="hq-kv"><span>Distance</span><b>${esc(distanceLabel({course: choice.event.setup.course, laps: choice.event.setup.overrides?.laps ?? choice.event.setup.config?.laps}))}</b></div><div class="hq-kv"><span>Weather</span><b>${esc(choice.event.setup.weather)}</b></div><div class="hq-kv"><span>Field</span><b>${choice.event.setup.entrants.length} turnouts</b></div><div class="hq-kv"><span>Region</span><b>${esc(NATION_NAME[choice.event.nationId] ?? choice.event.nationId)}</b></div>` : ''}
      <div>${stamp('My Wagers', 'nav', 'data-den-tab="wagers"')}${stamp('Understanding Odds', 'nav', 'data-den-overlay="odds"')}</div>`;
  }

  // ---------------------------------------------------------------- Race Book (GF-004.06.02)
  function raceBook(s, L) {
    // your own next race shows on the card while your Series runs: open to bet on, not to watch (Mack 2026-12-05, item 21)
    const den = s.m6.gambling.den, own = L.series && !L.series.withdrawal ? L.series : null;
    if (ui.event === 'own' && own) return [raceBookLeft(s, L, null, own), `<h2 class="hq-title">Your Race</h2><div class="hq-scroll"><p>${esc(own.m6?.competition?.name ?? own.offer?.value?.name ?? 'Your Series')} · race ${Math.min(own.raceIndex + 1, own.offer.value.schedule.length)}. Bets only: your own race is run at the Racing Grounds, not watched from here.</p>${ownRaceBetting(s)}</div>`];
    const choice = L.events.find(e => e.i === ui.event) ?? (own ? null : L.events.find(e => e.status === 'open' || e.status === 'running')) ?? (own ? null : L.events[0]);
    if (!choice && own) { ui.event = 'own'; return raceBook(s, L); }
    ui.event = choice?.i ?? null;
    const left = raceBookLeft(s, L, choice, own);
    let right;
    if (!choice) right = '<h2 class="hq-title">Odds Board</h2><p class="hq-empty">No events on the card.</p>';
    else if (choice.status === 'running') right = `<h2 class="hq-title">Race Under Way</h2><p>${esc(choice.name)} is running. Your tickets ride on it; the in-race bet is placed from the race view.</p>${stamp('Return to the race', 'go', 'data-den-race')}`;
    else if (choice.status === 'concluded') right = `<h2 class="hq-title">Concluded</h2><p>${esc(choice.name)} has been run.</p>${den.last && choice.i === den.cursor - 1 ? stamp('Review Settlement', 'nav', 'data-den-settled') : ''}`;
    else if (choice.status === 'restricted') right = `<h2 class="hq-title">Odds Board</h2><p class="hq-reason">Closed: the Den runs spectator races between Series. Finish your Series to bet here.</p>`;
    else if (choice.status === 'upcoming') right = `<h2 class="hq-title">Odds Board</h2><p class="hq-reason">Not yet open: the races on the card run in order. This one opens after ${esc(L.events[den.cursor]?.name ?? 'the race before it')}.</p>`;
    else right = oddsBoard(s, choice.event);
    return [left, right];
  }

  function oddsBoard(s, e) {
    const q = s.m6.gambling.quote, valid = quoteValid(s, e), ids = e.setup.entrants.map(r => r.ru.id), field = ids.length;
    if (ui.slipEvent !== e.id) { ui.slip = []; ui.slipEvent = e.id; ui.picks = []; }
    const t = BET_TYPES[ui.type] && field >= BET_TYPES[ui.type].minField ? ui.type : 'win'; ui.type = t;
    const price = (type, id) => valid ? betOdds(type, [id], q.entrantIds, q.probabilities).toFixed(2) : '—';
    const rows = e.setup.entrants.map(r => {
      const id = r.ru.id, n = e.names[id], notes = scoutNotes(s, {team: n.organization, ru: r.ru, limit: 2}), at = ui.picks.indexOf(id);
      return `<tr class="${at >= 0 ? 'den-picked' : ''}" ${valid ? `data-den-pick="${esc(id)}" tabindex="0" role="button" aria-pressed="${at >= 0}"` : ''}><td>${num(id, ids)}<b>${esc(n.organization)}</b><small>${esc(n.driver)}${notes.length ? ' · ' + esc(notes.join(' · ')) : ''}</small></td><td class="den-px">${price('win', id)}${valid && insideOdds(s) ? `<small title="Inside odds from the Bookmakers’ Ring">${Math.round((q.probabilities[q.entrantIds.indexOf(id)] ?? 0) * 100)}%</small>` : ''}</td><td class="den-px">${field >= 3 ? price('place', id) : '—'}</td>${field >= 5 ? `<td class="den-px">${price('show', id)}</td>` : ''}${at >= 0 && BET_TYPES[t].picks > 1 ? `<td class="den-ord">${['1st', '2nd', '3rd'][at]}</td>` : ''}</tr>`;
    }).join('');
    const board = `<table class="den-odds"><thead><tr><th>Turnout</th><th class="den-px">Win</th><th class="den-px">Place</th>${field >= 5 ? '<th class="den-px">Show</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>`;
    if (!valid) return `<h2 class="hq-title">Odds Board</h2><div class="hq-scroll">${board}<p class="hq-muted">Odds are not published yet. The bookmaker prices the field from known form and the house’s own trial runs.</p>${stamp('Publish the odds', 'go', 'data-den-quote')}${stamp('Watch without betting', 'nav', 'data-den-watch')}</div>`;
    const need = BET_TYPES[t].picks, ready = ui.picks.length === need, total = ui.slip.reduce((n, b) => n + b.stake, 0);
    return `<h2 class="hq-title">Odds Board</h2><div class="hq-scroll">${board}
      <div class="hq-select"><label for="den-type">Bet</label><select id="den-type">${kinds(field).map(([k, x]) => `<option value="${k}" ${k === t ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <p class="den-help">${esc(BET_TYPES[t].help)} ${need > 1 ? `Pick ${need} turnouts on the board${t === 'exacta' || t === 'trifecta' || t === 'h2h' ? ', in order' : ''}.` : 'Pick a turnout on the board.'} ${ui.picks.length ? `<b>Selected: ${ui.picks.map(id => esc(e.names[id].organization)).join(t === 'quinella' ? ' & ' : ' → ')}</b>` : ''}</p>
      ${ui.slip.length ? `<p>Slip: ${ui.slip.length} of ${SLIP_LIMIT} bets · ${total} Gold staked</p>` : ''}
      ${stamp('Open Betting Slip', ready || ui.slip.length ? 'go' : 'off', 'data-den-overlay="slip"', !(ready || ui.slip.length))}${ui.picks.length ? stamp('Clear picks', 'nav', 'data-den-clear') : ''}${stamp('Watch without betting', 'nav', 'data-den-watch')}</div>`;
  }

  // Betting Slip overlay: stake, returns, the bets already on the slip, and placement.
  function slipOverlay(s) {
    const den = s.m6.gambling.den, e = den.events[den.cursor], q = s.m6.gambling.quote;
    if (!e || !quoteValid(s, e)) return '';
    const t = ui.type, need = BET_TYPES[t].picks, ready = ui.picks.length === need, odds = ready ? betOdds(t, ui.picks, q.entrantIds, q.probabilities) : null;
    const total = ui.slip.reduce((n, b) => n + b.stake, 0), room = q.maxStake - total, stake = ui.stake;
    const valid = ready && Number.isSafeInteger(stake) && stake >= 1 && stake <= room && total + stake <= s.career.treasury && ui.slip.length < SLIP_LIMIT;
    const reason = !ready ? `Pick ${need} turnout${need > 1 ? 's' : ''} on the board first.` : ui.slip.length >= SLIP_LIMIT ? `The slip holds ${SLIP_LIMIT} bets.` : !Number.isSafeInteger(stake) || stake < 1 ? 'Enter a whole-Gold stake of at least 1.' : stake > room ? `Over the stake limit: ${Math.max(0, room)} Gold left of ${q.maxStake}.` : total + stake > s.career.treasury ? 'Not enough Gold.' : '';
    const ret = odds && stake > 0 ? payoutOf(stake, odds) : 0;
    const build = ready ? `<h3>${esc(betLabel({type: t, picks: ui.picks}, e.names))}</h3><div class="hq-kv"><span>Fixed odds</span><b>${oddsText(odds)}</b></div>
      <div class="hq-select"><label for="den-stake">Stake in Gold</label><input id="den-stake" type="number" min="1" step="1" value="${esc(stake)}"></div>
      <div class="den-quick">${QUICK.filter(v => v <= room).map(v => `<button type="button" data-den-quick="${v}">${v}</button>`).join('')}</div>
      <div class="hq-kv"><span>Net winnings if it lands</span><b>${ret ? ret - stake : '—'} Gold</b></div><div class="hq-kv"><span>Total return</span><b>${ret || '—'} Gold</b></div><div class="hq-kv"><span>Gold after this slip is placed</span><b>${s.career.treasury - total - (valid ? stake : 0)} Gold</b></div>
      ${reason ? `<p class="hq-reason">${esc(reason)}</p>` : ''}${stamp('Add to slip', valid ? 'go' : 'off', 'data-den-add', !valid)}` : `<p class="hq-muted">Pick ${need} turnout${need > 1 ? 's' : ''} on the odds board to build a ${esc(BET_TYPES[t].name)} bet.</p>`;
    const list = ui.slip.length ? ui.slip.map((b, i) => `<div class="hq-row"><span>${esc(betLabel(b, e.names))}<br><small>${b.stake} Gold at ${b.odds.toFixed(2)} · returns ${payoutOf(b.stake, b.odds)} Gold</small></span>${stamp('Remove', 'urgent', `data-den-remove="${i}"`)}</div>`).join('') : '<p class="hq-muted">The slip is empty.</p>';
    const totalRet = ui.slip.reduce((n, b) => n + payoutOf(b.stake, b.odds), 0);
    return `<div class="hq-overlay" role="dialog" aria-modal="true" aria-label="Betting Slip"><div class="hq-ov-sheet den-slip"><button type="button" class="hq-ov-close" data-den-close aria-label="Close">✕</button><h2 class="hq-ov-title">Betting Slip</h2>
      <p>${esc(e.name)} · ${esc(eventKind(e))}</p><div class="hq-ov-cols"><div>${build}</div><div><h3>On the slip</h3>${list}
      <div class="hq-kv"><span>Total stake</span><b>${total} of ${q.maxStake} Gold</b></div><div class="hq-kv"><span>Returns up to</span><b>${totalRet} Gold</b></div><div class="hq-kv"><span>Treasury now</span><b>${s.career.treasury} Gold</b></div>
      <p class="den-help">Fixed odds: you are paid at the price on your ticket, whatever the market does later. If no one finishes, every bet is refunded. During the race you may place one more Win bet at the moving price until ${Math.round(LIVE_CLOSE * 100)}% of the race is run.</p>
      ${stamp('Place bets & watch', ui.slip.length ? 'go' : 'off', 'data-den-place', !ui.slip.length)}${stamp('Cancel', 'nav', 'data-den-close')}</div></div></div></div>`;
  }

  function oddsOverlay() {
    return `<div class="hq-overlay" role="dialog" aria-modal="true" aria-label="Understanding Odds"><div class="hq-ov-sheet"><button type="button" class="hq-ov-close" data-den-close aria-label="Close">✕</button><h2 class="hq-ov-title">Understanding Odds</h2>
      <p>The Race Book quotes <b>decimal odds</b>: the total a winning ticket returns for each Gold staked, your stake included. A 5.00 price is the same as 4/1.</p>
      <div class="hq-kv"><span>Stake</span><b>50 Gold</b></div><div class="hq-kv"><span>Odds</span><b>5.00 (4/1)</b></div><div class="hq-kv"><span>Net winnings</span><b>200 Gold</b></div><div class="hq-kv"><span>Total return</span><b>250 Gold</b></div>
      <p>Your stake leaves the Treasury when the bet is placed. A winning ticket is paid when the race is settled; a losing ticket returns nothing.</p><h3>Bet types</h3>${Object.values(BET_TYPES).map(t => `<p><b>${esc(t.name)}:</b> ${esc(t.help)}</p>`).join('')}
      <p>Fixed odds: the price on your ticket is the price you are paid. Prices come from the house’s own trial runs of the race, with every turnout’s gear, crew and supplies on board, and the house margin built in. Prices on your own Turnout also lean on your recent results. If no one finishes, every bet is refunded; a dead heat for first splits a Win bet.</p></div></div>`;
  }

  // ---------------------------------------------------------------- My Wagers (GF-004.06.03)
  function myWagers(s, L) {
    const b = ui.sub.wagers === 'Settled' ? 'Settled' : 'Outstanding', list = b === 'Settled' ? L.settled : L.outstanding;
    const pick = list.find(w => w.id === ui.sel.wager) ?? list[0];
    const left = `<h2 class="hq-title">My Wagers</h2><div class="hq-list hq-scroll">${list.length ? list.map(w => `<button type="button" class="hq-item ${w.id === pick?.id ? 'hq-sel' : ''}" data-den-wager="${esc(w.id)}"><span><b>${esc(w.label)}</b><br><small>${esc(w.event)} · ${esc(w.origin)}</small></span><small>${w.stake} Gold<br>${esc(b === 'Settled' ? w.outcome : w.status.split(':')[0])}</small></button>`).join('') : `<p class="hq-empty">${b === 'Settled' ? 'No settled wagers kept on record. The Den keeps the most recent race.' : 'No outstanding wagers.'}</p>`}</div>
      <h3>Accounts</h3><div class="hq-kv"><span>Treasury</span><b>${s.career.treasury} Gold</b></div><div class="hq-kv"><span>Stakes awaiting a result</span><b>${L.outStake} Gold</b></div><div class="hq-kv"><span>Settled stakes (all time)</span><b>${L.settledStake} Gold</b></div><div class="hq-kv"><span>Returns received (all time)</span><b>${L.totals.paid} Gold</b></div><div class="hq-kv"><span>Net settled result</span><b class="${L.net > 0 ? 'hq-pos' : L.net < 0 ? 'hq-neg' : ''}">${L.net >= 0 ? '+' : ''}${L.net} Gold</b></div>${stamp('View Treasury', 'nav', 'data-den-treasury')}`;
    let right;
    if (!pick) right = `<h2 class="hq-title">Ticket</h2><p class="hq-empty">Select a ticket to review it.</p>${stamp('Open Race Book', 'go', 'data-den-tab="book"')}`;
    else right = `<h2 class="hq-title">Ticket</h2><div class="den-ticket-sheet"><p class="den-stub">${esc(pick.origin)}</p><h3>${esc(pick.label)}</h3>
      <div class="hq-kv"><span>Event</span><b>${esc(pick.event)}</b></div><div class="hq-kv"><span>Bet type</span><b>${esc(pick.type)}${pick.inRace ? ' (in-race)' : ''}</b></div><div class="hq-kv"><span>Accepted odds</span><b>${oddsText(pick.odds)}</b></div><div class="hq-kv"><span>Stake</span><b>${pick.stake} Gold</b></div>
      ${b === 'Settled' ? `<div class="hq-kv"><span>Outcome</span><b>${esc(pick.outcome)}</b></div><div class="hq-kv"><span>Returned</span><b>${pick.payout} Gold</b></div><div class="hq-kv"><span>Net result</span><b class="${pick.net > 0 ? 'hq-pos' : pick.net < 0 ? 'hq-neg' : ''}">${pick.net >= 0 ? '+' : ''}${pick.net} Gold</b></div>`
        : `<div class="hq-kv"><span>Status</span><b>${esc(pick.status)}</b></div><div class="hq-kv"><span>${pick.status === 'Awaiting result' ? 'Returns if it lands' : 'Return'}</span><b>${pick.possible} Gold</b></div>`}</div>
      ${b === 'Settled' && L.last?.race ? `<h3>Official result</h3><p>${L.last.race.rows.filter(r => r.place).sort((x, y) => x.place - y.place).slice(0, 4).map(r => r.place + '. ' + esc(r.team)).join(' · ')}</p>` : ''}
      ${pick.origin === 'Gambling Den' && b === 'Outstanding' && s.m6.gambling.den.active ? stamp('Watch the race', 'go', 'data-den-race') : ''}${pick.origin === 'Racing Grounds' ? stamp('Racing Grounds', 'nav', 'data-den-grounds') : ''}`;
    return [left, right, ['Outstanding', 'Settled'], b];
  }

  // ---------------------------------------------------------------- Parlor (systems-phase games, restyled)
  function bones(s) {
    const p = parlorState(s), b = p.bones, cap = gameCap(s), played = p.played.includes('bones');
    let body;
    if (b?.open) body = `<p>Your roll. Tap a bone to mark it for a re-roll, then throw.</p><div class="den-dice">${b.player.map((v, i) => `<button type="button" data-bones-hold="${i}" aria-pressed="${!ui.hold[i]}" title="${ui.hold[i] ? 'Keep' : 'Re-roll'}">${DIE[v]}</button>`).join('')}</div><p>${esc(bonesName(b.player))} · stake ${b.stake} Gold</p>${stamp(ui.hold.every(Boolean) ? 'Stand on this roll' : 'Re-roll the marked bones', 'go', 'data-bones-throw')}`;
    else if (b) body = `<div class="den-dice" aria-label="Your bones">${b.player.map(v => `<span>${DIE[v]}</span>`).join('')}</div><p>You: ${esc(bonesName(b.player))}</p><div class="den-dice" aria-label="House bones">${b.house.map(v => `<span>${DIE[v]}</span>`).join('')}</div><p>House: ${esc(bonesName(b.house))}</p><p class="hq-big ${b.result === 'Won' ? 'hq-pos' : 'hq-neg'}">${esc(b.result)} · ${b.payout - b.stake >= 0 ? '+' : ''}${b.payout - b.stake} Gold</p>${played ? '<p class="hq-muted">Come back after your next Series for another game.</p>' : ''}`;
    else body = played ? '<p class="hq-muted">You have played Bones this Series.</p>' : `<div class="hq-select"><label for="bones-stake">Stake (up to ${cap})</label><input id="bones-stake" type="number" min="1" max="${cap}" step="1" value="${Math.min(20, cap)}"></div>${stamp('Roll the bones', cap < 1 ? 'off' : 'go', 'data-bones-roll', cap < 1)}`;
    return `<h2 class="hq-title">Bones</h2><div class="hq-scroll"><p class="den-help">You and the house each roll three bones. A triple beats a pair, a pair beats a higher total, and ties go to the house. You may re-roll any of yours once; the house re-rolls anything not in a pair. A win pays even money and a winning triple pays 3 to 2. One game per Series.</p>${body}</div>`;
  }
  function pit(s) {
    const p = parlorState(s), t = p.pit, cap = gameCap(s), played = p.played.includes('pit');
    const card = c => `<div class="den-card ${c.thunder ? 'den-thunder' : ''} ${c.own ? 'den-own' : ''}"><b>${c.thunder ? '⚡' : c.value}</b><span>${esc(c.name)}</span><small>${c.thunder ? '1 or 11' : c.own ? 'Your stable +1' : ''}</small></div>`;
    let body;
    if (t) { const v = pitView(t); body = `<h3>Pit Master ${v.dealerTotal !== null ? '· ' + v.dealerTotal : ''}</h3><div class="den-cards">${v.dealer.map(card).join('')}${t.open ? '<div class="den-card den-back"></div>' : ''}</div><h3>You · ${v.total}</h3><div class="den-cards">${v.player.map(card).join('')}</div>${t.open ? stamp('Hit', 'go', 'data-pit-hit') + stamp('Stand', 'nav', 'data-pit-stand') : `<p class="hq-big ${t.payout > t.stake ? 'hq-pos' : t.payout === t.stake ? '' : 'hq-neg'}">${esc(t.result)} · ${t.payout - t.stake >= 0 ? '+' : ''}${t.payout - t.stake} Gold</p>${played ? '<p class="hq-muted">Come back after your next Series for another hand.</p>' : ''}`}`; }
    else body = played ? '<p class="hq-muted">You have played the Beast Pit this Series.</p>' : `<div class="hq-select"><label for="pit-stake">Stake (up to ${cap})</label><input id="pit-stake" type="number" min="1" max="${cap}" step="1" value="${Math.min(20, cap)}"></div>${stamp('Enter the Pit', cap < 1 ? 'off' : 'go', 'data-pit-deal', cap < 1)}`;
    return `<h2 class="hq-title">Beast Pit</h2><div class="hq-scroll"><p class="den-help">Blackjack with beasts. Get closer to 21 than the Pit Master without going over. Beasts are worth 2 to 10 and Thunder cards 1 or 11. Draw one of your own stable’s beasts and the home crowd adds +1. Five cards without busting is a Full Pack and pays 2 to 1; 21 on your first two cards is a Thunderclap and pays 3 to 2. The Pit Master draws to 17. One hand per Series.</p>${body}</div>`;
  }
  const parlor = s => s.championshipFoundation.activeId ? [`<h2 class="hq-title">Parlor</h2><p class="hq-reason">The parlor games open between Series.</p>`, ''] : [bones(s), pit(s)];

  // ---------------------------------------------------------------- page
  function html(s) {
    const L = denLedger(s), t = ui.tab, out = t === 'book' ? raceBook(s, L) : t === 'wagers' ? myWagers(s, L) : t === 'parlor' ? parlor(s) : overview(s, L);
    const tabs = DEN_TABS.map(([k, n]) => `<button type="button" class="hq-tab ${k === t ? 'hq-tab-on' : ''}" data-den-tab="${k}" aria-pressed="${k === t}">${esc(n)}</button>`).join('');
    const marks = out[2] ? `<nav class="hq-marks" aria-label="Wager records">${out[2].map(n => `<button type="button" class="hq-mark-btn ${n === out[3] ? 'hq-mark-on' : ''}" data-den-sub="${esc(n)}" aria-pressed="${n === out[3]}">${esc(n)}</button>`).join('')}</nav>` : '';
    const overlay = ui.overlay === 'slip' ? slipOverlay(s) : ui.overlay === 'odds' ? oddsOverlay() : '';
    return `<section class="hq den" aria-label="Gambling Den"><h1 class="bt-sr">Gambling Den</h1><div class="hq-book den-book" style="background-image:url(${art('ledger') || art('ledger')})">
      <div class="hq-page hq-left"><div class="hq-page-inner">${out[0]}</div></div><div class="hq-page hq-right"><div class="hq-page-inner">${out[1]}</div></div><nav class="hq-tabs" aria-label="Gambling Den sections">${tabs}</nav>${marks}</div>${overlay}</section>`;
  }

  function bind(root, s) {
    const q = (sel, fn) => { for (const el of root.querySelectorAll(sel)) el.onclick = ev => { ev.preventDefault(); fn(el); }; };
    q('[data-den-tab]', el => { ui.tab = el.dataset.denTab; ui.overlay = null; render(); });
    q('[data-den-sub]', el => { ui.sub.wagers = el.dataset.denSub; ui.sel.wager = null; render(); });
    q('[data-den-event]', el => { ui.event = el.dataset.denEvent === 'own' ? 'own' : Number(el.dataset.denEvent); render(); });
    q('[data-den-review]', el => { ui.tab = 'book'; ui.event = Number(el.dataset.denReview); render(); });
    q('[data-den-wager]', el => { ui.sel.wager = el.dataset.denWager; render(); });
    q('[data-den-overlay]', el => { ui.overlay = el.dataset.denOverlay; render(); });
    q('[data-den-close]', () => { ui.overlay = null; render(); });
    q('[data-den-settled]', () => { ui.tab = 'wagers'; ui.sub.wagers = 'Settled'; render(); });
    q('[data-den-treasury]', () => openHq('treasury'));
    q('[data-den-grounds]', () => navigate('championships'));
    q('[data-den-race]', () => watch());
    q('[data-den-clear]', () => { ui.picks = []; render(); });
    q('[data-den-quote]', () => run(() => port.game('m6quote', {scope: 'den'}), 'The odds are published.'));
    q('[data-den-watch]', async () => { await run(async () => {
      const e = s.m6.gambling.den.events[s.m6.gambling.den.cursor];
      if (!await confirmAction('Watch this race without betting? It uses one race on this Series’ card.')) return false;
      const r = await port.e5('m6.denStart', {eventId: e.id, entrantId: e.setup.entrants[0].ru.id, stake: 0, quoteFingerprint: null, confirmed: true});
      return r;
    }, 'Race ready.'); watch(); });
    for (const el of root.querySelectorAll('[data-den-pick]')) {
      const act = () => { const id = el.dataset.denPick, need = BET_TYPES[ui.type].picks, at = ui.picks.indexOf(id); if (at >= 0) ui.picks.splice(at, 1); else { if (ui.picks.length >= need) ui.picks = need === 1 ? [] : ui.picks.slice(0, need - 1); ui.picks.push(id); } render(); };
      el.onclick = act; el.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(); } };
    }
    const type = $(root, '#den-type'); if (type) type.onchange = () => { ui.type = type.value; ui.picks = ui.picks.slice(0, BET_TYPES[ui.type].picks); render(); };
    const stake = $(root, '#den-stake'); if (stake) stake.onchange = () => { ui.stake = Number(stake.value); render(); };
    q('[data-den-quick]', el => { ui.stake = Number(el.dataset.denQuick); render(); });
    q('[data-den-add]', () => {
      const st = root.querySelector('#den-stake'); if (st) ui.stake = Number(st.value);
      const g = s.m6.gambling, qt = g.quote, odds = betOdds(ui.type, ui.picks, qt.entrantIds, qt.probabilities);
      if (!Number.isSafeInteger(ui.stake) || ui.stake < 1) return render();
      ui.slip.push({type: ui.type, picks: [...ui.picks], stake: ui.stake, odds}); ui.picks = []; render();
    });
    q('[data-den-remove]', el => { ui.slip.splice(Number(el.dataset.denRemove), 1); render(); });
    q('[data-den-place]', async () => { await run(async () => {
      const g = s.m6.gambling, e = g.den.events[g.den.cursor], total = ui.slip.reduce((n, b) => n + b.stake, 0), ret = ui.slip.reduce((n, b) => n + payoutOf(b.stake, b.odds), 0);
      const r = await port.e5('m6.denSlip', {eventId: e.id, slip: ui.slip.map(b => ({...b})), quoteFingerprint: g.quote.fingerprint, confirmed: true});
      ui.slip = []; ui.overlay = null; return r;
    }, 'Bets placed. Enjoy the race.'); watch(); });
    // Parlor games
    q('[data-bones-roll]', () => { const v = Number($(root, '#bones-stake').value); ui.hold = [true, true, true]; run(() => port.e5('m6.bonesStart', {stake: v, confirmed: true}), 'The bones are thrown.'); });
    q('[data-bones-hold]', el => { const i = Number(el.dataset.bonesHold); ui.hold[i] = !ui.hold[i]; render(); });
    q('[data-bones-throw]', () => run(() => port.e5('m6.bonesHold', {hold: [...ui.hold], confirmed: true}), 'The house throws.'));
    q('[data-pit-deal]', () => { const v = Number($(root, '#pit-stake').value); run(() => port.e5('m6.pitStart', {stake: v, confirmed: true}), 'Cards dealt.'); });
    q('[data-pit-hit]', () => run(() => port.e5('m6.pitMove', {move: 'hit', confirmed: true}), 'Card drawn.'));
    q('[data-pit-stand]', () => run(() => port.e5('m6.pitMove', {move: 'stand', confirmed: true}), 'The Pit Master plays.'));
  }

  function watch() { if (port.store.state?.m6?.gambling?.den?.active) host.show().catch(e => { console.error(e); }); }
  // Opening the Den with a race already under way goes back to it.
  return {html, bind, watch, open(tab) { if (tab) ui.tab = tab; }, stop() {}, get racing() { return host.open; }};
}
