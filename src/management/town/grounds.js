// Racing Grounds (Game Flow Bible v1.0 GF-004.05): Overview, Competitions, Current Series and Tracks. Registration
// uses the existing e5.register command with the Stable's assembled Turnout. Live racing, Endowment choices and
// settlement stay on the Race Day screen (the existing Series flow), which the bible keeps separate from the ledger.
import {seriesGate, seriesShown} from '../../career/renown/levels.js';
import {esc, stamp, art, kv, gold, empty, item, list, filters, sortBy, overlay} from './common.js';
import {NATION_NAME} from '../hq/text.js';
import {formatLabel} from '../format-label.js';
import {trackLabel, distanceLabel} from '../../presentation/content/copy.js';
import {SPECIALS} from '../../career/m6/specials.js';
import {scoutNotes} from '../../career/m6/scout-notes.js';
import {selectionPreview} from '../model.js';
import {ovalPresets} from '../../track/catalog.js';
import {ARCADE_CIRCUITS} from '../../arcade/circuits.js';
import {SHORT_TRACKS, shortTrackShape} from '../../arcade/short-tracks.js';
import {shapeFromSetup, buildPath} from '../../arcade/tracks.js';
import {raceEarned, factionTotal, REGION_UNLOCK, INVITATIONAL_UNLOCK} from '../../career/renown/ledger.js';
import {championshipStatus, invitationalStatus} from '../../career/renown/regions.js';
import {FACTIONS} from '../hq/factions-content.js';
import {entryBlock} from '../../career/m6/fittings.js';
import {masteryEntryCut} from '../../career/renown/effects.js';
import {supplyPreview} from './race-supplies.js';

export const GROUNDS_TABS = Object.freeze([['overview', 'Overview'], ['competitions', 'Competitions'], ['current', 'Current Series'], ['tracks', 'Tracks']]);
const PHASE = {INTERMISSION_READY: 'Ready for the next race', RACE_START_PENDING: 'Race about to start', RACE_ACTIVE: 'Race under way', RESULT_PENDING: 'Result being recorded', AI_CONTINUATION: 'Rivals racing on', SETTLEMENT_PENDING: 'Series complete: settlement waiting', COMPLETED_ARCHIVED: 'Series complete'};

