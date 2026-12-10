// Headquarters > Facilities > Staff Roster (Stage 3c). Who works for the Stable, where they are posted, their
// Work Capacity (WC), projects and directed work. Presentation only: every action goes through
// m6.staffAssign, m6.staffAct and m6.staffCancel; previews come from previewAction.
import {FACILITIES, FACILITY_IDS, levelOf, facilitiesOf, assignedTo, assignmentSlots, POSTS, isSuspended} from '../../career/m6/facilities.js';
import {staffOf, staffView, staffIds, previewAction, builderImprovements, staffEffects, trainingRoom} from '../../career/m6/staff.js';
import {CAPABILITIES, capabilityText} from '../../career/m6/staff-catalog.js';
import {CHANNELS, FITTINGS, FITTING_IDS, ENHANCEMENTS, ENHANCEMENT_IDS} from '../../career/m6/fittings-catalog.js';
import {fittingIds, fittingView} from '../../career/m6/fittings.js';
import {esc, stamp} from './text.js';

const kv = (k, v) => `<div class="hq-kv"><span>${esc(k)}</span><b>${v}</b></div>`;
const reg = s => s.management.registries;
const LABEL = {speed: 'Speed', power: 'Power', agility: 'Agility', endurance: 'Endurance', discipline: 'Discipline', toughness: 'Toughness', driving: 'Driving', beastHandling: 'Beast Handling', tactics: 'Tactics', nerve: 'Nerve', composure: 'Composure', reflexes: 'Reflexes', strength: 'Strength'};
const attrName = k => LABEL[k] ?? k.replace(/([A-Z])/g, ' $1').replace(/^./, m => m.toUpperCase());
const RACE_NAME = {top: 'Top speed', accel: 'Acceleration', grip: 'Handling', drain: 'Endurance use', strain: 'Nerve use', wear: 'Wear', taken: 'Damage taken', dealt: 'Damage dealt', strategy: 'Strategy'};

export const hasStaff = s => !!staffOf(s);

// ---- list (left page) ----------------------------------------------------------------------------------
export function staffListItems(s, selId) {
  return staffIds(s).map(id => {
    const v = staffView(s, id);
    const status = v.project ? `Project · ${v.project.cyclesLeft} Cycle${v.project.cyclesLeft === 1 ? '' : 's'}` : v.workplace ? (v.post ? `Posted: ${FACILITIES[v.post].name}` : 'No post') : 'Field staff';
    return `<button type="button" class="hq-item ${id === selId ? 'hq-sel' : ''}" data-hq-sel="staffer:${esc(id)}"><span><b>${esc(v.name)}</b><br><small>${esc(v.profession)} · ${esc(v.quality)} · ${esc(status)}</small></span><small>WC ${v.wcLeft}/${v.wcMax}</small></button>`;
  }).join('');
}
export function staffSummary(s) {
  const n = staffIds(s).length;
  return `${kv('Specialists on staff', n)}${n ? '' : '<p class="hq-muted">Recruit Specialists in the Town’s Recruitment Hall. Each one’s abilities are shown before you sign.</p>'}`;
}

// ---- directed-work form -----------------------------------------------------------------------------------
const nameOf = (s, kind, id) => (kind === 'driver' ? reg(s).personnel : kind === 'beast' ? reg(s).beasts : reg(s).chariots)[id]?.name ?? id;
function assetList(s, kind) {
  const src = kind === 'driver' ? reg(s).personnel : kind === 'beast' ? reg(s).beasts : reg(s).chariots;
  return Object.values(src).filter(a => a.available !== false && a.status !== 'Destroyed').map(a => [a.id, a.name]);
}
const turnoutList = s => Object.values(reg(s).assignments ?? {}).filter(a => a.kind === 'prospectiveRU').map(a => [a.id, `${reg(s).personnel[a.driverId]?.name ?? 'Turnout'} · ${reg(s).chariots[a.chariotId]?.name ?? ''}`.replace(/ · $/, '')]);

