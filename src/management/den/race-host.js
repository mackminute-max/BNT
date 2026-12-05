// Gambling Den spectator race (Mack 2026-12-04): the race runs on the sim engine and plays in the FULL sim race
// display, the same P2.2 viewer a Series race uses, in spectator mode. The player's only control over the race is
// playback (pause and speed). Beside the viewer sits the betting rail: your tickets with their running status, a
// live price board, and one in-race Win bet at the price of the moment until the market closes.
// Everything the rail shows is computed from the frame the viewer is presenting, never from frames buffered ahead.
import {teamIdentity} from '../../presentation/identity.js';
import {spectatorOrder, spectatorProgress} from '../../presentation/spectator.js';
import {LIVE_CLOSE, betOutcome, betLabel, payoutOf, liveOdds, liveOpen, raceProgress} from '../../career/m6/parlor.js';
import {formatLabel} from '../format-label.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ENDED = ['Ended', 'Stalled', 'Error'];
// Provisional order from a presented frame: everyone still going is ranked by distance.
export const provisionalRows = frame => spectatorOrder(frame.entrants).map((r, i) => ({id: r.id, status: ['Racing', 'Finished'].includes(r.status) ? 'Finished' : r.status, place: ['Racing', 'Finished'].includes(r.status) ? i + 1 : null}));
// Item 41: one random Rooks and Mags broadcast picture for the spectator viewer's bottom-left corner.
export function broadcastArt(rand = Math.random) {
  const art = globalThis.__BNT_MEDIA__?.art ?? {}, names = Object.keys(art).filter(k => k.startsWith('BNT_ART_Broadcast_RooksAndMags_')).sort();
  if (!names.length) return null;
  const name = names[Math.floor(rand() * names.length)]; return {name, src: art[name]};
}
const chip = o => o === 'Won' || o === 'Dead heat' ? '<span class="den-chip den-chip-win">Winning</span>' : o === 'Void' ? '<span class="den-chip den-chip-void">Void so far</span>' : '<span class="den-chip den-chip-lose">Losing</span>';

// The packet the viewer reads for a spectator race: the native packet plus the names the viewer shows.
export function spectatorDisplay(event, active, follow = followed(active)) {
  const ids = event.setup.entrants.map(e => e.ru.id), picks = new Set([...(active.slip ?? []).flatMap(b => b.picks), ...(active.live ? active.live.picks : [])]);
  const entries = ids.map(id => ({id, stableName: event.names[id].organization, label: event.names[id].organization, trackName: event.names[id].organization, backed: picks.has(id)}));
  const n = event.names[follow] ?? {};
  return {radio: null, runRewards: [], endowments: [], driverPortrait: null, stableName: n.organization ?? 'Spectator', driverName: n.driver ?? 'Followed turnout', followed: follow, trackName: event.venue.venueName, raceKind: 'Spectator race · Gambling Den', spectator: true, entries};
}

// The viewer follows one turnout (its camera and the highlighted row): the first one you backed, else the favourite.
export function followed(a) {
  const ids = a.entrantIds ?? a.event.setup.entrants.map(e => e.ru.id), first = [...(a.slip ?? []), ...(a.live ? [a.live] : [])][0]?.picks[0] ?? (a.stake ? a.entrantId : null);
  if (first && ids.includes(first)) return first;
  const p = a.probabilities; return p?.length ? ids[p.indexOf(Math.max(...p))] : ids[0];
}

export class DenRaceHost {
  constructor(port, {run, onReturn = () => {}}) { this.port = port; this.run = run; this.onReturn = onReturn; this.root = null; }
  get open() { return !!this.root; }
  state() { return this.port.store.state; }
  active() { return this.state()?.m6?.gambling?.den?.active ?? null; }

