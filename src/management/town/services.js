// Service District (Game Flow Bible v1.0 GF-004.04): Overview, Treatment (Drivers/Beasts), Repairs and
// Specialists (Providers/Contracts). The services are the career's existing care and repair work
// (service.apply): recipient first, each offering with its real cost, discount and effect. Work completes
// when confirmed, so there are no active arrangements to track.
import {esc, stamp, art, kv, gold, empty, item, list, filters, sortBy, picture} from './common.js';
import {recruitIdentity} from '../../presentation/content/m3-bc.js';
import {STAFF_ROLES} from './recruit.js';
import {NATION_NAME} from '../hq/text.js';

export const SERVICE_TABS = Object.freeze([['overview', 'Overview'], ['treatment', 'Treatment'], ['repairs', 'Repairs'], ['specialists', 'Specialists']]);
export const SERVICE_MARKS = Object.freeze({treatment: [['drivers', 'Drivers'], ['beasts', 'Beasts']], specialists: [['providers', 'Providers'], ['contracts', 'Contracts']]});
const PROVIDER = {
  'driver-treatment': ['Injury Treatment', 'The District Healers', 'Treats a driver’s injury one step.'],
  'driver-recovery': ['Rest and Recovery', 'The District Healers', 'Clears a driver’s fatigue.'],
  'beast-treatment': ['Veterinary Treatment', 'The Beast Physicians', 'Treats a beast’s injury one step.'],
  'beast-care': ['Beast Care', 'The Beast Physicians', 'Clears a beast’s fatigue.'],
  'chariot-repair': ['Repairs', 'The District Wrights', 'Restores lost integrity.'],
  'chariot-refurbishment': ['Refurbishment', 'The District Wrights', 'Removes accumulated wear.'],
};
const FLAVOR = 'Healers, herbalists and wrights keep their doors open to any Stable that can pay. When your own people are stretched or the damage is beyond them, the Service District can put a driver, a beast or a chariot right.';
const why = r => /no effect/i.test(r) ? 'Nothing to treat.' : r;

const severity = a => ({Healthy: 0, Minor: 1, Major: 2, Critical: 3}[a.injury] ?? 0);
export function recipients(c, kind) {
  const {s, v} = c, team = c.team(), key = {drivers: 'personnel', beasts: 'beasts', chariots: 'chariots'}[kind];
  return Object.values(v.registries?.[key] ?? {}).map(a => {
    const id = recruitIdentity(a, c.pres, s), dmg = kind === 'chariots' ? Math.max(0, 100 - (a.integrity ?? 100)) : 0;
    const services = kind === 'drivers' ? ['driver-treatment', 'driver-recovery'] : kind === 'beasts' ? ['beast-treatment', 'beast-care'] : ['chariot-repair', 'chariot-refurbishment'];
    const offers = services.flatMap(sv => sv === 'chariot-repair'
      ? (dmg > 0 ? [...(dmg >= 2 ? [[sv, Math.round(dmg / 2), 'Partial repair']] : []), [sv, Math.ceil(dmg), 'Full repair']] : [[sv, 0, 'Full repair']])
      : [[sv, null, PROVIDER[sv][0]]]).map(([sv, amount, label]) => { const q = c.quote('service.apply', {assetId: a.id, service: sv, amount: sv === 'chariot-repair' ? Math.max(amount, 1) : null}); return {service: sv, amount, label, provider: PROVIDER[sv][1], text: PROVIDER[sv][2], quote: q, cost: q.p ? -q.p.quote.delta : null, reason: sv === 'chariot-repair' && !dmg ? 'Nothing to repair.' : why(q.reason)}; });
    const needs = kind === 'chariots' ? (dmg > 0 ? 1 : 0) + ((a.wear ?? 0) > 0 ? 1 : 0) : severity(a) * 2 + ((a.fatigue ?? 0) > 0 ? 1 : 0);
    return {id: a.id, a, name: id.name, ident: id, kind, needs, offers, assigned: team.includes(a.id), status: kind === 'chariots' ? (a.status ?? 'Functional') : a.injury ?? 'Healthy', sub: kind === 'drivers' ? id.ancestry : kind === 'beasts' ? (id.cosmeticSpecies ?? 'Draft beast') : 'Chariot'};
  });
}