// ---------------------------------------------------------------- tracks
const SURF = {dirt: 'Dirt', stone: 'Stone', gravel: 'Gravel', mud: 'Mud', sand: 'Sand', grass: 'Grass'};
function polyline(pieces) {
  let x = 0, y = 0, h = 0; const pts = [[0, 0]];
  for (const p of pieces) { const n = Math.max(1, Math.ceil(Math.abs(p.turn) / 0.12)), d = p.len / n, k = p.turn / n; for (let i = 0; i < n; i++) { h += k / 2; x += Math.cos(h) * d; y += Math.sin(h) * d; h += k / 2; pts.push([x, y]); } }
  return pts;
}
export function trackCatalog() {
  const oval = (id, p) => ({id, name: p.name, format: 'Oval', kind: 'Oval', pieces: [{len: p.overrides.straightLength, turn: 0}, {len: Math.PI * p.overrides.innerRadius, turn: Math.PI}, {len: p.overrides.straightLength, turn: 0}, {len: Math.PI * p.overrides.innerRadius, turn: Math.PI}], surfaces: ['Dirt'], desc: `A ${p.overrides.straightLength >= 200 ? 'long' : p.overrides.straightLength >= 150 ? 'standard' : 'short'} oval: two straights joined by two even turns. Drafting and timing decide it.`});
  // the 12 circuits as the arcade race lays them out (circuits.js, track rebuild 2026-12-10)
  const circ = c => { const sh = c.build(), corners = sh.pieces.filter(p => p.turn).length; return {id: c.id, name: c.name, format: 'Circuit', kind: 'Circuit', pieces: sh.pieces, surfaces: [...new Set(sh.pieces.map(p => SURF[p.terrain] ?? p.terrain))], corners, desc: c.desc + ' (' + c.archetype + '; signature: ' + c.signature + '.)'}; };
  const short = t => { const sh = shortTrackShape(t.id); return {id: t.id, name: t.name, format: 'Circuit', kind: 'Short circuit', pieces: sh.pieces, surfaces: [...new Set(sh.pieces.map(p => SURF[p.terrain] ?? p.terrain))], desc: t.desc}; };
  return [...Object.entries(ovalPresets).map(([id, p]) => oval(id, p)), ...ARCADE_CIRCUITS.map(circ), ...SHORT_TRACKS.map(short)]
    .map(t => ({...t, sortName: t.name.replace(/^the\s+/i, ''), length: Math.round(t.pieces.reduce((n, p) => n + p.len, 0))}));
}
// Item 18 (Mack 2026-12-05): the diagram is drawn from the arcade race's own road, so it matches the circuit
// the player will drive. Falls back to the old sim outline only if the arcade path cannot be built.
const MAP_CACHE = new Map();
function courseOutline(course, key) {
  if (MAP_CACHE.has(key)) return MAP_CACHE.get(key);
  let pts = null;
  try {
    const path = buildPath(shapeFromSetup({course, surfaces: {}}));
    const sm = path.samples, step = Math.max(1, Math.round(sm.length / 2 / 140));
    pts = []; for (let i = 0; i < sm.length; i += 2 * step) pts.push([sm[i], sm[i + 1]]);
    pts.closed = !!path.closed;
  } catch { pts = null; }
  MAP_CACHE.set(key, pts); return pts;
}
const arcadeOutline = t => courseOutline(t.id, t.id);
// Item 43: a diagram for every scheduled race, including generated venues and point-to-point routes, drawn from
// the event's own course through the arcade road builder.
export function eventMap(e, name, cls = 'tw-map-s') {
  const course = e?.course, id = typeof course === 'string' ? course : course?.id ?? name;
  const t = {id: 'ev:' + id, name, pieces: (course?.segments ?? []).map(g => ({len: g.length ?? 50, turn: g.turn ?? 0}))};
  if (!t.pieces.length) t.pieces = [{len: 100, turn: 0}];
  return trackMap(t, cls, courseOutline(course ?? id, t.id));
}
export function trackMap(t, cls = 'tw-map', outline) {
  const real = outline ?? arcadeOutline(t), pts = real ?? polyline(t.pieces), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), minX = Math.min(...xs), minY = Math.min(...ys), w = Math.max(...xs) - minX || 1, h = Math.max(...ys) - minY || 1, sc = 90 / Math.max(w, h);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${((x - minX) * sc + 5 + (90 - w * sc) / 2).toFixed(1)},${((y - minY) * sc + 5 + (90 - h * sc) / 2).toFixed(1)}`).join('');
  const close = real ? (pts.closed ? 'Z' : '') : 'Z';
  const [sx, sy] = d.slice(1).split('L')[0].split(',');
  return `<svg class="${cls}" viewBox="0 0 100 100" role="img" aria-label="Course map of ${esc(t.name)}"><path d="${d}${close}" fill="none" stroke="#5b4030" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}${close}" fill="none" stroke="#e8c76a" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${sx}" cy="${sy}" r="3" fill="#a61924"/></svg>`;
}
const courseOf = e => typeof e?.course === 'string' ? e.course : e?.course?.id ?? null;

