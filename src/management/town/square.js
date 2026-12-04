// Town Square (Game Flow Bible v1.0 GF-004.01): Overview, Noticeboard and News. Read-only: notices are built
// from opportunities that really exist in the career (posted special events, offered Invitationals and
// Championships, regional and unique market stock, regional recruits) and link to the establishment that handles
// them. News is race reports from the Stable's own completed Series, rival news and signings the career keeps,
// and authored features from the Vaern canon. Nothing is generated or invented here.
import {esc, stamp, art, kv, empty, item, list, filters} from './common.js';
import {NATION_NAME} from '../hq/text.js';
import {WORLD_CONTENT} from '../../career/m6/world-content.generated.js';
import {FACTIONS} from '../hq/factions-content.js';
import {factionTotal} from '../../career/renown/ledger.js';
import {competitions} from './grounds.js';
import {candidates} from './recruit.js';

export const SQUARE_TABS = Object.freeze([['overview', 'Overview'], ['notices', 'Noticeboard'], ['news', 'News']]);
const MOTTO = {N2: 'Two Crowns. One Kingdom.'};
const NOTICE_CATS = ['Competitions', 'Commercial', 'Recruitment', 'Services', 'Events', 'General'];
const NEWS_CATS = ['Race Reports', 'Racing Community', 'Regional News', 'Features'];
const GLYPH = {Competitions: '&#127942;', Commercial: '&#9878;', Recruitment: '&#9876;', Services: '&#9877;', Events: '&#9733;', General: '&#9998;'};

const sentence = t => String(t ?? '').split(/(?<=\.)\s/)[0];
export function regionIntro(id) {
  const p = WORLD_CONTENT.profiles.find(p => p.id === id); if (!p) return '';
  const words = [p.government, p.culture, p.racing, p.beasts].map(sentence).filter(t => t && !/not (unambiguously )?specified/i.test(t)).join(' ').split(/\s+/);
  return words.length > 60 ? words.slice(0, 60).join(' ').replace(/[,;:]?$/, '…') : words.join(' ');
}

export function notices(c) {
  const {s, v} = c, out = [], region = s.m6?.world?.currentNation ?? s.m6?.owner?.startingNation, issuer = FACTIONS['house-' + region]?.name ?? 'Racing Authority';
  for (const x of competitions(c)) {
    if (x.category === 'Ordinary Series') continue;
    out.push({id: 'comp:' + x.id, cat: 'Competitions', title: x.name, issuer, text: x.special?.blurb ?? (x.category === 'Championships' ? 'The national Championship is open to qualified Stables.' : 'A special event has been posted at the Racing Grounds.'), avail: x.status, link: ['Visit Racing Grounds', `data-tw-goto="championships|competitions|comp:${x.id}"`], eligible: x.open});
  }
  const r = v.registries ?? {}, regional = Object.keys(s.m6?.market?.regional?.offers ?? {}).map(id => r.marketOffers?.[id]).filter(o => o?.available);
  const goods = regional.filter(o => ['beast', 'chariot', 'equipment'].includes(o.category));
  if (goods.length) out.push({id: 'regional-market', cat: 'Commercial', title: 'Regional Stock at the Marketplace', issuer: 'Marketplace traders', text: `${goods.length} limited offer${goods.length > 1 ? 's' : ''} of local racing stock and equipment, here until the next renewal.`, avail: 'Until stock sells out', link: ['Visit Marketplace', `data-tw-goto="markets|${goods[0].category === 'beast' ? 'beasts' : goods[0].category === 'chariot' ? 'chariots' : 'gear'}"`], eligible: true});
  const unique = Object.values(r.marketOffers ?? {}).filter(o => o.available && s.m6?.identities?.[o.id]?.m6Purpose === 'faction-unique');
  if (unique.length) out.push({id: 'unique', cat: 'Commercial', title: 'Unique Stock Offered', issuer: 'A racing house', text: `${unique.length} offer${unique.length > 1 ? 's' : ''} reserved for Stables in good standing.`, avail: 'Limited', link: ['Visit Marketplace', `data-tw-goto="markets|${unique[0].category === 'beast' ? 'beasts' : 'chariots'}"`], eligible: true});
  const recruits = [...candidates(c, 'drivers'), ...candidates(c, 'staff')].filter(x => x.regional);
  if (recruits.length) out.push({id: 'regional-recruits', cat: 'Recruitment', title: 'Local Talent Seeking Work', issuer: 'Recruitment Hall', text: `${recruits.length} local candidate${recruits.length > 1 ? 's' : ''} from the regional circuit.`, avail: 'Until the next renewal', link: ['Visit Recruitment Hall', `data-tw-goto="recruitment|${recruits[0].role === 'Driver' ? 'drivers' : 'staff'}|${recruits[0].role === 'Driver' ? 'drivers' : 'staff'}:${recruits[0].id}"`], eligible: !recruits[0].reason});
  return out;
}

