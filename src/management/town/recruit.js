// Recruitment Hall (Game Flow Bible v1.0 GF-004.03): Overview, Drivers and Staff. Hiring uses the career's
// existing market offers and employment terms (market.acquire with a short, standard or long contract).
import {esc, stamp, art, kv, gold, empty, item, list, filters, sortBy, stats, picture, overlay} from './common.js';
import {recruitIdentity} from '../../presentation/content/m3-bc.js';
import {staffOf, offerProfile} from '../../career/m6/staff.js';
import {CAPABILITIES, capabilityText} from '../../career/m6/staff-catalog.js';
import {scoutHtml} from '../../career/m6/scouting.js';
import {NATION_NAME} from '../hq/text.js';

export const RECRUIT_TABS = Object.freeze([['overview', 'Overview'], ['drivers', 'Drivers'], ['staff', 'Staff']]);
export const STAFF_ROLES = Object.freeze({
  Physician: 'Makes driver treatment cheaper. Works with the Treatment Ward.',
  'Beast Handler': 'Makes beast care and beast treatment cheaper.',
  Mechanic: 'Makes chariot repair and refurbishment cheaper. Works with the Workshop.',
});
// Stage 3: a candidate's fixed abilities, shown before signing (new careers only).
export function abilityHtml(s, x) {
  if (!staffOf(s)) return '';
  const p = offerProfile(s.career.id, x.id, x.offer?.tier ?? x.tier);
  const rows = p.capabilities.map(k => CAPABILITIES[k]).filter(Boolean).map(c => `<div class="hq-row"><span><b>${esc(c.name)}</b> <small>${c.kind === 'active' ? 'Directed work' : 'Passive'}</small><br><small>${esc(capabilityText(c, p.quality))}</small></span></div>`).join('');
  return `<h3>Abilities</h3><p class="hq-muted">${esc(p.profession)} · ${esc(p.quality)} · strong in ${esc(p.expertise)}</p>${rows}<p class="hq-muted">Facility staff only work while posted to their building (Headquarters, Facilities). Each has limited Work Capacity per Cycle.</p>`;
}
const TERMS = [['short', 'Short contract'], ['standard', 'Standard contract'], ['long', 'Long contract']];
const FLAVOR = 'Behind every great racing establishment stand the people who make it work.';

export function candidates(c, kind) {
  const {s, v} = c, cat = kind === 'drivers' ? 'driver' : 'specialist', regional = new Set(Object.keys(s.m6?.market?.regional?.offers ?? {}));
  return Object.values(v.registries?.marketOffers ?? {}).filter(o => o.category === cat && o.available).map(o => {
    const id = recruitIdentity(o, c.pres, s), term = c.ui.term?.[o.id] ?? 'standard', q = c.quote('market.acquire', {offerId: o.id, term});
    return {id: o.id, offer: o, name: id.name, ident: id, ancestry: id.ancestry ?? 'Unknown', role: o.template.role ?? 'Driver', attrs: o.template.attributes, condition: o.template.condition, injury: o.template.injury, price: o.price, tier: o.tier, regional: regional.has(o.id), term, quote: q, reason: q.reason, fee: q.p ? -q.p.quote.delta : o.price, wage: q.p?.contract?.wage ?? null, cycles: q.p?.contract?.cyclesRemaining ?? null};
  });
}
const employed = (c, key) => Object.values(c.v.registries?.[key] ?? {});
const wageOf = (c, person) => c.v.registries?.contracts?.[person.references?.contract?.[0]]?.wage ?? 0;
function capLine(c, key, label) {
  const cap = c.v.capacity?.[key === 'personnel' ? 'drivers' : key], n = employed(c, key).length;
  return cap == null ? '' : kv(label, `${n} / ${cap}${n >= cap ? ' · <span class="hq-cond">Full</span>' : ` · ${cap - n} free`}`);
}

