// Controller layer for the management screens (Step 2 phase 6, pending item 7).
// One generic gamepad focus layer over every page: the D-pad or left stick moves
// a focus ring to the nearest control, A clicks, B goes back, LB/RB switch the
// ledger tabs, LT/RT switch bookmarks (or scroll), the right stick scrolls, Menu
// opens Options and View opens the page guide. Text boxes open an on-screen
// keyboard; dropdowns, number boxes, sliders and colour boxes open a picker.
// Pop-ups (dialogs, ledger overlays, the race screen) trap focus and close with B.
// Y is never used here: it stays reserved for Active Abilities in races.
// The arcade race viewer reads the controller itself, so while it is on screen
// (an iframe marked data-pad-owner="frame") this layer stands aside. Other race
// viewers (the classic viewer, the Den spectator race) run in same-origin frames:
// their controls join the focus layer.

export const BTN = {A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15};
const REPEAT_FIRST = 380, REPEAT_NEXT = 110, STICK = 0.5, SCROLL_DEAD = 0.18;

const NATIVE = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=link], [role=menuitem], [role=option], [role=checkbox], [role=radio], [tabindex]:not([tabindex="-1"])';
const MODALS = 'dialog[open], [aria-modal=true], [role=dialog], [role=alertdialog], #careerRace, #bt-quick-race, #bt-splash';
const TAB_GROUPS = '.hq-tabs, #bt-subtabs, [role=tablist]';
const MARK_GROUPS = '.hq-marks';
const ACTIVE = '.hq-tab-on, .hq-mark-on, .bt-active, [aria-selected=true], [aria-current=true], [aria-current=page], [aria-pressed=true]';
const CLOSERS = '.hq-ov-close, [data-tw-close], [data-den-close], [data-hq-close], [data-mt-close], #m1-close, #bt-credits-close, #bt-guide-close, .bt-guide-close, #bt-quick-race-close, #careerRaceReturn, [aria-label=Close], [aria-label=close]';
const CLOSE_WORDS = /^(back|close|cancel|no|not now|keep playing|return|done|✕|×|x)$/i;
const TEXT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', '']);

// ---------- pure helpers (tested in tests/gamepad.test.js) ----------

