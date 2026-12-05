// Bunk House (Game Flow Bible v1.0 GF-002.04): Overview, Drivers and Staff. Employment, individual profiles,
// availability and assignments; fitness, employment, availability and assignment are shown separately. Dismissal,
// renewal and release use the existing contract commands (personnel.terminate, contract.renew, contract.release)
// behind the parchment confirmation. No personality section (removed by the Bible).
import {esc, stamp, art, kv, picture, capacity, turnout, rowsOf, statusLine, fitness, conditionBlock} from './parts.js';
import {empty, item, list, filters, sortBy, stats, overlay, gold} from '../town/common.js';
import {STAFF_ROLES} from '../town/recruit.js';
import {compare as compareAssets, renameRow} from './barn.js';
import {statLabel} from '../help-tips.js';

export const BUNK_TABS = Object.freeze([['overview', 'Overview'], ['drivers', 'Drivers'], ['staff', 'Staff']]);
const FLAVOR = 'Bunks, a long table and a stove that never quite goes out. The Bunk House is home to the people who race for the Stable and the people who keep it running.';
const wage = x => x.contract?.lifecycle === 'active' || x.contract?.lifecycle === 'expired-pending-decision' ? Number(x.contract.wage || 0) : 0;
const TERMS = [['short', 'Short contract'], ['standard', 'Standard contract'], ['long', 'Long contract']];

export function bunkPage(c) {
  const t = c.ui.tab;
  if (t === 'drivers') return drivers(c);
  if (t === 'staff') return staff(c);
  return overview(c);
}
const contractNote = x => !x.contract ? 'No contract' : x.contract.lifecycle === 'active' ? `${x.contract.cyclesRemaining} Cycle${x.contract.cyclesRemaining === 1 ? '' : 's'} left` : x.contract.lifecycle === 'expired-pending-decision' ? 'Contract expired: decision needed' : x.contract.lifecycle;

// ------------------------------------------------------------------------------------ Overview (GF-002.04.01)
function overview(c) {
  const {s, v} = c, dr = rowsOf(c, 'personnel'), sf = rowsOf(c, 'specialists'), cap = v.capacity ?? {};
  const dWages = dr.reduce((n, x) => n + wage(x), 0), sWages = sf.reduce((n, x) => n + wage(x), 0);
  const dFull = cap.drivers != null && dr.length >= cap.drivers, sFull = cap.specialists != null && sf.length >= cap.specialists;
  const left = `<h2 class="hq-title">The Bunk House</h2><img class="tw-scene" src="${art('ov-bunk')}" alt="The Bunk House"><p class="hq-feature">${esc(FLAVOR)}</p>
    <h3>Drivers</h3>${capacity('Driver places', dr.length, cap.drivers)}${kv('Employed', dr.length)}${kv('Fit · Unavailable · In training', `${dr.filter(x => x.fit).length} · ${dr.filter(x => !x.available).length} · 0`)}
    <div>${stamp('View Drivers', 'nav', 'data-tw-tab="drivers"')}${dFull ? stamp('View Facilities', 'nav', 'data-tw-hq="facilities"') : stamp('Find Drivers', 'go', 'data-tw-goto="recruitment|drivers"')}</div>
    <h3>Salaries each Cycle</h3>${kv('Drivers · Staff', `${gold(dWages)} · ${gold(sWages)}`)}${kv('Total', gold(dWages + sWages))}${stamp('View Treasury', 'nav', 'data-tw-hq="treasury:Expenses"')}`;
  const notices = [];
  for (const x of dr) {
    if (x.injured) notices.push([`${x.name}: ${x.a.injury} injury.`, 'Review', `data-tw-goto="facilities|drivers|drivers:${esc(x.id)}"`, 'cond']);
    if (x.contract?.lifecycle === 'expired-pending-decision') notices.push([`${x.name}: contract expired.`, 'Review', `data-tw-goto="facilities|drivers|drivers:${esc(x.id)}"`, 'urgent']);
  }
  for (const x of sf) if (x.contract?.lifecycle === 'expired-pending-decision') notices.push([`${x.name}: contract expired.`, 'Review', `data-tw-goto="facilities|staff|staff:${esc(x.id)}"`, 'urgent']);
  if (dFull) notices.push(['Every Driver place is taken.', 'View Facilities', 'data-tw-hq="facilities"', 'nav']);
  if (cap.specialists != null && cap.specialists === 0) notices.push(['No staff rooms yet: build them to employ Staff.', 'View Facilities', 'data-tw-hq="facilities"', 'nav']);
  else if (sFull) notices.push(['Every staff room is taken.', 'View Facilities', 'data-tw-hq="facilities"', 'nav']);
  if ((v.payroll?.debt ?? 0) > 0) notices.push([`Unpaid salaries: ${gold(v.payroll.debt)}.`, 'View Treasury', 'data-tw-hq="treasury:Expenses"', 'urgent']);
  const right = `<h2 class="hq-title">Staff</h2><div class="hq-scroll">${capacity('Staff rooms', sf.length, cap.specialists)}${kv('Available', sf.length)}${kv('Occupied', 0)}
    ${sf.length ? sf.map(x => `<div class="hq-row">${picture(s, x.id, 'staff', 'hq-thumb', x.name)}<span><b>${esc(x.name)}</b><br><small>${esc(x.sub)} · Available</small></span>${stamp('Review', 'nav', `data-tw-goto="facilities|staff|staff:${esc(x.id)}"`)}</div>`).join('') : '<p class="hq-muted">No Staff employed.</p>'}
    <div>${stamp('View Staff', 'nav', 'data-tw-tab="staff"')}${sFull || cap.specialists === 0 ? stamp('View Facilities', 'nav', 'data-tw-hq="facilities"') : stamp('Find Staff', 'go', 'data-tw-goto="recruitment|staff"')}</div>
    <h3>Personnel Notices</h3>${notices.length ? notices.map(([txt, l, a, k]) => `<div class="hq-row"><span>${esc(txt)}</span>${stamp(l, k, a)}</div>`).join('') : '<p class="hq-muted">No personnel concerns.</p>'}
    ${v.active ? '<p class="hq-muted">A Series is under way: employment changes wait until it is over.</p>' : ''}</div>`;
  return {left, right};
}

