// Options > Dev Tools (pending item 46, Mack 2026-12-05): tuning pages for every tunable number in the
// game, with sliders, a per-setting reset, export and import of a tune, and the Custom difficulty flag.
// Each page starts at the current values: the code's defaults, and for the rival difficulty knobs the
// current difficulty level. Changes are saved at once in browser storage. Race pages take effect from
// the next race (the race viewer loads fresh each race); Economy and Gambling Den need a reload, because
// the career's worker and the open pages loaded with the old numbers.
import {TUNE_PAGES, TUNE_PAGE, tuneEntries, tuneGroups, defaultOf, clampEntry, tuneIsCustom, tuneDocument, parseTune} from '../../presentation/tune-all.js';
import {readSavedTune, saveTune, loadedTune, tuneContext} from '../../presentation/tune-store.js';
import {DIFFICULTY} from '../../config/difficulty.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const decimals = (step) => { const s = String(step); return s.includes('e-') ? Number(s.split('e-')[1]) : (s.split('.')[1] || '').length; };
const show = (e, v) => (e.integer ? String(Math.round(v)) : Number(v).toFixed(Math.min(6, decimals(e.step))));
const same = (a, b) => Math.abs(a - b) < 1e-9;

const CSS = `#bt-devtools{display:grid;gap:10px;grid-column:1/-1;min-width:0}
#m1-options-body>h3.dt-title{grid-column:1/-1}
#bt-devtools .dt-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between}
#bt-devtools .dt-diff{margin:0;font-weight:700}
#bt-devtools .dt-diff b{color:var(--bt-gold,#e0b850)}
#bt-devtools .dt-custom{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:10px;background:#7a1f1f;color:#fff3d8;border:1px solid #e0b850;font-size:12px}
#bt-devtools .dt-actions{display:flex;flex-wrap:wrap;gap:6px}
#bt-devtools .dt-actions label{display:inline-flex}
#bt-devtools .dt-actions input[type=file]{display:none}
#bt-devtools nav.dt-pages{display:flex;flex-wrap:wrap;gap:6px}
#bt-devtools nav.dt-pages button[aria-pressed=true]{outline:2px solid var(--bt-gold,#e0b850)}
#bt-devtools .dt-note{margin:0;color:#e8dcc4}
#bt-devtools .dt-pending{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid #e0b850;background:#3a1a12}
#bt-devtools .dt-find{width:100%;max-width:340px}
#bt-devtools details{border:1px solid #6b5a3e;background:rgba(0,0,0,.25);padding:4px 10px}
#bt-devtools summary{cursor:pointer;font-weight:700;padding:4px 0}
#bt-devtools summary .dt-count{color:#ffd27a;font-weight:400;margin-left:6px}
#bt-devtools .dt-row{display:grid;grid-template-columns:minmax(160px,1fr) minmax(120px,220px) 86px 36px;gap:8px;align-items:center;padding:3px 0;border-top:1px solid rgba(201,167,90,.18)}
#bt-devtools .dt-row.changed .dt-label{color:#ffd27a}
#bt-devtools .dt-row.changed .dt-label::after{content:' (was ' attr(data-def) ')';color:#c9b98a;font-size:12px}
#bt-devtools .dt-row input[type=range]{width:100%}
#bt-devtools .dt-row input[type=number]{width:100%;box-sizing:border-box}
#bt-devtools .dt-row button{padding:2px 6px;min-width:0}
#bt-devtools .dt-row[hidden]{display:none}
#bt-devtools p[role=status]{min-height:1.2em;margin:0;color:#ffd27a}`;

