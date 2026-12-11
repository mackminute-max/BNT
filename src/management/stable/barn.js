import {meterText} from '../meters.js';
// Barn (Game Flow Bible v1.0 GF-002.02; Stable Facility Completion Specifications 1.0): Overview, Beasts and
// Turnouts (Roster and Assembly bookmarks). Beasts and the assembled Turnout only; drivers live in the Bunk House,
// chariots and weapons in the Workshop. The career keeps one Turnout: Assembly edits a draft of it and Save Turnout
// applies the changes with the existing commands (active-team selection, equipment install/detach, gear carry).
import {esc, stamp, art, kv, picture, capacity, turnout, readinessTag, rowsOf, assetRow, statusLine, fitness, conditionBlock, gearLines, perfBars, turnoutImg, plainReasons, PERF, PERF_RAW, WEAPON_ART, SUPPLY_ICON, supplyImg} from './parts.js';
import {empty, item, list, filters, sortBy, stats, overlay, gold} from '../town/common.js';
import {teamReadiness} from '../headquarters/active-team.js';
import {compatibilityText} from '../m5-d2.js';
import {recruitIdentity} from '../../presentation/content/m3-bc.js';
import {GEAR} from '../../career/gear.js';
import {gearOf} from '../../career/m6/gear-state.js';
import {hasFit, fitStorePage, fitSellSpec} from './fit.js';
import {itemsOn, fittingView} from '../../career/m6/fittings.js';

export const BARN_TABS = Object.freeze([['overview', 'Overview'], ['beasts', 'Beasts'], ['turnouts', 'Turnouts']]);
export const TURNOUT_MARKS = Object.freeze([['roster', 'Roster'], ['assembly', 'Assembly']]);
const FLAVOR = 'Straw, leather and the warm breath of racing stock. The Barn keeps your Beasts fed, shod and ready, and it is where a Driver, a Chariot and two Beasts are put together into a Turnout.';

export function barnPage(c) {
  const t = c.ui.tab;
  if (t === 'beasts') return beasts(c);
  if (t === 'turnouts') return (c.ui.mark ?? 'roster') === 'assembly' ? assembly(c) : roster(c);
  return overview(c);
}

// ------------------------------------------------------------------------------------ Overview (GF-002.02.01)
function overview(c) {
  const {s, v} = c, rows = rowsOf(c, 'beasts'), cap = v.capacity?.beasts, t = turnout(c);
  const full = cap != null && rows.length >= cap;
  const left = `<h2 class="hq-title">The Barn</h2><img class="tw-scene" src="${art('ov-barn')}" alt="The Barn"><p class="hq-feature">${esc(FLAVOR)}</p>
    <h3>Beasts</h3>${capacity('Beast places', rows.length, cap)}
    ${kv('Owned', rows.length)}${kv('Fit · Unavailable · In training', `${rows.filter(x => x.fit).length} · ${rows.filter(x => !x.available).length} · 0`)}
    <p class="hq-muted">Training completes as soon as it is confirmed, so no Beast is ever away training.</p>
    <div>${stamp('View Beasts', 'nav', 'data-tw-tab="beasts"')}${full ? stamp('View Facilities', 'nav', 'data-tw-hq="facilities"') : stamp('Find Beasts', 'go', 'data-tw-goto="markets|beasts"')}</div>`;
  const notices = [];
  for (const x of rows) {
    if (x.injured) notices.push([`${x.name}: ${x.a.injury} injury.`, 'Review', `data-tw-goto="roster|beasts|beasts:${esc(x.id)}"`, 'cond']);
    else if ((x.a.fatigue ?? 0) > 0) notices.push([`${x.name} is tired (Endurance ${meterText(x.a.fatigue)}).`, 'Review', `data-tw-goto="roster|beasts|beasts:${esc(x.id)}"`, 'nav']);
  }
  if (t.exists && !t.complete) notices.push([`${t.name} is incomplete.`, 'Review', 'data-tw-goto="roster|turnouts||assembly"', 'urgent']);
  else if (t.exists && !t.ready.eligible) notices.push([`${t.name} cannot race: ${plainReasons(t.ready.reasons)}`, 'Review', 'data-tw-goto="roster|turnouts||roster"', 'urgent']);
  if (full) notices.push(['Every Beast place is taken.', 'View Facilities', 'data-tw-hq="facilities"', 'nav']);
  const turnoutRow = t.exists ? `<div class="hq-row">${turnoutImg()}<span><b>${esc(t.name)}</b><br>${readinessTag(t)}${t.ready.eligible ? '' : `<br><small>${esc(plainReasons(t.ready.reasons) || 'Incomplete.')}</small>`}</span>${stamp('Review', 'nav', 'data-tw-goto="roster|turnouts||roster"')}</div>`
    : empty('No Turnout assembled.') + stamp('Assemble Turnout', 'go', 'data-tw-goto="roster|turnouts||assembly"');
  const right = `<h2 class="hq-title">Turnouts</h2><div class="hq-scroll">${kv('Assembled', t.exists ? 1 : 0)}${turnoutRow}${t.exists ? stamp('View Turnouts', 'nav', 'data-tw-tab="turnouts" data-tw-mark="roster"') : ''}
    <h3>Barn Notices</h3>${notices.length ? notices.map(([txt, l, a, k]) => `<div class="hq-row"><span>${esc(txt)}</span>${stamp(l, k, a)}</div>`).join('') : '<p class="hq-muted">No concerns in the Barn.</p>'}</div>`;
  return {left, right};
}

