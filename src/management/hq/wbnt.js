// WBNT first-visit broadcasts (Game Flow Bible v1.0 GF-003; scripts from the Tutorial Script Catalog v1.23).
// The first time the player lands on a page its broadcast script opens once, dismissed with the round X (bottom left).
// It can be played again from the page guide. Presentation only: it never reads or changes game state, and what has
// been heard is remembered per career in localStorage.
import {WBNT_SCRIPTS as FIRST_VISIT} from './wbnt-scripts.generated.js';
import {LEVEL_SCRIPTS, REPLACES} from './wbnt-levels.js';
import {UNLOCK} from '../../career/renown/levels.js';
const WBNT_SCRIPTS = {...FIRST_VISIT, ...LEVEL_SCRIPTS};

const LANDINGS = {stable: 'WBNT-ST-001', town: 'WBNT-TOWN-001', vaern: 'WBNT-WORLD-001', training: 'WBNT-TRAININGGROUNDS-001'};
const HQ = {overview: 'WBNT-HQ-001', daytoday: 'WBNT-HQ-002', goals: 'WBNT-HQ-003', mastery: 'WBNT-HQ-004', renown: 'WBNT-HQ-006', treasury: 'WBNT-HQ-007', facilities: 'WBNT-HQ-008'};
const PAGES = {roster: 'WBNT-BARN-001', workshop: 'WBNT-WORKSHOP-001', facilities: 'WBNT-BUNKHOUSE-001', records: 'WBNT-ROCKOFLEGEND-001', yard: 'WBNT-TRAININGYARD-001',
  practice: 'WBNT-PRACTICETRACK-001', square: 'WBNT-TOWNSQUARE-001', markets: 'WBNT-MARKETPLACE-001', recruitment: 'WBNT-RECRUITMENTHALL-001', services: 'WBNT-SERVICEDISTRICT-001',
  championships: 'WBNT-RACINGGROUNDS-001', gambling: 'WBNT-GAMBLINGDEN-001', world: 'WBNT-WORLD-001', continental: 'WBNT-WORLD-001', rivals: 'WBNT-WORLD-001', finances: 'WBNT-HQ-007'};
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const shown = el => !!el && el.getClientRects().length > 0;
const bold = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

// Pure: which script belongs to what is on screen. `view` = {creation, landing, page, hqTab, tab}.
const RACEDAY = {prep: 'WBNT-RACEPREP-001', settlement: 'WBNT-RACERESULTS-001', standings: 'WBNT-RACERESULTS-001', series: 'WBNT-SERIESRESULTS-001'};
export function scriptFor(view) {
  if (view.creation) return 'WBNT-CREATION-001';
  if (view.racing) return 'WBNT-LIVERACING-001';
  if (view.page === 'championships' && RACEDAY[view.tab]) return RACEDAY[view.tab];
  if (view.landing && LANDINGS[view.landing]) return LANDINGS[view.landing];
  if (view.page === 'overview') return HQ[view.hqTab ?? 'overview'] ?? 'WBNT-HQ-001';
  const page = view.page || (view.tab === 'practice' ? 'practice' : '');
  return PAGES[page] ?? null;
}

