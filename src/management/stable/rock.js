// Rock of Legend (Game Flow Bible v1.0 GF-002.06): Overview, Honors and Memorial. Read-only. Everything shown
// comes from what the career retains: the compact Series summaries (s.m6.summaries), recorded milestones
// (s.m6.milestones), completed Long Term Goals and the memorial roll (s.m6.fallen). Nothing is invented to fill gaps.
import {esc, stamp, art, kv} from './parts.js';
import {empty, item, list, filters, overlay} from '../town/common.js';
import {emblemSvg} from '../../presentation/frame/emblems.js';
import {pickArt, portraitFor} from '../../presentation/media/portraits.js';
import {AMBITION_BY_ID} from '../../career/stable/ambitions.js';
import {NATION_NAME} from '../hq/text.js';

export const ROCK_TABS = Object.freeze([['overview', 'Overview'], ['honors', 'Honors'], ['memorial', 'Memorial']]);
const GLYPH = {Trophies: '&#127942;', Titles: '&#9813;', Achievements: '&#9733;', Milestones: '&#9873;'};
const CLOSING = {Owner: 'In remembrance of their stewardship.', Driver: 'May their deeds be remembered.', Beast: 'Faithful in service, remembered in honor.'};
const MILESTONE = {'first-win': ['First Series Victory', 'The Stable’s first Series won.'], prestige: ['Prestige Title', 'A national Prestige title.'], 'nation-unlock': ['New Nation Opened', 'A new nation opened its racing to the Stable.'],
  achievement: ['Achievement', 'A recorded achievement.'], 'legacy-purchase': ['Legacy Purchase', 'A recorded purchase.'], 'financial-milestone': ['Financial Milestone', 'A recorded financial milestone.'], 'career-ending': ['Career End', 'The end of a career.']};
const seriesLine = sum => sum ? `Series ${sum.sequence}` : '';

export function record(s) {
  const sums = s.m6?.summaries ?? [], sum = k => sums.reduce((n, m) => n + (m[k] ?? 0), 0);
  return {races: sum('starts'), wins: sum('raceWins'), podiums: sum('podiums'), series: sums.filter(m => m.starts > 0 && !m.withdrawal).length, seriesWins: sums.filter(m => m.won).length, prestige: sums.filter(m => m.won && m.type === 'prestige').length};
}

// Honors from retained facts. Repeated Series trophies are one entry with times earned and first/latest.
export function honors(s) {
  const sums = s.m6?.summaries ?? [], out = [];
  const won = sums.filter(m => m.won), groups = new Map();
  for (const m of won) { const key = (m.type === 'prestige' ? 'T:' : 'S:') + m.name; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(m); }
  for (const [key, ms] of groups) {
    const first = ms[0], last = ms.at(-1), title = key.startsWith('T:');
    out.push({id: 'h-' + key, cat: title ? 'Titles' : 'Trophies', name: title ? `${NATION_NAME[first.nationId] ?? 'National'} Prestige Champion` : first.name, seq: last.sequence, nationId: first.nationId,
      text: title ? 'A national Prestige title, the highest honor a nation’s racing association bestows.' : 'Victory in a Series: the trophy of the champion’s Stable.',
      fields: [['Competition', first.name], ['Region', NATION_NAME[first.nationId] ?? first.nationId], ['Result', title ? 'Prestige Champion' : 'Series champion'], ['Times earned', String(ms.length)], ['First earned', seriesLine(first)], ...(ms.length > 1 ? [['Most recent', seriesLine(last)]] : []), ['Race wins in that Series', String(last.raceWins)]]});
  }
  for (const id of s.m6?.stable?.ambitions?.completed ?? []) { const d = AMBITION_BY_ID[id]; if (d) out.push({id: 'a-' + id, cat: 'Achievements', name: d.name, seq: null, nationId: null, text: d.story ?? d.text, fields: [['Goal', d.text], ['Kind', 'Long Term Goal']]}); }
  const firstOf = pred => sums.find(pred);
  const firsts = [[firstOf(m => m.starts > 0), 'First Race', 'The Stable’s first race start.'], [firstOf(m => m.podiums > 0), 'First Podium', 'The Stable’s first top-three finish.'], [firstOf(m => m.raceWins > 0), 'First Race Victory', 'The Stable’s first race won.']];
  for (const [m, name, text] of firsts) if (m) out.push({id: 'm-' + name, cat: 'Milestones', name, seq: m.sequence, nationId: m.nationId, text, fields: [['Competition', m.name], ['Region', NATION_NAME[m.nationId] ?? m.nationId], ['When', seriesLine(m)]]});
  for (const [i, e] of (s.m6?.milestones ?? []).entries()) {
    const [name, text] = MILESTONE[e.kind] ?? [e.kind, ''], m = sums.find(x => x.id === e.instanceId);
    out.push({id: 'r-' + i, cat: 'Milestones', name, seq: m?.sequence ?? null, nationId: e.nationId ?? m?.nationId ?? null, text, fields: [...(m ? [['Competition', m.name], ['When', seriesLine(m)]] : []), ...(e.nationId ? [['Region', NATION_NAME[e.nationId] ?? e.nationId]] : [])]});
  }
  return out;
}