  async show() {
    if (this.root) return;
    const a = this.active(); if (!a) throw Error('No spectator race is running');
    const event = a.event, token = 'den-' + this.port.newId('spectator'), root = this.root = document.createElement('section');
    this.token = token; this.eventId = a.eventId; this.complete = false; this.settled = null; this.prevPrices = null; this.lastPriceTick = null; this.betting = false;
    root.id = 'careerRace'; root.className = 'den-race';
    root.innerHTML = `<header class="career-toolbar den-toolbar"><strong>${esc(event.name)}</strong><span>${esc(formatLabel(event.setup.format))} · ${esc(event.setup.weather)}</span><span id="careerRaceStatus" role="status">Spectator race. Your only control is playback: pause and speed.</span><span class="den-speed" id="denSpeed" role="group" aria-label="Playback speed"></span><button id="denRaceLeave" type="button">Back to the Den</button></header>
      <div class="den-race-body"><iframe title="Spectator race" id="careerRaceFrame"></iframe><aside class="den-rail" id="denRail" aria-label="Betting"></aside></div>`;
    document.body.append(root); document.body.classList.add('career-race-open');
    const iframe = this.iframe = root.querySelector('iframe');
    this.listener = e => {
      if (e.source !== iframe.contentWindow || e.data?.kind !== 'BNT-career-connect' || e.data.token !== token) return;
      removeEventListener('message', this.listener);
      const channel = new MessageChannel(); this.connection = channel.port1; let chain = Promise.resolve();
      this.connection.onmessage = ({data}) => { chain = chain.then(() => this.handle(data)).catch(() => {}); };
      iframe.contentWindow.postMessage({kind: 'BNT-career-port', token}, '*', [channel.port2]);
    };
    addEventListener('message', this.listener);
    const html = globalThis.__BNT_CAREER_VIEWER_HTML__; if (typeof html !== 'string') { this.close(false); throw Error('Embedded race viewer missing'); }
    iframe.srcdoc = html.replace('<!-- CAREER TOKEN -->', '<script>globalThis.__BNT_CAREER_TOKEN__=' + JSON.stringify(token) + ';globalThis.__BNT_BROADCAST_ART__=' + JSON.stringify(broadcastArt()) + ';globalThis.__BNT_SPECTATOR__=true;globalThis.__BNT_CAREER_PRESENTATION__=' + JSON.stringify(this.port.durableView?.presentation ?? this.port.store.presentation ?? null) + ';<\/script>');
    root.querySelector('#denRaceLeave').onclick = () => this.close();
    this.paintRail(); this.timer = setInterval(() => this.tick(), 250);
  }

  async handle(m) {
    let result;
    try {
      if (m.type === 'read') { const a = this.active(), packet = await this.port.race('denViewerRead', {channel: this.token}), follow = followed(a); result = {...packet, base: {...packet.base, playerId: follow}, setup: {...packet.setup, playerId: follow}, display: spectatorDisplay(a.event, a, follow)}; }
      else if (m.type === 'metadata') result = {accepted: true, durable: false};
      else if (m.type === 'advance') result = await this.port.race('denViewerExecute', {channel: this.token, action: 'advance', ticks: m.payload.ticks});
      else throw Error('Spectators cannot give race orders');
      if (result.completion) this.complete = result.completion.clearance?.cleared === true;
      this.connection?.postMessage({id: m.id, result});
    } catch (e) { this.status('Race needs attention: ' + e.message); this.connection?.postMessage({id: m.id, error: e.message}); }
  }

  status(text) { const n = this.root?.querySelector('#careerRaceStatus'); if (n && n.textContent !== text) n.textContent = text; }
  // The frame the viewer is presenting right now.
  presented() { try { const s = this.iframe?.contentWindow?.P1?.session?.state; return s?.entrants && s.track ? s : null; } catch { return null; } }

  tick() {
    if (!this.root) return;
    this.paintSpeed();
    const s = this.presented(); if (!s) return;
    if (ENDED.includes(s.status) && this.complete && !this.settled && !this.settling) this.settle();
    this.paintRail(s);
  }