// ------------------------------------------------------------------------------------ Drivers (GF-002.04.02)
const DR_ATTRS = ['driving', 'beastHandling', 'combat', 'awareness', 'nerve'];
function drivers(c) {
  const {s, v, ui} = c, all = rowsOf(c, 'personnel'), f = c.filter(), st = f.status ?? 'all', cap = v.capacity?.drivers;
  let rows = all.filter(x => st === 'all' || (st === 'fit' ? x.fit && x.available : st === 'unavailable' ? !x.available : st === 'training' ? false : st === 'assigned' ? x.assigned : !x.assigned));
  const sort = f.sort ?? 'name';
  rows = sort === 'name' ? sortBy(rows, 'name') : sort === 'ancestry' ? sortBy(rows, 'sub') : sortBy(rows.map(x => ({...x, k: -(x.attrs[sort] ?? 0)})), 'k');
  const selId = ui.sel.drivers && rows.some(x => x.id === ui.sel.drivers) ? ui.sel.drivers : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const fl = filters([['status', 'Show', [['all', 'All'], ['fit', 'Fit to Race'], ['unavailable', 'Unavailable'], ['training', 'In Training'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned']], st],
    ['sort', 'Sort', [['name', 'Name'], ['ancestry', 'Ancestry'], ...DR_ATTRS.map(k => [k, statLabel(k)])], sort]], st !== 'all' || sort !== 'name');
  const lines = rows.map(x => item('drivers', x.id, x.id === selId, {thumb: picture(s, x.id, 'driver', 'hq-thumb', x.name), name: x.name, sub: `${x.sub} · ${statusLine(x)}`, note: wage(x) ? gold(wage(x)) + '/Cycle' : ''}));
  const full = cap != null && all.length >= cap;
  const left = `<h2 class="hq-title">Drivers</h2>${capacity('Driver places', all.length, cap)}${fl}${list(lines, all.length ? (st === 'training' ? 'No Driver is in training: training completes when confirmed.' : 'No matching Drivers.') : 'No Drivers employed.')}
    <div>${full ? stamp('View Facilities', 'nav', 'data-tw-hq="facilities"') : stamp('Find Drivers', 'go', 'data-tw-goto="recruitment|drivers"')}${stamp('Compare', all.length >= 2 ? 'nav' : 'off', 'data-tw-ov="compare"', all.length < 2)}</div>`;
  const right = sel ? driverProfile(c, sel) : `<h2 class="hq-title">Drivers</h2>${empty('No Driver selected.')}`;
  let ov = '';
  const o = ui.overlay;
  if (o?.kind === 'compare' && all.length >= 2) ov = compareAssets(c, all, sel ?? all[0], 'driver');
  if (o?.kind === 'employment' && sel) ov = employment(c, sel);
  if (o?.kind === 'record' && sel) ov = record(c, sel);
  return {left, right, overlay: ov};
}
function driverProfile(c, x) {
  const id = x.ident, needsCare = x.injured || (x.a.strain ?? 0) > 0 || (x.a.fatigue ?? 0) > 0;
  return `<h2 class="hq-title">${esc(x.name)}</h2><div class="tw-prof">${picture(c.s, x.id, 'driver', 'tw-art', x.name)}<div>
    <p><b>${esc(x.sub)}</b>${id.nationalOrigin ? ` · <span class="hq-muted">${esc(id.nationalOrigin)}</span>` : ''}</p>
    ${kv('Turnout', x.assigned ? esc(turnout(c).name) : 'Unassigned')}${kv('Employment', esc(contractNote(x)))}${kv('Salary', wage(x) ? gold(wage(x)) + ' per Cycle' : '—')}</div></div>
    <div class="hq-scroll">${id.bio ? `<p>${esc(id.bio)}</p>` : ''}<h3>Racing Attributes</h3><div class="tw-stats">${stats(x.attrs)}</div>${kv('Experience', String(x.a.xp ?? 0))}
    ${conditionBlock(x)}
    <div>${stamp('View Training', 'nav', `data-tw-goto="yard|drivers|drivers:${esc(x.id)}"`)}${needsCare ? stamp('Find Treatment', 'cond', `data-tw-goto="services|treatment|treatment-drivers:${esc(x.id)}|drivers"`) : ''}${x.assigned ? stamp('View Turnout', 'nav', 'data-tw-goto="roster|turnouts||roster"') : ''}</div>
    <div>${stamp('Employment', x.contract?.lifecycle === 'expired-pending-decision' ? 'urgent' : 'nav', 'data-tw-ov="employment"')}${stamp('Career Record', 'nav', 'data-tw-ov="record"')}</div>
    ${renameRow(x.id, x.a.name ?? x.name)}</div>`;
}

// The Stable keeps no per-Driver race history; only what the record itself holds is shown.
function record(c, x) {
  return overlay('Career Record', `<h3>${esc(x.name)}</h3>${kv('Experience', String(x.a.xp ?? 0))}${kv('With the Stable', x.a.economics?.sourceOfferId ? 'Recruited' : 'From the founding')}
    <p class="hq-muted">No individual race record has been kept for this Driver yet. Stable results are on the Rock of Legend.</p>${stamp('Visit the Rock of Legend', 'nav', 'data-tw-go="records"')}`);
}

// Employment: salary, terms, status, commitments and the supported decisions.
function employment(c, x) {
  const k = x.contract, inTurnout = x.assigned, active = !!c.v.active;
  if (!k) return overlay('Employment', empty('No contract on record.'));
  const term = c.ui.term?.[x.id] ?? 'standard';
  const decide = k.lifecycle === 'expired-pending-decision'
    ? `<label class="hq-select"><span>Renewal</span><select data-tw-term="${esc(x.id)}">${TERMS.map(([v, n]) => `<option value="${v}" ${v === term ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${stamp('Renew Contract', 'go', `data-tw-act="renew:${esc(x.id)}"`)}${stamp('Release', 'urgent', `data-tw-act="release:${esc(x.id)}"`)}`
    : stamp(x.kind === 'specialists' ? 'Dismiss Staff' : 'Dismiss Driver', inTurnout || active ? 'off' : 'urgent', `data-tw-act="dismiss:${esc(x.id)}"`, inTurnout || active);
  return overlay('Employment', `<div class="tw-confirm">${picture(c.s, x.id, x.kind === 'specialists' ? 'staff' : 'driver', 'tw-art', x.name)}<div><h3>${esc(x.name)}</h3>
    ${kv('Salary', gold(k.wage) + ' per Cycle')}${kv('Contract', esc(TERMS.find(([v]) => v === k.term)?.[1] ?? k.term))}${kv('Cycles remaining', String(k.cyclesRemaining))}${kv('Status', esc(k.lifecycle === 'active' ? 'Employed' : k.lifecycle === 'expired-pending-decision' ? 'Expired: renew or release' : k.lifecycle))}
    ${kv('Turnout', inTurnout ? esc(turnout(c).name) : 'Unassigned')}
    ${inTurnout ? '<p class="hq-muted">Take this Driver out of the Turnout in the Barn before ending their employment.</p>' : ''}${active ? '<p class="hq-muted">Employment changes wait until the current Series is over.</p>' : ''}
    <div>${stamp('View Treasury', 'nav', 'data-tw-hq="treasury:Expenses"')}${decide}</div></div></div>`);
}

// ------------------------------------------------------------------------------------ Staff (GF-002.04.03)
function staff(c) {
  const {s, v, ui} = c, all = rowsOf(c, 'specialists'), f = c.filter(), role = f.role ?? 'all', st = f.status ?? 'all', cap = v.capacity?.specialists;
  const rows = sortBy(all.filter(x => (role === 'all' || x.sub === role) && (st === 'all' || st === 'available')), 'name');
  const selId = ui.sel.staff && rows.some(x => x.id === ui.sel.staff) ? ui.sel.staff : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const fl = filters([['role', 'Role', [['all', 'All'], ...Object.keys(STAFF_ROLES).map(k => [k, k])], role], ['status', 'Status', [['all', 'All'], ['available', 'Available'], ['occupied', 'Occupied'], ['unavailable', 'Unavailable']], st]], role !== 'all' || st !== 'all');
  const lines = rows.map(x => item('staff', x.id, x.id === selId, {thumb: picture(s, x.id, 'staff', 'hq-thumb', x.name), name: x.name, sub: `${x.sub} · Available`, note: wage(x) ? gold(wage(x)) + '/Cycle' : ''}));
  const full = cap != null && all.length >= cap;
  const left = `<h2 class="hq-title">Staff</h2>${capacity('Staff rooms', all.length, cap)}${fl}${list(lines, all.length ? 'No matching Staff.' : 'No Staff employed.')}
    <div>${full ? stamp('View Facilities', 'nav', 'data-tw-hq="facilities"') : stamp('Find Staff', 'go', 'data-tw-goto="recruitment|staff"')}${stamp('View Treasury', 'nav', 'data-tw-hq="treasury:Expenses"')}</div>`;
  const right = sel ? `<h2 class="hq-title">${esc(sel.name)}</h2><div class="tw-prof">${picture(s, sel.id, 'staff', 'tw-art', sel.name)}<div><p><b>${esc(sel.sub)}</b>${sel.ident.nationalOrigin ? ` · <span class="hq-muted">${esc(sel.ident.nationalOrigin)}</span>` : ''}</p>
      ${kv('Salary', wage(sel) ? gold(wage(sel)) + ' per Cycle' : '—')}${kv('Availability', 'Available')}${kv('Employment', esc(contractNote(sel)))}</div></div>
      <div class="hq-scroll"><h3>Role and Benefits</h3><p>${esc(STAFF_ROLES[sel.sub] ?? 'Supports the Stable’s work.')}</p><p class="hq-muted">A passive benefit: it applies whenever the work is done, with no assignment needed.</p>
      <h3>Current Assignments</h3><p class="hq-muted">No assignment. Staff work wherever their skills are needed.</p>
      ${stamp(sel.sub === 'Mechanic' ? 'Visit the Workshop' : sel.sub === 'Beast Handler' ? 'Visit the Barn' : 'Visit the Service District', 'nav', `data-tw-go="${sel.sub === 'Mechanic' ? 'workshop' : sel.sub === 'Beast Handler' ? 'roster' : 'services'}"`)}
      ${stamp('Employment', sel.contract?.lifecycle === 'expired-pending-decision' ? 'urgent' : 'nav', 'data-tw-ov="employment"')}${renameRow(sel.id, sel.a.name ?? sel.name)}</div>`
    : `<h2 class="hq-title">Staff</h2>${empty(all.length ? 'No Staff selected.' : cap === 0 ? 'Build staff rooms in Headquarters Facilities to employ Staff.' : 'No Staff employed yet.')}`;
  const ov = ui.overlay?.kind === 'employment' && sel ? employment(c, sel) : '';
  return {left, right, overlay: ov};
}

export function bunkConfirm(c, kind, id) {
  const r = c.v.registries ?? {}, a = r.personnel?.[id] ?? r.specialists?.[id];
  if (!a) return null;
  const name = c.name(a), staffer = !!r.specialists?.[id], pic = picture(c.s, id, staffer ? 'staff' : 'driver', 'tw-art', name);
  const spec = (type, payload, title, label, lines, k = 'urgent') => { const q = c.quote(type, payload), p = q.p; return {title, art: pic, name, sub: staffer ? a.role : 'Driver', delta: p?.quote?.delta ?? 0, lines: [...(p?.lines ?? []).filter(l => !/^Cost:/.test(l)), ...lines], kind: k, label, reason: q.reason, act: {t: 'ctx', type, payload, sig: p?.signature}, receipt: {title: label.replace(/^Confirm /, '') + ' complete', text: `${name}: ${label.replace(/^Confirm /, '').toLowerCase()} done.`}}; };
  if (kind === 'dismiss') return spec('personnel.terminate', {personId: id}, 'Confirm Dismissal', 'Confirm Dismissal', [`${name} leaves the Stable for good.`]);
  if (kind === 'renew') return spec('contract.renew', {personId: id, term: c.ui.term?.[id] ?? 'standard'}, 'Confirm Renewal', 'Confirm Renewal', [], 'go');
  if (kind === 'release') return spec('contract.release', {personId: id, resolveAssignment: false}, 'Confirm Release', 'Confirm Release', [`${name} leaves the Stable when released.`]);
  return null;
}