const CSS = `
#wbnt{position:fixed;inset:0;z-index:2147483200;display:grid;place-items:center;background:rgba(10,5,3,.78)}
#wbnt[hidden]{display:none}
#wbnt .wbnt-sheet{position:relative;container-type:size;aspect-ratio:1448/1086;height:min(96vh,calc(96vw * 1086 / 1448));background:var(--wbnt-bg) center/100% 100% no-repeat;color:#241610;font:1.3cqw/1.34 'Courier New',Courier,monospace}
#wbnt .wbnt-title{position:absolute;left:22%;width:52%;top:7.6cqw;height:4.6cqw;display:grid;place-items:center;text-align:center;font:3cqw/1 Bangers,Impact,sans-serif;letter-spacing:.18cqw;color:#7d0f1a;white-space:nowrap;overflow:hidden}
#wbnt .wbnt-meta{position:absolute;left:82.6%;width:12.2%;top:4.9cqw;font:1.05cqw/2.5cqw 'Courier New',Courier,monospace;font-weight:700;color:#241610}
#wbnt .wbnt-meta div{height:2.5cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#wbnt .wbnt-text{position:absolute;left:6%;width:58%;top:21%;bottom:14%;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#a61924 transparent;padding-right:.8cqw}
#wbnt .wbnt-row{display:grid;grid-template-columns:8cqw 1fr;gap:1.2cqw;margin:0 0 1.1cqw}
#wbnt .wbnt-who{align-self:start;margin-top:.1cqw;padding:.3cqw .4cqw;text-align:center;font:1.4cqw/1.1 Bangers,Impact,sans-serif;letter-spacing:.1cqw;color:#f4e6c8;background:#8a1520;border-radius:.4cqw}
#wbnt .wbnt-who-mags{background:#3a2a22}
#wbnt .wbnt-row p{margin:0 0 .5cqw;white-space:pre-line}
#wbnt .wbnt-art{position:absolute;right:2.5%;bottom:2.5%;width:36%;pointer-events:none;filter:drop-shadow(0 .3cqw .5cqw #0006)}
#wbnt .wbnt-close{all:unset;position:absolute;left:4.6%;bottom:4.4%;width:5.6cqw;height:5.6cqw;display:grid;place-items:center;border-radius:50%;cursor:pointer;background:radial-gradient(circle at 35% 30%,#d33a45,#8a0f1b 70%);border:.35cqw solid #ffbc19;box-shadow:0 .3cqw 0 #3a060c;color:#fff4d6;font:3.4cqw/1 Georgia,serif}
#wbnt .wbnt-close:hover,#wbnt .wbnt-close:focus-visible{filter:brightness(1.2);outline:.3cqw solid #fff4d6}
.bt-wbnt-replay{all:unset;box-sizing:border-box;margin:10px 18px 0;padding:6px 14px;cursor:pointer;border:1px solid #f0c96a;border-radius:4px;color:#f0c96a;font:700 14px/1 system-ui,sans-serif}
.bt-wbnt-replay:hover,.bt-wbnt-replay:focus-visible{background:#f0c96a;color:#1a1009}`;