export function servicesPage(c) {
  const {s, ui} = c, tab = ui.tab;
  if (tab === 'overview') return overview(c);
  if (tab === 'specialists') return specialists(c);
  const kind = tab === 'repairs' ? 'chariots' : ui.mark ?? 'drivers', f = c.filter(), all = recipients(c, kind);
  let rows = all.filter(x => !f.need || f.need === 'all' || (f.need === 'attention') === x.needs > 0);
  const sort = f.sort ?? 'need';
  rows = sort === 'need' ? sortBy(rows.map(x => ({...x, n: -x.needs})), 'n') : sortBy(rows, 'name');
  const fl = filters([['need', 'Condition', [['all', 'All'], ['attention', 'Needs attention'], ['fit', 'In good order']], f.need ?? 'all'], ['sort', 'Sort', [['need', 'Service need'], ['name', 'Name']], sort]], (f.need ?? 'all') !== 'all' || sort !== 'need');
  const key = tab + '-' + kind, selId = ui.sel[key] && rows.some(x => x.id === ui.sel[key]) ? ui.sel[key] : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const pk = kind === 'drivers' ? 'driver' : kind === 'beasts' ? 'beast' : 'chariot';
  const lines = rows.map(x => item(key, x.id, x.id === selId, {thumb: picture(s, x.id, pk, 'hq-thumb', x.name), name: x.name, sub: [x.sub, x.assigned ? 'In your Turnout' : ''].filter(Boolean).join(' · '), note: x.needs ? `<span class="hq-cond">${esc(x.kind === 'chariots' ? `Integrity ${Math.round(x.a.integrity ?? 100)}` : x.status === 'Healthy' ? 'Tired' : x.status)}</span>` : 'Good order'}));
  const attention = all.filter(x => x.needs).length;
  const noun = {drivers: 'Drivers', beasts: 'Beasts', chariots: 'Chariots'}[kind];
  const left = `<h2 class="hq-title">${tab === 'repairs' ? 'Repairs' : 'Treatment'} · ${noun}</h2>${kv('Available Gold', gold(s.career.treasury))}${kv('Need attention', `${attention} of ${all.length}`)}${fl}
    ${list(lines, all.length ? 'No matching ' + noun.toLowerCase() + '.' : `No ${noun.toLowerCase()} in your Stable.`)}
    <div>${stamp(kind === 'chariots' ? 'View Workshop' : kind === 'beasts' ? 'View Barn' : 'View Roster', 'nav', `data-tw-go="${kind === 'chariots' ? 'workshop' : kind === 'beasts' ? 'roster' : 'facilities'}"`)}${stamp('View Maintenance', 'nav', 'data-tw-hq="daytoday"')}</div>`;
  const right = sel ? recipient(c, sel) : `<h2 class="hq-title">${tab === 'repairs' ? 'Repairs' : 'Treatment'}</h2>${empty(all.length ? 'Nothing selected.' : `No ${noun.toLowerCase()} to look after.`)}`;
  return {left, right, marks: SERVICE_MARKS[tab] ?? null, mark: tab === 'treatment' ? kind : null};
}