// mount: the Options body. dialogs: the in-game confirm. reload: reloads the game into the same career.
export function devToolsPage({dialogs, reload, page = 'racing'} = {}) {
  if (!document.getElementById('bt-devtools-css')) { const st = document.createElement('style'); st.id = 'bt-devtools-css'; st.textContent = CSS; document.head.append(st); }
  const root = document.createElement('section');
  root.id = 'bt-devtools';
  let current = TUNE_PAGE[page] ? page : 'racing', values = readSavedTune(), filter = '';
  const ctx = () => tuneContext();
  const entries = (p) => tuneEntries().filter((e) => e.page === p);
  const valueOf = (e) => (Object.hasOwn(values, e.id) && Number.isFinite(Number(values[e.id])) ? clampEntry(e, Number(values[e.id])) : defaultOf(e, ctx()));
  const changed = (e) => !same(valueOf(e), defaultOf(e, ctx()));
  // a reload-only page whose saved values differ from the ones this page loaded with
  const pendingReload = () => { const loaded = loadedTune(); return tuneEntries().some((e) => TUNE_PAGE[e.page].applies === 'reload' && !same(Number(values[e.id] ?? defaultOf(e)), Number(loaded[e.id] ?? defaultOf(e)))); };
  const status = (t) => { const s = root.querySelector('[role=status]'); if (s) s.textContent = t; };
  const commit = () => { values = saveTune(values); };

  function head() {
    const level = DIFFICULTY[ctx().difficulty] ?? DIFFICULTY.easy, custom = tuneIsCustom(values, ctx());
    return `<div class="dt-head"><p class="dt-diff">Difficulty: <b>${custom ? 'Custom' : esc(level.name)}</b>${custom ? `<span class="dt-custom">based on ${esc(level.name)}</span>` : ''}</p>
      <div class="dt-actions"><button type="button" data-dt="export">Export tune</button><label><span class="bt-btn" role="button" tabindex="0" data-dt="importbtn">Import tune</span><input type="file" accept=".json,application/json" data-dt="import"></label>
      <button type="button" data-dt="resetpage">Reset this page</button><button type="button" data-dt="resetall">Reset everything</button></div></div>`;
  }
  function group(g) {
    const list = g.ids.map((id) => tuneEntries().find((e) => e.id === id)).filter(Boolean);
    const n = list.filter(changed).length;
    const rows = list.map((e) => {
      const v = valueOf(e), d = defaultOf(e, ctx()), lo = Math.min(e.min, v), hi = Math.max(e.max, v);
      return `<div class="dt-row${changed(e) ? ' changed' : ''}" data-id="${esc(e.id)}" data-def="${esc(show(e, d))}" data-find="${esc((e.label + ' ' + g.title).toLowerCase())}">
        <label class="dt-label" data-def="${esc(show(e, d))}" for="dt-r-${esc(e.id)}">${esc(e.label)}</label>
        <input type="range" id="dt-r-${esc(e.id)}" min="${lo}" max="${hi}" step="${e.step}" value="${v}">
        <input type="number" aria-label="${esc(e.label)} value" min="${lo}" max="${hi}" step="${e.step}" value="${show(e, v)}">
        <button type="button" data-dt="reset" title="Back to ${esc(show(e, d))}" aria-label="Reset ${esc(e.label)} to ${esc(show(e, d))}">↺</button></div>`;
    }).join('');
    return `<details data-group="${esc(g.page + '.' + g.group)}"${filter || n ? ' open' : ''}><summary>${esc(g.title)}<span class="dt-count">${n ? n + ' changed' : ''}</span></summary>${rows}</details>`;
  }
  function draw() {
    const P = TUNE_PAGE[current];
    root.innerHTML = head() + `<nav class="dt-pages" aria-label="Dev Tools pages">${TUNE_PAGES.map((p) => `<button type="button" data-page="${p.id}" aria-pressed="${p.id === current}">${esc(p.name)}${entries(p.id).some(changed) ? ' •' : ''}</button>`).join('')}</nav>
      <p class="dt-note">${esc(P.blurb)} ${P.applies === 'race' ? 'Changes take effect from the next race.' : 'Changes take effect when the game reloads.'}${P.race ? ' Any change here sets the difficulty to Custom.' : ''}</p>
      ${pendingReload() ? '<div class="dt-pending"><span>Economy or Gambling Den changes are saved and wait for a reload.</span><button type="button" data-dt="reload">Reload now</button></div>' : ''}
      <input type="search" class="dt-find" placeholder="Find a setting on this page" aria-label="Find a setting on this page" value="${esc(filter)}">
      <div class="dt-groups">${tuneGroups(current).map(group).join('')}</div><p role="status"></p>`;
    applyFilter();
  }
  function applyFilter() {
    const f = filter.trim().toLowerCase();
    for (const d of root.querySelectorAll('details[data-group]')) {
      let any = false;
      for (const row of d.querySelectorAll('.dt-row')) { const hit = !f || row.dataset.find.includes(f); row.hidden = !hit; any ||= hit; }
      d.hidden = !any; if (f && any) d.open = true;
    }
  }
  function refreshRow(row) {
    const e = tuneEntries().find((x) => x.id === row.dataset.id), v = valueOf(e);
    row.querySelector('input[type=range]').value = v; row.querySelector('input[type=number]').value = show(e, v);
    row.classList.toggle('changed', changed(e));
    const d = row.closest('details'), n = [...d.querySelectorAll('.dt-row')].filter((r) => r.classList.contains('changed')).length;
    d.querySelector('.dt-count').textContent = n ? n + ' changed' : '';
    root.querySelector('.dt-head').outerHTML = head();
    const tab = root.querySelector(`nav.dt-pages [data-page="${current}"]`);
    if (tab) tab.textContent = TUNE_PAGE[current].name + (entries(current).some(changed) ? ' •' : '');
  }
  function set(row, raw) {
    const e = tuneEntries().find((x) => x.id === row.dataset.id), n = Number(raw);
    if (!e || !Number.isFinite(n)) return;
    values[e.id] = clampEntry(e, n); commit(); refreshRow(row);
    if (TUNE_PAGE[e.page].applies === 'reload' && pendingReload() && !root.querySelector('.dt-pending')) draw();
  }
  root.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.matches('.dt-find')) { filter = t.value; applyFilter(); return; }
    const row = t.closest('.dt-row'); if (!row) return;
    if (t.type === 'range') { const e = tuneEntries().find((x) => x.id === row.dataset.id); row.querySelector('input[type=number]').value = show(e, Number(t.value)); }
  });
  root.addEventListener('change', async (ev) => {
    const t = ev.target, row = t.closest('.dt-row');
    if (row && (t.type === 'range' || t.type === 'number')) { set(row, t.value); return; }
    if (t.dataset.dt === 'import' && t.files?.[0]) {
      try {
        const {values: v, skipped} = parseTune(await t.files[0].text());
        values = {...values, ...v}; commit(); draw();
        status(`Tune imported: ${Object.keys(v).length} setting${Object.keys(v).length === 1 ? '' : 's'}${skipped ? `, ${skipped} unknown setting${skipped === 1 ? '' : 's'} skipped` : ''}.`);
      } catch (e) { status(e.message); }
      t.value = '';
    }
  });
  root.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.dataset?.dt === 'importbtn') { ev.preventDefault(); root.querySelector('[data-dt=import]').click(); } });
  root.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button,[data-dt=importbtn]'); if (!b) return;
    if (b.dataset.page) { current = b.dataset.page; filter = ''; draw(); return; }
    const act = b.dataset.dt;
    if (act === 'importbtn') { root.querySelector('[data-dt=import]').click(); return; }
    if (act === 'reset') { const row = b.closest('.dt-row'); delete values[row.dataset.id]; commit(); refreshRow(row); return; }
    if (act === 'resetpage' || act === 'resetall') {
      const all = act === 'resetall', ids = (all ? tuneEntries() : entries(current)).filter(changed).map((e) => e.id);
      if (!ids.length) { status('Nothing to reset: every setting is at its default.'); return; }
      const ok = await (dialogs?.ask ? dialogs.ask(all ? `Reset all ${ids.length} changed settings on every Dev Tools page back to the game's defaults?` : `Reset the ${ids.length} changed setting${ids.length === 1 ? '' : 's'} on the ${TUNE_PAGE[current].name} page?`, {title: all ? 'Reset every setting?' : 'Reset this page?'}) : true);
      if (!ok) return;
      for (const id of ids) delete values[id];
      commit(); draw(); status(all ? 'Every setting is back to its default.' : 'This page is back to its defaults.');
      return;
    }
    if (act === 'export') {
      const doc = tuneDocument(values, {version: typeof BNT_VERSION !== 'undefined' ? BNT_VERSION : 'dev', difficulty: ctx().difficulty, ctx: ctx()});
      const url = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], {type: 'application/json'}));
      const a = document.createElement('a'); a.href = url; a.download = 'bnt-tune-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status(`Tune exported with ${doc.changes.length} changed setting${doc.changes.length === 1 ? '' : 's'}${doc.custom ? ' (Custom difficulty)' : ''}. Check your downloads folder.`);
      return;
    }
    if (act === 'reload') { reload?.(); }
  });
  draw();
  return root;
}
// For the Game Preferences difficulty line: is a race-changing tune saved?
export const customDifficulty = () => tuneIsCustom(readSavedTune(), tuneContext());
