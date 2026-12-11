// Training Yard (Game Flow Bible v1.0 GF-002.05.01): Overview, Drivers and Beasts. Participant first: pick a Driver
// or Beast, review its attributes and availability, choose a training opportunity (one attribute point, the
// existing m6.train), review cost and result on the parchment confirmation. Training completes when confirmed, so
// there are no running assignments to monitor. Pay with Gold or Renown where both are accepted (they are).
import {esc, stamp, art, kv, picture, turnout, rowsOf, fitness} from './parts.js';
import {empty, item, list, filters, sortBy, stats, gold} from '../town/common.js';
import {trainingQuote} from '../../career/m6/stable-care.js';
import {opened, lockText} from '../../career/renown/levels.js';
import {trainingDiscount} from '../../career/renown/effects.js';
import {wallet} from '../../career/m6/factions.js';
import {statLabel, statHelp} from '../help-tips.js';

export const YARD_TABS = Object.freeze([['overview', 'Overview'], ['drivers', 'Drivers'], ['beasts', 'Beasts']]);
const FLAVOR = 'Targets, dummies, a weighted harness and a ramp for the beasts. A few days in the Training Yard sorts the born champions from the rest.';
const KIND = {drivers: 'personnel', beasts: 'beasts'};

// Training eligibility: between Series, owned, and at least one attribute below 100.
export function trainable(c, x) {
  if (!opened(c.s, 'training')) return lockText('training');
  if (c.v.active) return 'Training waits until the current Series is over.';
  if (c.v.blocked) return c.v.restriction || 'Unavailable right now.';
  if (!Object.values(x.attrs).some(n => n < 100)) return 'Every attribute is already at 100.';
  return '';
}
export function opportunity(c, x, attribute, currency) {
  const n = x.attrs[attribute];
  try {
    const q = trainingQuote(x.a, attribute, 1, currency, trainingDiscount(c.s, x.kind === 'personnel' ? 'driver' : 'beast', attribute));
    const have = currency === 'rep' ? wallet(c.s) : c.s.career.treasury;
    return {attribute, before: n, after: q.after, cost: q.cost, currency, reason: trainable(c, x) || (have < q.cost ? `Needs ${q.cost} ${currency === 'rep' ? 'Renown' : 'Gold'}; you have ${have}.` : '')};
  } catch (e) { return {attribute, before: n, after: n, cost: null, currency, reason: n >= 100 ? 'Already at 100.' : e.message}; }
}

export function yardPage(c) {
  const t = c.ui.tab;
  if (t === 'drivers' || t === 'beasts') return roster(c, t);
  return overview(c);
}

function overview(c) {
  const {s} = c, dr = rowsOf(c, 'personnel'), bs = rowsOf(c, 'beasts');
  const block = (label, rows, tab, find, findTab) => `<h3>${esc(label)} Training</h3>${kv(label === 'Driver' ? 'Employed' : 'Owned', rows.length)}${kv('In training', 0)}${kv('Eligible', rows.filter(x => !trainable(c, x)).length)}${kv('Unavailable', rows.filter(x => trainable(c, x)).length)}
    ${rows.length ? stamp(`View ${label}s`, 'nav', `data-tw-tab="${tab}"`) : stamp(`Find ${label}s`, 'go', `data-tw-goto="${find}|${findTab}"`)}`;
  const left = `<h2 class="hq-title">Training Yard</h2><img class="tw-scene" src="${art('ov-yard')}" alt="The Training Yard"><p class="hq-feature">${esc(FLAVOR)}</p>
    ${block('Driver', dr, 'drivers', 'recruitment', 'drivers')}${block('Beast', bs, 'beasts', 'markets', 'beasts')}`;
  const notices = [];
  if (c.v.active) notices.push(['A Series is under way: training waits until it is over.', 'Open Series', 'data-tw-goto="championships|current"']);
  const right = `<h2 class="hq-title">Current Training</h2><div class="hq-scroll"><p class="hq-muted">No current training assignments. Training is finished as soon as it is confirmed.</p>
    <h3>Training Personnel</h3><p class="hq-muted">No training personnel employed. Your Drivers and Beasts train under the Yard’s own hands.</p>${stamp('View Staff', 'nav', 'data-tw-goto="facilities|staff"')}
    <h3>Training Notices</h3>${notices.length ? notices.map(([txt, l, a]) => `<div class="hq-row"><span>${esc(txt)}</span>${stamp(l, 'nav', a)}</div>`).join('') : '<p class="hq-muted">No outstanding training notices.</p>'}
    <h3>Resources</h3>${kv('Reputation to spend', String(wallet(s)))}</div>`;
  return {left, right};
}