// What the form needs for one active capability: a target list, an option list, both optional.
export function formSpec(s, sid, cap) {
  const sp = cap.spec, st = staffOf(s), others = Object.keys(st.people).filter(i => i !== sid);
  const nm = id => reg(s).specialists[id]?.name ?? id;
  let target = null, option = null;
  if (['care', 'heal', 'train', 'balanced'].includes(cap.hook)) target = {label: sp.kind === 'driver' ? 'Driver' : sp.kind === 'beast' ? 'Beast' : 'Chariot', list: assetList(s, sp.kind)};
  if (cap.hook === 'team') target = {label: 'Turnout', list: turnoutList(s)};
  if (cap.hook === 'prep' && !(sp.params.length === 1 && sp.params[0] === 'reputation')) target = {label: 'Turnout', list: turnoutList(s)};
  if (cap.hook === 'give') target = {label: 'Colleague', list: others.map(i => [i, nm(i)])};
  if (cap.hook === 'speedup') target = {label: 'Project of', list: others.filter(i => st.people[i].project).map(i => [i, nm(i)])};
  if (cap.hook === 'project') {
    if (sp.out === 'heal' || sp.out === 'train') target = {label: sp.kind === 'driver' ? 'Driver' : 'Beast', list: assetList(s, sp.kind)};
    if (sp.out === 'train') option = {label: 'Rating', list: sp.attrs.map(k => [k, attrName(k)])};
    if (sp.out === 'improvement') option = {label: 'Build', list: builderImprovements(cap.id).map(i => [i.id, i.name])};
  }
  if (cap.hook === 'train') option = {label: 'Rating', list: sp.attrs.map(k => [k, attrName(k)])};
  if (cap.hook === 'upkeepCut' && sp.facility !== 'all') option = {label: 'Facility', list: FACILITY_IDS.filter(f => levelOf(facilitiesOf(s)?.levels, f)).map(f => [f, FACILITIES[f].name])};
  const kind = cap.hook === 'project' ? sp.out : cap.hook;
  if (['fabricate', 'fitting', 'enhance', 'unenchant', 'transfer', 'reforge'].includes(kind)) {
    const items = fittingIds(s).map(id => fittingView(s, id)), label = v => `${v.name}${v.enhancement ? ` (${v.enhancement.name})` : ''}${v.chariot ? ` · on ${v.chariot.name}` : ''}`;
    const enchanted = items.filter(v => v.enhancement?.kind === 'enchantment');
    if (kind === 'fabricate' || kind === 'fitting') option = {label: 'Fitting', list: FITTING_IDS.filter(id => FITTINGS[id].producer === cap.id && FITTINGS[id].live).map(id => [id, FITTINGS[id].name])};
    if (kind === 'enhance') { target = {label: 'Fitting', list: items.filter(v => !v.enhancement).map(v => [v.id, label(v)])}; option = {label: 'Enhancement', list: ENHANCEMENT_IDS.filter(id => ENHANCEMENTS[id].capability === cap.id).map(id => [id, ENHANCEMENTS[id].name])}; }
    if (kind === 'unenchant') target = {label: 'Enchanted fitting', list: enchanted.map(v => [v.id, label(v)])};
    if (kind === 'transfer') { target = {label: 'Move from', list: enchanted.map(v => [v.id, label(v)])}; option = {label: 'Move to', list: items.filter(v => !v.enhancement).map(v => [v.id, label(v)])}; }
    if (kind === 'reforge') { target = {label: 'Enchanted fitting', list: enchanted.map(v => [v.id, label(v)])}; option = {label: 'New enchantment', list: ENHANCEMENT_IDS.filter(id => ENHANCEMENTS[id].kind === 'enchantment').map(id => [id, ENHANCEMENTS[id].name])}; }
  }
  return {target, option};
}
const sel = (key, d, cur) => `<label class="hq-select"><span>${esc(d.label)}</span><select data-hq-pick="${esc(key)}">${d.list.map(([v, n]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
const pick = (ui, key, d) => { if (!d) return null; const cur = ui.sel[key]; const v = d.list.some(([x]) => x === cur) ? cur : d.list[0]?.[0] ?? null; return v; };

// The payload the form currently describes (also used by the bind step).
export function formPayload(s, ui, sid, capId) {
  const cap = CAPABILITIES[capId], f = formSpec(s, sid, {...cap, id: capId}), k = `sf:${sid}:${capId}:`;
  return {specialistId: sid, capabilityId: capId, targetId: pick(ui, k + 't', f.target), option: pick(ui, k + 'o', f.option), f};
}
function previewText(q) {
  if (q.block) return `<small class="hq-reason">${esc(q.block)}</small>`;
  const bits = [];
  if (q.gold) bits.push(`${q.gold} Gold`);
  if (q.wc) bits.push(`${q.wc} Work Capacity`);
  if (q.cycles) bits.push(`${q.cycles} Cycle${q.cycles === 1 ? '' : 's'} of work`);
  const res = q.amount ? `Restores ${q.amount} per rating` : q.total ? `+${q.total} rating point${q.total === 1 ? '' : 's'} (${q.plan.map(([k, n]) => `${attrName(k)} +${n}`).join(', ')})` : q.to ? `Injury eases to ${q.to}` : q.params ? `Prepares: ${Object.entries(q.params).map(([k, v]) => `${RACE_NAME[k] ?? k} +${v}%`).join(', ')}` : q.pct ? `${q.pct}% off` : '';
  return `<small class="hq-ok">${esc([res, bits.length ? 'Costs ' + bits.join(' and ') : ''].filter(Boolean).join(' · '))}</small>`;
}

function actionRow(s, ui, sid, c, between) {
  const cap = CAPABILITIES[c.id], p = formPayload(s, ui, sid, c.id), k = `sf:${sid}:${c.id}:`;
  let q = between ? previewAction(s, {specialistId: sid, capabilityId: c.id, targetId: p.targetId, option: p.option}) : {block: 'Work happens between Series'};
  let replace = false;
  if (q.block && /choose Replace/.test(q.block)) { replace = true; const r = previewAction(s, {specialistId: sid, capabilityId: c.id, targetId: p.targetId, option: 'replace'}); if (!r.block) q = r; }
  if (q.block && p.f.target && !p.f.target.list.length) q = {block: `No ${p.f.target.label.toLowerCase()} to choose`};
  const label = cap.hook === 'project' ? 'Begin Project' : replace ? 'Replace' : 'Do This';
  const ok = !q.block;
  const attrs = `data-hq-staff-act="${esc(sid)}:${esc(c.id)}" ${replace ? 'data-replace="1"' : ''}`;
  return `<div class="hq-row stf-act"><span><b>${esc(c.name)}</b><br><small>${esc(c.text)}</small>${p.f.target ? sel(k + 't', p.f.target, p.targetId) : ''}${p.f.option ? sel(k + 'o', p.f.option, p.option) : ''}<br>${previewText(q)}</span>${stamp(label, ok ? (cap.hook === 'project' ? 'cond' : 'go') : 'off', attrs, !ok)}</div>`;
}

// ---- detail (right page) ---------------------------------------------------------------------------------
export function staffDetail(s, ui, id, between) {
  const v = id && staffView(s, id);
  if (!v) return '<p class="hq-empty">Nobody selected.</p>';
  const place = v.workplace ? FACILITIES[v.workplace] : null;
  let h = `<p class="hq-feature">${esc(v.profession)} · ${esc(v.quality)} · ${esc(v.expertise)}</p>`;
  h += kv('Work Capacity this Cycle', `${v.wcLeft} of ${v.wcMax}`);
  h += kv('Post', v.workplace ? (v.post ? esc(FACILITIES[v.post].name) : `<span class="hq-cond">None</span>`) : 'Field staff (needs a staff room only)');
  if (place) {
    const level = levelOf(facilitiesOf(s)?.levels, v.workplace);
    h += `<p class="hq-muted">Works from the ${esc(place.name)}${level ? '' : ' (not built yet)'}${isSuspended(s, v.workplace) ? ' (suspended)' : ''}. Passive abilities need a post; directed work needs a post and the level shown.</p>`;
    if (v.post) h += between ? stamp('Take Off Post', 'nav', `data-hq-unpost="${esc(id)}"`) : '<p class="hq-reason">Posts change between Series.</p>';
    else {
      const free = assignmentSlots(s, v.workplace) - assignedTo(s, v.workplace).length, why = !between ? 'Posts change between Series.' : !level ? `Build the ${place.name} first.` : free <= 0 ? `Every post in the ${place.name} is filled.` : '';
      h += `${stamp(`Post to ${place.name}`, why ? 'off' : 'go', `data-hq-post="${esc(id)}:${v.workplace}"`, !!why)}${why ? `<p class="hq-reason">${esc(why)}</p>` : ''}`;
    }
  }
  if (v.project) {
    h += `<h3>Project</h3><p><b>${esc(v.project.name)}</b> · ${v.project.cyclesLeft} Cycle${v.project.cyclesLeft === 1 ? '' : 's'} left</p><p class="hq-muted">While on a project this person’s passive abilities are off. Cancelling refunds nothing.</p>${between ? stamp('Cancel Project', 'urgent', `data-hq-staff-cancel="${esc(id)}"`) : ''}`;
  }
  const passive = v.capabilities.filter(c => c.kind === 'passive'), active = v.capabilities.filter(c => c.kind === 'active');
  h += '<h3>Passive abilities</h3>' + (passive.length ? passive.map(c => `<div class="hq-row"><span><b>${esc(c.name)}</b><br><small>${esc(c.text)}</small>${c.block ? `<br><small class="hq-reason">Off: ${esc(c.block)}</small>` : '<br><small class="hq-ok">Working</small>'}</span></div>`).join('') : '<p class="hq-muted">None.</p>');
  h += '<h3>Directed work</h3>' + (active.length ? active.map(c => actionRow(s, ui, id, c, between)).join('') : '<p class="hq-muted">None.</p>');
  if (!between) h += '<p class="hq-reason">Read-only while a Series is under way: staff work between Series.</p>';
  return h;
}

// ---- roster page pair ----------------------------------------------------------------------------------------
export function staffRoster(s, ui, between, page) {
  const ids = staffIds(s), cur = ids.includes(ui.sel.staffer) ? ui.sel.staffer : ids[0] ?? null;
  ui.sel.staffer = cur;
  const left = page('Staff Roster', `${staffSummary(s)}<div class="hq-list">${staffListItems(s, cur)}</div>${recentLog(s)}${stamp('Back to Buildings', 'nav', 'data-hq-sel="facility:hq"')}`, 'hq-scroll');
  const right = page(cur ? staffView(s, cur).name : 'Staff', staffDetail(s, ui, cur, between), 'hq-scroll');
  return [left, right];
}
const recentLog = s => { const log = staffOf(s)?.log ?? []; return log.length ? `<h3>Recent work</h3>${log.slice(-5).reverse().map(l => `<p class="hq-muted">${esc(l)}</p>`).join('')}` : ''; };

// ---- facility detail: posts ---------------------------------------------------------------------------------------
export function postsBlock(s, facilityId, between) {
  if (!staffOf(s)) return '';
  const slots = assignmentSlots(s, facilityId), who = assignedTo(s, facilityId);
  if (!POSTS[facilityId]?.length) return '';
  const eligible = staffIds(s).filter(id => { const v = staffView(s, id); return v.workplace === facilityId && !v.post; });
  let h = '<h3>Staff posts</h3>';
  h += who.map(id => { const v = staffView(s, id); return `<div class="hq-row"><span><b>${esc(v.name)}</b><br><small>${esc(v.profession)} · WC ${v.wcLeft}/${v.wcMax}${v.project ? ' · on a project' : ''}</small></span>${between && !v.project ? stamp('Take Off Post', 'nav', `data-hq-unpost="${esc(id)}"`) : ''}</div>`; }).join('');
  if (!who.length) h += `<p class="hq-muted">${slots ? 'Nobody is posted here yet.' : 'This building has no staff posts yet.'}</p>`;
  const free = slots - who.length;
  if (eligible.length) h += eligible.map(id => { const v = staffView(s, id); const why = !between ? 'Between Series only' : free <= 0 ? 'No free post' : ''; return `<div class="hq-row"><span><b>${esc(v.name)}</b><br><small>${esc(v.profession)} · ${esc(v.quality)} · not posted</small></span>${stamp('Post Here', why ? 'off' : 'go', `data-hq-post="${esc(id)}:${facilityId}"`, !!why)}</div>`; }).join('');
  else if (slots && free > 0) h += `<p class="hq-muted">${esc(POSTS[facilityId].join(', '))} can be posted here. Recruit them in the Recruitment Hall.</p>`;
  return h;
}

// ---- Race Preparation lines ---------------------------------------------------------------------------------------
// The frozen staff effects of the entered Series (what the race will actually apply).
export function frozenStaffLines(x) {
  const f = x?.m6?.staff;
  if (!f) return [];
  // Stage 4: the snapshot also holds fittings (signed: a drawback shows as a minus; reductions are
  // shown as the change to the cost); absorb and repair are points.
  const out = Object.entries(f.race ?? {}).map(([k, v]) => { const c = CHANNELS[k]; if (c?.kind === 'pts') return [c.label, String(v)]; const sign = (c?.kind === 'cut' ? -v : v) >= 0 ? '+' : '-'; return [RACE_NAME[k] ?? c?.label ?? k, `${sign}${Math.round(Math.abs(v) * 1000) / 10}%`]; });
  if (f.award?.reputation) out.push(['Reputation awards', `+${f.award.reputation}%`]);
  if (f.award?.gold) out.push(['Gold awards', `+${f.award.gold}%`]);
  if (f.survive?.driver) out.push(['Driver wreck survival', `+${f.survive.driver}%`]);
  if (f.survive?.beast) out.push(['Beast wreck survival', `+${f.survive.beast}%`]);
  return out;
}
export { staffEffects, trainingRoom, capabilityText };