// ---------------------------------------------------------------- competitions
export function category(def) {
  const sp = def.m6?.special?.kind;
  if (sp === 'invitational') return 'Invitationals';
  if (sp) return 'Special Events';
  if (def.m6?.type === 'prestige') return 'Championships';
  return 'Ordinary Series';
}
function qualText(def) {
  const q = def.offer.value.qualification ?? {};
  if (q.reputationAtLeast !== undefined) return `${q.reputationAtLeast} Renown required`;
  if (q.hasTrophy) return 'Requires the ' + q.hasTrophy.replace(/^trophy-/, '').replaceAll('-', ' ') + ' trophy';
  if (q.all?.length === 0) return 'Open to your Stable';
  if (q.all) return 'Requires all seven ordinary national titles';
  return 'See requirements';
}
export function competitions(c) {
  const {s, v} = c;
  return (s.e5?.board ?? []).filter(def => seriesShown(s, def)).map(def => {
    const o = v.offers?.find(o => o.offer.value.templateId === def.id), val = def.offer.value;
    const formats = [...new Set(val.schedule.map(e => formatLabel(e.format)))], kinds = [...new Set((def.m6?.events ?? []).map(e => e.geometryKind).filter(Boolean))];
    const lock = seriesGate(s, def), status = v.active ? 'Unavailable while your Series runs' : lock ? 'Locked' : !o?.qualified ? 'Restricted' : !o?.canAfford ? 'Not enough Gold' : 'Open';
    return {id: def.id, def, name: val.name, category: category(def), fee: val.entryFee, races: val.schedule.length, formats, kinds, format: kinds.length > 1 ? 'Mixed' : kinds[0] ?? (formats[0] ?? ''), status, lock, open: status === 'Open', qual: qualText(def), special: def.m6?.special ? SPECIALS[def.m6.special.kind] : null, nation: def.m6?.nationId};
  });
}
function registrationReasons(c, comp) {
  const {s, v} = c, reasons = [], a = Object.values(s.management?.registries?.assignments ?? {})[0];
  if (!a) reasons.push('Assemble a Turnout in the Barn first.');
  else { const team = c.teamRecord(); if (team.driverId !== a.driverId || team.chariotId !== a.chariotId || JSON.stringify(team.beastIds) !== JSON.stringify(a.beastIds)) reasons.push('Your Barn selection does not match the assembled Turnout. Reconfirm it in the Barn.'); const legal = selectionPreview(s, {driverId: a.driverId, beastIds: a.beastIds, chariotId: a.chariotId}, a.id); if (!legal.eligible) reasons.push(...legal.reasons); }
  if (a && comp?.def) { const fw = entryBlock(s, a.chariotId, comp.def.offer.value.schedule.map(e => e.format)); if (fw) reasons.push(fw); }
  if (comp?.lock) reasons.push(comp.lock);
  if (comp && comp.status === 'Restricted') reasons.push('Qualification unmet: ' + comp.qual + '.');
  if (comp && comp.status === 'Not enough Gold') reasons.push('Not enough Gold for the entry fee.');
  if (v.active) reasons.push('Your Stable is already committed to a Series.');
  else if (v.blocked && v.restriction) reasons.push(v.restriction);
  return {a, reasons};
}
export const turnoutLine = (c, a) => { const r = c.s.management.registries, n = (k, id) => c.name(r[k]?.[id]); return a ? `${n('personnel', a.driverId)} · ${a.beastIds.map(id => n('beasts', id)).join(' & ')} · ${n('chariots', a.chariotId)}` : 'No Turnout assembled'; };

export function groundsPage(c) {
  const t = c.ui.tab;
  return t === 'competitions' ? compPage(c) : t === 'current' ? currentPage(c) : t === 'tracks' ? tracksPage(c) : overview(c);
}