function roster(c, tab) {
  const {s, ui} = c, kind = KIND[tab], all = rowsOf(c, kind), f = c.filter(), st = f.status ?? 'all', sp = f.species ?? 'all';
  let rows = all.filter(x => (st === 'all' || (st === 'eligible' ? !trainable(c, x) : st === 'training' ? false : !!trainable(c, x))) && (tab !== 'beasts' || sp === 'all' || x.sub === sp));
  rows = sortBy(rows, 'name');
  const selId = ui.sel[tab] && rows.some(x => x.id === ui.sel[tab]) ? ui.sel[tab] : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const species = [...new Set(all.map(x => x.sub))];
  const fl = filters([...(tab === 'beasts' ? [['species', 'Species', [['all', 'All'], ...species.map(k => [k, k])], sp]] : []), ['status', 'Status', [['all', 'All'], ['eligible', 'Eligible'], ['training', 'In Training'], ['unavailable', 'Unavailable']], st]], st !== 'all' || sp !== 'all');
  const pic = tab === 'drivers' ? 'driver' : 'beast';
  const lines = rows.map(x => item(tab, x.id, x.id === selId, {thumb: picture(s, x.id, pic, 'hq-thumb', x.name), name: x.name, sub: x.sub, note: trainable(c, x) ? '<span class="hq-cond">Unavailable</span>' : 'Eligible'}));
  const noun = tab === 'drivers' ? 'Drivers' : 'Beasts';
  const left = `<h2 class="hq-title">${noun}</h2>${kv(tab === 'drivers' ? 'Employed' : 'Owned', all.length)}${fl}${list(lines, all.length ? (st === 'training' ? 'Nobody is in training: training completes when confirmed.' : `No matching ${noun}.`) : `No ${noun} yet.`)}
    ${kv('Reputation to spend', String(wallet(s)))}
    <div>${stamp('View Staff', 'nav', 'data-tw-goto="facilities|staff"')}${all.length ? '' : stamp(`Find ${noun}`, 'go', `data-tw-goto="${tab === 'drivers' ? 'recruitment|drivers' : 'markets|beasts'}"`)}</div>`;
  const right = sel ? profile(c, tab, sel) : `<h2 class="hq-title">${noun}</h2>${empty(all.length ? 'Nobody selected.' : `No ${noun.toLowerCase()} to train.`)}`;
  return {left, right};
}

function profile(c, tab, x) {
  const cur = c.filter().pay ?? 'gold', block = trainable(c, x), pic = tab === 'drivers' ? 'driver' : 'beast';
  const opps = Object.keys(x.attrs).map(k => opportunity(c, x, k, cur));
  const view = tab === 'drivers' ? `facilities|drivers|drivers:${x.id}` : `roster|beasts|beasts:${x.id}`;
  return `<h2 class="hq-title">${esc(x.name)}</h2><div class="tw-prof">${picture(c.s, x.id, pic, 'tw-art', x.name)}<div><p><b>${esc(x.sub)}</b></p>
    ${kv('Fitness', esc(fitness(x)))}${x.a.condition != null ? kv('Condition', `${Math.round(x.a.condition)} / 100`) : ''}${kv('Training', block ? `<span class="hq-cond">${esc(block)}</span>` : 'Eligible')}
    ${kv('Turnout', x.assigned ? esc(turnout(c).name) : 'Unassigned')}${stamp('View Profile', 'nav', `data-tw-goto="${esc(view)}"`)}${x.assigned ? stamp('View Turnout', 'nav', 'data-tw-goto="roster|turnouts||roster"') : ''}</div></div>
    <div class="hq-scroll"><h3>Current Attributes</h3><div class="tw-stats">${stats(x.attrs)}</div>
    <h3>Training Opportunities</h3>${filters([['pay', 'Pay with', [['gold', 'Gold'], ['rep', 'Renown']], cur]])}
    ${opps.map(o => `<div class="hq-row"><span><b>${esc(statLabel(o.attribute))} drill</b><br><small>${esc(statHelp(o.attribute, pic) || '')}</small><br><small>${Math.round(o.before)} → ${Math.round(o.after)}${o.cost != null ? ` · ${o.cost} ${o.currency === 'rep' ? 'Renown' : 'Gold'}` : ''}</small>${o.reason ? `<br><small class="hq-reason">${esc(o.reason)}</small>` : ''}</span>${stamp('Review', o.reason ? 'off' : 'go', `data-tw-act="train:${esc(x.id)}|${esc(o.attribute)}"`, !!o.reason)}</div>`).join('')}
    ${x.assigned ? '<p class="hq-muted">Training does not take anyone out of the Turnout.</p>' : ''}</div>`;
}

export function yardConfirm(c, kind, arg) {
  if (kind !== 'train') return null;
  const [id, attribute] = arg.split('|'), tab = c.v.registries?.personnel?.[id] ? 'drivers' : 'beasts', x = rowsOf(c, KIND[tab]).find(r => r.id === id);
  if (!x) return null;
  const cur = c.filter().pay ?? 'gold', o = opportunity(c, x, attribute, cur), renown = cur === 'rep';
  return {title: 'Confirm Training', art: picture(c.s, id, tab === 'drivers' ? 'driver' : 'beast', 'tw-art', x.name), name: x.name, sub: `${statLabel(attribute)} drill`,
    delta: renown ? 0 : -(o.cost ?? 0), lines: [`${statLabel(attribute)}: ${Math.round(o.before)} → ${Math.round(o.after)} (guaranteed).`, 'Takes effect immediately; no time away from racing.', x.assigned ? `${x.name} stays in ${turnout(c).name}.` : ''].filter(Boolean),
    extra: renown ? [['Reputation cost', String(o.cost)], ['Reputation after', String(wallet(c.s) - (o.cost ?? 0))]] : [], label: 'Confirm Training', reason: o.reason,
    act: {t: 'train', assetId: id, attribute, currency: cur}, receipt: {title: 'Training Complete', text: `${x.name}: ${statLabel(attribute)} is now ${Math.round(o.after)}.`}};
}