export function news(c) {
  const {s} = c, out = [];
  for (const r of [...(s.m6?.summaries ?? [])].reverse()) out.push({id: 'race:' + r.id, cat: 'Race Reports', region: r.nationId, title: r.won ? `${s.career.name} Claims the ${r.name}` : r.withdrawal ? `${s.career.name} Withdraws from the ${r.name}` : `${r.name}: ${s.career.name} Finishes ${ordinal(r.placement)}`, source: 'WBNT Racing Desk', body: `${s.career.name} ${r.withdrawal ? 'left the ' + r.name + ' early' : `finished the ${r.name} in ${ordinal(r.placement)} place`}, with ${r.raceWins} race win${r.raceWins === 1 ? '' : 's'} and ${r.podiums} podium${r.podiums === 1 ? '' : 's'} from ${r.starts} start${r.starts === 1 ? '' : 's'}.${r.dnf ? ` ${r.dnf} race${r.dnf > 1 ? 's' : ''} ended early.` : ''}`, link: ['View Honor', 'data-tw-go="records"']});
  for (const [i, l] of (s.m6?.rivalry?.log ?? []).slice(0, 8).entries()) out.push({id: 'rival:' + i, cat: 'Racing Community', region: null, title: String(l).split(/[.:]/)[0], source: 'WBNT Racing Desk', body: String(l), link: ['View Rival Stables', 'data-tw-go="rivals"']});
  for (const [i, e] of (s.m6?.signings?.history ?? []).slice(0, 6).entries()) out.push({id: 'sign:' + i, cat: 'Racing Community', region: null, title: `${e.name} Joins ${e.team}`, source: 'WBNT Racing Desk', body: `${e.name} has signed with ${e.team} ahead of the ${e.series}.`});
  for (const p of WORLD_CONTENT.profiles) out.push({id: 'feature:' + p.id, cat: 'Features', region: p.id, title: `Racing in the ${p.name}`, source: 'WBNT Sporting Features', body: [p.racing, p.beasts].filter(Boolean).join(' '), undated: true});
  return out;
}
const ordinal = n => !Number.isFinite(n) ? 'an unrecorded' : n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] ?? ['th', 'st', 'nd', 'rd'][n % 100] ?? 'th');

export function squarePage(c) {
  const t = c.ui.tab;
  return t === 'notices' ? noticePage(c) : t === 'news' ? newsPage(c) : overview(c);
}

function overview(c) {
  const {s} = c, region = s.m6?.world?.currentNation ?? s.m6?.owner?.startingNation, fac = 'house-' + region, R = s.m6?.renown;
  const ns = notices(c), nw = news(c).filter(n => !n.undated);
  const left = `<h2 class="hq-title">The Town Square</h2><p class="hq-muted" style="text-align:center">${esc(NATION_NAME[region] ?? 'Home Region')}</p><img class="tw-scene" src="${art('ov-square')}" alt="The Town Square">
    <p class="hq-feature">${esc(regionIntro(region))}</p>${MOTTO[region] ? `<p style="text-align:center"><i>“${esc(MOTTO[region])}”</i></p>` : ''}
    ${kv('Racing authority', esc(FACTIONS[fac]?.name ?? '—'))}${R ? kv('Regional Renown', String(factionTotal(R.ledger, fac))) : ''}${stamp('View Regional Renown', 'nav', 'data-tw-hq="renown"')}`;
  const right = `<h2 class="hq-title">Local Opportunities</h2><div class="hq-scroll">
    ${ns.length ? ns.slice(0, 3).map(n => `<div class="hq-row"><span class="hq-thumb tw-glyph" aria-hidden="true">${GLYPH[n.cat]}</span><span><b>${esc(n.title)}</b><br><small>${esc(n.cat)} · ${esc(n.avail)}</small></span>${stamp('Review', 'nav', `data-tw-tab="notices" data-tw-pick="notice:${esc(n.id)}"`)}</div>`).join('') : '<p class="hq-muted">All is quiet in the square. No special announcements today; the Marketplace, Recruitment Hall and Racing Grounds are open as usual.</p>'}
    ${stamp('View Noticeboard', 'nav', 'data-tw-tab="notices"')}
    <h3>Latest News</h3>${nw.length ? nw.slice(0, 3).map(n => `<div class="hq-row"><img class="hq-thumb" src="${art('wbnt-logo')}" alt=""><span><b>${esc(n.title)}</b><br><small>${esc(n.cat)}</small></span>${stamp('Read', 'nav', `data-tw-tab="news" data-tw-pick="news:${esc(n.id)}"`)}</div>`).join('') : '<p class="hq-muted">No recent news to report.</p>'}
    ${stamp('View News', 'nav', 'data-tw-tab="news"')}</div>`;
  return {left, right};
}

