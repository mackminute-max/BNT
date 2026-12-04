// Primary navigation shell (Game Flow Bible v1.0 GF-001, GF-002, GF-004, GF-005): three locations, World,
// Stable and Town, on full-page artwork with clickable buildings and travel arrows. Persistent information sits
// upper left; Options is the chariot wheel upper right. Navigation never changes the career or advances time.
// Facilities not yet rebuilt open their existing pages inside the shell with a return arrow to their location.
import {wallet} from '../../career/renown/ledger.js';
import {emblemSvg} from '../../presentation/frame/emblems.js';
import {currentCycle} from '../../career/stable/career.js';
import {NATION_NAME} from './text.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const art = key => globalThis.__BNT_SHELL_ART__?.[key] ?? '';

export const LOCATIONS = Object.freeze({stable: 'Stable', town: 'Town', vaern: 'World', training: 'Training Grounds'});
// Every page belongs to one location; its return arrow goes there.
export const PARENT = Object.freeze({
  overview: 'stable', roster: 'stable', workshop: 'stable', facilities: 'stable', records: 'stable', training: 'stable', yard: 'training', practice: 'training',
  markets: 'town', services: 'town', gambling: 'town', championships: 'town', square: 'town', recruitment: 'town',
  world: 'vaern', rivals: 'vaern', finances: 'stable', saves: 'stable',
});
export const TRAVEL = Object.freeze({vaern: ['town', 'stable'], stable: ['vaern', 'town'], town: ['stable', 'vaern'], training: []});
// Page titles shown in the shell bar for pages that still use the older layout.
export const PAGE_TITLES = Object.freeze({roster: 'Barn', workshop: 'Workshop', facilities: 'Bunk House', records: 'Rock of Legend',
  markets: 'Marketplace', services: 'Service District', gambling: 'Gambling Den', championships: 'Racing Grounds', square: 'Town Square',
  recruitment: 'Recruitment Hall', yard: 'Training Yard', practice: 'Practice Track', world: 'Nations', rivals: 'Rival Stables', finances: 'Treasury', saves: 'Save and Load'});

// Buildings on each landing: [key, label, page, overlay art, left %, top %, width %]. Positions follow the approved
// composites (Stable Home v01 layout, Town Landing v02), overlays scaled from their standalone artwork.
const STABLE = [
  ['barn', 'Barn', 'roster', 'ov-barn', 2, 13, 38],
  ['hq', 'Headquarters', 'overview', 'ov-hq', 37.5, 5, 37],
  ['workshop', 'Workshop', 'workshop', 'ov-workshop', 61, 19, 38],
  ['rock', 'Rock of Legend', 'records', 'ov-rock', 45.5, 42, 12],
  ['bunk', 'Bunk House', 'facilities', 'ov-bunk', 2, 57, 39],
];
const TOWN = [
  ['racing', 'Racing Grounds', 'championships', null, 36, 9, 50, 28],
  ['recruit', 'Recruitment Hall', 'recruitment', 'ov-recruit', 5, 18, 36],
  ['service', 'Service District', 'services', 'ov-service', 64, 26, 36],
  ['square', 'Town Square', 'square', 'ov-square', 38, 47, 27],
  ['market', 'Marketplace', 'markets', 'ov-market', 0, 50, 36.5],
  ['den', 'Gambling Den', 'gambling', 'ov-den', 61, 54, 38],
];
// Training Grounds (GF-002.05): Training Yard left, Practice Track right, Stable button bottom centre.
const TRAINING = [
  ['yard', 'Training Yard', 'yard', 'ov-yard', 0, 21, 45],
  ['track', 'Practice Track', 'practice', 'ov-track', 50.5, 26.5, 48.5],
];
const WORLD = [['Nations', 'world'], ['Continental Racing', 'championships'], ['Rival Stables', 'rivals']];