function recipient(c, x) {
  const a = x.a, pk = x.kind === 'drivers' ? 'driver' : x.kind === 'beasts' ? 'beast' : 'chariot';
  const cond = x.kind === 'chariots'
    ? kv('Integrity', `${Math.round(a.integrity ?? 100)} / 100`) + kv('Wear', String(Math.round(a.wear ?? 0))) + kv('Condition', `${Math.round(a.condition ?? 100)} / 100`) + kv('Status', esc(a.status ?? 'Functional'))
    : kv('Injury', a.injury === 'Healthy' ? 'Healthy' : `<span class="hq-neg">${esc(a.injury)}</span>`) + kv('Fatigue', String(Math.round(a.fatigue ?? 0))) + kv('Condition', `${Math.round(a.condition ?? 100)} / 100`);
  const offer = o => `<div class="hq-slot"><span class="hq-slot-h">${esc(o.label)}</span><b>${esc(o.provider)}</b><p>${esc(o.text)}</p>${o.cost != null && !o.reason ? kv('Cost', gold(o.cost)) : ''}${(o.quote.p?.lines ?? []).filter(l => /→|discount/i.test(l)).map(l => `<p class="hq-muted">${esc(l)}</p>`).join('')}${o.reason ? `<p class="hq-reason">${esc(o.reason)}</p>` : ''}${stamp(x.kind === 'chariots' ? 'Arrange Repairs' : 'Arrange Treatment', o.reason ? 'off' : 'go', `data-tw-buy="${esc(x.id)}|${o.service}|${o.amount ?? ''}"`, !!o.reason)}</div>`;
  return `<h2 class="hq-title">${esc(x.name)}</h2><div class="tw-prof">${picture(c.s, x.id, pk, 'tw-art', x.name)}<div><p><b>${esc(x.sub)}</b></p>${cond}${x.assigned ? kv('Assignment', 'In your Turnout') : ''}</div></div>
    <div class="hq-scroll"><h3>Available services</h3>${x.offers.map(offer).join('')}<p class="hq-muted">Work completes as soon as you confirm it. Your own Staff and facilities make it cheaper.</p>
    ${stamp(x.kind === 'chariots' ? 'View Chariot' : x.kind === 'beasts' ? 'View Beast' : 'View Driver', 'nav', `data-tw-goto="${x.kind === 'chariots' ? 'workshop|chariots|chariots' : x.kind === 'beasts' ? 'roster|beasts|beasts' : 'facilities|drivers|drivers'}:${esc(x.id)}"`)}${x.assigned ? stamp('View Turnout', 'nav', 'data-tw-go="roster"') : ''}</div>`;
}

function specialists(c) {
  const {s, ui} = c, mode = ui.mark ?? 'providers', staff = Object.values(c.v.registries?.specialists ?? {});
  const coverage = Object.entries(STAFF_ROLES).map(([role, text]) => { const who = staff.filter(p => p.role === role); return `<div class="hq-row"><span><b>${esc(role)}</b><br><small>${esc(text)}</small></span><small>${who.length ? esc(who.map(p => recruitIdentity(p, c.pres, s).name).join(', ')) : 'None employed'}</small></div>`; }).join('');
  const left = mode === 'providers'
    ? `<h2 class="hq-title">Specialists</h2>${kv('Available Gold', gold(s.career.treasury))}${empty('No visiting specialists are offering their services in this district.')}<p class="hq-muted">Outside professionals post their arrival on the Town Square Noticeboard. Medical and repair work is under Treatment and Repairs.</p>${stamp('View Noticeboard', 'nav', 'data-tw-notice="Services"')}${stamp('Treatment', 'nav', 'data-tw-tab="treatment"')}${stamp('Repairs', 'nav', 'data-tw-tab="repairs"')}`
    : `<h2 class="hq-title">Contracts</h2>${kv('Active outside contracts', '0')}${kv('Unpaid obligations', gold(0))}${empty('No specialist arrangements.')}${stamp('Browse Providers', 'nav', 'data-tw-mark="providers"')}${stamp('View Treasury', 'nav', 'data-tw-hq="treasury"')}`;
  const right = `<h2 class="hq-title">Your Own Professionals</h2><div class="hq-scroll">${coverage}<p class="hq-muted">Permanent Staff are hired at the Recruitment Hall.</p>${stamp('View Employed Staff', 'nav', 'data-tw-goto="facilities|staff"')}${stamp('Recruitment Hall', 'nav', 'data-tw-go="recruitment"')}</div>`;
  return {left, right, marks: SERVICE_MARKS.specialists, mark: mode};
}