function noticePage(c) {
  const {ui} = c, f = c.filter(), all = notices(c);
  const rows = all.filter(n => !f.cat || f.cat === 'all' || n.cat === f.cat);
  const fl = filters([['cat', 'Category', [['all', 'All'], ...NOTICE_CATS.map(k => [k, k])], f.cat ?? 'all']], (f.cat ?? 'all') !== 'all');
  const selId = ui.sel.notice && rows.some(n => n.id === ui.sel.notice) ? ui.sel.notice : rows[0]?.id, sel = rows.find(n => n.id === selId);
  const lines = rows.map(n => item('notice', n.id, n.id === selId, {thumb: `<span class="hq-thumb tw-glyph" aria-hidden="true">${GLYPH[n.cat]}</span>`, name: n.title, sub: `${n.cat} · ${n.issuer}`, note: esc(n.avail), off: !n.eligible}));
  const left = `<h2 class="hq-title">Noticeboard</h2>${fl}${list(lines, all.length ? 'No matching notices.' : 'Nothing new on the Noticeboard.')}${all.length ? '' : '<p class="hq-muted">The Town’s establishments remain open for ordinary business.</p>'}`;
  const right = sel ? `<h2 class="hq-title">${esc(sel.title)}</h2><div class="hq-scroll tw-proclaim"><p class="hq-bigicon">${GLYPH[sel.cat]}</p><p class="hq-feature">${esc(sel.text)}</p>
      ${kv('Category', esc(sel.cat))}${kv('Issued by', esc(sel.issuer))}${kv('Availability', esc(sel.avail))}${sel.eligible ? '' : '<p class="hq-cond">Your Stable does not meet every requirement yet.</p>'}
      ${sel.link ? stamp(sel.link[0], 'nav', sel.link[1]) : ''}</div>` : `<h2 class="hq-title">Noticeboard</h2>${empty('Nothing new on the Noticeboard.')}`;
  return {left, right};
}

function newsPage(c) {
  const {ui} = c, f = c.filter(), all = news(c);
  const rows = all.filter(n => (!f.cat || f.cat === 'all' || n.cat === f.cat) && (!f.region || f.region === 'all' || n.region === f.region));
  const fl = filters([['cat', 'Category', [['all', 'All'], ...NEWS_CATS.map(k => [k, k])], f.cat ?? 'all'], ['region', 'Region', [['all', 'All'], ...Object.entries(NATION_NAME)], f.region ?? 'all']], (f.cat ?? 'all') !== 'all' || (f.region ?? 'all') !== 'all');
  const selId = ui.sel.news && rows.some(n => n.id === ui.sel.news) ? ui.sel.news : rows[0]?.id, sel = rows.find(n => n.id === selId);
  const lines = rows.map(n => item('news', n.id, n.id === selId, {thumb: `<img class="hq-thumb" src="${art('wbnt-logo')}" alt="">`, name: n.title, sub: `${n.cat}${n.region ? ' · ' + (NATION_NAME[n.region] ?? '') : ''}`, note: esc(n.source)}));
  const quiet = !all.some(n => !n.undated);
  const left = `<h2 class="hq-title">News</h2>${fl}${quiet ? '<p class="hq-muted">A quiet day on the circuit. From the sporting archives:</p>' : ''}${list(lines, 'No matching articles.')}`;
  const right = sel ? `<div class="tw-mast"><img src="${art('wbnt-logo')}" alt="WBNT"><span>${esc(sel.source)}</span></div><h2 class="hq-title">${esc(sel.title)}</h2><div class="hq-scroll"><p class="hq-muted">${esc(sel.cat)}${sel.region ? ' · ' + esc(NATION_NAME[sel.region] ?? '') : ''}</p><p class="hq-feature">${esc(sel.body)}</p>${sel.link ? stamp(sel.link[0], 'nav', sel.link[1]) : ''}</div>`
    : `<h2 class="hq-title">News</h2>${empty('A quiet day on the circuit.')}`;
  return {left, right};
}