export function infoBar(s, presentation) {
  if (!s?.m6) return '';
  const p = presentation ?? {}, region = s.m6.world?.currentNation ?? s.m6.owner.startingNation;
  const rep = s.m6.renown ? wallet(s.m6.renown.ledger) : 0;
  return `<div class="bt-info" role="group" aria-label="Stable information">
   <span class="bt-info-emblem">${p.emblem ? emblemSvg(p.emblem, p.primary, p.secondary) : ''}</span>
   <span class="bt-info-text"><strong>${esc(s.career.name)}</strong>
   <span><b>${s.career.treasury}</b> Gold · <b>${rep}</b> Renown · Cycle <b>${currentCycle(s)}</b> · ${esc(NATION_NAME[region] ?? region)}</span></span></div>`;
}
const arrow = (dir, to) => `<button type="button" class="bt-travel bt-travel-${dir}" data-go="${to}"><span class="bt-travel-ico" aria-hidden="true">${dir === 'left' ? '&#8592;' : dir === 'right' ? '&#8594;' : '&#8595;'}</span><span>${esc(LOCATIONS[to] ?? to)}</span></button>`;
const building = ([key, label, page, ov, x, y, w, h]) => ov
  ? `<button type="button" class="bt-bld bt-bld-${key}" data-go="${page}" style="left:${x}%;top:${y}%;width:${w}%" aria-label="${esc(label)}"><img src="${art(ov)}" alt="" draggable="false"><span class="bt-bld-name">${esc(label)}</span></button>`
  : `<button type="button" class="bt-bld bt-bld-area bt-bld-${key}" data-go="${page}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%" aria-label="${esc(label)}"><span class="bt-bld-name">${esc(label)}</span></button>`;

export function landingHtml(loc, s, presentation) {
  const [left, right] = TRAVEL[loc];
  let scene = '';
  if (loc === 'stable') scene = STABLE.map(building).join('') + `<div class="bt-sign" style="left:65%;top:59%;width:34%"><img src="${art('ov-sign')}" alt="" draggable="false"><span class="bt-sign-name">${esc(s?.career.name ?? '')}</span></div>`;
  if (loc === 'town') scene = TOWN.map(building).join('');
  if (loc === 'training') scene = TRAINING.map(building).join('');
  const bottom = loc === 'vaern'
    ? `<div class="bt-world-dest">${WORLD.map(([label, page]) => `<button type="button" class="bt-dest" data-go="${page}">${esc(label)}</button>`).join('')}</div>`
    : loc === 'stable' ? `<div class="bt-down"><button type="button" class="bt-travel bt-travel-down" data-go="training"><span class="bt-travel-ico" aria-hidden="true">&#8595;</span><span>Training Grounds</span></button></div>`
    : loc === 'training' ? `<div class="bt-down"><button type="button" class="bt-travel bt-travel-down" data-go="stable"><span class="bt-travel-ico" aria-hidden="true">&#8595;</span><span>Stable</span></button></div>` : '';
  return `<section class="bt-landing bt-landing-${loc}" aria-label="${esc(LOCATIONS[loc])}"><h2 class="bt-sr">${esc(LOCATIONS[loc])}</h2>
   <div class="bt-stage" style="background-image:url(${art(loc === 'vaern' ? 'world-bg' : loc + '-bg')})">${scene}</div>
   ${left ? arrow('left', left) : ''}${right ? arrow('right', right) : ''}${bottom}</section>`;
}
export function returnButton(page) {
  const to = PARENT[page] ?? 'stable';
  return `<button type="button" class="bt-return" data-go="${to}" aria-label="Return to ${esc(LOCATIONS[to])}"><span aria-hidden="true">&#8630;</span></button>`;
}
export function shellBar(page) {
  const title = PAGE_TITLES[page];
  return title ? `<h1 class="bt-page-title">${esc(title)}</h1>` : '';
}
export function bindShell(root, go) {
  for (const b of root.querySelectorAll('[data-go]')) b.onclick = () => go(b.dataset.go);
}
