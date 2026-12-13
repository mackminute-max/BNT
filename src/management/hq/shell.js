// Primary navigation shell (Game Flow Bible v1.0 GF-001, GF-002, GF-004, GF-005): three locations, World,
// Stable and Town, on full-page artwork with clickable buildings and travel arrows. Persistent information sits
// upper left; Options is the chariot wheel upper right. Navigation never changes the career or advances time.
// Facilities not yet rebuilt open their existing pages inside the shell with a return arrow to their location.
import {levelFor} from '../../career/renown/levels.js';
import {wallet, overall} from '../../career/renown/ledger.js';
import {emblemSvg} from '../../presentation/frame/emblems.js';
import {currentCycle} from '../../career/stable/career.js';
import {NATION_NAME} from './text.js';
import {MAP_REGIONS} from '../m6-map.js';
import {MAP_POINT} from '../world/nations.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const art = key => globalThis.__BNT_SHELL_ART__?.[key] ?? '';

export const LOCATIONS = Object.freeze({stable: 'Stable', town: 'Town', vaern: 'World', training: 'Training Grounds'});
// Every page belongs to one location; its return arrow goes there.
export const PARENT = Object.freeze({
  overview: 'stable', roster: 'stable', workshop: 'stable', facilities: 'stable', records: 'stable', training: 'stable', yard: 'training', practice: 'training',
  markets: 'town', services: 'town', gambling: 'town', championships: 'town', square: 'town', recruitment: 'town',
  world: 'vaern', continental: 'vaern', rivals: 'vaern', finances: 'stable', saves: 'stable',
});
export const TRAVEL = Object.freeze({vaern: ['town', 'stable'], stable: ['vaern', 'town'], town: ['stable', 'vaern'], training: []});
// Page titles shown in the shell bar for pages that still use the older layout.
export const PAGE_TITLES = Object.freeze({roster: 'Barn', workshop: 'Workshop', facilities: 'Bunk House', records: 'Rock of Legend',
  markets: 'Marketplace', services: 'Service District', gambling: 'Gambling Den', championships: 'Racing Grounds', square: 'Town Square',
  recruitment: 'Recruitment Hall', yard: 'Training Yard', practice: 'Practice Track', world: 'Nations', continental: 'Continental Racing', rivals: 'Rival Stables', finances: 'Treasury', saves: 'Save and Load'});

// Buildings on each landing: [key, label, page, overlay art, left %, top %, width %].
const STABLE = [
  ['hq', 'Headquarters', 'overview', 'ov-hq', 37.5, 5, 37],
  ['barn', 'Barn', 'roster', 'ov-barn', 2, 13, 38],
  ['workshop', 'Workshop', 'workshop', 'ov-workshop', 61, 19, 38],
  ['rock', 'Rock of Legend', 'records', 'ov-rock', 44, 49, 12],
  ['bunk', 'Bunk House', 'facilities', 'ov-bunk', 6.5, 55, 30],
];
const townX = px => px / 3840 * 100;
const townY = px => px / 2160 * 100;
// Town overlays use the v04 canvas coordinates. Racing Grounds is baked into the background.
const TOWN = [
  ['racing', 'Racing Grounds', 'championships', null, 35, 2, 51, 33],
  ['recruit', 'Recruitment Hall', 'recruitment', 'ov-recruit', townX(-240), townY(277), townX(1921.5)],
  ['service', 'Service District', 'services', 'ov-service', townX(2425), townY(416), townX(1646.25)],
  ['square', 'Town Square', 'square', 'ov-square', townX(1511), townY(1038), townX(1060)],
  ['market', 'Marketplace', 'markets', 'ov-market', townX(0), townY(1057), townX(1484)],
  ['den', 'Gambling Den', 'gambling', 'ov-den', townX(2195), townY(622), townX(2068.5)],
];
// Training Grounds (GF-002.05): Training Yard left, Practice Track right, Stable button bottom centre.
const TRAINING = [
  ['yard', 'Training Yard', 'yard', 'ov-yard', 0, 21, 45],
  ['track', 'Practice Track', 'practice', 'ov-track', 50.5, 26.5, 48.5],
];
const WORLD = [['Nations', 'world', '&#128214;'], ['Continental Racing', 'continental', '&#127942;'], ['Rival Stables', 'rivals', '&#128737;']];
// The World map (GF-005): each territory is live (gold on hover) and opens its national profile without travelling.
// Home is a gold house, the current location a blue target; they combine when they are the same nation.
function worldMap(s) {
  const w = s?.m6?.world, home = s?.m6?.renown?.regions?.start ?? s?.m6?.owner?.startingNation, here = w?.currentNation ?? home;
  const poly = Object.entries(MAP_REGIONS).map(([id, r]) => `<a href="#" class="bt-nation" data-world-nation="${id}" aria-label="${esc(NATION_NAME[id])}"><polygon points="${r.shape.map(p => p.join(',')).join(' ')}"/></a>`).join('');
  const mark = (id, kind, label) => { const [x, y] = MAP_POINT[id] ?? [50, 50]; return `<span class="bt-marker bt-marker-${kind}" style="left:${x}%;top:${y}%" title="${esc(label)}" aria-hidden="true">${kind === 'home' ? '&#8962;' : kind === 'here' ? '&#9673;' : '&#8962;&#9673;'}</span>`; };
  const markers = !home ? '' : home === here ? mark(home, 'both', 'Home and current location') : mark(home, 'home', 'Home Region') + (here ? mark(here, 'here', 'Current location') : '');
  return `<svg class="bt-worldmap" viewBox="0 0 100 100" preserveAspectRatio="none" role="group" aria-label="Nations of Vaern">${poly}</svg>${markers}`;
}