export function recruitPage(c) {
  if (c.ui.tab === 'overview') return overview(c);
  const {s, ui} = c, tab = ui.tab, f = c.filter(), all = candidates(c, tab);
  const groupKey = tab === 'drivers' ? 'ancestry' : 'role', groups = [...new Set(all.map(x => x[groupKey]))].sort();
  let rows = all.filter(x => (!f.group || f.group === 'all' || x[groupKey] === f.group) && (!f.elig || f.elig === 'all' || (f.elig === 'eligible') === !x.reason));
  const sort = f.sort ?? (tab === 'staff' ? 'role' : 'name');
  rows = sort === 'fee' ? sortBy(rows, 'fee') : sort === 'salary' ? sortBy(rows.map(x => ({...x, w: x.wage ?? 0})), 'w') : sort === 'role' ? sortBy(rows, 'role') : sortBy(rows, 'name');
  const fl = filters([[ 'group', tab === 'drivers' ? 'Ancestry' : 'Role', [['all', 'All'], ...groups.map(g => [g, g])], f.group ?? 'all'], ['elig', 'Eligibility', [['all', 'All'], ['eligible', 'Eligible'], ['restricted', 'Restricted']], f.elig ?? 'all'], ['sort', 'Sort', [...(tab === 'staff' ? [['role', 'Role, then name']] : []), ['name', 'Name'], ['fee', 'Fee'], ['salary', 'Salary']], sort]], Object.values(f).some(v => v && !['all', 'name', 'role'].includes(v)));
  const key = tab, selId = ui.sel[key] && rows.some(x => x.id === ui.sel[key]) ? ui.sel[key] : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const kind = tab === 'drivers' ? 'driver' : 'staff';
  const lines = rows.map(x => item(key, x.id, x.id === selId, {thumb: picture(s, x.id, kind, 'hq-thumb', x.name), name: x.name, sub: [tab === 'staff' ? x.role : x.ancestry, x.tier, x.regional ? 'Regional' : ''].filter(Boolean).join(' · '), note: `${gold(x.fee)}${x.wage != null ? `<br>${x.wage}/Cycle` : ''}`, off: !!x.reason}));
  const none = all.length ? 'No matching candidates.' : tab === 'drivers' ? 'No charioteers seeking employment.' : 'No professionals seeking employment.';
  const left = `<h2 class="hq-title">${tab === 'drivers' ? 'Drivers' : 'Staff'}</h2>${tab === 'drivers' ? capLine(c, 'personnel', 'Driver capacity') : capLine(c, 'specialists', 'Staff capacity')}
    ${fl}${list(lines, none)}<div>${stamp(tab === 'drivers' ? 'View Employed Drivers' : 'View Employed Staff', 'nav', `data-tw-goto="facilities|${tab === 'drivers' ? 'drivers' : 'staff'}"`)}${stamp('View Facilities', 'nav', 'data-tw-hq="facilities"')}${tab === 'drivers' && rows.length ? stamp('Compare', 'nav', 'data-tw-ov="compare"') : ''}</div>`;
  const right = sel ? profile(c, tab, sel) : `<h2 class="hq-title">${tab === 'drivers' ? 'Drivers' : 'Staff'}</h2>${empty(none)}<p class="hq-muted">New candidates arrive after every Series you race.</p>`;
  let ov = '';
  if (ui.overlay?.kind === 'compare' && tab === 'drivers' && sel) ov = compare(c, sel);
  if (ui.overlay?.kind === 'review' && sel) ov = review(c, tab, sel);
  return {left, right, overlay: ov};
}

