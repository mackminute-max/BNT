// Help pass (Mack 2026-11-28): small "?" tips beside controls and game terms,
// and a large "?" page-guide button on every screen. Presentation only: it never
// reads or changes game state. The tips are added after each render, once per
// control or term per visible page, so repeated rows stay clean.
import {TERMS, ACTIONS, PAGES} from './guide-content.js';

const STYLE = `
button.bt-help,body button.bt-help{all:unset!important;box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;width:16px!important;height:16px!important;min-width:0!important;min-height:0!important;margin:0 2px 0 4px!important;padding:0!important;border-radius:50%!important;border:1px solid #f0c96a!important;background:rgba(26,16,9,.55)!important;color:#f0c96a!important;font:700 10.5px/1 system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important;text-shadow:none!important;box-shadow:none!important;vertical-align:middle!important;cursor:help!important;flex:none!important;position:relative!important}
button.bt-help::before{content:'?'!important}
.bt-help-wrap{display:inline-flex;align-items:center;gap:2px}
#hs-content::after{content:'';display:block;height:60px}
button.bt-help::after{content:none!important;display:none!important}
button.bt-help:hover,button.bt-help:focus-visible,button.bt-help[aria-expanded=true]{background:#f0c96a!important;color:#1a1009!important;outline:none!important}
.bt-help-pop{position:fixed;z-index:2147483000;max-width:320px;padding:8px 11px;border:1px solid #f0c96a;border-radius:6px;background:#1a1009;color:#f3e6c8;font:400 13px/1.4 system-ui,sans-serif;text-align:left;text-transform:none;letter-spacing:0;box-shadow:0 6px 18px rgba(0,0,0,.7);pointer-events:none}
body #bt-guide-btn{all:unset!important;box-sizing:border-box!important;position:fixed!important;right:18px!important;bottom:18px!important;z-index:2147482000!important;display:grid!important;place-items:center!important;width:46px!important;height:46px!important;min-width:0!important;min-height:0!important;padding:0!important;margin:0!important;border-radius:50%!important;border:2px solid #f0c96a!important;background:#2a160c!important;color:#f0c96a!important;font:800 24px/1 Georgia,serif!important;letter-spacing:0!important;text-transform:none!important;text-shadow:none!important;cursor:pointer!important;box-shadow:0 4px 14px rgba(0,0,0,.6)!important;transform:none!important;clip-path:none!important}
body #bt-guide-btn.bt-guide-top{top:12px!important;bottom:auto!important;right:14px!important;width:38px!important;height:38px!important;font-size:20px!important}
body #bt-guide-btn:hover,body #bt-guide-btn:focus-visible{background:#f0c96a!important;color:#1a1009!important}
body #bt-guide-btn[hidden]{display:none!important}
body #bt-guide-btn::after{content:attr(data-label);position:absolute;right:54px;white-space:nowrap;padding:4px 8px;border-radius:4px;background:#1a1009;border:1px solid #f0c96a;color:#f3e6c8;font:600 12px/1.2 system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .15s}
#bt-guide-btn:hover::after,#bt-guide-btn:focus-visible::after{opacity:1}
#bt-guide-dlg{box-sizing:border-box;width:min(640px,calc(100vw - 32px));max-height:calc(100vh - 48px);padding:0;border:2px solid #f0c96a;border-radius:8px;background:#1d1108;color:#f3e6c8;font:400 15px/1.5 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.8)}
#bt-guide-dlg::backdrop{background:rgba(0,0,0,.6)}
#bt-guide-dlg header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-bottom:1px solid rgba(240,201,106,.35);background:#2a160c}
#bt-guide-dlg h2{margin:0;color:#f0c96a;font:700 22px/1.2 Georgia,serif;letter-spacing:.02em}
#bt-guide-dlg h3{margin:16px 0 6px;color:#f0c96a;font:700 15px/1.3 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em}
#bt-guide-dlg .bt-guide-body{padding:6px 18px 18px;overflow:auto;max-height:calc(100vh - 140px)}
#bt-guide-dlg ol{margin:0;padding-left:22px}#bt-guide-dlg li{margin:4px 0}
#bt-guide-dlg dl{margin:0}#bt-guide-dlg dt{margin-top:8px;font-weight:700;color:#f3d79a}#bt-guide-dlg dd{margin:2px 0 0}
#bt-guide-dlg .bt-guide-here{border-left:3px solid #f0c96a;padding-left:10px;margin-left:-13px}
#bt-guide-dlg .bt-guide-close{all:unset;cursor:pointer;padding:6px 14px;border:1px solid #f0c96a;border-radius:4px;color:#f0c96a;font:700 14px/1 system-ui,sans-serif}
#bt-guide-dlg .bt-guide-close:hover,#bt-guide-dlg .bt-guide-close:focus-visible{background:#f0c96a;color:#1a1009}
#bt-guide-dlg .bt-guide-key{opacity:.8;font-size:13px}`;

