// Town ledgers (Game Flow Bible v1.0 GF-004, Step 2 phase 3): Town Square, Marketplace, Recruitment Hall,
// Service District and Racing Grounds in the Simple SMC ledger, like Headquarters and the Gambling Den.
// Transactions use the career's existing commands (market.acquire, asset.sell, service.apply, m6.gearBuy,
// m6.gearEquip, e5.register) behind a parchment confirmation. Selection, filters and tabs are presentation only.
import {friendly} from '../help-tips.js';
import {contextQuote} from '../headquarters/context-actions.js';
import {activeTeam} from '../headquarters/active-team.js';
import {regionalAllowed} from '../../career/m5/d2/markets.js';
import {recruitIdentity} from '../../presentation/content/m3-bc.js';
import {championshipStep} from '../career-race/flow.js';
import {GEAR, GEAR_PRICE} from '../../career/gear.js';
import {gearOf} from '../../career/m6/gear-state.js';
import {ledger, confirmSheet, receiptSheet, esc} from './common.js';
import {MARKET_TABS, marketPage, marketConfirm} from './market.js';
import {RECRUIT_TABS, recruitPage, recruitConfirm} from './recruit.js';
import {SERVICE_TABS, servicesPage, serviceConfirm} from './services.js';
import {GROUNDS_TABS, groundsPage, groundsConfirm} from './grounds.js';
import {SQUARE_TABS, squarePage} from './square.js';

export const TOWN_PAGES = Object.freeze({
  square: {label: 'Town Square', tabs: SQUARE_TABS, build: squarePage},
  markets: {label: 'Marketplace', tabs: MARKET_TABS, build: marketPage},
  recruitment: {label: 'Recruitment Hall', tabs: RECRUIT_TABS, build: recruitPage},
  services: {label: 'Service District', tabs: SERVICE_TABS, build: servicesPage},
  championships: {label: 'Racing Grounds', tabs: GROUNDS_TABS, build: groundsPage},
});
const DEFAULT_MARK = {markets: 'buy', services: {treatment: 'drivers', specialists: 'providers'}};
const markFor = (page, tab) => page === 'markets' ? (tab === 'overview' ? null : 'buy') : page === 'services' ? DEFAULT_MARK.services[tab] ?? null : null;
const REASONS = [[/no effect/i, 'Nothing to do: already in good order.'], [/Capacity exceeded: ?(\w+)/i, m => `No room: your ${m[1]} places are full. Build more in Headquarters Facilities.`], [/insufficient|not enough|afford/i, 'Not enough Gold.'], [/assigned|Deactivate this asset/i, 'In your Turnout: take it out of the Turnout in the Barn first.']];
export const plainReason = msg => { for (const [re, out] of REASONS) { const m = String(msg).match(re); if (m) return typeof out === 'function' ? out(m) : out; } return friendly(String(msg)); };

