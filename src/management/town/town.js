// Town ledgers (Game Flow Bible v1.0 GF-004, Step 2 phase 3): Town Square, Marketplace, Recruitment Hall,
// Service District and Racing Grounds in the Simple SMC ledger, like Headquarters and the Gambling Den.
// Transactions use the career's existing commands (market.acquire, asset.sell, service.apply, m6.gearBuy,
// m6.gearEquip, e5.register) behind a parchment confirmation. Selection, filters and tabs are presentation only.
import {gateCommand} from '../../career/renown/level-gates.js';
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
import {STABLE_PAGES, saveTurnout} from '../stable/stable.js';
import {WORLD_PAGES} from '../world/world.js';
import {racedayStage, racedayPage} from './raceday.js';
import {activeTeam as currentTeam} from '../headquarters/active-team.js';
import {readDifficulty} from '../../presentation/difficulty-pref.js';

const NO_CONFIRM = new Set(['Confirm Purchase', 'Confirm Training', 'Confirm Repairs', 'Confirm Upgrade', 'Recruit Driver', 'Recruit Staff', 'Arrange Repairs', 'Arrange Treatment', 'Confirm Renewal']);
export const TOWN_PAGES = Object.freeze({
  square: {label: 'Town Square', tabs: SQUARE_TABS, build: squarePage},
  markets: {label: 'Marketplace', tabs: MARKET_TABS, build: marketPage, confirm: marketConfirm},
  recruitment: {label: 'Recruitment Hall', tabs: RECRUIT_TABS, build: recruitPage, confirm: (c, k, id) => recruitConfirm(c, id)},
  services: {label: 'Service District', tabs: SERVICE_TABS, build: servicesPage, confirm: (c, k, id) => serviceConfirm(c, id)},
  championships: {label: 'Racing Grounds', tabs: GROUNDS_TABS, build: groundsPage, confirm: (c, k, id) => groundsConfirm(c, id)},
});
// Every ledger this controller draws: the Town facilities, the Stable facilities (stable/stable.js) and the World
// ledgers (world/world.js).
export const LEDGER_PAGES = Object.freeze({...TOWN_PAGES, ...STABLE_PAGES, ...WORLD_PAGES});
const DEFAULT_MARK = {markets: 'buy', services: {treatment: 'drivers', specialists: 'providers'}};
const markFor = (page, tab) => page === 'markets' ? (tab === 'overview' ? null : 'buy') : page === 'services' ? DEFAULT_MARK.services[tab] ?? null : null;
const REASONS = [[/no effect/i, 'Nothing to do: already in good order.'], [/Capacity exceeded: ?(\w+)/i, m => `No room: your ${m[1]} places are full. Build more in Headquarters Facilities.`], [/insufficient|not enough|afford/i, 'Not enough Gold.'], [/assigned|Deactivate this asset/i, 'In your Turnout: take it out of the Turnout in the Barn first.']];
export const plainReason = msg => { for (const [re, out] of REASONS) { const m = String(msg).match(re); if (m) return typeof out === 'function' ? out(m) : out; } return friendly(String(msg)); };

