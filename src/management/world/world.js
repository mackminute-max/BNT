// World ledgers (Game Flow Bible v1.0 GF-005, Step 2 phase 5): Nations (Overview and the eight national profiles),
// Continental Racing (Overview, Championships, Prestige Events, Professional) and Rival Stables (Overview, Stables,
// Encounters). They share the Town ledger controller (town/town.js). World is reference: the only transaction is
// Regional Travel, the existing m6.selectNation command behind a parchment review. Nothing here invents records:
// every count, status and history line comes from what the career already retains.
import {esc, stamp, art, kv, empty, item, list, filters, overlay} from '../town/common.js';
import {NATION_NAME} from '../hq/text.js';
import {FACTIONS} from '../hq/factions-content.js';
import {WORLD_CONTENT} from '../../career/m6/world-content.generated.js';
import {nationUnlocked, SERIES_LENGTH} from '../../career/m6/world.js';
import {SPECIALS, specialName} from '../../career/m6/specials.js';
import {shadowPackage, shadowFocus, shadowSummary} from '../../career/m6/rival-shadow.js';
import {STYLES, GRUDGES, billed} from '../../career/m6/rivalry.js';
import {overall, raceEarned, factionTotal, REGION_UNLOCK, INVITATIONAL_UNLOCK} from '../../career/renown/ledger.js';
import {accessible, championshipStatus, invitationalStatus, ORDINARY, CHAMPIONSHIP_COOLDOWN, INVITATIONAL_COOLDOWN} from '../../career/renown/regions.js';
import {emblemSvg, EMBLEM_SHAPES} from '../../presentation/frame/emblems.js';
import {portraitImg, pickArt} from '../../presentation/media/portraits.js';
import {NATIONS, NATION_ORDER, SHORT, TROPHY, CREST_COLOR, LEAGUES, LEAGUE_CONDITIONS} from './nations.js';

export const NATIONS_TABS = Object.freeze([['overview', 'Overview'], ...NATION_ORDER.map(id => [id, SHORT[id]])]);
export const CONTINENTAL_TABS = Object.freeze([['overview', 'Overview'], ['championships', 'Championships'], ['prestige', 'Prestige Events'], ['professional', 'Professional']]);
export const RIVALS_TABS = Object.freeze([['overview', 'Overview'], ['stables', 'Stables'], ['encounters', 'Encounters']]);

// ---------------------------------------------------------------- shared facts
const house = id => 'house-' + id;
const profile = id => WORLD_CONTENT.profiles.find(p => p.id === id) ?? {};
export function worldFacts(s) {
  const R = s.m6?.renown, g = R?.regions, l = R?.ledger, w = s.m6?.world;
  const home = g?.start ?? s.m6?.owner?.startingNation, current = w?.currentNation ?? home;
  const won = id => (g?.victories?.[id] ?? 0) > 0;
  return {R, g, l, w, home, current, won, active: !!s.championshipFoundation?.activeId,
    titles: ORDINARY.filter(won).length, renown: l ? overall(l) : 0,
    open: id => g ? accessible(g, id) : id === home, visited: id => !!w?.nations?.[id]?.entered,
    total: id => l ? factionTotal(l, house(id)) : 0, race: id => l ? raceEarned(l, house(id)) : 0};
}
// Why travel to a nation is or is not possible now (the m6.selectNation rules, said plainly).
export function travelStatus(s, id) {
  const f = worldFacts(s);
  if (id === f.current) return {ok: false, here: true, reason: 'Your Stable is already racing here.'};
  if (!nationUnlocked(s, id)) return {ok: false, reason: id === 'N5' ? `Win all seven ordinary national Championships first (${f.titles} of 7).` : `Win your home Championship (${NATION_NAME[f.home]}) first.`};
  if (f.active) return {ok: false, reason: 'Finish your current Series first.'};
  return {ok: true, reason: ''};
}
const crest = (id, cls = 'hq-thumb') => `<span class="${cls} wd-crest" style="background:${CREST_COLOR[id]}" aria-hidden="true">${TROPHY[id] ?? '&#9875;'}</span>`;
const envImg = (id, cls = 'wd-env') => art('nation-' + id) ? `<img class="${cls}" src="${art('nation-' + id)}" alt="${esc(SHORT[id])}">` : '';
const accessLine = (s, id) => { const f = worldFacts(s); return id === f.current && id === f.home ? 'Home and current location' : id === f.current ? 'Current location' : id === f.home ? 'Home Region' : f.open(id) ? (f.visited(id) ? 'Visited · open to travel' : 'Open to travel') : 'Not yet open'; };
const trophyMark = (s, id) => worldFacts(s).won(id) ? `<span class="wd-trophy wd-won" title="Title won">${TROPHY[id] ?? '&#127942;'}</span>` : `<span class="wd-trophy" title="Title not won">${TROPHY[id] ?? '&#127942;'}</span>`;
const nationLink = id => stamp('View Nation', 'nav', `data-tw-goto="world|${id}"`);

