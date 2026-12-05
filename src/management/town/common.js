// Shared pieces for the Town ledgers (Game Flow Bible v1.0 GF-004): the open ledger with right-edge tabs and
// ribbon bookmarks, scrollable catalogs with a muted-gold selection, filters, known-value bars and the shared
// parchment overlay. Everything here is presentation: nothing changes the career.
import {tabInner} from '../hq/tabglyph.js';
import {esc, stamp} from '../hq/text.js';
import {art} from '../hq/shell.js';
import {statLabel} from '../help-tips.js';
import {portraitImg, personFacts, assetImg} from '../../presentation/media/portraits.js';
export {esc, stamp, art};

export const kv = (k, v) => `<div class="hq-kv"><span>${esc(k)}</span><b>${v}</b></div>`;
export const gold = n => `${n} Gold`;
export const empty = text => `<p class="hq-empty">${esc(text)}</p>`;

// The ledger: left page, right page, right-edge tabs, optional bottom bookmarks and an overlay.
export function ledger({label, artKey = 'ledger', tabs, tab, left, right, marks = null, mark = null, overlay = ''}) {
  const t = tabs.map(([k, n], i) => `<button type="button" class="hq-tab ${k === tab ? 'hq-tab-on' : ''}" data-tw-tab="${k}" aria-pressed="${k === tab}">${tabInner(esc(n), i)}</button>`).join('');
  const m = marks ? `<nav class="hq-marks" aria-label="${esc(label)} bookmarks">${marks.map(([k, n]) => `<button type="button" class="hq-mark-btn ${k === mark ? 'hq-mark-on' : ''}" data-tw-mark="${k}" aria-pressed="${k === mark}">${esc(n)}</button>`).join('')}</nav>` : '';
  return `<section class="hq tw" aria-label="${esc(label)}"><h1 class="bt-sr">${esc(label)}</h1><div class="hq-book tw-book" style="background-image:url(${art(artKey) || art('ledger')})">
    <div class="hq-page hq-left"><div class="hq-page-inner">${left}</div></div><div class="hq-page hq-right"><div class="hq-page-inner">${right}</div></div><nav class="hq-tabs" aria-label="${esc(label)} sections">${t}</nav>${m}</div>${overlay}</section>`;
}

// One catalog line: thumbnail, name and classification, and a right-hand note (price, status).
export const item = (list, id, selected, {thumb = '', name, sub = '', note = '', off = false}) =>
  `<button type="button" class="hq-item tw-item ${selected ? 'hq-sel' : ''} ${off ? 'tw-off' : ''}" data-tw-sel="${esc(list)}:${esc(id)}" aria-pressed="${selected}"><span class="tw-li">${thumb}<span><b>${esc(name)}</b>${sub ? `<br><small class="tw-sub">${esc(sub)}</small>` : ''}</span></span><small>${note}</small></button>`;
export const list = (rows, none) => `<div class="hq-scroll hq-list tw-list">${rows.length ? rows.join('') : empty(none)}</div>`;

// Filters: [key, label, [[value, text]...], current].
export const filters = (fs, reset = false) => `<div class="tw-filters">${fs.map(([k, label, opts, cur]) => `<label class="hq-select tw-f"><span>${esc(label)}</span><select data-tw-filter="${esc(k)}">${opts.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`).join('')}${reset ? stamp('Reset Filters', 'nav', 'data-tw-reset') : ''}</div>`;
export const sortBy = (rows, key, dir = 1) => [...rows].sort((a, b) => { const x = a[key], y = b[key]; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir || String(a.name).localeCompare(String(b.name)); });

// Known values are bars on their real 0-100 scale; unknown is said plainly and never drawn as zero.
export const statBar = (key, value) => Number.isFinite(value)
  ? `<div class="tw-stat"><span>${esc(statLabel(key))}</span><span class="bt-bar"><span style="width:${Math.max(0, Math.min(100, value))}%"></span></span><b>${Math.round(value)}</b></div>`
  : `<div class="tw-stat"><span>${esc(statLabel(key))}</span><span class="bt-bar tw-unknown"></span><b>Unknown</b></div>`;
export const stats = attrs => Object.entries(attrs ?? {}).map(([k, n]) => statBar(k, n)).join('');

// Portraits and artwork for people and assets. Falls back to initials on parchment.
export function picture(s, id, kind, cls, name = '') {
  let img = '';
  try { img = kind === 'driver' || kind === 'staff' ? portraitImg(personFacts(s, id, kind), cls) : kind === 'beast' || kind === 'chariot' ? assetImg(s, id, kind, cls) : ''; } catch { img = ''; }
  return img || `<span class="${cls} tw-initials" aria-hidden="true">${esc(String(name).split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>`;
}

// The shared parchment overlay (comparison, review, confirmation).
export const overlay = (title, body) => `<div class="hq-overlay" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="hq-ov-sheet tw-ov"><h2 class="hq-ov-title">${esc(title)}</h2><button type="button" class="hq-ov-close" data-tw-close aria-label="Close">&#10005;</button>${body}</div></div>`;

// Confirmation parchment: what it is, what it costs or pays, the Gold before and after, and the consequences.
export function confirmSheet(c, treasury) {
  const after = treasury + (c.delta ?? 0);
  const body = `<div class="tw-confirm">${c.art ?? ''}<div><h3>${esc(c.name)}</h3>${c.sub ? `<p class="hq-muted">${esc(c.sub)}</p>` : ''}
    ${(c.lines ?? []).map(l => `<p>${esc(l)}</p>`).join('')}
    ${kv('Current Gold', gold(treasury))}${kv(c.delta >= 0 ? 'Gold received' : 'Cost', gold(Math.abs(c.delta ?? 0)))}${kv('Resulting Gold', `<span class="${after < 0 ? 'hq-neg' : ''}">${gold(after)}</span>`)}
    ${(c.extra ?? []).map(([k, v]) => kv(k, esc(v))).join('')}
    ${c.warn ? `<p class="hq-cond">${esc(c.warn)}</p>` : ''}${c.reason ? `<p class="hq-reason">${esc(c.reason)}</p>` : ''}
    <div>${stamp('Cancel', 'nav', 'data-tw-close')}${stamp(c.label, c.kind ?? 'go', 'data-tw-confirm', !!c.reason)}</div></div></div>`;
  return overlay(c.title, body);
}
// After a successful transaction: what happened and where to look next.
export const receiptSheet = r => overlay(r.title, `<p>${esc(r.text)}</p>${(r.lines ?? []).map(([k, v]) => kv(k, esc(v))).join('')}<div>${stamp('Continue', 'nav', 'data-tw-close')}${r.link ? stamp(r.link[0], 'nav', r.link[1]) : ''}</div>`);