// Picks the best neighbour of rect `from` in direction dir ('up'|'down'|'left'|'right').
// Rects are {left, top, right, bottom}. Returns the index into `rects`, or -1.
export function pickNeighbor(from, rects, dir) {
  const fx = (from.left + from.right) / 2, fy = (from.top + from.bottom) / 2;
  const horiz = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1;
  let best = -1, bestScore = Infinity;
  rects.forEach((r, i) => {
    if (!r) return;
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const d = horiz ? (cx - fx) * sign : (cy - fy) * sign;
    if (d <= 1) return;
    // edge gap along the travel axis (0 when the boxes overlap on it)
    const gap = horiz ? Math.max(0, sign > 0 ? r.left - from.right : from.left - r.right) : Math.max(0, sign > 0 ? r.top - from.bottom : from.top - r.bottom);
    // offset across the travel axis (0 when the boxes share a row/column)
    const across = horiz ? Math.max(0, r.top - from.bottom, from.top - r.bottom) : Math.max(0, r.left - from.right, from.left - r.right);
    const centre = horiz ? Math.abs(cy - fy) : Math.abs(cx - fx);
    const score = gap + d * 0.1 + across * 3 + centre * 0.5;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

// Index of the tab to open when stepping `step` (+1/-1) from the active one, wrapping.
export function stepTab(activeIndex, count, step) {
  if (count < 1) return -1;
  if (activeIndex < 0) return step > 0 ? 0 : count - 1;
  return (activeIndex + step + count) % count;
}

// Clamps and snaps a number-box value.
export function stepNumber(value, delta, {min = -Infinity, max = Infinity, step = 1} = {}) {
  const s = step > 0 ? step : 1;
  let v = (Number.isFinite(value) ? value : (Number.isFinite(min) ? min : 0)) + delta * s;
  v = Math.round(v / s) * s;
  return Math.min(max, Math.max(min, +v.toFixed(6)));
}

// On-screen keyboard text edit: returns the new value for a key press.
export function oskApply(value, key, maxLength = Infinity) {
  if (key === 'BACK') return value.slice(0, -1);
  if (key === 'CLEAR') return '';
  const ch = key === 'SPACE' ? ' ' : key;
  if (ch.length !== 1 || value.length >= maxLength) return value;
  return value + ch;
}

// Hint bar text for a context.
export function hintsFor({kind = 'page', tabs = false, marks = false, modal = false, editing = null, options = true, guide = false} = {}) {
  if (editing === 'keyboard') return [['A', 'Type'], ['X', 'Delete'], ['B', 'Done'], ['MENU', 'Done']];
  if (editing === 'picker') return [['DPAD', 'Choose'], ['A', 'Confirm'], ['B', 'Cancel']];
  if (editing === 'number') return [['DPAD', '− / +'], ['A', 'Confirm'], ['B', 'Cancel']];
  const out = [['DPAD', 'Move'], ['A', kind === 'text' ? 'Type' : kind === 'select' ? 'Choose' : 'Select'], ['B', modal ? 'Close' : 'Back']];
  if (tabs) out.push(['LBRB', 'Tabs']);
  if (marks) out.push(['LTRT', 'Pages']);
  out.push(['RS', 'Scroll']);
  if (!modal && guide) out.push(['VIEW', 'Guide']);
  if (!modal && options) out.push(['MENU', 'Options']);
  return out;
}

// ---------- DOM layer ----------

const CSS = `
#bt-pad-ring{position:fixed;z-index:2147483600;pointer-events:none;border:3px solid #ffd447;border-radius:8px;box-shadow:0 0 0 2px rgba(26,16,9,.85),0 0 16px 4px rgba(255,212,71,.65);transition:left .08s,top .08s,width .08s,height .08s;display:none}
html.bt-pad #bt-pad-ring.on{display:block}
#bt-pad-hints{position:fixed;z-index:2147483601;left:50%;bottom:10px;transform:translateX(-50%);display:none;gap:16px;align-items:center;padding:7px 16px;border:2px solid #d9a441;border-radius:999px;background:rgba(20,13,10,.92);color:#f3e2c0;font:600 14px/1 system-ui,sans-serif;pointer-events:none;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.5)}
html.bt-pad #bt-pad-hints.on{display:flex}
#bt-pad-hints span{display:inline-flex;align-items:center;gap:6px}
.bt-pad-key{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 5px;border-radius:11px;font:800 12px/1 system-ui,sans-serif;color:#120c08;background:#e9d3a8}
.bt-pad-key.k-A{background:#5fbf4a}.bt-pad-key.k-B{background:#e0483c;color:#fff}.bt-pad-key.k-X{background:#3f7fe0;color:#fff}
.bt-pad-key.k-LBRB,.bt-pad-key.k-LTRT{border-radius:5px}
#bt-pad-sheet{position:fixed;inset:0;z-index:2147483602;display:none;place-items:center;background:rgba(10,6,4,.6)}
#bt-pad-sheet.on{display:grid}
#bt-pad-sheet .pad-box{min-width:340px;max-width:min(760px,94vw);max-height:80vh;display:flex;flex-direction:column;gap:10px;padding:16px 18px;border:3px solid #d9a441;border-radius:12px;background:#1d1410;color:#f3e2c0;font:500 16px/1.3 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.6)}
#bt-pad-sheet h2{margin:0;color:#ffc94a;font:700 18px/1.2 system-ui,sans-serif}
#bt-pad-sheet .pad-list{overflow:auto;display:flex;flex-direction:column;gap:4px;max-height:60vh}
#bt-pad-sheet .pad-opt{padding:8px 12px;border:2px solid transparent;border-radius:7px;background:rgba(255,255,255,.04)}
#bt-pad-sheet .pad-opt.cur{border-color:#ffd447;background:rgba(255,212,71,.16);color:#fff}
#bt-pad-sheet .pad-opt.sel::after{content:' ✔';color:#5fbf4a}
#bt-pad-sheet .pad-swatch{display:inline-block;width:18px;height:18px;margin-right:8px;vertical-align:-3px;border:1px solid #000;border-radius:4px}
#bt-pad-sheet .pad-value{font:800 34px/1.2 system-ui,sans-serif;text-align:center;color:#fff;padding:6px 0}
#bt-pad-sheet .pad-field{min-height:30px;padding:8px 12px;border:2px solid #b89968;border-radius:7px;background:#120c08;color:#fff;font:600 20px/1.2 system-ui,sans-serif;white-space:pre}
#bt-pad-sheet .pad-field::after{content:'▏';color:#ffd447;animation:btpadblink 1s steps(1) infinite}
@keyframes btpadblink{50%{opacity:0}}
#bt-pad-sheet .pad-grid{display:grid;gap:5px}
#bt-pad-sheet .pad-key{display:grid;place-items:center;min-width:40px;height:40px;padding:0 6px;border:2px solid #6b5338;border-radius:7px;background:#2a1d15;font:700 17px/1 system-ui,sans-serif}
#bt-pad-sheet .pad-key.cur{border-color:#ffd447;background:#ffd447;color:#120c08}
#bt-pad-sheet .pad-key.on{background:#5c4422}
#bt-pad-sheet .pad-foot{display:flex;gap:14px;justify-content:center;color:#cdb88f;font-size:13px}
`;

const KEY_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', "'"],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', '-', '.', ','],
  ['SHIFT', 'SPACE', 'BACK', 'CLEAR', 'CANCEL', 'DONE'],
];
const KEY_LABEL = {SHIFT: '⇧ Shift', SPACE: 'Space', BACK: '⌫', CLEAR: 'Clear', CANCEL: 'Cancel', DONE: 'Done'};
const KEY_SPAN = {SHIFT: 2, SPACE: 3, BACK: 1, CLEAR: 1, CANCEL: 1, DONE: 2};
const PALETTE = ['#b3261e', '#e0483c', '#f08c2e', '#f2c14e', '#e9d3a8', '#8fbf4a', '#3e8e41', '#1f5e3a', '#2fa7a0', '#3f7fe0', '#1f3f8f', '#6a3fb3', '#a33f8f', '#e07aa8', '#7a4a2a', '#4a3020', '#f5f0e6', '#a8a8a8', '#5a5a5a', '#141414'];

export function installGamepad(doc = globalThis.document) {
  const win = doc?.defaultView;
  if (!doc || !win || doc.__btPad || typeof win.navigator?.getGamepads !== 'function') return null;
  doc.__btPad = true;
  const style = doc.createElement('style'); style.textContent = CSS; doc.head.append(style);
  const ring = doc.createElement('div'); ring.id = 'bt-pad-ring'; ring.setAttribute('aria-hidden', 'true');
  const hints = doc.createElement('div'); hints.id = 'bt-pad-hints'; hints.setAttribute('aria-hidden', 'true');
  const sheet = doc.createElement('div'); sheet.id = 'bt-pad-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
  doc.body.append(ring, hints, sheet);

  let padMode = false, focus = null, lastRect = null, lastSig = null, scopeEl = null, stack = [], editor = null, hintKey = '';
  const prev = new Map(), held = new Map();
  let raf = 0, lastMouse = null;

  // ----- visibility and candidates -----
  const visible = el => {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const st = el.ownerDocument.defaultView.getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && +st.opacity !== 0;
  };
  const frameOffset = d => { // offset of a same-origin frame's document in the top page
    let x = 0, y = 0, w = d.defaultView;
    while (w && w !== win && w.frameElement) { const r = w.frameElement.getBoundingClientRect(); x += r.left + w.frameElement.clientLeft; y += r.top + w.frameElement.clientTop; w = w.parent; }
    return {x, y};
  };
  const rectOf = el => { const r = el.getBoundingClientRect(), o = frameOffset(el.ownerDocument); return {left: r.left + o.x, top: r.top + o.y, right: r.right + o.x, bottom: r.bottom + o.y, width: r.width, height: r.height}; };
  const isPadOwnerFrame = f => f.dataset?.padOwner === 'frame';
  const arcadeOwns = () => [...doc.querySelectorAll('iframe[data-pad-owner=frame]')].some(visible);

  // Topmost open pop-up in a document (or null for the whole page).
  const topModal = d => {
    const list = [...d.querySelectorAll(MODALS)].filter(el => el !== sheet && visible(el));
    if (!list.length) return null;
    const onTop = list.filter(el => { const r = el.getBoundingClientRect(); const hit = d.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 1), d.defaultView.innerWidth - 1), Math.min(Math.max(r.top + Math.min(r.height / 2, 60), 1), d.defaultView.innerHeight - 1)); return hit && (el.contains(hit) || hit.ownerDocument !== d); });
    const pool = onTop.length ? onTop : list;
    // deepest of the topmost (nested dialogs), else the last opened in document order
    return pool.filter(el => !pool.some(o => o !== el && el.contains(o))).pop();
  };
  const clickable = (el, st) => {
    if (el.matches(NATIVE)) return !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[inert]');
    if (st.cursor !== 'pointer') return false;
    const p = el.parentElement;
    return !(p && el.ownerDocument.defaultView.getComputedStyle(p).cursor === 'pointer');
  };
  const collect = (root, out) => {
    const d = root.ownerDocument ?? root;
    const all = root.querySelectorAll ? root.querySelectorAll('*') : [];
    const found = [];
    for (const el of all) {
      if (el === ring || el === hints || el.id === 'bt-pad-sheet' || el.id === 'm1-wheel' || el.id === 'bt-guide-btn') continue; // Menu and View open these two
      if (el.tagName === 'IFRAME') { if (!isPadOwnerFrame(el) && visible(el)) { try { const fd = el.contentDocument; if (fd?.body) collect(topModal(fd) ?? fd.body, out); } catch { /* cross-origin */ } } continue; }
      if (el.tagName === 'OPTION' || el.tagName === 'LABEL' && el.querySelector('input,select,textarea')) continue;
      const st = d.defaultView.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      if (!clickable(el, st)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (st.pointerEvents === 'none' && !el.matches(NATIVE)) continue;
      found.push(el);
    }
    // a pointer-only box that wraps real controls is not a stop of its own
    for (const el of found) if (el.matches(NATIVE) || !found.some(o => o !== el && el.contains(o))) out.push(el);
    return out;
  };
  const scope = () => { const m = topModal(doc); return m ?? doc.body; };
  const candidates = () => collect(scopeEl = scope(), []);

  // ----- focus -----
  const sig = el => el && {tag: el.tagName, id: el.id, data: [...el.attributes].filter(a => a.name.startsWith('data-') || a.name === 'aria-label' || a.name === 'name').map(a => a.name + '=' + a.value).join('|'), text: (el.textContent || '').trim().slice(0, 60)};
  const findBySig = (s, list) => {
    if (!s) return null;
    return (s.id && list.find(e => e.id === s.id)) || (s.data && list.find(e => e.tagName === s.tag && sig(e).data === s.data)) || (s.text && list.find(e => e.tagName === s.tag && sig(e).text === s.text)) || null;
  };
  const preferred = list => {
    const inModal = scopeEl && scopeEl !== doc.body;
    const pick = list.find(e => e.matches('[autofocus], .bt-stamp-go, .hq-tab-on')) ?? (inModal ? list.find(e => !e.matches(CLOSERS) && !CLOSE_WORDS.test((e.textContent || '').trim())) : null);
    if (pick) return pick;
    // otherwise the top-left most control
    return list.slice().sort((a, b) => { const ra = rectOf(a), rb = rectOf(b); return (ra.top - rb.top) * 2 + (ra.left - rb.left) * 0.5; })[0] ?? null;
  };
  const setFocus = (el, scroll = true) => {
    focus = el;
    if (!el) { ring.classList.remove('on'); return; }
    lastSig = sig(el);
    if (scroll) try { el.scrollIntoView({block: 'nearest', inline: 'nearest'}); } catch { /* ignore */ }
    if (typeof el.focus === 'function') { if (!el.matches(NATIVE) && !el.hasAttribute('tabindex') && el instanceof el.ownerDocument.defaultView.HTMLElement) el.setAttribute('tabindex', '-1'); try { el.focus({preventScroll: true}); } catch { /* ignore */ } }
    placeRing();
  };
  const placeRing = () => {
    if (!focus || !padMode || editor) { ring.classList.remove('on'); return; }
    const r = rectOf(focus); lastRect = r;
    Object.assign(ring.style, {left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px'});
    ring.classList.add('on');
  };
  // Keeps focus valid after re-renders and pop-ups opening or closing.
  const settle = () => {
    const sc = scope();
    const changed = sc !== scopeEl;
    if (changed) {
      const old = scopeEl;
      const opening = sc !== doc.body && (!old || old === doc.body || !old.isConnected || old.contains(sc));
      if (opening && lastSig) stack.push(lastSig);
      scopeEl = sc;
      const list = collect(sc, []);
      let next = null;
      if (!opening) while (stack.length && !next) next = findBySig(stack.pop(), list);
      setFocus(next ?? (focus && list.includes(focus) ? focus : preferred(list)), true);
      return;
    }
    if (focus && focus.isConnected && visible(focus) && (sc === doc.body || sc.contains(focus) || focus.ownerDocument !== doc)) return;
    const list = collect(sc, []);
    let next = findBySig(lastSig, list);
    if (!next && lastRect) { // nearest to where focus was
      let best = Infinity; const cx = (lastRect.left + lastRect.right) / 2, cy = (lastRect.top + lastRect.bottom) / 2;
      for (const el of list) { const r = rectOf(el), d = Math.hypot((r.left + r.right) / 2 - cx, (r.top + r.bottom) / 2 - cy); if (d < best) { best = d; next = el; } }
    }
    setFocus(next ?? preferred(list), false);
  };

  const move = dir => {
    const list = candidates();
    if (!focus || !list.includes(focus)) { setFocus(findBySig(lastSig, list) ?? preferred(list)); return; }
    const from = rectOf(focus), rects = list.map(el => el === focus ? null : rectOf(el));
    const i = pickNeighbor(from, rects, dir);
    if (i >= 0) setFocus(list[i]);
    else scrollBy(dir === 'up' ? -1 : dir === 'down' ? 1 : 0, 0.5);
  };

  // ----- actions -----
  const fire = (el, type, init = {}) => el.dispatchEvent(new (el.ownerDocument.defaultView.Event)(type, {bubbles: true, ...init}));
  const click = el => {
    const W = el.ownerDocument.defaultView;
    if (el instanceof W.HTMLElement) el.click();
    else { const r = el.getBoundingClientRect(), o = {bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, view: W}; el.dispatchEvent(new W.MouseEvent('mousedown', o)); el.dispatchEvent(new W.MouseEvent('mouseup', o)); el.dispatchEvent(new W.MouseEvent('click', o)); }
  };
  const setValue = (el, v) => {
    const W = el.ownerDocument.defaultView, proto = el.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? W.HTMLSelectElement.prototype : W.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    fire(el, 'input');
  };
  const kindOf = el => {
    if (!el) return 'page';
    if (el.tagName === 'SELECT') return 'select';
    if (el.tagName === 'TEXTAREA') return 'text';
    if (el.tagName === 'INPUT') { const t = (el.getAttribute('type') || '').toLowerCase(); if (TEXT_TYPES.has(t)) return 'text'; if (t === 'number' || t === 'range') return 'number'; if (t === 'color') return 'color'; }
    return 'button';
  };
  const activate = () => {
    if (!focus) { settle(); return; }
    const k = kindOf(focus);
    if (k === 'select') openList(focus);
    else if (k === 'text') { if (!focus.readOnly) openKeyboard(focus); }
    else if (k === 'number') openNumber(focus);
    else if (k === 'color') openColor(focus);
    else click(focus);
  };
  const back = () => {
    const d = focus?.ownerDocument && focus.ownerDocument !== doc ? focus.ownerDocument : doc;
    if (d.querySelector('.bt-tip-pop')) { d.dispatchEvent(new d.defaultView.KeyboardEvent('keydown', {key: 'Escape', bubbles: true})); return; }
    const sc = scope();
    const inFrame = d !== doc ? topModal(d) : null;
    const box = inFrame ?? (sc !== doc.body ? sc : null);
    const find = root => {
      const list = collect(root, []);
      return list.find(e => e.matches(CLOSERS)) ?? list.find(e => CLOSE_WORDS.test((e.getAttribute('aria-label') || e.textContent || '').trim()));
    };
    if (box) {
      const c = find(box);
      if (c) { click(c); return; }
      box.ownerDocument.dispatchEvent(new box.ownerDocument.defaultView.KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
      if (box.tagName === 'DIALOG' && box.open && box.id !== 'm1-confirm') box.close();
      return;
    }
    // no pop-up: the page's return arrow, or a Back button on wizard screens
    const list = collect(doc.body, []);
    const ret = list.find(e => e.matches('.bt-return, [data-mt-close], #m2-back, #m1-back, [data-back]')) ?? list.find(e => /^(back|‹ back|← back)$/i.test((e.textContent || '').trim()));
    if (ret) click(ret);
  };
  const groupStep = (selector, step) => {
    const sc = scope();
    const groups = [...sc.querySelectorAll(selector)].filter(visible);
    if (!groups.length) return false;
    const g = groups[0];
    const tabs = collect(g, []);
    if (!tabs.length) return false;
    const i = tabs.findIndex(t => t.matches(ACTIVE));
    const next = tabs[stepTab(i, tabs.length, step)];
    if (!next) return false;
    const wasInside = focus && g.contains(focus);
    click(next);
    if (wasInside || !focus || !focus.isConnected) { lastSig = sig(next); queueMicrotask(() => { const list = candidates(); setFocus(findBySig(lastSig, list) ?? focus); }); }
    return true;
  };
  const scrollTarget = () => {
    let el = focus;
    while (el && el.nodeType === 1) {
      const st = el.ownerDocument.defaultView.getComputedStyle(el);
      if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 2) return el;
      el = el.parentElement;
    }
    const sc = scope();
    for (const el2 of [sc, ...sc.querySelectorAll('.hq-scroll, .hq-page, main, section')]) { const st = getComputedStyle(el2); if (/(auto|scroll)/.test(st.overflowY) && el2.scrollHeight > el2.clientHeight + 2 && visible(el2)) return el2; }
    return doc.scrollingElement;
  };
  const scrollBy = (dy, scale = 1) => { const t = scrollTarget(); if (t) t.scrollBy({top: dy * 60 * scale}); placeRing(); };

  // ----- pickers -----
  const openSheet = (title, body, foot) => {
    sheet.innerHTML = `<div class="pad-box"><h2></h2>${body}<div class="pad-foot">${foot}</div></div>`;
    sheet.querySelector('h2').textContent = title;
    sheet.classList.add('on'); placeRing(); drawHints();
  };
  const closeSheet = () => { editor = null; sheet.classList.remove('on'); sheet.innerHTML = ''; if (focus?.isConnected) try { focus.focus({preventScroll: true}); } catch { /* ignore */ } placeRing(); drawHints(); };
  const labelOf = el => { const id = el.id && el.ownerDocument.querySelector(`label[for="${CSS_ESCAPE(el.id)}"]`); return (el.getAttribute('aria-label') || id?.textContent || el.closest('label')?.textContent || el.getAttribute('placeholder') || el.name || 'Choose').trim().slice(0, 60); };
  const footKeys = list => list.map(([k, t]) => `<span>${keyHtml(k)} ${t}</span>`).join('');
  const drawList = () => {
    const box = sheet.querySelector('.pad-list'); if (!box) return;
    [...box.children].forEach((c, i) => c.classList.toggle('cur', i === editor.at));
    box.children[editor.at]?.scrollIntoView({block: 'nearest'});
  };
  function openList(el) {
    const opts = [...el.options].map((o, i) => ({i, label: o.textContent.trim(), disabled: o.disabled})).filter(o => !o.disabled);
    if (!opts.length) return;
    editor = {type: 'list', el, opts, at: Math.max(0, opts.findIndex(o => o.i === el.selectedIndex))};
    openSheet(labelOf(el), `<div class="pad-list" role="listbox">${opts.map(o => `<div class="pad-opt ${o.i === el.selectedIndex ? 'sel' : ''}" role="option">${escHtml(o.label)}</div>`).join('')}</div>`, footKeys([['DPAD', 'Choose'], ['A', 'Confirm'], ['B', 'Cancel']]));
    drawList();
  }
  function openColor(el) {
    const cur = (el.value || '').toLowerCase(), opts = PALETTE.map((c, i) => ({i, label: c}));
    editor = {type: 'color', el, opts, at: Math.max(0, PALETTE.indexOf(cur)), cols: 5};
    openSheet(labelOf(el), `<div class="pad-list pad-grid" style="grid-template-columns:repeat(5,1fr)">${PALETTE.map(c => `<div class="pad-opt ${c === cur ? 'sel' : ''}"><span class="pad-swatch" style="background:${c}"></span>${c}</div>`).join('')}</div>`, footKeys([['DPAD', 'Choose'], ['A', 'Confirm'], ['B', 'Cancel']]));
    drawList();
  }
  function openNumber(el) {
    const n = v => (v === '' || v == null ? NaN : Number(v));
    const lim = {min: Number.isFinite(n(el.min)) ? n(el.min) : -Infinity, max: Number.isFinite(n(el.max)) ? n(el.max) : Infinity, step: n(el.step) > 0 ? n(el.step) : 1};
    editor = {type: 'number', el, lim, value: Number.isFinite(n(el.value)) ? n(el.value) : (Number.isFinite(lim.min) ? lim.min : 0), start: el.value};
    const range = `${Number.isFinite(lim.min) ? lim.min : ''}${Number.isFinite(lim.min) || Number.isFinite(lim.max) ? ' to ' : ''}${Number.isFinite(lim.max) ? lim.max : ''}`;
    openSheet(labelOf(el), `<div class="pad-value"></div><div class="pad-foot">${range ? 'Range ' + escHtml(range) + ' · ' : ''}Left/Right ±${lim.step} · Up/Down ±${lim.step * 10}</div>`, footKeys([['DPAD', '− / +'], ['A', 'Confirm'], ['B', 'Cancel']]));
    sheet.querySelector('.pad-value').textContent = editor.value;
  }
  function openKeyboard(el) {
    const max = el.maxLength > 0 ? el.maxLength : Infinity;
    editor = {type: 'keys', el, value: el.value, start: el.value, max, r: 1, c: 0, shift: el.value.length === 0};
    const rows = KEY_ROWS.map((row, r) => `<div class="pad-grid" style="grid-template-columns:repeat(10,1fr)">${row.map((k, c) => `<div class="pad-key" data-r="${r}" data-c="${c}" style="${KEY_SPAN[k] ? `grid-column:span ${KEY_SPAN[k]}` : ''}">${escHtml(KEY_LABEL[k] ?? k)}</div>`).join('')}</div>`).join('');
    openSheet(labelOf(el), `<div class="pad-field"></div>${rows}`, footKeys([['A', 'Type'], ['X', 'Delete'], ['B', 'Done'], ['MENU', 'Done']]));
    drawKeys();
  }
  const drawKeys = () => {
    sheet.querySelector('.pad-field').textContent = editor.value;
    sheet.querySelectorAll('.pad-key').forEach(k => {
      const r = +k.dataset.r, c = +k.dataset.c, key = KEY_ROWS[r][c];
      k.classList.toggle('cur', r === editor.r && c === editor.c);
      k.classList.toggle('on', key === 'SHIFT' && editor.shift);
      if (key.length === 1) k.textContent = editor.shift ? key.toUpperCase() : key;
    });
  };
  const editorMove = dir => {
    const e = editor;
    if (e.type === 'list' || e.type === 'color') {
      const cols = e.cols ?? 1, n = e.opts.length;
      const d = dir === 'up' ? -cols : dir === 'down' ? cols : dir === 'left' ? (cols > 1 ? -1 : -10) : (cols > 1 ? 1 : 10);
      e.at = Math.min(n - 1, Math.max(0, e.at + d)); drawList();
    } else if (e.type === 'number') {
      e.value = stepNumber(e.value, dir === 'left' ? -1 : dir === 'right' ? 1 : dir === 'up' ? 10 : -10, e.lim);
      sheet.querySelector('.pad-value').textContent = e.value;
    } else if (e.type === 'keys') {
      const rowLen = r => KEY_ROWS[r].length;
      // move between rows by column position so the wide bottom keys line up
      const xOf = (r, c) => KEY_ROWS[r].slice(0, c).reduce((s, k) => s + (KEY_SPAN[k] ?? 1), 0) + (KEY_SPAN[KEY_ROWS[r][c]] ?? 1) / 2;
      if (dir === 'left' || dir === 'right') e.c = (e.c + (dir === 'left' ? -1 : 1) + rowLen(e.r)) % rowLen(e.r);
      else {
        const x = xOf(e.r, e.c), r = (e.r + (dir === 'up' ? -1 : 1) + KEY_ROWS.length) % KEY_ROWS.length;
        let best = 0, bd = Infinity; KEY_ROWS[r].forEach((_, c) => { const dd = Math.abs(xOf(r, c) - x); if (dd < bd) { bd = dd; best = c; } });
        e.r = r; e.c = best;
      }
      drawKeys();
    }
  };
  const keysPress = key => {
    const e = editor;
    if (key === 'SHIFT') e.shift = !e.shift;
    else if (key === 'DONE') { finishKeys(true); return; }
    else if (key === 'CANCEL') { finishKeys(false); return; }
    else { e.value = oskApply(e.value, key.length === 1 && e.shift ? key.toUpperCase() : key, e.max); if (key.length === 1 && e.shift && e.value.length === 1) e.shift = false; setValue(e.el, e.value); }
    drawKeys();
  };
  const finishKeys = keep => {
    const e = editor;
    if (!keep) setValue(e.el, e.start);
    if (keep && e.value !== e.start) fire(e.el, 'change');
    closeSheet();
  };
  const editorButton = b => {
    const e = editor;
    if (e.type === 'keys') {
      if (b === BTN.A) keysPress(KEY_ROWS[e.r][e.c]);
      else if (b === BTN.X) keysPress('BACK');
      else if (b === BTN.B || b === BTN.MENU) finishKeys(true);
      return;
    }
    if (b === BTN.B) { closeSheet(); return; }
    if (b !== BTN.A) return;
    if (e.type === 'list') { const o = e.opts[e.at]; e.el.selectedIndex = o.i; fire(e.el, 'input'); fire(e.el, 'change'); }
    else if (e.type === 'color') { setValue(e.el, PALETTE[e.at]); fire(e.el, 'change'); }
    else if (e.type === 'number') { setValue(e.el, String(e.value)); fire(e.el, 'change'); }
    closeSheet();
  };

  // ----- hint bar -----
  const keyHtml = k => {
    const label = {A: 'A', B: 'B', X: 'X', LBRB: 'LB RB', LTRT: 'LT RT', RS: 'RS', MENU: '☰', VIEW: '⧉', DPAD: '✚'}[k] ?? k;
    return `<b class="bt-pad-key k-${k}">${label}</b>`;
  };
  function drawHints() {
    if (!padMode || arcadeOwns()) { hints.classList.remove('on'); return; }
    const sc = scopeEl ?? doc.body;
    const wheel = doc.getElementById('m1-wheel');
    const guide = doc.getElementById('bt-guide-btn');
    const ctx = {guide: !!guide && visible(guide), options: !!wheel && visible(wheel), kind: kindOf(focus), modal: sc !== doc.body && sc.id !== 'careerRace', tabs: [...sc.querySelectorAll(TAB_GROUPS)].some(visible), marks: [...sc.querySelectorAll(MARK_GROUPS)].some(visible), editing: editor ? (editor.type === 'keys' ? 'keyboard' : editor.type === 'number' ? 'number' : 'picker') : null};
    const list = hintsFor(ctx), key = JSON.stringify(list);
    if (key !== hintKey) { hintKey = key; hints.innerHTML = list.map(([k, t]) => `<span>${keyHtml(k)} ${t}</span>`).join(''); }
    hints.classList.add('on');
  }

  // ----- input loop -----
  // Controller mode survives the page reloads that open a career.
  const remember = on => { try { if (on) win.sessionStorage.setItem('bnt.pad', '1'); else win.sessionStorage.removeItem('bnt.pad'); } catch { /* storage off */ } };
  const enterPad = () => {
    if (padMode) return false;
    padMode = true; doc.documentElement.classList.add('bt-pad'); remember(true);
    settle(); if (!focus) setFocus(preferred(candidates()));
    placeRing(); drawHints();
    return true;
  };
  const leavePad = () => { if (!padMode) return; padMode = false; remember(false); doc.documentElement.classList.remove('bt-pad'); ring.classList.remove('on'); hints.classList.remove('on'); if (editor) closeSheet(); };
  // a real mouse move hands control back to the mouse (layout changes fire still moves with no movement)
  doc.addEventListener('mousemove', e => { if (!e.movementX && !e.movementY) return; if (lastMouse && Math.hypot(e.clientX - lastMouse[0], e.clientY - lastMouse[1]) > 6) { leavePad(); } lastMouse = [e.clientX, e.clientY]; }, true);
  doc.addEventListener('keydown', e => { if (e.isTrusted && padMode) { if (editor) closeSheet(); leavePad(); } }, true);

  const press = b => {
    if (b === BTN.Y) return; // reserved for Active Abilities in races
    if (enterPad()) return; // the first press only wakes the focus ring
    if (editor) { if (b >= BTN.UP) editorMove(['up', 'down', 'left', 'right'][b - BTN.UP]); else editorButton(b); drawHints(); return; }
    settle();
    switch (b) {
      case BTN.A: activate(); break;
      case BTN.B: back(); break;
      case BTN.X: break;
      case BTN.LB: groupStep(TAB_GROUPS, -1); break;
      case BTN.RB: groupStep(TAB_GROUPS, 1); break;
      case BTN.LT: if (!groupStep(MARK_GROUPS, -1)) scrollBy(-1, 4); break;
      case BTN.RT: if (!groupStep(MARK_GROUPS, 1)) scrollBy(1, 4); break;
      case BTN.MENU: { const w = doc.getElementById('m1-wheel'), sc = scope(); if (w && visible(w) && (sc === doc.body || sc.id === 'careerRace')) click(w); break; }
      case BTN.VIEW: { const g = doc.getElementById('bt-guide-btn'); if (g && visible(g)) click(g); break; }
      case BTN.UP: move('up'); break;
      case BTN.DOWN: move('down'); break;
      case BTN.LEFT: move('left'); break;
      case BTN.RIGHT: move('right'); break;
    }
    setTimeout(() => { if (padMode) { settle(); placeRing(); drawHints(); } }, 60);
  };

  const tick = now => {
    raf = win.requestAnimationFrame(tick);
    if (doc.visibilityState === 'hidden') return;
    const pads = [...(win.navigator.getGamepads() || [])].filter(p => p && p.connected);
    if (arcadeOwns()) { // the arcade race reads the pad itself
      ring.classList.remove('on'); hints.classList.remove('on');
      for (const p of pads) p.buttons.forEach((_, i) => prev.set(p.index + ':' + i, true));
      held.clear(); return;
    }
    for (const p of pads) {
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      const state = i => {
        const v = (p.buttons[i]?.value ?? 0) > 0.5 || !!p.buttons[i]?.pressed;
        if (i === BTN.UP) return v || ay < -STICK && Math.abs(ay) > Math.abs(ax);
        if (i === BTN.DOWN) return v || ay > STICK && Math.abs(ay) > Math.abs(ax);
        if (i === BTN.LEFT) return v || ax < -STICK && Math.abs(ax) >= Math.abs(ay);
        if (i === BTN.RIGHT) return v || ax > STICK && Math.abs(ax) >= Math.abs(ay);
        return v;
      };
      for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15]) {
        const key = p.index + ':' + i, on = state(i), was = prev.get(key);
        prev.set(key, on);
        if (on && !was) { held.set(key, now + REPEAT_FIRST); press(i); }
        else if (on && i >= BTN.UP && held.get(key) <= now) { held.set(key, now + REPEAT_NEXT); press(i); }
        else if (!on) held.delete(key);
      }
      const ry = p.axes[3] || 0;
      if (Math.abs(ry) > SCROLL_DEAD && padMode && !editor) scrollBy(ry * 0.35);
    }
    if (padMode && focus) placeRing();
  };
  const start = () => { if (!raf) raf = win.requestAnimationFrame(tick); };
  win.addEventListener('gamepadconnected', start);
  if ([...(win.navigator.getGamepads() || [])].some(Boolean)) start();
  let resume = false; try { resume = win.sessionStorage.getItem('bnt.pad') === '1'; } catch { /* storage off */ }
  if (resume) { padMode = true; doc.documentElement.classList.add('bt-pad'); start(); setTimeout(() => { if (padMode) { settle(); placeRing(); drawHints(); } }, 300); }
  // a pop-up can open without a button press (for example a confirmation after saving)
  new win.MutationObserver(() => { if (padMode && !editor) { const sc = scope(); if (sc !== scopeEl || !focus || !visible(focus)) { settle(); drawHints(); } } }).observe(doc.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden']});
  return {press, candidates, get focus() { return focus; }, get padMode() { return padMode; }, get editor() { return editor?.type ?? null; }, start};
}

const escHtml = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const CSS_ESCAPE = s => (globalThis.CSS?.escape ? globalThis.CSS.escape(s) : String(s).replace(/"/g, '\\"'));