// ---------------------------------------------------------------- Nations
export function nationsPage(c) {
  const t = c.ui.tab;
  return t === 'overview' ? nationsOverview(c) : nationProfile(c, t);
}
function nationsOverview(c) {
  const {s} = c, f = worldFacts(s), p = c.pres ?? {};
  const left = `<h2 class="hq-title">Nations of Vaern</h2>
    <button type="button" class="wd-mapthumb" data-tw-go="vaern" aria-label="Return to the World map"><img src="${art('world-bg')}" alt=""></button>
    <div class="hq-brand">${p.emblem ? `<span class="hq-emblem">${emblemSvg(p.emblem, p.primary, p.secondary)}</span>` : ''}<b>${esc(s.career.name)}</b></div>
    ${kv('Home Region', esc(NATION_NAME[f.home] ?? '—'))}${kv('Current location', esc(NATION_NAME[f.current] ?? '—'))}
    ${kv('Accessible nations', `${NATION_ORDER.filter(f.open).length} / 8`)}${kv('National titles', `${f.titles} / 7`)}${kv('Renown earned', String(f.renown))}
    <div>${stamp('View Renown', 'nav', 'data-tw-hq="renown"')}${stamp('View Honors', 'nav', 'data-tw-goto="records|honors"')}</div>`;
  const rows = NATION_ORDER.map(id => `<button type="button" class="hq-item tw-item wd-reg" data-tw-tab="${id}"><span class="tw-li">${crest(id)}<span><b>${esc(NATION_NAME[id])}</b><br><small class="tw-sub">${esc(accessLine(s, id))}</small></span></span><small>${id === 'N5' ? '' : trophyMark(s, id)} ${f.total(id)} Renown</small></button>`);
  const right = `<h2 class="hq-title">National Register</h2><div class="hq-scroll hq-list">${rows.join('')}</div>
    <p class="hq-muted">Regional Renown is everything earned with a nation’s racing authority. Choose a nation to read its profile.</p>`;
  return {left, right};
}
function nationProfile(c, id) {
  const {s, ui} = c, f = worldFacts(s), n = NATIONS[id], tr = travelStatus(s, id), auth = FACTIONS[house(id)];
  const left = `<h2 class="hq-title">${esc(NATION_NAME[id])}</h2><p class="st-center hq-feature">${esc(n.motto ?? n.subtitle)}</p>${envImg(id)}
    <div class="hq-scroll">${kv('Ancestries', esc(n.ancestries))}${kv('Government', esc(n.government))}${kv('Leadership', esc(n.leader))}${kv('Governing centre', esc(n.centre))}${kv('Language', esc(n.language))}
    <p>${esc(n.culture)}</p>${kv(n.openStable ? 'Racing stock' : 'Signature Beast', esc(n.stock[0]))}</div>
    <div>${stamp('Extended Profile', 'nav', 'data-tw-ov="profile"')}${stamp('Review Breed', 'nav', 'data-tw-ov="breed"')}${stamp('Regional Atlas', 'nav', 'data-tw-ov="atlas"')}</div>`;
  const champ = id === 'N5' ? null : f.R ? championshipStatus(f.g, f.l, id) : null;
  const rivals = knownRivals(s).filter(r => r.nationId === id);
  const board = id === f.current ? (s.e5?.board ?? []) : [];
  const action = tr.here ? stamp('Visit Town', 'go', 'data-tw-go="town"') : tr.ok ? stamp(id === f.home ? 'Return Home' : 'Review Travel', 'go', `data-tw-act="travel:${id}"`) : stamp('Review Travel', 'off', '', true);
  const right = `<h2 class="hq-title">${esc(auth?.name ?? n.authority)}</h2><div class="hq-scroll">
    <p class="hq-muted">${esc(accessLine(s, id))}</p>
    <h3>Renown</h3>${kv('Total regional Renown', String(f.total(id)))}${kv('Race-earned Renown', String(f.race(id)))}
    <h3>${id === 'N5' ? 'Professional racing' : 'National Championship'}</h3>
    ${id === 'N5' ? `<p>${esc(n.championship)}.</p>${stamp('View Professional', 'nav', 'data-tw-goto="continental|professional"')}`
      : `${kv('Title', esc(profile(id).prestigeName ?? n.championship))}${kv('Status', f.won(id) ? `<span class="hq-ok">Won ${f.g.victories[id]} time${f.g.victories[id] > 1 ? 's' : ''}</span>` : 'Not yet won')}
      ${champ ? `<p class="${champ.ok ? 'hq-ok' : 'hq-cond'}">${esc(champ.ok ? 'Open to your Stable when you race here.' : champ.reason)}</p>` : ''}
      ${stamp('Review Championship', 'nav', `data-tw-goto="continental|championships|champ:${id}"`)}${f.won(id) ? stamp('View Honor', 'nav', 'data-tw-goto="records|honors"') : ''}`}
    <h3>Opportunities</h3>
    ${id === f.current ? kv('Competitions posted', String(board.length)) + stamp('Open Racing Grounds', 'nav', 'data-tw-go="championships"') : `<p class="hq-muted">Competitions are posted at the Racing Grounds while your Stable races in this nation.</p>`}
    ${kv('Known rival Stables', String(rivals.length))}${rivals.length ? stamp('View Rivals', 'nav', `data-tw-goto="rivals|stables|||origin=${id}"`) : ''}
    <h3>Regional access</h3><p class="${tr.ok || tr.here ? '' : 'hq-cond'}">${esc(tr.here ? tr.reason : tr.ok ? 'You may travel here.' : tr.reason)}</p>
    <div>${action}${stamp('View Renown', 'nav', 'data-tw-hq="renown"')}</div></div>`;
  let ov = '';
  const o = ui.overlay?.kind, p = profile(id);
  if (o === 'profile') ov = overlay('Extended National Profile', `<h3>${esc(NATION_NAME[id])}</h3><div class="wd-article">${[['Government', p.government], ['Geography', p.geography], ['Culture', p.culture], ['Racing', p.racing], ['Racing stock', p.beasts]].filter(([, v]) => v && !/not .*specified/i.test(v)).map(([k, v]) => `<h4>${esc(k)}</h4><p>${esc(v)}</p>`).join('')}</div>`);
  if (o === 'breed') ov = overlay('Breed Reference', `<h3>${esc(n.stock[0])}</h3><p>${esc(n.stock[1])}</p><p class="hq-muted">Informational only. Cultural associations do not change which Beasts your Stable may race.</p>`);
  if (o === 'atlas') ov = overlay('Regional Atlas', `<h3>${esc(NATION_NAME[id])}</h3>${n.atlas.map(([k, v]) => kv(k, esc(v))).join('')}${n.cups ? kv('Cups', esc(n.cups)) : ''}<p class="hq-muted">Informational only. These places are not travel destinations, and the venue names here are not playable records.</p>`);
  return {left, right, overlay: ov};
}
// Regional Travel Review (GF-005.01): origin, destination, Home Region and the actual consequences. Travel costs
// nothing and passes no time under the current rules, so the review says so instead of inventing a cost.
export function worldConfirm(c, kind, id) {
  if (kind !== 'travel') return null;
  const {s} = c, f = worldFacts(s), tr = travelStatus(s, id);
  return {title: 'Review Travel', name: `${f.current === id ? 'Stay in' : 'Travel to'} ${NATION_NAME[id]}`, sub: id === f.home ? 'Your Home Region' : 'Regional travel', art: envImg(id, 'tw-art'),
    lines: [`From ${NATION_NAME[f.current]} to ${NATION_NAME[id]}.`, 'Travel takes no Cycle and costs no Gold.'], delta: 0,
    extra: [['Home Region', NATION_NAME[f.home]], ['Racing Grounds', `${SHORT[id]} competitions`], ['Regional purchases', `${FACTIONS[house(id)]?.name ?? SHORT[id]} upgrades`]],
    warn: 'Your Turnout, Staff, Gold and Renown travel with you. Goals in progress continue.', reason: tr.ok ? '' : tr.reason, label: 'Travel', kind: 'go',
    act: {t: 'e5', type: 'm6.selectNation', payload: {nationId: id}},
    receipt: {title: 'Arrived', text: `Your Stable is now racing in ${NATION_NAME[id]}. The Racing Grounds post its competitions.`, link: ['World Map', 'data-tw-go="vaern"']}};
}