export function infoBar(s, presentation) {
  if (!s?.m6) return '';
  const p = presentation ?? {}, region = s.m6.world?.currentNation ?? s.m6.owner.startingNation; void region;
  const rep = s.m6.renown ? wallet(s.m6.renown.ledger) : 0, earned = s.m6.renown ? overall(s.m6.renown.ledger) : 0;
  const lv = s.m6.renown ? ` data-rl="${levelFor(earned)}" data-rl-base="${s.m6.renown.level?.base ?? levelFor(earned)}" data-rl-series="${s.championshipFoundation.activeId ? 1 : 0}"` : '';
  return `<div class="bt-info" role="group" aria-label="Stable information"${lv}>
   <span class="bt-info-emblem">${p.emblem ? emblemSvg(p.emblem, p.primary, p.secondary) : ''}</span>
   <span class="bt-info-text"><strong>${esc(s.career.name)} <i>· Cycle <b>${currentCycle(s)}</b>${s.m6.renown ? ` · Renown Level <b>${levelFor(earned)}</b>` : ''}</i></strong>
   <span><b>${s.career.treasury}</b> Gold · <b>${earned}</b> Renown · <b>${rep}</b> Reputation</span></span></div>`;
}
// Heavy-stroke arrow glyphs (Mack 2026-12-05, item 29): drawn as SVG so the line weight is controlled.
const GLYPH = {
  left: '<svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M4 12h15M13 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M12 4v15M5 13l7 7 7-7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M9 6L3 12l6 6M3 12h11a6 6 0 0 1 0 12h-3" transform="translate(0 -3)" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const arrow = (dir, to) => `<button type="button" class="bt-travel bt-travel-${dir}" data-go="${to}"><span class="bt-travel-ico" aria-hidden="true">${GLYPH[dir] ?? GLYPH.down}</span><span>${esc(LOCATIONS[to] ?? to)}</span></button>`;
const building = ([key, label, page, ov, x, y, w, h]) => ov
  ? `<button type="button" class="bt-bld bt-bld-${key}" data-go="${page}" style="left:${x}%;top:${y}%;width:${w}%" aria-label="${esc(label)}"><img src="${art(ov)}" alt="" draggable="false"><span class="bt-bld-name">${esc(label)}</span></button>`
  : `<button type="button" class="bt-bld bt-bld-area bt-bld-${key}" data-go="${page}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%" aria-label="${esc(label)}"><span class="bt-bld-name">${esc(label)}</span></button>`;

export function landingHtml(loc, s, presentation) {
  const [left, right] = TRAVEL[loc];
  let scene = '';
  if (loc === 'stable') scene = STABLE.map(building).join('') + `<div class="bt-sign" style="left:65%;top:59%;width:34%"><img src="${art('ov-sign')}" alt="" draggable="false"><span class="bt-sign-name">${esc(s?.career.name ?? '')}</span></div>`;
  if (loc === 'town') scene = TOWN.map(building).join('') + `<img class="bt-fg" src="${art('town-fg')}" alt="" draggable="false">`;
  if (loc === 'training') scene = TRAINING.map(building).join('');
  if (loc === 'vaern') scene = worldMap(s);
  const bottom = loc === 'vaern'
    ? `<div class="bt-world-dest">${WORLD.map(([label, page, ico]) => `<button type="button" class="bt-dest" data-go="${page}"><span aria-hidden="true">${ico}</span> ${esc(label)}</button>`).join('')}</div>`
    : loc === 'stable' ? `<div class="bt-down"><button type="button" class="bt-travel bt-travel-down" data-go="training"><span class="bt-travel-ico" aria-hidden="true">${GLYPH.down}</span><span>Training Grounds</span></button></div>`
    : loc === 'training' ? `<div class="bt-down"><button type="button" class="bt-travel bt-travel-down" data-go="stable"><span class="bt-travel-ico" aria-hidden="true">${GLYPH.down}</span><span>Stable</span></button></div>` : '';
  return `<section class="bt-landing bt-landing-${loc}" aria-label="${esc(LOCATIONS[loc])}"><h2 class="bt-sr">${esc(LOCATIONS[loc])}</h2>
   <div class="bt-stage" style="background-image:url(${art(loc === 'vaern' ? 'world-bg' : loc + '-bg')})">${scene}</div>
   ${left ? arrow('left', left) : ''}${right ? arrow('right', right) : ''}${bottom}</section>`;
}
export function returnButton(page) {
  const to = PARENT[page] ?? 'stable';
  return `<button type="button" class="bt-return" data-go="${to}" aria-label="Return to ${esc(LOCATIONS[to])}"><span aria-hidden="true">${GLYPH.back}</span></button>`;
}
export function shellBar(page) {
  const title = PAGE_TITLES[page];
  return title ? `<h1 class="bt-page-title">${esc(title)}</h1>` : '';
}
export function bindShell(root, go, openNation = null) {
  for (const b of root.querySelectorAll('[data-go]')) b.onclick = () => go(b.dataset.go);
  for (const a of root.querySelectorAll('[data-world-nation]')) a.onclick = e => { e.preventDefault(); openNation?.(a.dataset.worldNation); };
}