function profile(c, tab, x) {
  const {s} = c, id = x.ident, kind = tab === 'drivers' ? 'driver' : 'staff';
  const head = `<h2 class="hq-title">${esc(x.name)}</h2><div class="tw-prof">${picture(s, x.id, kind, 'tw-art', x.name)}<div>
    <p><b>${esc(tab === 'staff' ? x.role : x.ancestry)}</b>${tab === 'staff' ? ` · ${esc(x.ancestry)}` : ''} · ${esc(x.tier)}${x.regional ? ' · <span class="hq-cond">Regional</span>' : ''}</p>
    ${id.nationalOrigin ? `<p class="hq-muted">From ${esc(id.nationalOrigin)}</p>` : ''}${id.bio ? `<p class="hq-muted">${esc(id.bio)}</p>` : ''}
    ${x.condition != null ? kv('Condition', `${Math.round(x.condition)} / 100`) : ''}${x.injury ? kv('Fitness', x.injury === 'Healthy' ? 'Healthy' : `<span class="hq-neg">${esc(x.injury)}</span>`) : ''}</div></div>`;
  const body = tab === 'drivers'
    ? `<h3>Racing attributes</h3><div class="tw-stats">${stats(x.attrs)}</div>${scoutHtml('driver', x.attrs, s.m6?.identities?.[x.id]?.personality ?? null, esc)}`
    : `<h3>Qualifications</h3>${staffOf(s) ? abilityHtml(s, x) : `<p>${esc(STAFF_ROLES[x.role] ?? 'Supports the Stable’s work.')}</p>`}<p class="hq-muted">Staff draw a salary every Cycle whether or not there is work for them, and need a staff room in the Bunk House.</p>
       <h3>Existing coverage</h3>${(cov => cov.length ? cov.map(p => kv(recruitIdentity(p, c.pres, s).name, gold(wageOf(c, p)) + '/Cycle')).join('') : '<p class="hq-muted">Your Stable does not currently employ a Staff member in this role.</p>')(employed(c, 'specialists').filter(p => p.role === x.role))}`;
  const terms = `<h3>Employment terms</h3><label class="hq-select"><span>Contract</span><select data-tw-term="${esc(x.id)}">${TERMS.map(([k, n]) => `<option value="${k}" ${k === x.term ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${kv('Signing fee', gold(x.fee))}${x.wage != null ? kv('Salary', gold(x.wage) + ' per Cycle') : ''}${x.cycles != null ? kv('Length', `${x.cycles} Cycle${x.cycles === 1 ? "" : "s"}`) : ''}
    ${x.reason ? `<p class="hq-reason">${esc(x.reason)}</p>` : ''}${stamp(tab === 'drivers' ? 'Recruit Driver' : 'Recruit Staff', x.reason ? 'off' : 'go', `data-tw-buy="${esc(x.id)}"`, !!x.reason)}${tab === 'drivers' ? stamp('Review Candidate', 'nav', 'data-tw-ov="review"') : stamp('Review Qualifications', 'nav', 'data-tw-ov="review"')}`;
  return `${head}<div class="hq-scroll">${body}${terms}</div>`;
}

function review(c, tab, x) {
  const id = x.ident;
  return overlay(tab === 'drivers' ? 'Candidate' : 'Qualifications', `<div class="tw-confirm">${picture(c.s, x.id, tab === 'drivers' ? 'driver' : 'staff', 'tw-art', x.name)}<div><h3>${esc(x.name)}</h3>
    ${kv('Ancestry', esc(x.ancestry))}${id.nationalOrigin ? kv('Origin', esc(id.nationalOrigin)) : ''}${id.bio ? kv('Background', esc(id.bio)) : ''}${id.characterization ? kv('Racing style', esc(id.characterization)) : ''}
    ${tab === 'staff' ? kv('Role', esc(x.role)) + (staffOf(c.s) ? abilityHtml(c.s, x) : `<p>${esc(STAFF_ROLES[x.role] ?? '')}</p>`) : ''}
    ${x.condition != null ? kv('Condition', String(Math.round(x.condition))) : ''}${kv('Injury', esc(x.injury ?? 'Healthy'))}
    <p class="hq-muted">No prior career record has been kept for this candidate.</p></div></div>`);
}

function compare(c, sel) {
  const pool = [...candidates(c, 'drivers').map(x => ({...x, label: x.name + ' (candidate)'})), ...employed(c, 'personnel').map(p => ({id: p.id, name: recruitIdentity(p, c.pres, c.s).name, attrs: p.attributes, condition: p.condition, ancestry: recruitIdentity(p, c.pres, c.s).ancestry, employed: true, wage: wageOf(c, p), label: recruitIdentity(p, c.pres, c.s).name + ' (employed)'}))];
  const other = pool.find(x => x.id === c.ui.overlay.other && x.id !== sel.id) ?? pool.find(x => x.id !== sel.id);
  const keys = Object.keys(sel.attrs ?? {});
  const col = (a, b) => `<div>${picture(c.s, a.id, 'driver', 'tw-art', a.name)}<h3>${esc(a.name)}</h3>${kv('Ancestry', esc(a.ancestry ?? 'Unknown'))}${kv('Fee', a.employed ? 'Already employed' : gold(a.fee))}${kv('Salary', a.wage != null ? gold(a.wage) + '/Cycle' : 'Unknown')}${keys.map(k => { const x = a.attrs?.[k], y = b?.attrs?.[k]; return kv(k.replace(/([A-Z])/g, ' $1').replace(/^./, m => m.toUpperCase()), `<b class="${x > y ? 'hq-pos' : ''}">${Number.isFinite(x) ? Math.round(x) : 'Unknown'}</b>`); }).join('')}</div>`;
  return overlay('Compare Drivers', `<label class="hq-select"><span>Compare with</span><select data-tw-other>${pool.filter(x => x.id !== sel.id).map(x => `<option value="${esc(x.id)}" ${x.id === other?.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label><div class="hq-ov-cols tw-cmp">${col(sel, other)}${other ? col(other, sel) : empty('Nothing else to compare with.')}</div><p class="hq-muted">Green marks the higher known value. Comparison changes nothing.</p>`);
}

function overview(c) {
  const {s, v} = c, nation = s.m6?.world?.currentNation ?? s.m6?.owner?.startingNation, home = nation === s.m6?.owner?.startingNation;
  const dWages = employed(c, 'personnel').reduce((n, p) => n + wageOf(c, p), 0), sWages = employed(c, 'specialists').reduce((n, p) => n + wageOf(c, p), 0);
  const d = candidates(c, 'drivers'), st = candidates(c, 'staff'), regional = d.filter(x => x.regional).length + st.filter(x => x.regional).length;
  const summary = (label, tab, n, emp, capKey) => `<div class="hq-row"><span class="hq-thumb tw-glyph" aria-hidden="true">${tab === 'drivers' ? '&#9876;' : '&#9874;'}</span><span><b>${label}</b><br><small>${n} seeking work · ${emp} employed${v.capacity?.[capKey] != null ? ` · ${Math.max(0, v.capacity[capKey] - emp)} free places` : ''}</small></span>${stamp('Browse', 'nav', `data-tw-tab="${tab}"`)}${stamp('View Employed', 'nav', 'data-tw-go="facilities"')}</div>`;
  const left = `<h2 class="hq-title">The Recruitment Hall</h2><p class="hq-muted" style="text-align:center">${esc(NATION_NAME[nation] ?? 'Home Region')} · ${home ? 'Home Region' : 'Visiting'}</p><img class="tw-scene" src="${art('ov-recruit')}" alt="The Recruitment Hall"><p class="hq-feature">${esc(FLAVOR)}</p>
    <h3>Employment costs</h3>${kv('Driver salaries each Cycle', gold(dWages))}${kv('Staff salaries each Cycle', gold(sWages))}${kv('Total salaries each Cycle', gold(dWages + sWages))}${stamp('View Treasury', 'nav', 'data-tw-hq="treasury"')}
    <h3>Positions</h3>${capLine(c, 'personnel', 'Drivers')}${capLine(c, 'specialists', 'Staff')}${stamp('View Roster', 'nav', 'data-tw-goto="facilities|drivers"')}${stamp('View Facilities', 'nav', 'data-tw-hq="facilities"')}`;
  const right = `<h2 class="hq-title">Seeking Employment</h2><div class="hq-scroll">${summary('Drivers', 'drivers', d.length, employed(c, 'personnel').length, 'drivers')}${summary('Staff', 'staff', st.length, employed(c, 'specialists').length, 'specialists')}
    <h3>Recruitment notices</h3>${regional ? `<p><b>Regional talent</b>: ${regional} candidate${regional > 1 ? 's' : ''} from the local circuit, here for a limited time.</p>${stamp('View Noticeboard', 'nav', 'data-tw-notice="Recruitment"')}` : '<p class="hq-muted">No recruitment notices.</p>'}
    <p class="hq-muted">Drivers and Staff you pass on may sign with a rival team. New candidates arrive after every Series you race.</p></div>`;
  return {left, right};
}

export function recruitConfirm(c, id) {
  const tab = c.ui.tab, x = candidates(c, tab).find(r => r.id === id);
  if (!x) return null;
  const key = tab === 'drivers' ? 'personnel' : 'specialists', n = employed(c, key).length, cap = c.v.capacity?.[tab === 'drivers' ? 'drivers' : 'specialists'];
  const wages = employed(c, 'personnel').concat(employed(c, 'specialists')).reduce((k, p) => k + wageOf(c, p), 0);
  return {title: tab === 'drivers' ? 'Recruit Driver' : 'Recruit Staff', art: picture(c.s, x.id, tab === 'drivers' ? 'driver' : 'staff', 'tw-art', x.name), name: x.name, sub: tab === 'staff' ? x.role : x.ancestry, delta: x.quote.p?.quote?.delta ?? -x.fee,
    lines: (x.quote.p?.lines ?? []).filter(l => !/^Cost:/.test(l)), extra: [['Salaries each Cycle', `${wages} → ${wages + (x.wage ?? 0)} Gold`], ...(cap != null ? [['Positions', `${n} → ${n + 1} of ${cap}`]] : [])],
    warn: x.injury && x.injury !== 'Healthy' ? `${x.name} is carrying an injury (${x.injury}).` : '', label: 'Confirm Recruitment', reason: x.reason,
    act: {t: 'ctx', type: 'market.acquire', payload: {offerId: x.id, term: x.term}, sig: x.quote.p?.signature},
    receipt: {title: tab === 'drivers' ? 'Driver Recruited' : 'Staff Recruited', text: `${x.name} has joined your Stable${tab === 'drivers' ? ', unassigned. Assemble them into a Turnout in the Barn.' : '.'}`, lines: [['Salary', `${x.wage ?? '?'} Gold per Cycle`]], link: ['View in Bunk House', 'data-tw-go="facilities"']}};
}