// ---------------------------------------------------------------- Continental Racing
export function continentalPage(c) {
  const t = c.ui.tab;
  return t === 'championships' ? championshipsTab(c) : t === 'prestige' ? prestigeTab(c) : t === 'professional' ? professionalTab(c) : continentalOverview(c);
}
function sundaranSummary(f) {
  return f.open('N5') ? '<p class="hq-ok">Sundaran is open to your Stable.</p>' : `<p class="hq-cond">Sundaran opens when all seven ordinary national titles are won (${f.titles} of 7).</p>`;
}
function continentalOverview(c) {
  const {s} = c, f = worldFacts(s);
  const shelf = ORDINARY.map(id => `<button type="button" class="wd-cup ${f.won(id) ? 'wd-won' : ''}" data-tw-tab="championships" data-tw-pick="champ:${id}" title="${esc(profile(id).prestigeName ?? '')}" aria-label="${esc(SHORT[id])}: ${f.won(id) ? 'title won' : 'not won'}">${TROPHY[id]}</button>`).join('');
  const left = `<h2 class="hq-title">Continental Racing</h2><div class="wd-still" aria-hidden="true">&#127942;</div>
    <div class="wd-shelf">${shelf}</div>
    ${kv('National titles', `${f.titles} / 7`)}${kv('Renown earned', String(f.renown))}${kv('Home Region', esc(NATION_NAME[f.home]))}${kv('Current location', esc(NATION_NAME[f.current]))}${kv('Accessible nations', `${NATION_ORDER.filter(f.open).length} / 8`)}
    ${sundaranSummary(f)}<div>${stamp('View Renown', 'nav', 'data-tw-hq="renown"')}${stamp('View Honors', 'nav', 'data-tw-goto="records|honors"')}</div>`;
  const local = !f.R || f.current === 'N5' ? null : championshipStatus(f.g, f.l, f.current);
  const posted = (s.e5?.board ?? []).filter(d => d.m6?.special).length;
  const panel = (tab, title, icon, body) => `<button type="button" class="hq-item wd-panel" data-tw-tab="${tab}"><span class="wd-panel-ico" aria-hidden="true">${icon}</span><span><b>${esc(title)}</b><br><small>${body}</small></span></button>`;
  const right = `<h2 class="hq-title">Competition</h2><div class="hq-scroll">
    ${panel('championships', 'National Championships', '&#9813;', esc(`${f.titles} of 7 titles won.${local ? ' ' + (local.ok ? 'Your local Championship is open.' : local.reason) : ''}`))}
    ${panel('prestige', 'Prestige Events', '&#9733;', esc(posted ? `${posted} special event${posted > 1 ? 's' : ''} posted at your Racing Grounds.` : 'Invitationals and signature events.'))}
    ${panel('professional', 'Professional Racing', '&#9875;', esc(f.open('N5') ? 'The Sundaran leagues.' : 'The Sundaran leagues: reference only until Sundaran opens.'))}
    <p class="hq-muted">${f.titles ? 'Every title adds to your Stable’s standing across Vaern.' : 'Every great Stable starts with its home title.'}</p></div>`;
  return {left, right};
}
function championshipRows(c) {
  const {s} = c, f = worldFacts(s);
  return ORDINARY.map(id => {
    const st = f.R ? championshipStatus(f.g, f.l, id) : {ok: false, reason: ''}, def = id === f.current ? (s.e5?.board ?? []).find(d => d.m6?.type === 'prestige') : null;
    return {id, name: profile(id).prestigeName ?? NATIONS[id].championship, st, def, won: f.won(id), wins: f.g?.victories?.[id] ?? 0, race: f.race(id)};
  });
}
function championshipsTab(c) {
  const {s, ui} = c, f = worldFacts(s), rows = championshipRows(c);
  const selId = ui.sel.champ && rows.some(r => r.id === ui.sel.champ) ? ui.sel.champ : rows.some(r => r.id === f.home) ? f.home : rows[0].id, sel = rows.find(r => r.id === selId);
  const lines = rows.map(r => item('champ', r.id, r.id === selId, {thumb: crest(r.id), name: r.name, sub: `${SHORT[r.id]} · ${r.race} / ${REGION_UNLOCK} race-earned Renown`, note: trophyMark(s, r.id)}));
  const left = `<h2 class="hq-title">National Championships</h2>${kv('Distinct titles', `${f.titles} / 7`)}${list(lines, 'No Championships.')}`;
  const venues = WORLD_CONTENT.prestigeVenueNames[sel.id] ?? [];
  const here = sel.id === f.current, g = f.g;
  const recur = g && sel.won ? (g.cycle >= g.championshipNext[sel.id] ? 'Offered again now' : `Offered again after Cycle ${g.championshipNext[sel.id]}`) : 'Offered until first won';
  const right = `<h2 class="hq-title">${esc(sel.name)}</h2>${envImg(sel.id)}<div class="hq-scroll">
    ${kv('Host', esc(NATION_NAME[sel.id]))}${kv('Authority', esc(FACTIONS[house(sel.id)]?.name ?? ''))}${kv('Venues', esc(venues.filter((v, i, a) => a.indexOf(v) === i).join(', ')))}${kv('Races', String(SERIES_LENGTH('prestige')))}
    <h3>Qualification</h3><div class="hq-kv"><span>Race-earned regional Renown</span><b>${sel.race} / ${REGION_UNLOCK}</b></div>${kv('Total regional Renown', String(f.total(sel.id)))}
    ${kv('Recurrence', esc(`${recur} (every ${CHAMPIONSHIP_COOLDOWN} completed Series after a victory)`))}${kv('Titles won', String(sel.wins))}
    <p class="${sel.st.ok ? 'hq-ok' : 'hq-cond'}">${esc(sel.st.ok ? (here ? (sel.def ? 'Posted at your Racing Grounds.' : 'Qualified.') : 'Qualified: travel here to enter.') : sel.st.reason)}</p>
    <div>${stamp('Review Championship', 'nav', 'data-tw-ov="champ"')}${here && sel.def ? stamp('Open Racing Grounds', 'go', `data-tw-goto="championships|competitions|comp:${esc(sel.def.id)}"`) : ''}${nationLink(sel.id)}${stamp('View Renown', 'nav', 'data-tw-hq="renown"')}${sel.won ? stamp('View Honor', 'nav', 'data-tw-goto="records|honors"') : ''}</div></div>`;
  let ov = '';
  if (ui.overlay?.kind === 'champ') {
    const d = sel.def?.offer?.value;
    ov = overlay('Review Championship', `<h3>${esc(sel.name)}</h3>${kv('Host', esc(NATION_NAME[sel.id]))}${kv('Authority', esc(FACTIONS[house(sel.id)]?.name ?? ''))}${kv('Format', `${SERIES_LENGTH('prestige')} races`)}
      ${d ? kv('Entry fee', `${d.entryFee} Gold`) + kv('Field', `${d.fieldSize} Turnouts`) : '<p class="hq-muted">Entry terms are posted at the host’s Racing Grounds when the Championship is offered to your Stable.</p>'}
      ${kv('Requirement', `${REGION_UNLOCK} race-earned ${SHORT[sel.id]} Renown (yours: ${sel.race})`)}${kv('Reward', 'The national title and its trophy')}
      <p class="hq-muted">Entering never spends Renown. Registration, Turnout selection and the race itself happen at the Racing Grounds.</p>`);
  }
  return {left, right, overlay: ov};
}
const SIG_KINDS = ['buyin', 'drag', 'pinks', 'joust', 'arena'];
function prestigeRows(c) {
  const {s} = c, f = worldFacts(s), board = s.e5?.board ?? [];
  const posted = kind => board.find(d => d.m6?.special?.kind === kind && (kind !== 'invitational' || true));
  const inv = ORDINARY.map(id => {
    const st = f.R ? invitationalStatus(f.g, f.l, id) : {ok: false, reason: ''}, def = id === f.current ? board.find(d => d.m6?.special?.kind === 'invitational' && d.m6.special.factionId === house(id)) : null;
    return {id: 'inv-' + id, kind: 'invitational', type: 'Invitational', name: specialName('invitational', house(id), id, 0), host: id, hostName: NATION_NAME[id], def, ok: st.ok, reason: st.reason,
      status: def ? 'Posted at your Racing Grounds' : st.ok ? (id === f.current ? 'Qualified' : 'Qualified: travel here to enter') : st.reason,
      req: `${INVITATIONAL_UNLOCK} total ${SHORT[id]} Renown (yours: ${f.total(id)})`, recur: `Offered again ${INVITATIONAL_COOLDOWN} completed Series after you run it`, rule: SPECIALS.invitational};
  });
  const sig = SIG_KINDS.map(kind => {
    const def = posted(kind), rule = SPECIALS[kind];
    return {id: 'sig-' + kind, kind, type: 'Signature Event', name: rule.label, host: null, hostName: 'Racing Grounds of every nation', def, ok: !!def,
      status: def ? `Posted at your Racing Grounds as ${def.offer.value.name}` : f.w?.introCompleted ? (rule.slot === 'rotation' ? 'Not posted at present (on rotation)' : 'Posted with each new board') : 'Posted after your introductory Series',
      req: 'Open to your Stable after the introductory Series', recur: rule.slot === 'rotation' ? 'Two rotation events are posted with each board' : 'Posted with every board', rule};
  });
  return [...inv, ...sig];
}
function prestigeTab(c) {
  const {s, ui} = c, all = prestigeRows(c), fl = c.filter(), reg = fl.region ?? 'all', type = fl.type ?? 'all', sort = fl.sort ?? 'avail';
  let rows = all.filter(r => (reg === 'all' || r.host === reg || (!r.host && reg === worldFacts(s).current)) && (type === 'all' || r.type === type));
  rows = [...rows].sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'region' ? String(a.host ?? 'Z').localeCompare(String(b.host ?? 'Z')) || a.name.localeCompare(b.name) : (Number(!!b.def) - Number(!!a.def)) || (Number(b.ok) - Number(a.ok)) || a.name.localeCompare(b.name));
  const changed = reg !== 'all' || type !== 'all' || sort !== 'avail';
  const filt = filters([['region', 'Region', [['all', 'All Nations'], ...NATION_ORDER.map(id => [id, SHORT[id]])], reg], ['type', 'Type', [['all', 'All Events'], ['Invitational', 'Invitationals'], ['Signature Event', 'Signature Events']], type], ['sort', 'Sort', [['avail', 'Availability'], ['name', 'Name'], ['region', 'Region']], sort]], changed);
  const selId = ui.sel.event && rows.some(r => r.id === ui.sel.event) ? ui.sel.event : rows[0]?.id, sel = rows.find(r => r.id === selId);
  const thumb = r => r.host ? crest(r.host) : `<span class="hq-thumb tw-glyph" aria-hidden="true">&#9733;</span>`;
  const lines = rows.map(r => item('event', r.id, r.id === selId, {thumb: thumb(r), name: r.name, sub: `${r.type} · ${r.host ? SHORT[r.host] : 'Every nation'}`, note: r.def ? '<span class="hq-ok">Posted</span>' : r.ok ? '<span class="hq-ok">Qualified</span>' : ''}));
  const left = `<h2 class="hq-title">Prestige Events</h2>${filt}${list(lines, 'No events match these filters.')}${!rows.length ? stamp('Clear Filters', 'nav', 'data-tw-reset') : ''}`;
  const right = sel ? `<h2 class="hq-title">${esc(sel.name)}</h2><div class="hq-scroll"><p><b>${esc(sel.type)}</b> · ${esc(sel.hostName)}</p><p class="hq-feature">${esc(sel.rule.blurb)}</p>
      ${kv('Races', String(sel.rule.races))}${kv('Entry fee', sel.rule.fee ? `${sel.rule.fee}× a regular Series entry` : 'None')}${sel.rule.format ? kv('Format', sel.rule.format === 'Pure' ? 'Honors' : esc(sel.rule.format)) : ''}${sel.rule.fieldSize ? kv('Field', `${sel.rule.fieldSize} Turnouts`) : ''}
      ${kv('Requirement', esc(sel.req))}${kv('Recurrence', esc(sel.recur))}
      <p class="${sel.def || sel.ok ? 'hq-ok' : 'hq-cond'}">${esc(sel.status)}</p>
      <div>${sel.def ? stamp('Open Racing Grounds', 'go', `data-tw-goto="championships|competitions|comp:${esc(sel.def.id)}"`) : ''}${sel.host ? stamp('View Host Nation', 'nav', `data-tw-goto="world|${sel.host}"`) : ''}${stamp('View Renown', 'nav', 'data-tw-hq="renown"')}</div></div>`
    : `<h2 class="hq-title">Prestige Events</h2>${empty('No events match these filters.')}`;
  return {left, right};
}
function professionalTab(c) {
  const {s, ui} = c, f = worldFacts(s), selId = ui.sel.league && LEAGUES.some(l => l.id === ui.sel.league) ? ui.sel.league : 'challenge', sel = LEAGUES.find(l => l.id === selId);
  const chev = n => '&#9650;'.repeat(n);
  const lines = LEAGUES.map(l => item('league', l.id, l.id === selId, {thumb: `<span class="hq-thumb tw-glyph wd-chev wd-${l.trim.toLowerCase()}" aria-hidden="true">${chev(l.chevrons)}</span>`, name: l.name, sub: l.scope, note: '—'}));
  const left = `<h2 class="hq-title">Professional Racing</h2>${envImg('N5')}${kv('Sundaran access', f.open('N5') ? '<span class="hq-ok">Open</span>' : `${f.titles} / 7 titles`)}${kv('League membership', '—')}
    ${list(lines, '')}<div>${stamp('View Sundaran League', 'nav', 'data-tw-goto="world|N5"')}</div>`;
  const right = `<h2 class="hq-title">${esc(sel.name)}</h2><div class="hq-scroll"><p class="st-center wd-chev wd-${sel.trim.toLowerCase()} wd-chev-big" aria-hidden="true">${chev(sel.chevrons)}</p>
    <p>${esc(sel.text)}</p>${kv('Authority', 'Sundaran Racing Commission')}${kv('Scope', esc(sel.scope))}
    <h3>Standings</h3><p class="hq-muted">Standings unavailable: the Sundaran leagues are not yet part of your Stable’s racing.</p>
    <h3>Calendar</h3><p class="hq-muted">No league calendar is published.</p>
    <h3>Advancement</h3><p>Promotion and relegation between the three tiers. Your Stable holds no league position.</p>
    <div>${stamp('Review League Conditions', 'nav', 'data-tw-ov="conditions"')}${stamp(f.open('N5') ? 'Open Racing Grounds' : 'View Progression', 'nav', f.open('N5') ? (f.current === 'N5' ? 'data-tw-go="championships"' : 'data-tw-goto="world|N5"') : 'data-tw-tab="championships"')}</div></div>`;
  const ov = ui.overlay?.kind === 'conditions' ? overlay('League Conditions', `<h3>Sundaran Racing Commission</h3>${LEAGUE_CONDITIONS.map(t => `<p>${esc(t)}</p>`).join('')}<p class="hq-muted">Points, season length, league size and entry requirements are not yet set.</p>`) : '';
  return {left, right, overlay: ov};
}