// Never decorate inside these: navigation, the tips themselves, live race views.
const SKIP_BASE = '#hs-nav,#bt-subtabs,.bt-help,.bt-help-pop,#bt-guide-dlg,#bt-guide-btn,script,style,textarea,select,option,button,a,canvas,svg,[data-noguide],[data-bt-off],[hidden],[contenteditable]';
const CONTROL_SKIP = '#hs-nav button,#bt-subtabs button,.bt-help,#bt-guide-btn,#bt-guide-dlg button,.p2-sign-card,.bt-ld-list button,.bt-station,[data-noguide] button,summary';
const visibleEl = el => !!el && el.getClientRects().length > 0 && !el.closest('[data-bt-off],[hidden]');

export function helpButton(doc, key, text) {
  const b = doc.createElement('button');
  b.type = 'button';
  b.className = 'bt-help';
  b.dataset.help = text;
  b.dataset.gk = key;
  b.setAttribute('aria-label', 'Help: ' + text);
  return b;
}

const labelOf = el => {
  if (el.tagName === 'BUTTON') return (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  const lab = el.closest('label') ?? (el.id ? el.ownerDocument.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null);
  if (!lab) return el.getAttribute('aria-label') ?? '';
  return [...lab.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim() || (lab.innerText ?? '').split('\n')[0].trim();
};

function seenKeys(root) {
  const seen = new Set();
  for (const t of root.querySelectorAll('.bt-help[data-gk]')) if (visibleEl(t)) seen.add(t.dataset.gk);
  return seen;
}

function decorateControls(doc, root, seen) {
  let added = 0;
  for (const el of root.querySelectorAll('button,select,input[type=number],input[type=range]')) {
    if (el.matches(CONTROL_SKIP) || el.closest('[data-noguide]') || !visibleEl(el)) continue;
    const next = el.nextElementSibling;
    if (next?.classList.contains('bt-help')) continue;
    const text = labelOf(el);
    if (!text) continue;
    const hit = ACTIONS.find(([, re]) => re.test(text));
    if (!hit || seen.has('a:' + hit[0])) continue;
    seen.add('a:' + hit[0]);
    const tip = helpButton(doc, 'a:' + hit[0], hit[2]);
    // In a grid the tip would become a new cell; wrap the control so they sit together.
    const parent = el.parentElement, view = doc.defaultView;
    if (parent && /grid/.test(view.getComputedStyle(parent).display)) {
      const cs = view.getComputedStyle(el), wrap = doc.createElement('span');
      wrap.className = 'bt-help-wrap';
      for (const k of ['gridColumn', 'gridRow', 'gridArea', 'justifySelf', 'alignSelf']) if (cs[k] && cs[k] !== 'auto') wrap.style[k] = cs[k];
      el.replaceWith(wrap);
      wrap.append(el, tip);
    } else el.after(tip);
    added++;
  }
  return added;
}

function decorateTerms(doc, root, seen, terms, skip) {
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (!n.nodeValue || n.nodeValue.trim().length < 3) return NodeFilter.FILTER_REJECT;
      const p = n.parentElement;
      if (!p || p.closest(skip)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
  let added = 0;
  for (const node of nodes) {
    const p = node.parentElement;
    if (!p || !visibleEl(p)) continue;
    // Already explained right here by the page's own tip (for example a stat chip).
    if (node.nextSibling?.nodeType === 1 && node.nextSibling.classList?.contains('bt-help')) continue;
    let box = p;
    for (let i = 0; i < 2 && box.parentElement && /^(STRONG|B|EM|I|SMALL|SPAN)$/.test(box.tagName) && !box.querySelector(':scope > .bt-help'); i++) box = box.parentElement;
    if (box.querySelector(':scope > .bt-help:not([data-gk]), :scope > * > .bt-help:not([data-gk])')) continue;
    const text = node.nodeValue, claims = [];
    for (const [key, re, help] of terms) {
      if (claims.length >= 2) break;
      if (!help || seen.has('t:' + key)) continue;
      const m = re.exec(text);
      if (!m) continue;
      const start = m.index, end = m.index + m[0].length;
      // Leave proper names whole: "The Six Banners Council" is a name, not a banner.
      if (/^[A-Z]/.test(m[0]) && /^\s+[A-Z][a-z]/.test(text.slice(end))) continue;
      if (claims.some(c => start < c.end && end > c.start)) continue;
      claims.push({key, help, start, end});
    }
    if (!claims.length) continue;
    claims.sort((a, b) => b.end - a.end);
    for (const c of claims) {
      seen.add('t:' + c.key);
      const rest = node.splitText(c.end);
      rest.before(helpButton(doc, 't:' + c.key, c.help));
      added++;
    }
  }
  return added;
}

// One floating explanation box per document, placed beside the tip.
function installPopover(doc) {
  let pop = null, owner = null, pinned = false;
  const hide = () => { pop?.remove(); pop = null; owner?.setAttribute('aria-expanded', 'false'); owner = null; pinned = false; };
  const show = t => {
    if (owner === t) return;
    hide();
    owner = t;
    t.setAttribute('aria-expanded', 'true');
    pop = doc.createElement('div');
    pop.className = 'bt-help-pop';
    pop.setAttribute('role', 'tooltip');
    pop.textContent = t.dataset.help;
    doc.body.append(pop);
    const r = t.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = doc.documentElement.clientWidth, vh = doc.documentElement.clientHeight;
    pop.style.left = Math.max(8, Math.min(r.left - 6, vw - w - 8)) + 'px';
    pop.style.top = (r.bottom + 6 + h > vh ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  };
  const tipOf = e => e.target?.closest?.('.bt-help[data-help]');
  doc.addEventListener('pointerover', e => { const t = tipOf(e); if (t && !pinned) show(t); });
  doc.addEventListener('pointerout', e => { const t = tipOf(e); if (t && t === owner && !pinned) hide(); });
  doc.addEventListener('focusin', e => { const t = tipOf(e); if (t) show(t); });
  doc.addEventListener('focusout', e => { const t = tipOf(e); if (t && t === owner) hide(); });
  // A tip inside a clickable card must not trigger the card.
  doc.addEventListener('click', e => {
    const t = tipOf(e);
    if (!t) { if (pinned) hide(); return; }
    e.preventDefault();
    e.stopPropagation();
    if (owner === t && pinned) { hide(); return; }
    show(t);
    pinned = true;
  }, true);
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) hide(); });
  doc.addEventListener('scroll', () => { if (pop) hide(); }, true);
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])); }