export function installWbnt(doc = document) {
  const art = k => globalThis.__BNT_SHELL_ART__?.[k] ?? '';
  const style = doc.createElement('style'); style.textContent = CSS; doc.head.append(style);
  const careerKey = () => { try { return JSON.parse(sessionStorage.getItem('bnt.m1.route') ?? 'null')?.id ?? 'creation'; } catch { return 'creation'; } };
  const heard = id => { try { if (localStorage.getItem('bnt.wbnt.off') === '1') return true; return localStorage.getItem(`bnt.wbnt.${careerKey()}.${id}`) === '1'; } catch { return true; } };
  const markHeard = id => { try { localStorage.setItem(`bnt.wbnt.${careerKey()}.${id}`, '1'); } catch {} };
  const skipWrap = () => { try { return localStorage.getItem('bnt.wrapup.off') === '1'; } catch { return true; } };
  const wrapHeard = key => { try { return localStorage.getItem(`bnt.wbnt.${careerKey()}.${key}`) === '1'; } catch { return true; } };
  const markWrap = key => { try { localStorage.setItem(`bnt.wbnt.${careerKey()}.${key}`, '1'); } catch {} };
  let box = null, open = null, art_n = 0;
  const view = () => {
    const creation = doc.getElementById('m2-creation');
    if (shown(creation)) return {creation: true};
    if ([...doc.querySelectorAll('#careerRaceFrame')].some(f => shown(f) && !f.closest('.den-race'))) return {racing: true};
    if ([...doc.querySelectorAll('#hs-practice-frame iframe')].some(shown) || shown(doc.getElementById('m1-title')) || shown(doc.getElementById('bt-splash'))) return null;
    const content = doc.getElementById('hs-content');
    if (!shown(content)) return null;
    const landing = content.querySelector('.bt-landing')?.className.match(/bt-landing-(\w+)/)?.[1] ?? null;
    const on = doc.querySelector('#hs-content .hq-tab-on');
    return {landing, page: doc.querySelector('#hs-nav [aria-current=true]')?.dataset.page ?? '', hqTab: doc.querySelector('#hs-content [data-hq-tab].hq-tab-on')?.dataset.hqTab ?? null, tab: content.querySelector('[data-wbnt-tab]')?.dataset.wbntTab ?? on?.dataset.twTab ?? on?.dataset.hqTab ?? ''};
  };
  function close() { if (!box) return; box.remove(); box = null; if (open && !open.startsWith('wrapup:')) markHeard(open); open = null; }
  function play(id, script = null) {
    const sc = script ?? WBNT_SCRIPTS[id]; if (!sc || box) return false;
    const tone = String(sc.art ?? 'Presenting').toLowerCase();
    box = doc.createElement('div'); box.id = 'wbnt'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'WBNT broadcast: ' + sc.title);
    box.style.setProperty('--wbnt-bg', `url(${art('wbnt-bg')})`);
    const rows = sc.lines.map(([who, paras]) => `<div class="wbnt-row"><span class="wbnt-who wbnt-who-${who.toLowerCase()}">${who}</span><div>${paras.map(p => `<p>${bold(p)}</p>`).join('')}</div></div>`).join('');
    box.innerHTML = `<div class="wbnt-sheet"><div class="wbnt-title">${esc(sc.title.toUpperCase())}</div><div class="wbnt-meta"><div>${esc(sc.program)}</div><div>${esc(sc.segment)}</div><div>${esc(sc.time)}</div></div><div class="wbnt-text" tabindex="0">${rows}</div><img class="wbnt-art" src="${art('wbnt-' + tone) || art('wbnt-presenting')}" alt="" draggable="false"><button type="button" class="wbnt-close" aria-label="Close">&#10005;</button></div>`;
    box.querySelector('.wbnt-close').onclick = close;
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    doc.body.append(box); open = id; if (!script) markHeard(id); box.querySelector('.wbnt-close').focus();
    return true;
  }
  // The career's Renown Level from the Stable information bar (shell.js): {level, base, series}. null outside a career.
  const levelInfo = () => { const el = doc.querySelector('.bt-info[data-rl]'); return el ? {level: +el.dataset.rl, base: +el.dataset.rlBase, series: el.dataset.rlSeries === '1'} : null; };
  // A first-visit broadcast whose system a Renown Level opens is replaced by that level's broadcast; before the
  // level it plays nothing. Careers that already held the level when this update arrived keep the first-visit one.
  const pageScript = (v, lv) => {
    const id = scriptFor(v), rep = REPLACES[id];
    if (!rep || !lv) return id;
    const at = UNLOCK[LEVEL_SCRIPTS[rep].key];
    return at <= lv.base ? id : lv.level >= at ? rep : null;
  };
  let timer = null, lastId = null;
  const check = () => {
    timer = null;
    if (box || doc.querySelector('dialog[open]')) return;
    const v = view(), wrap = v && !skipWrap() ? doc.querySelector('#hs-content [data-wrapup]') : null;
    // Race Wrap-up (items 44/50): one per race, from the result on the Settlement page; the older results tutorial waits behind it.
    if (wrap) {
      const key = 'wrapup:' + wrap.dataset.wrapupKey;
      if (!wrapHeard(key)) { try { markWrap(key); play(key, JSON.parse(wrap.dataset.wrapup)); } catch {} }
      return;
    }
    // Renown Level broadcasts (2026-12-11): on a management screen outside a Series, every level reached since the
    // career began (or since this update, for older careers) plays its broadcast once, lowest level first.
    const lv = v && !v.creation && !v.racing ? levelInfo() : null;
    if (lv && !lv.series) {
      const due = Object.entries(LEVEL_SCRIPTS).map(([id, sc]) => [id, UNLOCK[sc.key]]).filter(([id, at]) => at > lv.base && at <= lv.level && !heard(id)).sort((a, b) => a[1] - b[1]);
      if (due.length) { lastId = due[0][0]; play(due[0][0]); return; }
    }
    const id = v ? pageScript(v, lv) : null;
    if (id !== lastId) { lastId = id; if (id && !heard(id) && WBNT_SCRIPTS[id]) play(id); }
  };
  new MutationObserver(() => { if (!timer) timer = setTimeout(check, 400); }).observe(doc.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-current', 'class']});
  // Replay: a button in the page guide plays this page's broadcast again.
  doc.addEventListener('click', e => {
    if (!e.target.closest?.('#bt-guide-btn')) return;
    setTimeout(() => {
      const dlg = doc.getElementById('bt-guide-dlg'), v = view(), id = v ? pageScript(v, levelInfo()) : null;
      if (!dlg?.open || !id || !WBNT_SCRIPTS[id] || dlg.querySelector('.bt-wbnt-replay')) return;
      const b = doc.createElement('button'); b.type = 'button'; b.className = 'bt-wbnt-replay'; b.textContent = 'Hear the WBNT broadcast again';
      b.onclick = () => { dlg.close(); play(id); };
      dlg.querySelector('.bt-guide-body')?.prepend(b);
    }, 0);
  });
  return {play, close, scriptFor, check};
}