  // Playback speed, the spectator's one control, mirrored into the toolbar so it is always in reach.
  paintSpeed() {
    const box = this.root?.querySelector('#denSpeed'); let sel; try { sel = this.iframe?.contentWindow?.document.getElementById('speed'); } catch { return; }
    if (!box || !sel || !sel.options.length) return;
    const key = [...sel.options].map(o => o.value).join(',') + '|' + sel.value + '|' + sel.disabled;
    if (box.dataset.key === key) return; box.dataset.key = key;
    box.innerHTML = '<span>Speed</span>' + [...sel.options].map(o => `<button type="button" data-den-speed="${esc(o.value)}" aria-pressed="${o.value === sel.value}" ${sel.disabled ? 'disabled' : ''}>${esc(o.textContent.trim() || o.value)}</button>`).join('');
    for (const b of box.querySelectorAll('[data-den-speed]')) b.onclick = () => { sel.value = b.dataset.denSpeed; sel.dispatchEvent(new Event('change', {bubbles: true})); sel.dispatchEvent(new Event('input', {bubbles: true})); this.paintSpeed(); };
  }

  async settle() {
    this.settling = true; this.status('Race over. Settling your tickets…');
    try { const r = await this.port.game('m6DenSettle'); this.settled = this.state().m6.gambling.den.last ?? r ?? {}; this.status('Race over. Tickets settled.'); }
    catch (e) { this.status('Settlement failed: ' + e.message + '. Your stake is kept; nothing was made up.'); this.failed = true; }
    finally { this.settling = false; this.paintRail(this.presented()); }
  }

  view(s) { return {...s, track: s.track, laps: s.config.laps}; }