// ------------------------------------------------------------------------------------ Beasts (GF-002.02.02)
const ATTR_SORT = ['speed', 'power', 'agility', 'endurance', 'discipline', 'toughness'];
function beasts(c) {
  const {s, v, ui} = c, all = rowsOf(c, 'beasts'), f = c.filter(), cap = v.capacity?.beasts;
  const st = f.status ?? 'all';
  let rows = all.filter(x => st === 'all' || (st === 'fit' ? x.fit : st === 'unavailable' ? !x.available : st === 'assigned' ? x.assigned : !x.assigned));
  const sort = f.sort ?? 'name';
  rows = sort === 'name' ? sortBy(rows, 'name') : sort === 'species' ? sortBy(rows, 'sub') : sortBy(rows.map(x => ({...x, k: -(x.attrs[sort] ?? 0)})), 'k');
  const selId = ui.sel.beasts && rows.some(x => x.id === ui.sel.beasts) ? ui.sel.beasts : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const fl = filters([['status', 'Show', [['all', 'All'], ['fit', 'Fit'], ['unavailable', 'Unavailable'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned']], st],
    ['sort', 'Sort', [['name', 'Name'], ['species', 'Species'], ...ATTR_SORT.map(k => [k, k[0].toUpperCase() + k.slice(1)])], sort]], st !== 'all' || sort !== 'name');
  const lines = rows.map(x => item('beasts', x.id, x.id === selId, {thumb: picture(s, x.id, 'beast', 'hq-thumb', x.name), name: x.name, sub: x.sub, note: `<span class="${x.fit ? '' : 'hq-cond'}">${esc(statusLine(x))}</span>`}));
  const left = `<h2 class="hq-title">Beasts</h2>${capacity('Beast places', all.length, cap)}${fl}${list(lines, all.length ? 'No matching Beasts.' : 'Your Barn has no Beasts.')}
    <div>${stamp('Find Beasts', 'go', 'data-tw-goto="markets|beasts"')}${stamp('Compare', all.length >= 2 ? 'nav' : 'off', 'data-tw-ov="compare"', all.length < 2)}</div>`;
  const right = sel ? beastProfile(c, sel) : `<h2 class="hq-title">Beasts</h2>${empty('No Beast selected.')}${all.length ? '' : stamp('Find Beasts', 'go', 'data-tw-goto="markets|beasts"')}`;
  let ov = '';
  if (c.ui.overlay?.kind === 'compare' && all.length >= 2) ov = compare(c, all, sel ?? all[0], 'beast');
  return {left, right, overlay: ov};
}

export function renameRow(id, name) {
  return `<details class="st-rename"><summary>Rename</summary><input data-tw-rename-input="${esc(id)}" maxlength="40" value="${esc(name)}" aria-label="New name">${stamp('Save Name', 'go', `data-tw-rename="${esc(id)}"`)}</details>`;
}
function beastProfile(c, x) {
  const {s} = c, compat = (() => { try { return compatibilityText(s, x.id, c.pres); } catch { return ''; } })();
  const needsCare = x.injured || (x.a.fatigue ?? 0) > 0;
  return `<h2 class="hq-title">${esc(x.name)}</h2><div class="tw-prof">${picture(s, x.id, 'beast', 'tw-art', x.name)}<div>
    <p><b>${esc(x.sub)}</b>${x.ident.nationalOrigin ? ` · <span class="hq-muted">${esc(x.ident.nationalOrigin)}</span>` : ''}</p>
    ${x.ident.origin ? kv('Origin', esc(x.ident.origin)) : ''}${kv('Turnout', x.assigned ? esc(turnout(c).name) : 'Unassigned')}${kv('Training', 'Not training')}${x.ident.coat ? kv('Coat', esc(x.ident.coat)) : ''}</div></div>
    <div class="hq-scroll"><h3>Attributes</h3><div class="tw-stats">${stats(x.attrs)}</div>${conditionBlock(x)}${compat ? `<p class="hq-muted">${esc(compat)}</p>` : ''}
    <div>${stamp('View Training', 'nav', `data-tw-goto="yard|beasts|beasts:${esc(x.id)}"`)}${needsCare ? stamp('Find Treatment', 'cond', `data-tw-goto="services|treatment|treatment-beasts:${esc(x.id)}|beasts"`) : ''}${x.assigned ? stamp('View Turnout', 'nav', 'data-tw-goto="roster|turnouts||roster"') : ''}
    ${stamp('Sell', x.assigned ? 'off' : 'urgent', `data-tw-goto="markets|beasts|beasts-sell:${esc(x.id)}|sell"`, x.assigned)}</div>${x.assigned ? '<p class="hq-muted">Take a Beast out of the Turnout before selling it.</p>' : ''}
    ${renameRow(x.id, x.a.name ?? x.name)}</div>`;
}

// Informational comparison: two distinct roster selectors, the selected entry on the left, higher values green.
export function compare(c, all, sel, pic) {
  const o = c.ui.overlay, a = all.find(x => x.id === o.a) ?? sel, b = all.find(x => x.id === o.b && x.id !== a.id) ?? all.find(x => x.id !== a.id);
  const keys = [...new Set([...Object.keys(a.attrs), ...Object.keys(b?.attrs ?? {})])];
  const pick = (key, cur, other) => `<label class="hq-select"><span>${key === 'a' ? 'Left' : 'Right'}</span><select data-tw-ovset="${key}">${all.filter(x => x.id !== other?.id).map(x => `<option value="${esc(x.id)}" ${x.id === cur?.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`;
  const cell = (p, q, k) => { const m = p.attrs[k], n = q?.attrs[k]; return `<b class="${Number.isFinite(m) && Number.isFinite(n) && m > n ? 'hq-pos' : ''}">${Number.isFinite(m) ? Math.round(m) : '—'}</b>`; };
  const col = (p, q) => `<div>${picture(c.s, p.id, pic, 'tw-art', p.name)}<h3>${esc(p.name)}</h3><p class="hq-muted">${esc(p.sub)}</p>${keys.map(k => kv(k.replace(/([A-Z])/g, ' $1').replace(/^./, m => m.toUpperCase()), cell(p, q, k))).join('')}
    ${kv('Condition', p.a.condition != null ? String(Math.round(p.a.condition)) : '—')}${kv('State', esc(fitness(p)))}${kv('Availability', p.available ? 'Available' : 'Unavailable')}${kv('Assignment', p.assigned ? 'In the Turnout' : 'Unassigned')}</div>`;
  return overlay('Compare', `<div class="tw-filters">${pick('a', a, b)}${pick('b', b, a)}</div><div class="hq-ov-cols tw-cmp">${col(a, b)}${b ? col(b, a) : empty('Nothing else to compare with.')}</div><p class="hq-muted">Green marks the higher value. Comparing changes nothing.</p>`);
}

// ------------------------------------------------------------------------------------ Turnouts: Roster (.03.01)
const SLOT_ROLE = [['driver', 'Driver'], ['chariot', 'Chariot'], ['beast0', 'Beast 1'], ['beast1', 'Beast 2']];
const slotId = (team, k) => k === 'driver' ? team.driverId : k === 'chariot' ? team.chariotId : team.beastIds[k === 'beast0' ? 0 : 1];
const slotKind = k => k === 'driver' ? 'personnel' : k === 'chariot' ? 'chariots' : 'beasts';
const PICK = {personnel: 'driver', beasts: 'beast', chariots: 'chariot'};
const profileLink = (k, id) => k === 'driver' ? `facilities|drivers|drivers:${id}` : k === 'chariot' ? `workshop|chariots|chariots:${id}` : `roster|beasts|beasts:${id}`;

function quad(c, team, {active = null, assembly = false} = {}) {
  const r = c.v.registries ?? {};
  return `<div class="st-quad">${SLOT_ROLE.map(([k, label]) => {
    const id = slotId(team, k), kind = slotKind(k), a = id && r[kind]?.[id], name = a ? recruitIdentity(a, c.pres, c.s).name : null;
    const img = a ? picture(c.s, id, PICK[kind], 'st-quad-art', name) : `<span class="st-quad-art st-empty" aria-hidden="true">${k === 'driver' ? '&#9673;' : k === 'chariot' ? '&#9784;' : '&#9822;'}</span>`;
    const attrs = assembly ? `data-tw-do="slot:${k}"` : a ? `data-tw-goto="${esc(profileLink(k, id))}"` : 'data-tw-goto="roster|turnouts||assembly"';
    return `<button type="button" class="st-slot ${active === k ? 'hq-sel' : ''}" ${attrs} aria-pressed="${active === k}">${img}<span><small>${esc(label)}</small><br><b>${esc(name ?? 'Empty')}</b></span></button>`;
  }).join('')}</div>`;
}

function roster(c) {
  const {s, v} = c, t = turnout(c);
  const left = `<h2 class="hq-title">Turnouts · Roster</h2>${kv('Assembled Turnouts', t.exists ? 1 : 0)}
    ${t.exists ? `<div class="hq-scroll hq-list tw-list"><button type="button" class="hq-item tw-item hq-sel" aria-pressed="true"><span class="tw-li">${turnoutImg()}<span><b>${esc(t.name)}</b><br><small class="tw-sub">${esc(t.team.driverId ? c.name(c.v.registries.personnel[t.team.driverId]) : 'No Driver')} · ${t.team.beastIds.filter(Boolean).map(id => c.name(c.v.registries.beasts[id])).join(' & ') || 'No Beasts'}</small></span></span><small>${readinessTag(t)}</small></button></div>` : empty('No Turnout assembled. Put a Driver, a Chariot and two Beasts together in Assembly.')}
    <p class="hq-muted">Your Stable races one Turnout at a time.</p><div>${stamp(t.exists ? 'Edit Turnout' : 'Assemble Turnout', 'go', 'data-tw-do="edit"')}</div>`;
  if (!t.exists) return {left, right: `<h2 class="hq-title">Turnout</h2>${empty('Nothing assembled yet.')}`, marks: TURNOUT_MARKS, mark: 'roster'};
  const gl = gearLines(c, t.team.chariotId);
  const right = `<h2 class="hq-title">${esc(t.name)}</h2><p>${readinessTag(t)}</p><div class="hq-scroll">${quad(c, t.team)}
    <h3>Equipment</h3>${kv('Weapon', esc(gl.weapon))}${kv('Race supply', esc(gl.item))}${gl.itemPurpose ? kv('Purpose', esc(gl.itemPurpose)) : ''}${kv('Chariot fittings', esc(gl.fittings.join(', ') || 'None'))}
    <h3>Performance</h3>${perfBars(t.ready.derived)}
    ${t.ready.eligible ? '<p class="hq-ok">Ready to race. Entry to a Series still depends on its own rules.</p>' : `<h3>Why it cannot race</h3><p class="hq-reason">${esc(plainReasons(t.ready.reasons) || 'The Turnout is incomplete.')}</p>`}
    ${t.committed ? '<p class="hq-muted">Committed to the current Series: changes wait until it is over.</p>' : ''}
    <div>${stamp('Edit Turnout', v.blocked ? 'off' : 'go', 'data-tw-do="edit"', v.blocked)}${stamp('Practice at the Training Grounds', 'nav', 'data-tw-go="training"')}</div></div>`;
  return {left, right, marks: TURNOUT_MARKS, mark: 'roster'};
}

// ------------------------------------------------------------------------------------ Turnouts: Assembly (.03.02)
export function currentDraft(c) {
  const t = turnout(c), g = gearOf(c.s), ch = c.v.registries?.chariots?.[t.team.chariotId];
  return {driverId: t.team.driverId, beastIds: [...t.team.beastIds], chariotId: t.team.chariotId, fittings: [...(ch?.references?.equipment ?? [])], weapon: g.equipped.weapon, item: g.equipped.item};
}
export const draftOf = c => c.ui.draft ??= currentDraft(c);
const same = (a, b) => JSON.stringify({...a, fittings: [...a.fittings].sort()}) === JSON.stringify({...b, fittings: [...b.fittings].sort()});
export const dirty = c => !!c.ui.draft && !same(c.ui.draft, currentDraft(c));

// Candidates for the active slot: compatible first, every owned asset inspectable with the reason it cannot go in.
function candidates(c, d, slot) {
  const {s} = c, r = c.v.registries ?? {};
  if (slot === 'weapon') { const g = gearOf(s); return ['mace', ...g.weapons].map(id => ({id, name: GEAR[id].name, sub: 'Weapon', text: GEAR[id].text, on: d.weapon === id, reason: '', thumb: `<img class="hq-thumb" src="${art(WEAPON_ART[id])}" alt="">`})); }
  if (slot === 'item') { const g = gearOf(s); return Object.entries(GEAR).filter(([, x]) => x.kind === 'consumable').map(([id, x]) => ({id, name: x.name, sub: `${g.items[id] ?? 0} in store`, text: x.text, on: d.item === id, reason: (g.items[id] ?? 0) > 0 ? '' : 'None in store: buy more in the Marketplace.', thumb: supplyImg(id, 'hq-thumb')})); }
  if (slot === 'fit') return Object.values(r.equipment ?? {}).map(e => { const on = e.references?.installedOn?.[0], elsewhere = on && on !== d.chariotId ? r.chariots?.[on] : null; return {id: e.id, name: e.name, sub: elsewhere ? 'Fitted to ' + c.name(elsewhere) : 'Chariot fitting', text: `Mass ${e.mass} · Combat ${e.combat}`, on: d.fittings.includes(e.id), reason: d.chariotId ? '' : 'Choose a Chariot first.', thumb: '<span class="hq-thumb tw-glyph" aria-hidden="true">&#9881;</span>'}; });
  const kind = slotKind(slot), cur = slotId(d, slot);
  return rowsOf(c, kind).map(x => {
    let reason = x.available || x.assigned ? '' : plainReasons(x.reasons) || 'Unavailable.';
    if (kind === 'beasts') { const other = d.beastIds[slot === 'beast0' ? 1 : 0]; if (other === x.id) reason = `Already in Beast ${slot === 'beast0' ? 2 : 1}.`; }
    return {id: x.id, name: x.name, sub: [x.sub, fitness(x)].join(' · '), on: cur === x.id, reason, row: x, thumb: picture(s, x.id, PICK[kind], 'hq-thumb', x.name), link: profileLink(slot, x.id)};
  });
}

function assembly(c) {
  const {s, v, ui} = c, d = draftOf(c), slot = ui.slot ?? 'driver', changed = dirty(c), r = v.registries ?? {};
  let proposed = {eligible: false, reasons: []}; try { proposed = teamReadiness(s, {driverId: d.driverId, beastIds: d.beastIds, chariotId: d.chariotId}); } catch (e) { proposed = {eligible: false, reasons: [e.message]}; }
  const missing = [!d.driverId && 'a Driver', !d.chariotId && 'a Chariot', d.beastIds.filter(Boolean).length < 2 && 'two Beasts'].filter(Boolean);
  const equipTile = (k, label, value, img, tip = '') => `<button type="button" class="st-slot ${slot === k ? 'hq-sel' : ''}" data-tw-do="slot:${k}" aria-pressed="${slot === k}" ${tip ? `title="${esc(tip)}"` : ''}>${img}<span><small>${esc(label)}</small><br><b>${esc(value)}</b></span></button>`;
  const fitNames = hasFit(s) ? (d.chariotId ? itemsOn(s, d.chariotId).map(id => fittingView(s, id).name) : []) : d.fittings.map(id => r.equipment?.[id]?.name).filter(Boolean);
  const supply = GEAR[d.item];
  const left = `<h2 class="hq-title">Assembly · ${esc(turnout(c).name)}</h2>${changed ? '<p class="hq-cond">Unsaved changes.</p>' : '<p class="hq-muted">Choose a position, then assign from the right-hand page.</p>'}
    ${quad(c, d, {active: slot, assembly: true})}
    <div class="st-quad">${equipTile('weapon', 'Weapon', GEAR[d.weapon]?.name ?? 'Flail-mace', `<img class="st-quad-art" src="${art(WEAPON_ART[d.weapon ?? 'mace'])}" alt="">`)}${equipTile('item', 'Race supply', supply?.name ?? 'None', supply ? supplyImg(d.item, 'st-quad-art') : `<span class="st-quad-art st-empty tw-glyph" aria-hidden="true">&#8709;</span>`)}${equipTile('fit', 'Chariot fittings', fitNames.length ? (fitNames.length === 1 ? fitNames[0] : `${fitNames.length} fitted`) : 'None', '<span class="st-quad-art st-empty tw-glyph" aria-hidden="true">&#9881;</span>', fitNames.join(', '))}</div>
    ${supply ? kv('Supply purpose', esc(supply.answers ?? supply.text)) : ''}
    ${missing.length ? `<p class="hq-reason">Still needs ${esc(missing.join(', '))}.</p>` : proposed.eligible ? '<p class="hq-ok">This Turnout could race.</p>' : `<p class="hq-reason">${esc(plainReasons(proposed.reasons))}</p>`}
    ${v.blocked ? `<p class="hq-reason">${esc(v.active ? 'Committed to the current Series: changes wait until it is over.' : v.restriction)}</p>` : ''}
    <div>${stamp('Review Performance', 'nav', 'data-tw-ov="perf"')}${stamp('Save Turnout', changed && !v.blocked ? 'go' : 'off', 'data-tw-act="assemble:x"', !changed || !!v.blocked)}${stamp('Cancel', changed ? 'urgent' : 'off', 'data-tw-do="discard"', !changed)}</div>`;
  // Right page: candidates for the active position.
  const f = c.filter(), all = candidates(c, d, slot), showAll = f.show === 'all';
  const rows = all.filter(x => showAll || !x.reason || x.on);
  const title = {driver: 'Drivers', chariot: 'Chariots', beast0: 'Beasts for Beast 1', beast1: 'Beasts for Beast 2', weapon: 'Weapons', item: 'Race supplies', fit: 'Chariot fittings'}[slot];
  const lines = rows.map(x => `<div class="hq-row ${x.on ? 'hq-sel' : ''}">${x.thumb}<span><b>${esc(x.name)}</b><br><small>${esc(x.sub)}</small>${x.text ? `<br><small class="hq-muted">${esc(x.text)}</small>` : ''}${x.reason ? `<br><small class="hq-reason">${esc(x.reason)}</small>` : ''}</span><span>${x.on
    ? (slot === 'fit' || slot === 'item' || !['weapon'].includes(slot) ? stamp('Remove', 'cond', `data-tw-do="remove:${esc(x.id)}"`) : stamp('Carried', 'done'))
    : stamp('Assign', x.reason ? 'off' : 'go', `data-tw-do="assign:${esc(x.id)}"`, !!x.reason)}${x.link ? stamp('View Profile', 'nav', `data-tw-goto="${esc(x.link)}"`) : ''}</span></div>`);
  const none = {driver: 'No Drivers employed.', chariot: 'No Chariots owned.', beast0: 'No Beasts owned.', beast1: 'No Beasts owned.', weapon: '', item: '', fit: 'No chariot fittings owned.'}[slot];
  const acquire = {driver: stamp('Find Drivers', 'go', 'data-tw-goto="recruitment|drivers"'), chariot: stamp('Find Chariots', 'go', 'data-tw-goto="markets|chariots"'), beast0: stamp('Find Beasts', 'go', 'data-tw-goto="markets|beasts"'), beast1: stamp('Find Beasts', 'go', 'data-tw-goto="markets|beasts"'), weapon: stamp('Find Weapons', 'go', 'data-tw-goto="markets|weapons"'), item: stamp('Find Gear', 'go', 'data-tw-goto="markets|gear"'), fit: stamp('Find Gear', 'go', 'data-tw-goto="markets|gear"')}[slot];
  const right = `<h2 class="hq-title">${esc(title)}</h2>${filters([['show', 'Show', [['compatible', 'Compatible'], ['all', 'All Assets']], showAll ? 'all' : 'compatible']])}
    <div class="hq-scroll">${lines.join('') || empty(all.length ? 'Nothing compatible: choose All Assets to see why.' : none)}${!all.length || !rows.length ? acquire : ''}
    ${slot === 'weapon' ? '<p class="hq-muted">One weapon is carried. The flail-mace is always on the rack.</p>' : slot === 'item' ? '<p class="hq-muted">One race supply is carried into each Series race and used up by it.</p>' : slot === 'fit' ? '<p class="hq-muted">Fittings go on the Turnout’s Chariot.</p>' : ''}</div>`;
  let ov = '';
  if (ui.overlay?.kind === 'perf') ov = perfOverlay(c, d, proposed);
  if (slot === 'fit' && hasFit(s)) return {left, right: fitStorePage(c, d.chariotId) + '<p class="hq-muted">Fittings are changed at once and cost nothing. The Workshop’s Fittings tab shows every slot of the chariot.</p>', overlay: ov, marks: TURNOUT_MARKS, mark: 'assembly'};
  return {left, right, overlay: ov, marks: TURNOUT_MARKS, mark: 'assembly'};
}

function perfOverlay(c, d, proposed) {
  const t = turnout(c), cur = t.exists && t.ready.eligible ? t.ready.derived : null, next = proposed.eligible ? proposed.derived : null;
  const row = (label, a, b, n = 0) => { const delta = Number.isFinite(a) && Number.isFinite(b) ? b - a : null, cls = delta == null || Math.abs(delta) < 10 ** -n / 2 ? '' : delta > 0 ? 'hq-pos' : 'hq-neg';
    return `<div class="hq-kv"><span>${esc(label)}</span><b>${Number.isFinite(a) ? a.toFixed(n) : '—'} → <span class="${cls}">${Number.isFinite(b) ? b.toFixed(n) : '—'}</span>${delta != null && cls ? ` <small class="${cls}">(${delta > 0 ? '+' : ''}${delta.toFixed(n)})</small>` : ''}</b></div>`; };
  const body = `${!next ? `<p class="hq-reason">The proposed Turnout cannot race yet: ${esc(plainReasons(proposed.reasons) || 'it is incomplete')}.</p>` : ''}
    <h3>${cur ? 'Current → Proposed' : 'Proposed'}</h3>${PERF.map(([k, l]) => row(l, cur?.[k], next?.[k])).join('')}${PERF_RAW.map(([k, l, n]) => row(l, cur?.[k], next?.[k], n)).join('')}
    <p class="hq-muted">Values from the race model with fresh conditions; chariot fitting changes take effect once saved. Reviewing changes nothing.</p>`;
  return overlay('Review Performance', body);
}

// Presentation-only Assembly actions (no career change until Save Turnout).
export function barnDo(c, name, arg) {
  const ui = c.ui;
  if (name === 'edit') { ui.tab = 'turnouts'; ui.mark = 'assembly'; draftOf(c); return; }
  if (name === 'discard') { ui.draft = null; ui.overlay = null; return; }
  const d = draftOf(c);
  if (name === 'slot') { ui.slot = arg; c.filter().show = 'compatible'; return; }
  const slot = ui.slot ?? 'driver';
  if (name === 'assign') {
    if (slot === 'driver') d.driverId = arg; else if (slot === 'chariot') { d.chariotId = arg; d.fittings = [...(c.v.registries?.chariots?.[arg]?.references?.equipment ?? [])]; }
    else if (slot === 'beast0' || slot === 'beast1') d.beastIds[slot === 'beast0' ? 0 : 1] = arg;
    else if (slot === 'weapon') d.weapon = arg; else if (slot === 'item') d.item = arg;
    else if (slot === 'fit' && !d.fittings.includes(arg)) d.fittings.push(arg);
  }
  if (name === 'remove') {
    if (slot === 'driver') d.driverId = null; else if (slot === 'chariot') { d.chariotId = null; d.fittings = []; }
    else if (slot === 'beast0' || slot === 'beast1') d.beastIds[slot === 'beast0' ? 0 : 1] = null;
    else if (slot === 'item') d.item = null; else if (slot === 'fit') d.fittings = d.fittings.filter(x => x !== arg);
  }
}

// Save Turnout: a parchment summary of what will change, then the existing commands in order.
export function barnConfirm(c, kind, arg) {
  if (kind === 'fitsell') return fitSellSpec(c, arg);
  if (kind !== 'assemble') return null;
  const d = draftOf(c), cur = currentDraft(c), r = c.v.registries ?? {}, nm = (k, id) => id ? c.name(r[k]?.[id]) : 'Empty', lines = [];
  if (d.driverId !== cur.driverId) lines.push(`Driver: ${nm('personnel', cur.driverId)} → ${nm('personnel', d.driverId)}`);
  if (d.chariotId !== cur.chariotId) lines.push(`Chariot: ${nm('chariots', cur.chariotId)} → ${nm('chariots', d.chariotId)}`);
  for (const i of [0, 1]) if (d.beastIds[i] !== cur.beastIds[i]) lines.push(`Beast ${i + 1}: ${nm('beasts', cur.beastIds[i])} → ${nm('beasts', d.beastIds[i])}`);
  if (d.weapon !== cur.weapon) lines.push(`Weapon: ${GEAR[cur.weapon]?.name} → ${GEAR[d.weapon]?.name}`);
  if (d.item !== cur.item) lines.push(`Race supply: ${cur.item ? GEAR[cur.item].name : 'None'} → ${d.item ? GEAR[d.item].name : 'None'}`);
  const curFit = d.chariotId ? r.chariots?.[d.chariotId]?.references?.equipment ?? [] : [];
  for (const id of d.fittings.filter(x => !curFit.includes(x))) lines.push(`Fit ${r.equipment?.[id]?.name}`);
  for (const id of curFit.filter(x => !d.fittings.includes(x))) lines.push(`Remove ${r.equipment?.[id]?.name}`);
  let ready = {eligible: false, reasons: []}; try { ready = teamReadiness(c.s, d); } catch (e) { ready = {eligible: false, reasons: [e.message]}; }
  return {title: 'Save Turnout', art: turnoutImg('tw-art'), name: turnout(c).name, sub: ready.eligible ? 'Ready to race once saved' : 'Will not be able to race yet', delta: 0, lines: lines.length ? lines : ['No changes.'],
    warn: ready.eligible ? '' : plainReasons(ready.reasons), label: 'Save Turnout', reason: c.v.blocked ? 'Committed to the current Series.' : '', act: {t: 'assemble', draft: structuredClone(d)}, receipt: {title: 'Turnout Saved', text: `${turnout(c).name} has been updated.`, link: ['View Roster', 'data-tw-goto="roster|turnouts||roster"']}};
}