function compPage(c) {
  const {s, ui} = c, f = c.filter(), all = competitions(c);
  let rows = all.filter(x => (!f.cat || f.cat === 'all' || x.category === f.cat));
  const sort = f.sort ?? 'order';
  const ORDER = ['Ordinary Series', 'Invitationals', 'Championships', 'Special Events'];
  rows = sort === 'fee' ? sortBy(rows, 'fee') : sort === 'name' ? sortBy(rows, 'name') : sort === 'races' ? sortBy(rows, 'races') : rows.map((x, i) => ({...x, o: ORDER.indexOf(x.category) * 100 + i})).sort((a, b) => a.o - b.o);
  const fl = filters([['cat', 'Category Filter', [['all', 'All'], ...ORDER.map(k => [k, k])], f.cat ?? 'all']], f.cat && f.cat !== 'all');
  const selId = ui.sel.comp && rows.some(x => x.id === ui.sel.comp) ? ui.sel.comp : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const lines = rows.map(x => item('comp', x.id, x.id === selId, {thumb: `<span class="hq-thumb tw-glyph" aria-hidden="true">${x.category === 'Championships' ? '&#127942;' : x.category === 'Invitationals' ? '&#9993;' : x.special ? '&#9733;' : '&#9873;'}</span>`, name: x.name, sub: `${x.category} · ${x.races} race${x.races > 1 ? 's' : ''} · ${x.format}`, note: `${gold(x.fee)}<br>${esc(x.status === 'Open' ? 'Open' : x.status)}`, off: !x.open}));
  const left = `<h2 class="hq-title">Competitions</h2>${fl}${list(lines, all.length ? 'No matching competitions.' : 'No competitions currently offered.')}
    <div>${stamp('View Turnouts', 'nav', 'data-tw-goto="roster|turnouts||roster"')}${stamp('View Treasury', 'nav', 'data-tw-hq="treasury"')}${c.canPostSpecials ? stamp('Post Special Events', 'nav', 'data-tw-specials') : ''}${rows.length > 1 ? stamp('Compare', 'nav', 'data-tw-ov="ccompare"') : ''}</div>`;
  let right = `<h2 class="hq-title">Competitions</h2>${empty('Select a competition.')}`;
  if (sel) {
    const {a, reasons} = registrationReasons(c, sel), val = sel.def.offer.value;
    right = `<h2 class="hq-title">${esc(sel.name)}</h2><div class="hq-scroll">
      <p><b>${esc(sel.category)}</b>${sel.nation ? ` · ${esc(NATION_NAME[sel.nation] ?? '')}` : ''}</p>
      ${sel.special ? `<p class="hq-feature">${esc(sel.special.blurb ?? sel.special.short ?? '')}</p>` : ''}
      ${kv('Entry fee', gold(sel.fee))}${masteryEntryCut(c.s) > 0 ? kv('Financial Reserve', `${Math.round(masteryEntryCut(c.s) * 100)}% of the fee refunded at entry`) : ''}${kv('Races', String(sel.races))}${kv('Format', esc(sel.formats.join(' and ')))}${kv('Field', `${val.fieldSize} Turnouts`)}${kv('Requirement', esc(sel.qual))}${kv('Status', `<span class="${sel.open ? 'hq-ok' : 'hq-cond'}">${esc(sel.status)}</span>`)}
      <div>${stamp('Race Schedule', 'nav', 'data-tw-ov="schedule"')}${stamp('Entry Requirements', 'nav', 'data-tw-ov="requirements"')}</div>
      <h3>Your Turnout</h3><p>${esc(turnoutLine(c, a))}</p>${supplyPreview(s, sel.races)}
      ${reasons.length ? reasons.map(r => `<p class="hq-reason">${esc(r)}</p>`).join('') : ''}
      ${c.v.active?.offer?.value?.templateId === sel.id ? stamp('Entered', 'done') + stamp('Open Current Series', 'nav', 'data-tw-tab="current"') : stamp('Enter Series', reasons.length ? 'off' : 'go', `data-tw-buy="${esc(sel.id)}"`, !!reasons.length)}
      ${reasons.some(r => /Barn|Turnout/.test(r)) ? stamp('Go to the Barn', 'nav', 'data-tw-goto="roster|turnouts||roster"') : ''}</div>`;
  }
  let ov = '';
  const o = ui.overlay?.kind;
  if (sel && o === 'schedule') ov = scheduleOverlay(c, sel.def);
  if (sel && o === 'requirements') ov = overlay('Entry Requirements', `<h3>${esc(sel.name)}</h3>${kv('Qualification', esc(sel.qual))}${kv('Entry fee', gold(sel.fee))}${registrationReasons(c, sel).reasons.map(r => `<p class="hq-reason">${esc(r)}</p>`).join('') || '<p class="hq-ok">Your Stable meets every requirement.</p>'}<p class="hq-muted">Requirements are checked automatically when you enter. Renown is never spent by entering.</p>`);
  if (sel && o === 'ccompare') { const other = all.find(x => x.id === ui.overlay.other && x.id !== sel.id) ?? all.find(x => x.id !== sel.id); const col = x => `<div><h3>${esc(x.name)}</h3>${kv('Category', esc(x.category))}${kv('Entry fee', gold(x.fee))}${kv('Races', String(x.races))}${kv('Format', esc(x.format))}${kv('Requirement', esc(x.qual))}${kv('Status', esc(x.status))}</div>`; ov = overlay('Compare Competitions', `<label class="hq-select"><span>Compare with</span><select data-tw-other>${all.filter(x => x.id !== sel.id).map(x => `<option value="${esc(x.id)}" ${x.id === other?.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><div class="hq-ov-cols">${col(sel)}${other ? col(other) : ''}</div>`); }
  return {left, right, overlay: ov};
}

function scheduleOverlay(c, def) {
  const val = def.offer.value, cat = trackCatalog();
  const rows = val.schedule.map((e, i) => { const ev = def.m6?.events?.[i], t = cat.find(t => t.id === courseOf(e)); return `<div class="hq-row">${t ? trackMap(t, 'tw-map-s') : eventMap(e, ev?.venueName ?? trackLabel(e))}<span><b>Race ${i + 1}: ${esc(ev?.venueName ?? trackLabel(e))}</b><br><small>${esc(trackLabel(e))} · ${esc(formatLabel(e.format))} · ${esc(distanceLabel(e))} · ${esc(e.weather ?? '')}</small></span></div>`; });
  return overlay('Race Schedule', `<h3>${esc(val.name)}</h3>${rows.join('')}<p class="hq-muted">Series races on ovals and circuits may be run on one of the region's short circuits on race day.</p>`);
}

function currentPage(c) {
  const {s, v, ui} = c, x = v.active;
  if (!x) {
    const last = s.m6?.summaries?.at(-1);
    return {left: `<h2 class="hq-title">Current Series</h2>${empty('Your Stable is not entered in a Series.')}${stamp('View Competitions', 'go', 'data-tw-tab="competitions"')}`,
      right: `<h2 class="hq-title">Last Series</h2>${last ? `<h3>${esc(last.name)}</h3>${kv('Final place', last.withdrawal ? 'Withdrew' : String(last.placement ?? '—'))}${kv('Race wins', String(last.raceWins))}${kv('Podiums', String(last.podiums))}${kv('Gold', (last.netGold >= 0 ? '+' : '') + last.netGold)}${stamp('View Honors', 'nav', 'data-tw-goto="records|honors"')}` : empty('Your racing story in this region is yet to be written.')}`};
  }
  const val = x.offer.value, n = val.schedule.length, done = x.raceResults.length, names = x.m6?.names ?? {}, who = id => id === x.playerId ? s.career.name : names[id]?.organization ?? id;
  const sched = val.schedule.map((e, i) => `<div class="hq-row"><span class="${i === x.raceIndex && !x.withdrawal ? 'hq-here' : ''}"><b>${i + 1}. ${esc(x.m6?.competition?.events?.[i]?.venueName ?? trackLabel(e))}</b> <small>${esc(formatLabel(e.format))} · ${esc(distanceLabel(e))}</small></span><small>${x.raceResults[i] ? (r => { const row = r.rows.find(w => w.id === x.playerId); return row?.place ? `You placed ${row.place}` : esc(row?.status ?? 'Upcoming'); })(x.raceResults[i]) : i === x.raceIndex ? 'Next' : 'Upcoming'}</small></div>`).join('');
  const unraced = !done && x.standings.every(e => !e.points);
  const stand = unraced ? '<p class="hq-muted">Standings not yet established.</p>' : x.standings.slice(0, 6).map((e, i) => `<div class="hq-kv ${e.id === x.playerId ? 'tw-me' : ''}"><span>${i + 1}. ${esc(who(e.id))}</span><b>${e.points} pts</b></div>`).join('');
  const left = `<h2 class="hq-title">${esc(val.name)}</h2><p style="text-align:center">${x.withdrawal ? '<span class="hq-neg">Withdrawn</span>' : `Race ${Math.min(x.raceIndex + 1, n)} of ${n} · ${done} completed`}</p>
    <h3>Schedule</h3><div class="hq-scroll">${sched}<h3>Standings</h3>${stand}${unraced ? '' : stamp('Full Standings', 'nav', 'data-tw-ov="standings"')}</div>`;
  const e = val.schedule[x.raceIndex], ev = x.m6?.competition?.events?.[x.raceIndex], a = s.management.registries.assignments[x.lockedSelection?.assignmentId], pe = x.eligibility?.find(q => q.entrantId === x.playerId);
  const t = e && trackCatalog().find(t => t.id === courseOf(e));
  const right = `<h2 class="hq-title">${x.withdrawal || x.phase === 'SETTLEMENT_PENDING' || x.raceIndex >= n ? 'Series Outcome' : 'Next Race'}</h2><div class="hq-scroll">
    ${e && !x.withdrawal && x.raceIndex < n ? `<div class="tw-prof">${t ? trackMap(t) : ''}<div><b>${esc(ev?.venueName ?? trackLabel(e))}</b><br>${esc(trackLabel(e))}${kv('Format', esc(formatLabel(e.format)))}${kv('Distance', esc(distanceLabel(e)))}${kv('Weather', esc(e.weather ?? ''))}</div></div>` : ''}
    ${kv('Stage', esc(c.step?.label ?? PHASE[x.phase] ?? x.phase))}
    <h3>Committed Turnout</h3><p>${esc(turnoutLine(c, a))}</p>${pe && !pe.mayStart ? `<p class="hq-reason">${esc(pe.reason)}. Take a Treatment on Race Day or withdraw.</p>` : pe ? '<p class="hq-ok">Your Turnout may start.</p>' : ''}
    <div>${stamp(x.phase === 'SETTLEMENT_PENDING' ? 'Review Series Results' : 'Prepare for Race', 'go', 'data-tw-raceday')}${stamp('Review Competitors', 'nav', 'data-tw-ov="competitors"')}${stamp('Gambling Den', 'nav', 'data-tw-go="gambling"')}</div>
    <p class="hq-muted">Race Day holds race preparation, your Endowments, the race itself, results and settlement.</p></div>`;
  let ov = '';
  if (ui.overlay?.kind === 'standings') ov = overlay('Full Standings', x.standings.map((e, i) => `<div class="hq-kv ${e.id === x.playerId ? 'tw-me' : ''}"><span>${i + 1}. ${esc(who(e.id))}</span><b>${e.points} pts</b></div>`).join(''));
  if (ui.overlay?.kind === 'competitors') ov = overlay('Competitors', x.entrants.filter(q => q.id !== x.playerId && !q.player).map(q => { const nm = names[q.id] ?? {}, notes = (() => { try { return scoutNotes(s, {team: nm.organization, ru: q.native, x, id: q.id}); } catch { return []; } })(); return `<div class="hq-slot"><b>${esc(nm.organization ?? q.id)}</b><small> ${esc(nm.driver ?? '')}</small>${notes.length ? notes.map(t => `<p>${esc(t)}</p>`).join('') : '<p class="hq-muted">Nothing known yet.</p>'}</div>`; }).join('') || empty('No competitors recorded.'));
  return {left, right, overlay: ov};
}

function tracksPage(c) {
  const {ui} = c, f = c.filter(), all = trackCatalog(), boards = c.s.e5?.board ?? [];
  let rows = all.filter(t => !f.fmt || f.fmt === 'all' || t.kind === f.fmt);
  const sort = f.sort ?? 'name';
  rows = sort === 'length' ? sortBy(rows, 'length') : sort === 'format' ? sortBy(rows, 'kind') : sortBy(rows.map(t => ({...t, name: t.sortName, shown: t.name})), 'name').map(t => ({...t, name: t.shown}));
  const fl = filters([['fmt', 'Format', [['all', 'All'], ['Oval', 'Oval'], ['Circuit', 'Circuit'], ['Short circuit', 'Short circuit']], f.fmt ?? 'all'], ['sort', 'Sort', [['name', 'Name'], ['format', 'Format'], ['length', 'Length']], sort]], (f.fmt ?? 'all') !== 'all' || sort !== 'name');
  const selId = ui.sel.track && rows.some(t => t.id === ui.sel.track) ? ui.sel.track : rows[0]?.id, sel = rows.find(t => t.id === selId);
  const lines = rows.map(t => item('track', t.id, t.id === selId, {thumb: trackMap(t, 'hq-thumb tw-map-t'), name: t.name, sub: `${t.kind} · ${t.surfaces.join(', ')}`, note: `${t.length} m`}));
  const left = `<h2 class="hq-title">Tracks</h2>${fl}${list(lines, 'No matching tracks.')}${stamp('View Competitions', 'nav', 'data-tw-tab="competitions"')}`;
  let right = `<h2 class="hq-title">Tracks</h2>${empty('Select a track.')}`;
  if (sel) {
    const assoc = boards.filter(d => d.offer.value.schedule.some(e => courseOf(e) === sel.id));
    right = `<h2 class="hq-title">${esc(sel.name)}</h2><div class="hq-scroll">${trackMap(sel, 'tw-map tw-map-big')}
      ${kv('Format', esc(sel.kind))}${kv('Lap length', `${sel.length} m`)}${kv('Surfaces', esc(sel.surfaces.join(', ')))}${sel.corners ? kv('Corners', String(sel.corners)) : ''}
      <p>${esc(sel.desc)}</p><h3>Associated competitions</h3>${assoc.length ? assoc.map(d => `<div class="hq-row"><span>${esc(d.offer.value.name)}</span>${stamp('Review', 'nav', `data-tw-tab="competitions" data-tw-pick="comp:${esc(d.id)}"`)}</div>`).join('') : '<p class="hq-muted">No current competitions are associated with this venue.</p>'}
      ${sel.kind === 'Short circuit' ? '<p class="hq-muted">Short circuits are part of the pool that Series races on ovals and circuits are drawn from (never the first Series).</p>' : ''}<p class="hq-muted">Practise on the Practice Track at the Training Grounds.</p></div>`;
  }
  return {left, right};
}

function overview(c) {
  const {s, v} = c, region = s.m6?.world?.currentNation ?? s.m6?.owner?.startingNation, home = region === s.m6?.owner?.startingNation, fac = 'house-' + region, R = s.m6?.renown;
  const sums = (s.m6?.summaries ?? []).filter(r => r.nationId === region);
  const rec = sums.length ? kv('Series completed', String(sums.length)) + kv('Series won', String(sums.filter(r => r.won).length)) + kv('Races won', String(sums.reduce((n, r) => n + r.raceWins, 0))) + kv('Podiums', String(sums.reduce((n, r) => n + r.podiums, 0))) + kv('Championships', String(sums.filter(r => r.type === 'prestige' && r.won).length)) : '<p class="hq-muted">Your racing story in this region is yet to be written.</p>';
  const comps = competitions(c), ord = comps.filter(x => x.category === 'Ordinary Series').length;
  const ch = R ? championshipStatus(R.regions, R.ledger, region) : null, inv = R ? invitationalStatus(R.regions, R.ledger, region) : null;
  const left = `<h2 class="hq-title">The Racing Grounds</h2><p class="hq-muted" style="text-align:center">${esc(NATION_NAME[region] ?? 'Home Region')} · ${home ? 'Home Region' : 'Visiting'}</p>
    <p class="hq-brand" style="justify-content:center">${esc(FACTIONS[fac]?.name ?? 'Racing Authority')}</p>
    ${R ? kv('Regional Renown', `${factionTotal(R.ledger, fac)} total · ${raceEarned(R.ledger, fac)} race-earned`) : ''}${stamp('View Regional Renown', 'nav', 'data-tw-hq="renown"')}
    <h3>Stable readiness</h3>${kv('Assembled Turnouts', String(Object.keys(s.management?.registries?.assignments ?? {}).length))}${kv('Committed to a Series', v.active ? 'Yes' : 'No')}
    ${(v.readiness?.reasons ?? []).slice(0, 2).map(r => `<p class="hq-cond">${esc(r)}</p>`).join('')}${stamp('View Turnouts', 'nav', 'data-tw-goto="roster|turnouts||roster"')}
    <h3>Regional record</h3>${rec}${sums.length ? stamp('View Honors', 'nav', 'data-tw-goto="records|honors"') : ''}`;
  const right = v.active
    ? `<h2 class="hq-title">Your Series</h2><div class="hq-scroll"><h3>${esc(v.active.offer.value.name)}</h3>${kv('Progress', `Race ${Math.min(v.active.raceIndex + 1, v.active.offer.value.schedule.length)} of ${v.active.offer.value.schedule.length}`)}${kv('Stage', esc(c.step?.label ?? ''))}${stamp('Open Current Series', 'go', 'data-tw-tab="current"')}${stamp('Prepare for Race', 'nav', 'data-tw-raceday')}</div>`
    : `<h2 class="hq-title">Competition</h2><div class="hq-scroll">${kv('Ordinary Series on offer', String(ord))}
      <h3>Invitational</h3><p>${inv ? (inv.ok ? '<span class="hq-ok">Offered</span>' : esc(inv.reason)) : '—'}</p>${R ? `<p class="hq-muted">Qualify with ${INVITATIONAL_UNLOCK} Renown with the ${esc(FACTIONS[fac]?.name ?? 'regional authority')}. Offered again 3 Series after you race one.</p>` : ''}
      <h3>Championship</h3><p>${ch ? (ch.ok ? '<span class="hq-ok">Offered</span>' : esc(ch.reason)) : '—'}</p>${R ? `<p class="hq-muted">Qualify with ${REGION_UNLOCK} race-earned Renown here. After a victory it returns 5 Series later.</p>` : ''}
      ${stamp('View Competitions', 'go', 'data-tw-tab="competitions"')}${stamp('View Tracks', 'nav', 'data-tw-tab="tracks"')}
      <h3>Racing announcements</h3>${comps.some(x => x.special) ? `<p>${comps.filter(x => x.special).length} special event${comps.filter(x => x.special).length > 1 ? 's' : ''} posted.</p>${stamp('Review', 'nav', 'data-tw-notice="Competitions"')}` : '<p class="hq-muted">No new racing announcements.</p>'}</div>`;
  return {left, right};
}

export function groundsConfirm(c, id) {
  const comp = competitions(c).find(x => x.id === id); if (!comp) return null;
  const {a, reasons} = registrationReasons(c, comp);
  return {title: 'Enter Series', name: comp.name, sub: `${comp.category} · ${comp.races} race${comp.races > 1 ? 's' : ''}`, delta: -comp.fee, lines: [`Turnout: ${turnoutLine(c, a)}.`, 'The Turnout is sealed for the whole Series: no substitutions, care or repairs between races.', 'Withdrawing later earns no completion bonus and returns no entry fee.'], label: 'Confirm Entry', reason: reasons[0] ?? '', act: {t: 'register', templateId: id, assignmentId: a?.id}, receipt: null};
}