// The Stable's own dead (Owners, Drivers, Beasts). Destroyed Chariots and rival losses are not commemorated here.
export function memorial(s) {
  return (s.m6?.fallen ?? []).map((e, i) => ({...e, i})).filter(e => e.player && ['Driver', 'Beast', 'Owner'].includes(e.role)).reverse();
}
const memArt = (e, cls) => {
  let a = null;
  try { a = e.art ? (e.role === 'Beast' ? pickArt('Beast', e.art) : portraitFor(e.art)) : null; } catch { a = null; }
  return a ? `<img class="${cls} st-mem" src="${a.src}" alt="">` : `<span class="${cls} tw-glyph st-mem${cls === 'tw-art' ? ' tw-glyph-big' : ''}" aria-hidden="true">${e.role === 'Beast' ? '&#9822;' : '&#9817;'}</span>`;
};

export function rockPage(c) {
  const t = c.ui.tab;
  if (t === 'honors') return honorsTab(c);
  if (t === 'memorial') return memorialTab(c);
  return overviewTab(c);
}

function overviewTab(c) {
  const {s} = c, p = c.pres ?? {}, r = record(s), h = honors(s), mem = memorial(s);
  const distinguished = [...h.filter(x => x.cat === 'Titles'), ...h.filter(x => x.cat === 'Trophies')].slice(0, 4);
  const recent = h.filter(x => x.cat === 'Milestones').sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0)).slice(0, 3);
  const pct = r.races ? Math.round(r.wins / r.races * 100) + '%' : '—';
  const left = `<h2 class="hq-title">Rock of Legend</h2><div class="hq-brand st-center">${p.emblem ? `<span class="hq-emblem">${emblemSvg(p.emblem, p.primary, p.secondary)}</span>` : ''}<b>${esc(s.career.name)}</b></div>
    <img class="tw-scene st-cairn" src="${art('ov-rock')}" alt="The Rock of Legend">
    <h3>Career Record</h3>${kv('Races completed', r.races)}${kv('Race victories', r.wins)}${kv('Podium finishes', r.podiums)}${kv('Win percentage', pct)}${kv('Series completed', r.series)}${kv('Series victories', r.seriesWins)}${kv('Prestige titles', r.prestige)}
    ${r.races ? '' : '<p class="hq-feature">Every legend begins somewhere.</p>'}`;
  const entry = x => `<div class="hq-row"><span class="hq-thumb tw-glyph" aria-hidden="true">${GLYPH[x.cat]}</span><span><b>${esc(x.name)}</b><br><small>${esc(x.cat.replace(/s$/, ''))}${x.seq ? ' · ' + esc(seriesLine({sequence: x.seq})) : ''}</small></span>${stamp('Review', 'nav', `data-tw-goto="records|honors|honors:${esc(x.id)}"`)}</div>`;
  const counts = {Owner: 0, Driver: 0, Beast: 0}; for (const e of mem) counts[e.role]++;
  const right = `<h2 class="hq-title">Honors</h2><div class="hq-scroll"><h3>Distinguished Honors</h3>${distinguished.length ? distinguished.map(entry).join('') : '<p class="hq-muted">Your greatest victories and accomplishments have yet to be written.</p>'}
    <h3>Recent Milestones</h3>${recent.length ? recent.map(entry).join('') : '<p class="hq-muted">No milestones yet.</p>'}${stamp('View Honors', 'nav', 'data-tw-tab="honors"')}
    <h3>In Memoriam</h3>${mem.length ? `${kv('Owners', counts.Owner)}${kv('Drivers', counts.Driver)}${kv('Beasts', counts.Beast)}<p class="hq-muted">Remember those who carried us here.</p>` : '<p class="hq-muted">May this page remain empty for many years.</p><p class="hq-muted">No individuals are currently commemorated.</p>'}${stamp('View Memorial', 'nav', 'data-tw-tab="memorial"')}</div>`;
  return {left, right};
}