export function createTown(port, {run, navigate, render, openHq = () => navigate('overview'), practice = () => {}}) {
  const ui = {pages: {}, seen: {}, raceday: false, confirm: null, receipt: null};
  const fac = page => ui.pages[page] ??= {tab: LEDGER_PAGES[page]?.first ?? 'overview', mark: null, sel: {}, f: {}, overlay: null, term: {}};
  const pres = () => port.durableView?.presentation ?? port.store?.presentation ?? null;

  function context(page, s, v) {
    const p = pres(), f = fac(page);
    const quote = (type, payload) => {
      try {
        const q = contextQuote(s, type, payload, 'tw-preview', p);
        let reason = q.quote.canAfford === false ? 'Not enough Gold.' : '';
        if (v.blocked && !regionalAllowed(s, type, payload)) reason = v.active ? 'Unavailable while your Series runs.' : plainReason(v.restriction || 'Unavailable right now.');
        try { gateCommand(s, {type, payload}); } catch (e) { reason ||= e.message; }   // Renown Level locks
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
    return {s, v, ui: f, pres: p, quote, gearReason, step, teamRecord, facility: fac, team: () => { const t = teamRecord(); return [t.driverId, ...(t.beastIds ?? []), t.chariotId].filter(Boolean); },
      name: a => a ? recruitIdentity(a, p, s).name : '—', filter: () => f.f[f.tab + '-' + (f.mark ?? '')] ??= {},
      canPostSpecials: s.schema === 8 && !!s.m6?.world?.introCompleted && !s.championshipFoundation?.activeId && !(s.e5?.board ?? []).some(d => d.m6?.special)};
  }

  function html(page, s, v) {
    const def = LEDGER_PAGES[page], c = context(page, s, v), f = c.ui;
    if (!def.tabs.some(([k]) => k === f.tab)) f.tab = def.tabs[0][0];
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
    } else if (act.t === 'e5') await port.e5(act.type, act.payload);
    else if (act.t === 'fit') await port.e5(act.type, {...act.payload, confirmed: true});
    else if (act.t === 'gear') await port.e5('m6.gearBuy', {gearId: act.gearId, confirmed: true});
    else if (act.t === 'register') {
      const a = s.management.registries.assignments[act.assignmentId];
      if (!a) throw Error('Assemble a Turnout in the Barn first.');
      await port.e5('e5.register', {templateId: act.templateId, instanceId: port.newId('champ'), selection: {assignmentId: a.id, driverId: a.driverId, beastIds: [...a.beastIds], chariotId: a.chariotId}, difficulty: readDifficulty()});
      fac('championships').tab = 'current';
    } else if (act.t === 'train') await port.e5('m6.train', {assetId: act.assetId, attribute: act.attribute, points: 1, currency: act.currency, confirmed: true});
    else if (act.t === 'assemble') {
      const pr = () => port.durableView?.presentation ?? port.store?.presentation ?? null;
      await saveTurnout(act.draft, {
        state: () => port.store.state,
        team: () => currentTeam(port.store.state, pr()),
        selectTeam: (kind, assetId) => { const st = port.store.state, request = {kind, assetId, slot: null, id: port.newId('active-team'), expectedRevision: st.revision, expectedMaintenanceRevision: st.maintenanceRevision, expectedPresentationRevision: pr()?.revision ?? 0}; return port.durable ? port.game('activeTeam', request) : port.perform(store => store.setActiveTeam(request)); },
        ctx: async (type, payload) => { const q = contextQuote(port.store.state, type, payload, port.newId('context'), pr()); await port.perform(store => store.transaction(q.command)); },
        e5: (type, payload) => port.e5(type, payload),
      });
      fac('roster').draft = null;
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
    on('[data-tw-do]', el => { const [name, ...rest] = el.dataset.twDo.split(':'), to = LEDGER_PAGES[page].act?.(context(page, s, v), name, rest.join(':')); if (to && to !== page) navigate(to); else render(); });
    change('[data-tw-ovset]', el => { f.overlay = {...f.overlay, [el.dataset.twOvset]: el.value}; render(); });
    on('[data-tw-rename]', el => { const id = el.dataset.twRename, input = root.querySelector(`[data-tw-rename-input="${CSS.escape(id)}"]`); run(() => port.e5('m6.rename', {assetId: id, name: input?.value ?? '', confirmed: true}), 'Name saved.'); });
    on('[data-tw-practice]', el => practice(el.dataset.twPractice));
    on('[data-tw-hq]', el => { ui.receipt = null; openHq(el.dataset.twHq); });
    on('[data-tw-notice]', el => { const q = fac('square'); q.tab = 'notices'; q.mark = null; q.f['notices-'] = {cat: el.dataset.twNotice}; navigate('square'); });
    on('[data-tw-goto]', el => { const [to, tab, sel, mark, flt] = el.dataset.twGoto.split('|'), t = fac(to); t.tab = tab; t.mark = mark || markFor(to, tab); t.overlay = null; pick(t, sel); if (flt) { const [k, val] = flt.split('='); t.f[tab + '-' + (t.mark ?? '')] = val === 'all' ? {} : {[k]: val}; } ui.receipt = null; if (to === page) render(); else navigate(to); });
    change('[data-tw-term]', el => { f.term[el.dataset.twTerm] = el.value; render(); });
    const open = (kind, id) => {
      const spec = LEDGER_PAGES[page].confirm?.(context(page, s, v), kind, id);
      // Mack 2026-12-05 (items 26/27): paying Gold or buying items applies straight away; only sales, dismissals,
      // releases, travel and the like (destructive or irreversible) keep the parchment.
      if (spec && !spec.reason && NO_CONFIRM.has(spec.title)) { ui.confirm = null; run(() => execute(page, spec), spec.title.replace(/^Confirm /, '') + ' complete.'); return; }
      if (spec) { ui.confirm = {page, spec}; render(); }
    };
    change('[data-tw-fitpick]', el => { f.sel[el.dataset.twFitpick] = el.value; render(); });
    on('[data-tw-fit]', el => { const [type, ...kv] = el.dataset.twFit.split('|'), payload = Object.fromEntries(kv.map(x => x.split('='))); run(() => port.e5(type, {...payload, confirmed: true}), {'m6.fittingInstall': 'Fitted.', 'm6.fittingRemove': 'Removed.', 'm6.fittingStock': 'Chariot returned to stock.'}[type] ?? 'Done.'); });
    on('[data-tw-buy]', el => open('buy', el.dataset.twBuy));
    on('[data-tw-sell]', el => open('sell', el.dataset.twSell));
    on('[data-tw-act]', el => { const [k, ...rest] = el.dataset.twAct.split(':'); open(k, rest.join(':')); });
    on('[data-tw-confirm]', () => { const c = ui.confirm; if (!c) return; ui.confirm = null; run(() => execute(page, c.spec), c.spec.title.replace(/^Confirm /, '') + ' complete.'); });
    on('[data-tw-results-seen]', () => { const x = v.active; if (x) ui.seen[x.id] = x.raceResults.length; f.tab = 'settlement'; render(); });
    on('[data-tw-raceday]', () => { ui.raceday = true; navigate('championships'); render(); });
    on('[data-tw-specials]', () => run(() => port.e5('e5.refresh', {}), 'Special events posted.'));
  }

  return {
    html, bind, ui,
    has: (page, s) => Object.hasOwn(LEDGER_PAGES, page) && s?.schema === 8 && !!s.m6?.renown,
    // Race Day: the existing Series flow (race preparation, Endowments, live race, results, settlement).
    raceday: (v) => { if (ui.raceday && !v?.active) ui.raceday = false; return ui.raceday; },
    // Race Day pages: 'prep' | 'results' | 'series' or null (older layout for Endowments, recovery, Legacy choice).
    racedayStage: (s, v) => { let step = null; try { step = v?.active ? championshipStep(s, port.durableView ?? {}) : null; } catch {} return s?.schema === 8 && s.m6?.renown ? racedayStage(s, v?.active, step, ui.seen) : null; },
    racedayHtml: (stage, s, v) => racedayPage(stage, context('championships', s, v)),
    setRaceday(on = true) { ui.raceday = on; },
    exitButton: () => `<button type="button" class="bt-return" data-tw-raceday-exit aria-label="Return to the Racing Grounds"><span aria-hidden="true">&#8630;</span></button>`,
    bindExit(root) { const b = root.querySelector('[data-tw-raceday-exit]'); if (b) b.onclick = () => { ui.raceday = false; fac('championships').tab = 'current'; render(); }; },
    open(page, tab, sel, mark) { const t = fac(page); if (tab) { t.tab = tab; t.mark = mark || markFor(page, tab); t.overlay = null; } if (sel) { const [k, ...r] = sel.split(':'); t.sel[k] = r.join(':'); } },
    dirty: () => !!fac('roster').draft,
  };
}
export {esc};