function overview(c) {
  const {s} = c, nation = s.m6?.world?.currentNation ?? s.m6?.owner?.startingNation, home = nation === s.m6?.owner?.startingNation;
  const d = recipients(c, 'drivers'), b = recipients(c, 'beasts'), ch = recipients(c, 'chariots');
  const need = (label, rows, tab, mark) => { const n = rows.filter(x => x.needs).length; return `<div class="hq-row"><span><b>${label}</b><br><small>${n ? `<span class="hq-cond">${n} need${n === 1 ? 's' : ''} attention</span>` : 'All in good order'} · ${rows.length} total</small></span>${stamp('Review', 'nav', `data-tw-tab="${tab}"${mark ? ` data-tw-mark="${mark}"` : ''}`)}</div>`; };
  const cat = (label, tab, text, glyph) => `<div class="hq-row"><span class="hq-thumb tw-glyph" aria-hidden="true">${glyph}</span><span><b>${label}</b><br><small>${esc(text)}</small></span>${stamp('Browse', 'nav', `data-tw-tab="${tab}"`)}</div>`;
  const healthy = ![...d, ...b, ...ch].some(x => x.needs);
  const left = `<h2 class="hq-title">The Service District</h2><p class="hq-muted" style="text-align:center">${esc(NATION_NAME[nation] ?? 'Home Region')} · ${home ? 'Home Region' : 'Visiting'}</p><img class="tw-scene" src="${art('ov-service')}" alt="The Service District"><p class="hq-feature">${esc(FLAVOR)}</p>
    <h3>Resources</h3>${kv('Current Gold', gold(s.career.treasury))}${kv('Unpaid service costs', gold(0))}${stamp('View Treasury', 'nav', 'data-tw-hq="treasury"')}
    <h3>Current needs</h3>${need('Drivers', d, 'treatment', 'drivers')}${need('Beasts', b, 'treatment', 'beasts')}${need('Chariots', ch, 'repairs')}${healthy ? '<p class="hq-ok">Your Stable is in good health.</p>' : ''}`;
  const right = `<h2 class="hq-title">District Services</h2><div class="hq-scroll">${cat('Treatment', 'treatment', 'Healers and beast physicians: injuries and fatigue.', '&#9877;')}${cat('Repairs', 'repairs', 'Wrights and smiths: integrity and wear.', '&#9874;')}${cat('Specialists', 'specialists', 'Visiting professionals and outside arrangements.', '&#9733;')}
    <h3>Active services</h3><p class="hq-muted">No active external services. District work completes when you confirm it.</p><h3>Service notices</h3><p class="hq-muted">No new service announcements.</p></div>`;
  return {left, right};
}

export function serviceConfirm(c, key) {
  const [id, service, amount] = key.split('|'), kind = c.ui.tab === 'repairs' ? 'chariots' : c.ui.mark ?? 'drivers', x = recipients(c, kind).find(r => r.id === id), o = x?.offers.find(o => o.service === service && String(o.amount ?? '') === amount);
  if (!o) return null;
  const payload = {assetId: id, service, amount: service === 'chariot-repair' ? Math.max(o.amount, 1) : null};
  return {title: kind === 'chariots' ? 'Arrange Repairs' : 'Arrange Treatment', art: picture(c.s, id, kind === 'drivers' ? 'driver' : kind === 'beasts' ? 'beast' : 'chariot', 'tw-art', x.name), name: `${o.label} for ${x.name}`, sub: o.provider, delta: o.quote.p?.quote?.delta ?? 0,
    lines: [o.text, ...(o.quote.p?.lines ?? []).filter(l => !/^Cost:/.test(l))], warn: x.assigned ? `${x.name} is in your Turnout; the work does not change the Turnout.` : '', label: 'Confirm', reason: o.reason,
    act: {t: 'ctx', type: 'service.apply', payload, sig: o.quote.p?.signature}, receipt: {title: kind === 'chariots' ? 'Repairs Complete' : 'Treatment Complete', text: `${o.provider} finished the work on ${x.name}.`}};
}