  paintRail(s = null) {
    const rail = this.root?.querySelector('#denRail'); if (!rail) return;
    if (this.settled) return this.paintSettled(rail);
    const a = this.active(); if (!a) return;
    const e = a.event, ids = a.entrantIds ?? e.setup.entrants.map(r => r.ru.id), probs = a.probabilities ?? ids.map(() => 1 / ids.length);
    const bets = [...(a.slip ?? []), ...(a.live ? [a.live] : [])], picks = new Set(bets.flatMap(b => b.picks));
    const num = id => { const t = teamIdentity(id, null, ids); return `<span class="den-num" style="background:${t.color}">${esc(t.number)}</span>`; };
    const name = id => esc(e.names[id]?.organization ?? id);
    let board = '<p class="den-muted">The field is lining up…</p>', live = null, open = false, progress = 0;
    if (s) {
      const v = this.view(s); live = liveOdds(v, ids, probs); progress = raceProgress(v); open = !a.live && liveOpen(v) && !this.betting;
      if (this.lastPriceTick === null || s.tick - this.lastPriceTick >= 40) { this.shownPrev = this.prevPrices; this.prevPrices = live; this.lastPriceTick = s.tick; }
      const order = spectatorOrder(s.entrants), base = {track: s.track, config: s.config};
      board = `<table class="den-board"><thead><tr><th>#</th><th>Turnout</th><th>Progress</th><th class="den-px">Price</th></tr></thead><tbody>${order.map((r, i) => {
        const k = ids.indexOf(r.id), px = live[k], old = this.shownPrev?.[k], arrow = px && old && px !== old ? (px < old ? '<span class="den-in">▼</span>' : '<span class="den-out">▲</span>') : '';
        return `<tr class="${picks.has(r.id) ? 'den-picked' : ''}"><td>${i + 1}</td><td>${num(r.id)}${name(r.id)}</td><td>${esc(spectatorProgress(r, base))}${!['Racing', 'Finished'].includes(r.status) ? ' · ' + esc(r.status) : ''}</td><td class="den-px">${r.status === 'Finished' ? '—' : px ? px.toFixed(2) + ' ' + arrow : 'out'}</td></tr>`;
      }).join('')}</tbody></table>`;
    }
    const rows = s ? provisionalRows(s) : null;
    const tickets = bets.length ? bets.map(b => `<div class="den-ticket"><span>${esc(betLabel(b, e.names))}<small>${b.stake} Gold at ${b.odds.toFixed(2)}${b.tick ? ' · in-race' : ''} · returns ${payoutOf(b.stake, b.odds)}</small></span>${rows && s.tick > 0 ? chip(betOutcome(b, rows).outcome) : '<span class="den-chip den-chip-void">Running</span>'}</div>`).join('') : '<p class="den-muted">Watching without a bet.</p>';
    const room = Math.max(0, (a.maxStake ?? Math.floor(this.state().career.treasury / 10)) - (a.slip ? a.stake : 0)), gold = this.state().career.treasury;
    const keep = this.root.querySelector('#denLivePick')?.value, stakeKeep = this.root.querySelector('#denLiveStake')?.value;
    let livebox;
    if (a.live) livebox = `<p>In-race bet placed: <b>${esc(betLabel(a.live, e.names))}</b> at ${a.live.odds.toFixed(2)}.</p>`;
    else {
      const closed = s && s.tick > 0 && !liveOpen(this.view(s)), opts = live ? ids.map((id, k) => live[k] ? `<option value="${esc(id)}" ${id === keep ? 'selected' : ''}>${name(id)} · ${live[k].toFixed(2)}</option>` : '').join('') : '';
      const pick = keep && live?.[ids.indexOf(keep)] ? keep : ids.find((id, k) => live?.[k]), price = live?.[ids.indexOf(pick)];
      livebox = `<p class="den-muted">One Win bet at the price shown right now. Betting closes at ${Math.round(LIVE_CLOSE * 100)}% of the race; the later you bet, the bigger the house's cut.</p>
        <div class="den-progress" aria-hidden="true"><i style="width:${Math.round(progress * 100)}%"></i><b style="left:${LIVE_CLOSE * 100}%"></b></div>
        ${closed ? '<p><b>Betting closed.</b></p>' : `<label class="den-field">Turnout<select id="denLivePick" ${opts ? '' : 'disabled'}>${opts}</select></label>
        <label class="den-field">Stake (up to ${room} Gold)<input id="denLiveStake" type="number" min="1" max="${room}" step="1" value="${esc(stakeKeep ?? Math.min(5, room))}"></label>
        <div class="den-quick">${[5, 10, 25, 50].filter(v => v <= room).map(v => `<button type="button" data-den-quick="${v}">${v}</button>`).join('')}</div>
        <button type="button" class="den-bet" id="denLiveBet" ${open && price && room >= 1 ? '' : 'disabled'}>${open && price ? `Bet now at ${price.toFixed(2)}` : this.betting ? 'Placing…' : 'Opens when the race starts'}</button>`}`;
    }
    const html = `<h2>Your tickets</h2><div class="den-tickets">${tickets}</div><h2>Live prices</h2>${board}<h2>In-race bet</h2>${livebox}<p class="den-gold">Treasury <b>${gold} Gold</b>${a.stake ? ` · on this race <b>${a.stake} Gold</b>` : ''}</p>`;
    const focus = document.activeElement?.id;
    if (rail.dataset.html === html) return;
    if (['denLivePick', 'denLiveStake'].includes(focus)) { this.patchLive(rail, html); return; }
    rail.innerHTML = html; rail.dataset.html = html; this.bindRail(rail);
  }
  // Keep the control the player is using: refresh everything else.
  patchLive(rail, html) {
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    for (const sel of ['.den-tickets', '.den-board', '.den-progress', '#denLiveBet', '.den-gold']) { const now = rail.querySelector(sel), next = tmp.querySelector(sel); if (now && next) now.replaceWith(next); }
    rail.dataset.html = ''; this.bindRail(rail);
  }
  bindRail(rail) {
    for (const b of rail.querySelectorAll('[data-den-quick]')) b.onclick = () => { rail.querySelector('#denLiveStake').value = b.dataset.denQuick; };
    const bet = rail.querySelector('#denLiveBet'); if (bet) bet.onclick = () => this.liveBet();
  }