export function guideHtml(key, tab) {
  const g = PAGES[key];
  if (!g) return '';
  const tabs = Object.entries(g.tabs ?? {});
  const order = tab ? [...tabs.filter(([n]) => n === tab), ...tabs.filter(([n]) => n !== tab)] : tabs;
  return `<header><h2 id="bt-guide-title">${esc(g.title)}</h2><button type="button" class="bt-guide-close">Close</button></header><div class="bt-guide-body">
<p>${esc(g.intro)}</p>
${g.steps?.length ? `<h3>How to use this page</h3><ol>${g.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
${order.length ? `<h3>Tabs on this page</h3><dl>${order.map(([n, t]) => `<div class="${n === tab ? 'bt-guide-here' : ''}"><dt>${esc(n)}${n === tab ? ' <span class="bt-guide-key">(you are here)</span>' : ''}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>` : ''}
<h3>Controller</h3><p>D-pad or left stick moves, A selects, B goes back, LB/RB switch tabs, LT/RT switch bookmarks, the right stick scrolls, Menu opens Options and View opens this guide.</p></div>`;
}

// context(): {page, tab, roots: [elements to decorate]} for what is on screen now.
export function installGuide(doc = globalThis.document, context, {headings = false, extraTerms = [], corner = 'bottom', tips = true} = {}) {
  const terms = [...extraTerms, ...TERMS], skip = SKIP_BASE + (headings ? '' : ',h1,h2');
  if (!doc || doc.__btGuide) return;
  doc.__btGuide = true;
  const style = doc.createElement('style');
  style.textContent = STYLE;
  doc.head.append(style);
  installPopover(doc);

  const btn = doc.createElement('button');
  btn.id = 'bt-guide-btn';
  btn.type = 'button';
  btn.textContent = '?';
  btn.hidden = true;
  const dlg = doc.createElement('dialog');
  dlg.id = 'bt-guide-dlg';
  dlg.setAttribute('aria-labelledby', 'bt-guide-title');
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.bt-guide-close')) dlg.close(); });
  btn.onclick = () => {
    const c = context();
    if (!c?.page || !PAGES[c.page]) return;
    dlg.innerHTML = guideHtml(c.page, c.tab);
    if (!dlg.isConnected) doc.body.append(dlg);
    dlg.showModal?.() ?? dlg.setAttribute('open', '');
    dlg.querySelector('.bt-guide-close')?.focus();
  };

  let timer = null, last = 0;
  const run = () => {
    timer = null;
    last = Date.now();
    const c = context();
    if (!btn.isConnected) doc.body.append(btn);
    const has = !!(c?.page && PAGES[c.page]);
    btn.hidden = !has;
    btn.classList.toggle('bt-guide-top', (c?.corner ?? corner) === 'top');
    if (has) { btn.dataset.label = PAGES[c.page].title + ' guide'; btn.setAttribute('aria-label', `Page guide: ${PAGES[c.page].title}`); }
    for (const root of c?.roots ?? []) {
      if (!root || !visibleEl(root)) continue;
      if (!tips) continue;
      const seen = seenKeys(root);
      decorateControls(doc, root, seen);
      decorateTerms(doc, root, seen, terms, skip);
    }
  };
  // At most about three passes a second, so live race text stays cheap.
  const schedule = () => { if (!timer) timer = setTimeout(run, Math.max(60, 300 - (Date.now() - last))); };
  new MutationObserver(schedule).observe(doc.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'data-bt-off', 'aria-current', 'open']});
  schedule();
  return {run, open: () => btn.onclick()};
}