function honorsTab(c) {
  const {s, ui} = c, all = honors(s), f = c.filter(), cat = f.cat ?? 'all', reg = f.region ?? 'all', sort = f.sort ?? 'recent';
  let rows = all.filter(x => (cat === 'all' || x.cat === cat) && (reg === 'all' || x.nationId === reg));
  rows = [...rows].sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'oldest' ? (a.seq ?? 1e9) - (b.seq ?? 1e9) : (b.seq ?? -1) - (a.seq ?? -1));
  const regions = [...new Set(all.map(x => x.nationId).filter(Boolean))];
  const changed = cat !== 'all' || reg !== 'all' || sort !== 'recent';
  const fl = filters([['cat', 'Category', [['all', 'All'], ['Trophies', 'Trophies'], ['Titles', 'Titles'], ['Achievements', 'Achievements'], ['Milestones', 'Milestones']], cat],
    ['region', 'Region', [['all', 'All'], ...regions.map(n => [n, NATION_NAME[n] ?? n])], reg], ['sort', 'Sort', [['recent', 'Most Recent'], ['oldest', 'Oldest First'], ['name', 'Name']], sort]], changed);
  const selId = ui.sel.honors && rows.some(x => x.id === ui.sel.honors) ? ui.sel.honors : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const lines = rows.map(x => item('honors', x.id, x.id === selId, {thumb: `<span class="hq-thumb tw-glyph" aria-hidden="true">${GLYPH[x.cat]}</span>`, name: x.name, sub: x.cat.replace(/s$/, ''), note: x.seq ? esc(seriesLine({sequence: x.seq})) : ''}));
  const left = `<h2 class="hq-title">Honors</h2>${kv('Recorded', all.length)}${fl}${list(lines, all.length ? 'No matching honors.' : 'Glory awaits.')}${!all.length ? '<p class="hq-muted">The trophies, distinctions and accomplishments of your racing career will be recorded here.</p>' : !rows.length ? '<p class="hq-muted">No honors match these filters.</p>' : ''}`;
  const right = sel ? `<h2 class="hq-title">${esc(sel.name)}</h2><p class="st-center"><b>${esc(sel.cat.replace(/s$/, ''))}</b></p><div class="tw-prof"><span class="tw-art tw-glyph tw-glyph-big ${sel.cat === 'Trophies' || sel.cat === 'Titles' ? 'st-trophy' : ''}" aria-hidden="true">${GLYPH[sel.cat]}</span><div><p>${esc(sel.text)}</p></div></div>
      <div class="hq-scroll"><h3>Record</h3>${sel.fields.filter(([, v]) => v).map(([k, v]) => kv(k, esc(v))).join('')}<p class="hq-muted">Owner: ${esc(s.profile?.name ?? '')} · ${esc(s.career.name)}</p></div>`
    : `<h2 class="hq-title">Honors</h2>${empty(all.length ? 'Nothing selected.' : 'Glory awaits.')}`;
  return {left, right};
}

function memorialTab(c) {
  const {ui} = c, all = memorial(c.s), f = c.filter(), cat = f.cat ?? 'all', sort = f.sort ?? 'recent';
  let rows = all.filter(e => cat === 'all' || e.role === cat);
  rows = sort === 'name' ? [...rows].sort((a, b) => a.name.localeCompare(b.name)) : sort === 'oldest' ? [...rows].reverse() : rows;
  const fl = filters([['cat', 'Category', [['all', 'All'], ['Owner', 'Owners'], ['Driver', 'Drivers'], ['Beast', 'Beasts']], cat], ['sort', 'Sort', [['recent', 'Most Recent'], ['oldest', 'Oldest First'], ['name', 'Name']], sort]], cat !== 'all' || sort !== 'recent');
  const key = e => 'f' + e.i, selId = ui.sel.memorial && rows.some(e => key(e) === ui.sel.memorial) ? ui.sel.memorial : rows[0] && key(rows[0]), sel = rows.find(e => key(e) === selId);
  const counts = {Owner: 0, Driver: 0, Beast: 0}; for (const e of all) counts[e.role]++;
  const lines = rows.map(e => item('memorial', key(e), key(e) === selId, {thumb: memArt(e, 'hq-thumb'), name: e.name, sub: [e.role, e.label].filter(Boolean).join(' · '), note: esc(e.series ?? '')}));
  const left = `<h2 class="hq-title">Memorial</h2>${kv('Remembered', all.length)}<p class="hq-muted">${counts.Owner} Owners · ${counts.Driver} Drivers · ${counts.Beast} Beasts</p>${fl}
    ${list(lines, all.length ? 'No matching memorial entries.' : 'May this page remain empty for many years.')}${!all.length ? '<p class="hq-muted">Here we remember the Owners, Drivers and Beasts whose lives formed part of our Stable’s story.</p>' : !rows.length ? '<p class="hq-muted">No commemorated individuals match the selected category.</p>' : ''}`;
  const right = sel ? `<h2 class="hq-title">In Memoriam</h2><div class="tw-prof">${memArt(sel, 'tw-art')}<div><h3>${esc(sel.name)}</h3>${kv('Role', esc(sel.role))}${sel.label ? kv(sel.role === 'Beast' ? 'Species' : 'Ancestry', esc(sel.label)) : ''}</div></div>
      <div class="hq-scroll"><h3>Remembrance</h3><p>${esc(sel.name)} ${sel.kind === 'destroyed' ? 'was lost' : 'was killed'} in race ${esc(String(sel.race ?? ''))} of the ${esc(sel.series ?? 'Series')}${sel.nationId ? `, ${esc(NATION_NAME[sel.nationId] ?? '')}` : ''}${sel.cycle != null ? `, Cycle ${esc(String(sel.cycle))}` : ''}.</p>
      <p class="st-epitaph">${esc(CLOSING[sel.role] ?? '')}</p></div>`
    : `<h2 class="hq-title">In Memoriam</h2>${empty(all.length ? 'Nothing selected.' : 'No individuals are currently commemorated.')}`;
  return {left, right};
}