  async liveBet() {
    const s = this.presented(), a = this.active(); if (!s || !a || this.betting) return;
    const ids = a.entrantIds ?? a.event.setup.entrants.map(r => r.ru.id), probs = a.probabilities ?? ids.map(() => 1 / ids.length);
    const id = this.root.querySelector('#denLivePick')?.value, stake = Number(this.root.querySelector('#denLiveStake')?.value);
    const v = this.view(s), odds = liveOdds(v, ids, probs)[ids.indexOf(id)], tick = s.tick;
    if (!id || !odds || !liveOpen(v)) return;
    if (!Number.isSafeInteger(stake) || stake < 1) { this.status('Enter a whole-Gold stake of at least 1.'); return; }
    this.betting = true; const pause = this.iframe.contentWindow?.document.getElementById('pause'), wasPlaying = this.playing();
    try {
      if (wasPlaying) pause?.click();
      const ok = true; // no extra confirmation: the stake box and the quoted odds on screen are the commitment
      if (ok) await this.run(() => this.port.e5('m6.denLive', {eventId: a.eventId, entrantId: id, stake, tick, odds, confirmed: true}), `In-race bet placed at ${odds.toFixed(2)}.`);
    } catch (e) { this.status('Bet not placed: ' + e.message); }
    finally { this.betting = false; if (wasPlaying) this.iframe?.contentWindow?.document.getElementById('start')?.click(); this.paintRail(this.presented()); }
  }
  playing() { try { return ['playing', 'buffering', 'countdown', 'initial-buffering'].includes(this.iframe.contentWindow.P1?.session?.phase); } catch { return false; } }

  paintSettled(rail) {
    const r = this.settled, bets = r.bets ?? [], won = (r.netGold ?? 0) > 0;
    const html = `<h2>Result</h2>${r.race ? `<ol class="den-result">${r.race.rows.filter(x => x.place).sort((x, y) => x.place - y.place).map(x => `<li>${esc(x.team)}</li>`).join('')}</ol>` : ''}
      <h2>Your tickets</h2>${bets.length ? bets.map(b => `<div class="den-ticket"><span>${esc(betLabel(b, Object.fromEntries((r.race?.rows ?? []).map(x => [x.id, {organization: x.team}]))))}<small>${b.stake} Gold at ${b.odds.toFixed(2)}</small></span><span class="den-chip ${b.outcome === 'Lost' ? 'den-chip-lose' : b.outcome === 'Void' ? 'den-chip-void' : 'den-chip-win'}">${esc(b.outcome)} · ${b.payout} Gold</span></div>`).join('') : '<p class="den-muted">You watched without a bet.</p>'}
      ${r.stake ? `<p class="den-net ${won ? 'den-in' : r.netGold < 0 ? 'den-out' : ''}">Staked ${r.stake} Gold · returned ${r.payout} Gold · net ${r.netGold >= 0 ? '+' : ''}${r.netGold} Gold</p>` : ''}${r.insured ? '<p class="den-muted">The Bookmakers’ Ring insurance voided the loss.</p>' : ''}
      <p class="den-gold">Treasury <b>${this.state().career.treasury} Gold</b></p><button type="button" class="den-bet" id="denRaceDone">Back to the Den</button>`;
    if (rail.dataset.html === html) return;
    rail.innerHTML = html; rail.dataset.html = html; rail.querySelector('#denRaceDone').onclick = () => this.close();
  }

  close(returnTo = true) {
    if (!this.root) return;
    clearInterval(this.timer); removeEventListener('message', this.listener); this.connection?.close(); this.connection = null;
    this.root.remove(); this.root = null; this.iframe = null; document.body.classList.remove('career-race-open');
    if (returnTo) this.onReturn();
  }
}