// ---------------------------------------------------------------- Rival Stables
const PALETTE = ['#7d0f1a', '#2f5d9a', '#3f7a2a', '#5b3a7a', '#a8641c', '#2c4f6e', '#4a4a4a', '#8a2a5a'];
const hashOf = str => [...String(str)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
// A rival's emblem: a fixed shape and colours from its identity (rivals carry no heraldry of their own yet).
export function rivalCrest(id, cls = 'hq-thumb') {
  const shapes = Object.keys(EMBLEM_SHAPES), h = hashOf(id), p = PALETTE[h % PALETTE.length], sec = ['#f6dc9c', '#ffffff', '#e8c76a'][(h >> 4) % 3];
  return `<span class="${cls} wd-rcrest">${emblemSvg(shapes[(h >> 8) % shapes.length], p, sec)}</span>`;
}
// Known persistent rivals: every regular team the Stable has met or is meeting (a face exists once frozen into a Series).
export function knownRivals(s) {
  const faces = s.m6?.rivalry?.faces ?? {}, x = s.championshipFoundation?.instances?.[s.championshipFoundation?.activeId];
  const upcoming = new Set(Object.values(x?.m6?.names ?? {}).filter(n => n.kind === 'persistent').map(n => n.organizationId));
  return Object.entries(faces).map(([id, f]) => ({id, ...f, org: s.m6.rivals?.[f.nationId]?.organizations?.find(p => p.id === id) ?? null, upcoming: upcoming.has(id)}));
}
const rivalPortrait = (r, cls) => { let img = ''; try { img = portraitImg({role: 'driver', ancestry: r.ancestryId, sex: hashOf('sex:' + r.id) % 2 ? 'female' : 'male', nation: r.nationId, key: r.id + r.heirs}, cls); } catch { img = ''; } return img || `<span class="${cls} tw-initials" aria-hidden="true">${esc(r.driver.split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>`; };
const recordLine = r => r.ahead + r.behind ? `You finished ahead in ${r.behind} of ${r.ahead + r.behind} shared races` : 'No shared races finished yet';
const reasonOf = r => r.upcoming ? 'In your current Series' : r.grudge ? GRUDGES[r.grudge] : r.met ? `${r.met} Series together` : 'Known rival';
// The rival's hidden Staff, Fittings and Mastery package (plan S1, D1): the frozen one in the current
// Series, else what the team fields at its nation's tier on Hard.
function rivalProgram(s, r) {
  const x = s.championshipFoundation?.instances?.[s.championshipFoundation?.activeId];
  const eid = r.upcoming ? Object.entries(x?.m6?.names ?? {}).find(([, n]) => n.organizationId === r.id)?.[0] : null;
  const frozen = eid ? x?.m6?.shadow?.[eid] : null;
  if (frozen) return {sum: shadowSummary(frozen), note: 'As entered in your current Series.'};
  const tier = s.m6?.rivals?.[r.nationId]?.tier ?? 'dustroad';
  return {sum: shadowSummary(shadowPackage({tier, difficulty: 'hard', focus: shadowFocus(r.id, r.style), kind: 'signature', style: r.style})), note: 'Estimated for a Series in its home nation on Hard.'};
}
const programBlock = (s, r) => { const {sum, note} = rivalProgram(s, r); return sum ? `<h3>Racing Program</h3>${kv('Program', esc(sum.name))}<p class="hq-muted">${esc(sum.text)}</p>${kv('Top speed', '+' + sum.top + '%')}${kv('Grip', '+' + sum.grip + '%')}<p class="hq-muted">${esc(note)}</p>` : ''; };
export function rivalsPage(c) {
  const t = c.ui.tab;
  return t === 'stables' ? stablesTab(c) : t === 'encounters' ? encountersTab(c) : rivalsOverview(c);
}
function rivalsOverview(c) {
  const {s} = c, all = knownRivals(s), f = worldFacts(s), x = s.championshipFoundation?.instances?.[s.championshipFoundation?.activeId];
  const featured = [...all].sort((a, b) => Number(b.upcoming) - Number(a.upcoming) || b.grudge - a.grudge || b.met - a.met || a.team.localeCompare(b.team)).slice(0, 3);
  const left = `<h2 class="hq-title">Rival Stables</h2><div class="wd-still" aria-hidden="true">&#9876;</div>
    ${kv('Known rival Stables', String(all.length))}${kv('Nations represented', String(new Set(all.map(r => r.nationId)).size))}${kv('In your current Series', x ? String(all.filter(r => r.upcoming).length) : '—')}
    ${kv('Operating region', esc(NATION_NAME[f.current]))}
    <div>${stamp('View Regional Rivals', 'nav', `data-tw-goto="rivals|stables|||origin=${f.current}"`)}${stamp('View All Rival Stables', 'nav', 'data-tw-goto="rivals|stables|||origin=all"')}</div>
    ${all.length ? '' : '<p class="hq-muted">You will meet the regular teams of each nation in your first Series there.</p>'}`;
  const card = r => `<button type="button" class="hq-item tw-item" data-tw-goto="rivals|stables|rival:${esc(r.id)}"><span class="tw-li">${rivalCrest(r.id)}<span><b>${esc(r.team)}</b><br><small class="tw-sub">${esc(SHORT[r.nationId] ?? '')} · ${esc(reasonOf(r))}</small></span></span><small></small></button>`;
  const up = all.filter(r => r.upcoming);
  const right = `<h2 class="hq-title">Notable Rivals</h2><div class="hq-scroll">${featured.length ? featured.map(card).join('') : empty('No rival Stables known yet.')}
    <h3>Upcoming Encounters</h3>${x ? `<p><b>${esc(x.offer.value.name)}</b></p>${up.length ? up.map(r => `<p>${esc(r.team)} · ${esc(billed(r.driver, r.nickname))}</p>`).join('') : '<p class="hq-muted">No known rival Stables in this Series: the field is local entrants.</p>'}${stamp('View Current Series', 'nav', 'data-tw-goto="championships|current"')}`
      : `<p class="hq-muted">Your Stable is not entered in a Series.</p>${stamp('Open Racing Grounds', 'nav', 'data-tw-go="championships"')}`}
    ${stamp('View Encounters', 'nav', 'data-tw-tab="encounters"')}</div>`;
  return {left, right};
}
function stablesTab(c) {
  const {s, ui} = c, all = knownRivals(s), fl = c.filter(), origin = fl.origin ?? 'all', sort = fl.sort ?? 'name';
  let rows = all.filter(r => origin === 'all' || r.nationId === origin);
  rows = [...rows].sort((a, b) => sort === 'origin' ? String(a.nationId).localeCompare(String(b.nationId)) || a.team.localeCompare(b.team) : a.team.localeCompare(b.team));
  const filt = filters([['origin', 'Origin', [['all', 'All Known Nations'], ...NATION_ORDER.map(id => [id, SHORT[id]])], origin], ['sort', 'Sort', [['name', 'Name'], ['origin', 'Origin']], sort]], origin !== 'all' || sort !== 'name');
  const selId = ui.sel.rival && rows.some(r => r.id === ui.sel.rival) ? ui.sel.rival : rows[0]?.id, sel = rows.find(r => r.id === selId);
  const lines = rows.map(r => item('rival', r.id, r.id === selId, {thumb: rivalCrest(r.id), name: r.team, sub: `${SHORT[r.nationId] ?? ''} · ${STYLES[r.style]?.name ?? ''}`, note: r.upcoming ? '<span class="hq-ok">Current</span>' : ''}));
  const left = `<h2 class="hq-title">Known Rival Stables</h2>${filt}${list(lines, all.length ? 'No rival Stables from this nation are known.' : 'No rival Stables known yet.')}`;
  if (!sel) return {left, right: `<h2 class="hq-title">Rival Stables</h2>${empty(all.length ? 'Nothing selected.' : 'You will meet the regular teams of each nation in your first Series there.')}`};
  const right = `<h2 class="hq-title">${esc(sel.team)}</h2><div class="tw-prof">${rivalCrest(sel.id, 'tw-art')}<div>${kv('Origin', esc(NATION_NAME[sel.nationId] ?? '—'))}${kv('Racing style', esc(STYLES[sel.style]?.name ?? '—'))}<p class="hq-muted">${esc(STYLES[sel.style]?.text ?? '')}</p></div></div>
    <div class="hq-scroll"><h3>Known Driver</h3><div class="hq-row">${rivalPortrait(sel, 'hq-thumb')}<span><b>${esc(billed(sel.driver, sel.nickname))}</b><br><small>Age ${sel.age}${sel.heirs ? ` · driver no. ${sel.heirs + 1} to lead the team` : ''}${sel.out ? ' · hurt: a reserve drives next' : ''}</small></span></div>
    ${programBlock(s, sel)}
    <h3>Sporting Record</h3>${kv('Series against you', String(sel.met))}<p>${esc(recordLine(sel))}.</p>${kv('Wrecked your Turnout', String(sel.theyWrecked))}${kv('Wrecked by you', String(sel.youWrecked))}${kv('Standing between you', esc(GRUDGES[sel.grudge]))}
    <h3>Current Participation</h3><p>${sel.upcoming ? 'Racing in your current Series.' : 'Not in your current Series.'}</p>
    <div>${stamp('Review Known Turnout', 'nav', 'data-tw-ov="turnout"')}${nationLink(sel.nationId)}${stamp('View Encounters', 'nav', `data-tw-tab="encounters" data-tw-pick="enc:${esc(sel.id)}"`)}${sel.upcoming ? stamp('View Current Series', 'nav', 'data-tw-goto="championships|current"') : ''}</div></div>`;
  let ov = '';
  if (ui.overlay?.kind === 'turnout') {
    const o = sel.org, beast = (b, i) => { let a = null; try { a = pickArt('Beast', {species: b.speciesId, variant: 'base', key: sel.id + i}); } catch { a = null; } return `<div class="wd-pos">${a ? `<img class="tw-art" src="${a.src}" alt="">` : '<span class="tw-art tw-glyph tw-glyph-big" aria-hidden="true">&#9822;</span>'}<b>${esc(b.name)}</b><small>Beast ${i + 1}</small></div>`; };
    let ch = null; try { ch = pickArt('Chariot', {nation: sel.nationId, variant: 'basic', key: sel.id}); } catch { ch = null; }
    ov = overlay('Known Turnout', o ? `<h3>${esc(sel.team)}</h3><p class="hq-muted">Last known configuration, as fielded against your Stable.</p><div class="wd-turnout">
      <div class="wd-pos">${rivalPortrait(sel, 'tw-art')}<b>${esc(billed(sel.driver, sel.nickname))}</b><small>Driver</small></div>
      <div class="wd-pos">${ch ? `<img class="tw-art" src="${ch.src}" alt="">` : '<span class="tw-art tw-glyph tw-glyph-big" aria-hidden="true">&#9965;</span>'}<b>${esc(o.chariot.name)}</b><small>Chariot</small></div>
      ${o.beasts.slice(0, 2).map(beast).join('')}</div><p class="hq-muted">Attributes and condition are not disclosed.</p>` : '<p class="hq-muted">No Turnout details are known.</p>');
  }
  return {left, right, overlay: ov};
}
function encountersTab(c) {
  const {s, ui} = c, all = knownRivals(s), x = s.championshipFoundation?.instances?.[s.championshipFoundation?.activeId], p = c.pres ?? {};
  const up = all.filter(r => r.upcoming), past = all.filter(r => r.met > 0).sort((a, b) => a.team.localeCompare(b.team));
  const selId = ui.sel.enc && all.some(r => r.id === ui.sel.enc) ? ui.sel.enc : up[0]?.id ?? past[0]?.id, sel = all.find(r => r.id === selId);
  const row = r => item('enc', r.id, r.id === selId, {thumb: rivalCrest(r.id), name: r.team, sub: SHORT[r.nationId] ?? '', note: r.grudge ? esc(GRUDGES[r.grudge]) : ''});
  const left = `<h2 class="hq-title">Encounters</h2>
    <h3>Current competition</h3>${x ? `<p><b>${esc(x.offer.value.name)}</b> · ${esc(NATION_NAME[x.m6?.nationId] ?? '')}</p>${stamp('View Current Series', 'nav', 'data-tw-goto="championships|current"')}` : `<p class="hq-muted">No Series under way.</p>${stamp('Open Racing Grounds', 'nav', 'data-tw-go="championships"')}`}
    ${x ? `<h3>Rivals in this Series</h3>${up.length ? `<div class="hq-list">${up.map(row).join('')}</div>` : '<p class="hq-muted">Only local entrants in this field.</p>'}` : ''}
    <h3>Previously Encountered</h3>${list(past.map(row), 'No recorded encounters yet.')}`;
  if (!sel) return {left, right: `<h2 class="hq-title">Head to Head</h2>${empty('No recorded encounters yet.')}<p class="hq-muted">Every race against a regular team is remembered here.</p>`};
  const news = (s.m6?.rivalry?.log ?? []).filter(l => l.includes(sel.team)).slice(0, 4);
  const right = `<h2 class="hq-title">Head to Head</h2><div class="wd-vs"><span class="wd-vs-side">${p.emblem ? emblemSvg(p.emblem, p.primary, p.secondary) : ''}<b>${esc(s.career.name)}</b></span><span class="wd-vs-text">VS</span><span class="wd-vs-side">${rivalCrest(sel.id, 'wd-vs-crest')}<b>${esc(sel.team)}</b></span></div>
    <div class="hq-scroll">${kv('Series together', String(sel.met))}<p>${esc(recordLine(sel))}.</p>${kv('They wrecked you', String(sel.theyWrecked))}${kv('You wrecked them', String(sel.youWrecked))}${kv('Standing between you', esc(GRUDGES[sel.grudge]))}
    <h3>Significant events</h3>${news.length ? news.map(l => `<p>${esc(l)}</p>`).join('') : '<p class="hq-muted">No significant events recorded.</p>'}
    <h3>Next meeting</h3><p>${sel.upcoming ? `In your current Series, ${esc(x.offer.value.name)}.` : 'Unknown.'}</p>
    <div>${stamp('View Rival Stable', 'nav', `data-tw-tab="stables" data-tw-pick="rival:${esc(sel.id)}"`)}</div></div>`;
  return {left, right};
}

export const WORLD_PAGES = Object.freeze({
  world: {label: 'Nations', tabs: NATIONS_TABS, build: nationsPage, confirm: worldConfirm},
  continental: {label: 'Continental Racing', tabs: CONTINENTAL_TABS, build: continentalPage},
  rivals: {label: 'Rival Stables', tabs: RIVALS_TABS, build: rivalsPage},
});