export function createTown(port, {run, navigate, render, openHq = () => navigate('overview')}) {
  const ui = {pages: {}, raceday: false, confirm: null, receipt: null};
  const fac = page => ui.pages[page] ??= {tab: 'overview', mark: null, sel: {}, f: {}, overlay: null, term: {}};
  const pres = () => port.durableView?.presentation ?? port.store?.presentation ?? null;

  function context(page, s, v) {
    const p = pres(), f = fac(page);
    const quote = (type, payload) => {
      try {
        const q = contextQuote(s, type, payload, 'tw-preview', p);
        let reason = q.quote.canAfford === false ? 'Not enough Gold.' : '';
        if (v.blocked && !regionalAllowed(s, type, payload)) reason = v.active ? 'Unavailable while your Series runs.' : plainReason(v.restriction || 'Unavailable right now.');
        return {p: q, reason};
      } catch (e) { return {p: null, reason: plainReason(e.message)}; }
    };
    const teamRecord = () => { try { return activeTeam(s, p) ?? {beastIds: []}; } catch { return {beastIds: []}; } };
    const gearReason = id => {
      const g = gearOf(s);
      if (s.championshipFoundation?.activeId) return 'Gear can only be bought between Series.';
      if (GEAR[id].kind === 'weapon' && g.weapons.includes(id)) return 'Already owned.';
      if (GEAR[id].kind === 'consumable' && (g.items[id] ?? 0) >= 99) return 'Your stores are full.';
      if (s.career.treasury < GEAR_PRICE[id]) return 'Not enough Gold.';
      return '';
    };
    let step = null; try { step = v.active ? championshipStep(s, port.durableView ?? {}) : null; } catch { step = null; }
    return {s, v, ui: f, pres: p, quote, gearReason, step, teamRecord, team: () => { const t = teamRecord(); return [t.driverId, ...(t.beastIds ?? []), t.chariotId].filter(Boolean); },
      name: a => a ? recruitIdentity(a, p, s).name : '—', filter: () => f.f[f.tab + '-' + (f.mark ?? '')] ??= {},
      canPostSpecials: s.schema === 8 && !!s.m6?.world?.introCompleted && !s.championshipFoundation?.activeId && !(s.e5?.board ?? []).some(d => d.m6?.special)};
  }

  function html(page, s, v) {
    const def = TOWN_PAGES[page], c = context(page, s, v), f = c.ui;
    if (!def.tabs.some(([k]) => k === f.tab)) f.tab = 'overview';
    const out = def.build(c);
    let overlay = out.overlay ?? '';
    if (ui.confirm?.page === page) overlay = confirmSheet(ui.confirm.spec, s.career.treasury);
    else if (ui.receipt?.page === page) overlay = receiptSheet(ui.receipt.spec);
    return ledger({label: def.label, tabs: def.tabs, tab: f.tab, left: out.left, right: out.right, marks: out.marks, mark: out.mark, overlay});
  }

  async function execute(page, spec) {
    const act = spec.act, s = port.store.state;
    if (act.t === 'ctx') {
      const p = pres(), q = contextQuote(s, act.type, act.payload, port.newId('context'), p);
      if (q.quote.canAfford === false) throw Error('Not enough Gold.');
      if (act.sig && q.signature !== act.sig) throw Error('The terms changed before you confirmed. Review them again.');
      await port.perform(store => store.transaction(q.command));
    } else if (act.t === 'gear') await port.e5('m6.gearBuy', {gearId: act.gearId, confirmed: true});
    else if (act.t === 'register') {
      const a = s.management.registries.assignments[act.assignmentId];
      if (!a) throw Error('Assemble a Turnout in the Barn first.');
      await port.e5('e5.register', {templateId: act.templateId, instanceId: port.newId('champ'), selection: {assignmentId: a.id, driverId: a.driverId, beastIds: [...a.beastIds], chariotId: a.chariotId}});
      fac('championships').tab = 'current';
    }
    if (spec.receipt) ui.receipt = {page, spec: spec.receipt};
  }

  function bind(root, page, s, v) {
    const f = fac(page);
    const on = (sel, fn) => { for (const el of root.querySelectorAll(sel)) el.onclick = ev => { ev.preventDefault(); if (!el.disabled) fn(el); }; };
    const change = (sel, fn) => { for (const el of root.querySelectorAll(sel)) el.onchange = () => fn(el); };
    const pick = (target, spec) => { if (!spec) return; const [k, ...rest] = spec.split(':'); target.sel[k] = rest.join(':'); };
    on('[data-tw-tab]', el => { f.tab = el.dataset.twTab; f.mark = el.dataset.twMark ?? markFor(page, f.tab); f.overlay = null; pick(f, el.dataset.twPick); render(); });
    on('[data-tw-mark]:not([data-tw-tab])', el => { f.mark = el.dataset.twMark; f.overlay = null; render(); });
    on('[data-tw-sel]', el => { pick(f, el.dataset.twSel); render(); });
    change('[data-tw-filter]', el => { const k = f.tab + '-' + (f.mark ?? ''); (f.f[k] ??= {})[el.dataset.twFilter] = el.value; render(); });
    on('[data-tw-reset]', () => { f.f[f.tab + '-' + (f.mark ?? '')] = {}; render(); });
    on('[data-tw-ov]', el => { f.overlay = {kind: el.dataset.twOv}; render(); });
    change('[data-tw-other]', el => { f.overlay = {...f.overlay, other: el.value}; render(); });
    on('[data-tw-close]', () => { f.overlay = null; ui.confirm = null; ui.receipt = null; render(); });
    on('[data-tw-go]', el => { ui.receipt = null; ui.confirm = null; navigate(el.dataset.twGo); });
    on('[data-tw-hq]', el => { ui.receipt = null; openHq(el.dataset.twHq); });
    on('[data-tw-notice]', el => { const q = fac('square'); q.tab = 'notices'; q.mark = null; q.f['notices-'] = {cat: el.dataset.twNotice}; navigate('square'); });
    on('[data-tw-goto]', el => { const [to, tab, sel] = el.dataset.twGoto.split('|'), t = fac(to); t.tab = tab; t.mark = markFor(to, tab); t.overlay = null; pick(t, sel); if (to === page) render(); else navigate(to); });
    change('[data-tw-term]', el => { f.term[el.dataset.twTerm] = el.value; render(); });
    const open = (kind, id) => {
      const c = context(page, s, v);
      const spec = page === 'markets' ? marketConfirm(c, kind, id) : page === 'recruitment' ? recruitConfirm(c, id) : page === 'services' ? serviceConfirm(c, id) : page === 'championships' ? groundsConfirm(c, id) : null;
      if (spec) { ui.confirm = {page, spec}; render(); }
    };
    on('[data-tw-buy]', el => open('buy', el.dataset.twBuy));
    on('[data-tw-sell]', el => open('sell', el.dataset.twSell));
    on('[data-tw-confirm]', () => { const c = ui.confirm; if (!c) return; ui.confirm = null; run(() => execute(page, c.spec), c.spec.title.replace(/^Confirm /, '') + ' complete.'); });
    on('[data-tw-equip]', el => { const id = el.dataset.twEquip; run(() => port.e5('m6.gearEquip', {kind: GEAR[id].kind === 'weapon' ? 'weapon' : 'item', gearId: id, confirmed: true}), `${GEAR[id].name} will be carried into races.`); });
    on('[data-tw-raceday]', () => { ui.raceday = true; navigate('championships'); render(); });
    on('[data-tw-specials]', () => run(() => port.e5('e5.refresh', {}), 'Special events posted.'));
  }

  return {
    html, bind, ui,
    has: (page, s) => Object.hasOwn(TOWN_PAGES, page) && s?.schema === 8 && !!s.m6?.renown,
    // Race Day: the existing Series flow (race preparation, Endowments, live race, results, settlement).
    raceday: (v) => { if (ui.raceday && !v?.active) ui.raceday = false; return ui.raceday; },
    setRaceday(on = true) { ui.raceday = on; },
    exitButton: () => `<button type="button" class="bt-return" data-tw-raceday-exit aria-label="Return to the Racing Grounds"><span aria-hidden="true">&#8630;</span></button>`,
    bindExit(root) { const b = root.querySelector('[data-tw-raceday-exit]'); if (b) b.onclick = () => { ui.raceday = false; fac('championships').tab = 'current'; render(); }; },
    open(page, tab, sel) { const t = fac(page); if (tab) { t.tab = tab; t.mark = markFor(page, tab); } if (sel) { const [k, ...r] = sel.split(':'); t.sel[k] = r.join(':'); } },
  };
}
export {esc};
