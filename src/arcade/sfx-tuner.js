// Audio tuning tool (dev): every sound trigger in the race, which clip it plays, its level and pitch,
// candidates from Kenney, Sonniss and extra recordings, a test play at the chosen settings, live
// trigger flashes, and an export of the tuning to send back (Mack 2026-12-04).
import {Sound} from './sound.js';
import {TRIGGERS, GROUPS, BY_ID, PRESETS} from './sfx-triggers.js';
import {SFX} from './sfx-data.js';
import {CAND, META} from './sfx-candidates.js';

const KEY = 'bnt-sfx-tune-v1';
const CSS = `#sfxT{position:fixed;inset:0;z-index:99999;background:#14100c;color:#f3e6cc;font:14px/1.35 Verdana,sans-serif;display:none;flex-direction:column}
#sfxT.on{display:flex}#sfxT *{box-sizing:border-box}
#sfxT header{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:8px 14px;border-bottom:1px solid #4a3a2c;background:#1e1610}
#sfxT h1{margin:0;font-size:17px;color:#f0b030;margin-right:8px}#sfxT button{background:#8e2a1e;color:#fff;border:0;border-radius:4px;padding:5px 11px;font:inherit;cursor:pointer}
#sfxT button.g{background:#4a3a2c}#sfxT button.on{background:#2f7a3a}#sfxT button:hover{filter:brightness(1.2)}
#sfxT input,#sfxT select,#sfxT textarea{background:#2a1e16;color:#f3e6cc;border:1px solid #5a4630;border-radius:4px;padding:4px 6px;font:inherit}
#sfxT .body{display:flex;flex:1;min-height:0}#sfxT nav{width:190px;border-right:1px solid #4a3a2c;overflow:auto;padding:8px;flex:none}
#sfxT nav div{padding:5px 8px;border-radius:4px;cursor:pointer}#sfxT nav div.on{background:#8e2a1e}#sfxT nav small{opacity:.6}
#sfxT main{flex:1;overflow:auto;padding:10px 14px 60px}#sfxT details{background:#2a1e16;border:1px solid #4a3a2c;border-radius:6px;margin:6px 0}
#sfxT summary{display:flex;align-items:center;gap:10px;padding:7px 10px;cursor:pointer;list-style:none}#sfxT summary::-webkit-details-marker{display:none}
#sfxT .dot{width:11px;height:11px;border-radius:50%;background:#4a3a2c;flex:none}#sfxT .dot.f{background:#f0b030;box-shadow:0 0 8px #f0b030}
#sfxT .lbl{flex:1;min-width:0}#sfxT .lbl b{display:block}#sfxT .lbl small{opacity:.65;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#sfxT .meta{font-size:12px;opacity:.75;white-space:nowrap}#sfxT .det{padding:6px 12px 12px;border-top:1px solid #4a3a2c}
#sfxT .sl{display:grid;grid-template-columns:110px 1fr 70px;gap:8px;align-items:center;margin:3px 0}#sfxT .sl input[type=range]{width:100%}
#sfxT .chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}#sfxT .chip{display:flex;align-items:center;gap:5px;background:#3a2a1e;border:1px solid #5a4630;border-radius:14px;padding:2px 4px 2px 10px;font-size:12px}
#sfxT .chip button{padding:1px 7px;border-radius:10px}#sfxT .chip.sel{border-color:#f0b030}#sfxT .warn{color:#f0b030}#sfxT canvas{width:100%;height:46px;background:#1a120c;border-radius:4px;display:block;margin:4px 0}
#sfxT .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}#sfxT .pick{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#sfxT textarea{width:100%;height:150px;font:12px monospace}#sfxT .panel{background:#2a1e16;border:1px solid #4a3a2c;border-radius:6px;padding:10px;margin:8px 0}
#sfxLog{position:fixed;left:8px;top:8px;z-index:9998;font:12px monospace;color:#f0b030;text-shadow:0 0 3px #000;pointer-events:none;white-space:pre}`;
const dB = (x) => (x > 1e-6 ? (20 * Math.log10(x)).toFixed(1) : '-inf');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SHIPPED = Object.keys(SFX);

export function mountTuner() {
  if (document.getElementById('sfxT')) return window.__bntTuner;
  document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>');
  const root = document.createElement('div'); root.id = 'sfxT'; document.body.appendChild(root);
  const logEl = document.createElement('div'); logEl.id = 'sfxLog'; document.body.appendChild(logEl);
  let preset = 'current', group = 'all', filter = '', showLog = false, general = '', openIds = new Set(), sel = {}, pick = {}, loops = {}, flash = {}, log = [];
  const ALL = [...SHIPPED, ...Object.keys(CAND)];
  const meta = (n) => META[n] || { pack: 'In the game', src: n, dur: 0, lic: '' };
  // ---- saving
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ tune: Sound.tuneDiff(), master: Sound.masterLevel, general })); } catch {} };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { Sound.applyTune(s.tune); if (typeof s.master === 'number') Sound.masterLevel = s.master; general = s.general || ''; } } catch {}
  Sound.addCandidates(CAND);
  Sound.onFire = (id, clip, vol) => {
    flash[id] = performance.now(); log.push(`${id}  ${clip}  ${vol.toFixed(2)}`); if (log.length > 9) log.shift();
    if (showLog) logEl.textContent = log.join('\n');
    if (root.classList.contains('on')) { const d = root.querySelector(`[data-dot="${id}"]`); if (d) { d.classList.add('f'); setTimeout(() => d.classList.remove('f'), 250); const c = root.querySelector(`[data-cnt="${id}"]`); if (c) c.textContent = Sound.fired[id] || 0; } }
  };
  // ---- helpers
  const ready = async (names) => { Sound.init(); await Promise.all(names.map((n) => Sound.ensure(n))); };
  const stats = (n) => { const b = Sound.buf[n]; if (!b) return ''; const x = b.getChannelData(0); let pk = 0, s = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > pk) pk = a; s += x[i] * x[i]; } return `${b.duration.toFixed(2)} s · peak ${dB(pk)} dB · rms ${dB(Math.sqrt(s / x.length))} dB`; };
  const wave = (cv, name, off) => { const b = Sound.buf[name]; if (!cv || !b) return; const w = cv.width = cv.clientWidth * 2 || 800, h = cv.height = 92, x = b.getChannelData(0), c = cv.getContext('2d'); c.fillStyle = '#1a120c'; c.fillRect(0, 0, w, h); c.fillStyle = '#c0742a'; const step = Math.max(1, Math.floor(x.length / w)); for (let i = 0; i < w; i++) { let m = 0; for (let j = 0; j < step; j++) m = Math.max(m, Math.abs(x[i * step + j] || 0)); c.fillRect(i, h / 2 - m * h / 2, 1, Math.max(1, m * h)); } c.fillStyle = '#f0b030'; c.fillRect(Math.floor(off / b.duration * w), 0, 2, h); };
  const playTrig = async (id, scale = 1) => { const c = Sound.cfg[id], t = BY_ID[id]; await ready(c.clips); if (t.loop) return toggleLoop(id); const prevT = Sound.lastT[id]; Sound.lastT[id] = -9; const was = Sound.solo; Sound.solo = new Set(); const wasOn = c.on; c.on = true; Sound.fire(id, scale); c.on = wasOn; Sound.solo = was; Sound.lastT[id] = prevT; };
  const toggleLoop = async (id) => { const c = Sound.cfg[id]; if (loops[id]) { try { loops[id].stop(); } catch {} loops[id] = null; render(); return; } await ready(c.clips); loops[id] = Sound.playClip(c.clips[0], c.vol * 0.5, c.rate, c.off, true); render(); };
  const stopLoops = () => { for (const k in loops) { if (loops[k]) { try { loops[k].stop(); } catch {} loops[k] = null; } } };
  const pattern = async (id) => { const c = Sound.cfg[id]; await ready(c.clips); let i = 0; const go = () => { if (i++ >= 12) return; Sound.lastT[id] = -9; const was = Sound.solo; Sound.solo = new Set(); const wo = c.on; c.on = true; Sound.fire(id, 0.7 + Math.random() * 0.3); c.on = wo; Sound.solo = was; setTimeout(go, id.startsWith('hoof') ? 130 : 330); }; go(); };
  // ---- drawing
  const slider = (id, key, label, min, max, step, unit = '') => { const c = Sound.cfg[id]; return `<div class="sl"><span>${label}</span><input type="range" data-id="${id}" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${c[key]}"><span data-v="${id}:${key}">${(+c[key]).toFixed(2)}${unit}</span></div>`; };
  const pickOptions = (id) => { const q = (pick[id] || '').toLowerCase(), by = {}; for (const n of ALL) { const m = meta(n); if (q && !(n + ' ' + m.src + ' ' + m.pack).toLowerCase().includes(q)) continue; (by[m.pack] = by[m.pack] || []).push(n); } return Object.keys(by).sort().map((p) => `<optgroup label="${esc(p)} (${by[p].length})">${by[p].map((n) => `<option value="${n}">${esc(n)}  (${meta(n).dur}s)</option>`).join('')}</optgroup>`).join(''); };
  const trig = (t) => {
    if (t.loop === 'synth') { const c = Sound.cfg[t.id], diff = Math.abs(c.vol - t.vol) > 1e-6 || !c.on; return `<details data-d="${t.id}"${openIds.has(t.id) ? ' open' : ''}><summary><span class="dot"></span><button data-act="synth" data-id="${t.id}">▶ Hear 3 s</button><span class="lbl"><b>${esc(t.label)}${diff ? ' <span class="warn">• changed</span>' : ''}${c.on ? '' : ' <span class="warn">(off)</span>'}</b><small>${esc(t.where)}</small></span><span class="meta">generated · level ${(+c.vol).toFixed(2)}</span></summary><div class="det">${slider(t.id, 'vol', 'Level', 0, 2, 0.01)}<div class="row"><button data-act="synth" data-id="${t.id}">▶ Hear it for 3 s</button><button class="${c.on ? 'g' : 'on'}" data-act="on" data-id="${t.id}">${c.on ? 'Mute this' : 'Unmute'}</button><button class="g" data-act="reset" data-id="${t.id}">Reset</button><input data-act="note" data-id="${t.id}" placeholder="note for Claude" value="${esc(c.note || '')}" size="30"></div></div></details>`; }
    const c = Sound.cfg[t.id], diff = JSON.stringify(c.clips) !== JSON.stringify(t.clips) || ['vol', 'rate', 'jit', 'gap', 'off'].some((k) => Math.abs(c[k] - t[k]) > 1e-6) || !c.on;
    const cur = sel[t.id] && c.clips.includes(sel[t.id]) ? sel[t.id] : c.clips[0];
    const open = openIds.has(t.id) ? ' open' : '';
    return `<details data-d="${t.id}"${open}><summary><span class="dot" data-dot="${t.id}"></span><button data-act="play" data-id="${t.id}">${t.loop ? (loops[t.id] ? '■ Stop' : '▶ Loop') : '▶ Play'}</button><span class="lbl"><b>${esc(t.label)}${diff ? ' <span class="warn">• changed</span>' : ''}${c.on ? '' : ' <span class="warn">(off)</span>'}</b><small>${esc(t.where)}</small></span><span class="meta">${c.clips.length} clip${c.clips.length > 1 ? 's' : ''} · vol ${(+c.vol).toFixed(2)} · fired <span data-cnt="${t.id}">${Sound.fired[t.id] || 0}</span>×</span></summary>
    <div class="det"><div class="chips">${c.clips.map((n) => `<span class="chip${n === cur ? ' sel' : ''}"><span data-act="sel" data-id="${t.id}" data-n="${n}" style="cursor:pointer">${esc(n)}</span><button class="g" data-act="aud" data-id="${t.id}" data-n="${n}">▶</button>${t.loop ? '' : `<button class="g" data-act="rm" data-id="${t.id}" data-n="${n}">✕</button>`}</span>`).join('')}</div>
    <div class="meta" data-stats="${t.id}">${esc(meta(cur).pack)} · ${esc(meta(cur).src)}${/UNCONFIRMED/.test(meta(cur).lic) ? ' <span class="warn">· licence unconfirmed</span>' : ''}</div><canvas data-wave="${t.id}"></canvas>
    <div class="pick"><input data-act="q" data-id="${t.id}" placeholder="search clips (e.g. horn, wood, crowd)" value="${esc(pick[t.id] || '')}" size="24"><select data-pk="${t.id}">${pickOptions(t.id)}</select><button data-act="add" data-id="${t.id}">${t.loop ? 'Use this clip' : 'Add clip'}</button><button class="g" data-act="audpk" data-id="${t.id}">▶ Hear it</button></div>
    ${slider(t.id, 'vol', t.loop ? 'Level multiplier' : 'Volume', 0, 2, 0.01)}${slider(t.id, 'rate', 'Pitch / speed', 0.4, 2, 0.01, '×')}${t.loop ? '' : slider(t.id, 'jit', 'Pitch variation', 0, 0.5, 0.01) + slider(t.id, 'gap', 'Shortest gap (s)', 0, 3, 0.01) + slider(t.id, 'off', 'Start offset (s)', 0, 3, 0.01)}
    <div class="row"><button data-act="play" data-id="${t.id}">${t.loop ? (loops[t.id] ? '■ Stop loop' : '▶ Loop at this level') : '▶ Play at this volume'}</button>${t.loop ? '' : `<button class="g" data-act="pat" data-id="${t.id}">▶▶ Repeat ×12</button>`}<button class="${c.on ? 'g' : 'on'}" data-act="on" data-id="${t.id}">${c.on ? 'Mute this' : 'Unmute'}</button><button class="${Sound.solo.has(t.id) ? 'on' : 'g'}" data-act="solo" data-id="${t.id}">Solo</button><button class="g" data-act="reset" data-id="${t.id}">Reset</button><input data-act="note" data-id="${t.id}" placeholder="note for Claude (e.g. too harsh)" value="${esc(c.note || '')}" size="30"></div></div></details>`;
  };
  function render() {
    const keepScroll = root.querySelector('main')?.scrollTop || 0, nav = [['all', 'All triggers', TRIGGERS.length], ...GROUPS.map(([g, l]) => [g, l, TRIGGERS.filter((t) => t.group === g).length]), ['export', 'Export / import', '']];
    const list = TRIGGERS.filter((t) => (group === 'all' || group === t.group) && (!filter || (t.label + t.id + t.where).toLowerCase().includes(filter)));
    root.innerHTML = `<header><h1>AUDIO TUNING</h1><label>Master <input type="range" id="sfxMaster" min="0" max="1" step="0.01" value="${Sound.masterLevel ?? 0.55}"></label><input id="sfxFilter" placeholder="filter triggers" value="${esc(filter)}"><label>Preset <select id="sfxPreset">${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}"${k === preset ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label><button data-act="preset">Load preset</button><label><input type="checkbox" id="sfxShowLog" ${showLog ? 'checked' : ''}> show trigger names in the race</label><button class="g" data-act="stopall">■ Stop all</button><button data-act="export">Export tuning</button><button class="g" data-act="close">Close (Esc)</button></header>
    <div class="body"><nav>${nav.map(([g, l, n]) => `<div class="${group === g ? 'on' : ''}" data-g="${g}">${l} <small>${n}</small></div>`).join('')}<div style="margin-top:14px;font-size:12px;opacity:.7">Triggers light up when the race fires them. Press Play to hear one at its current settings. Changes are saved in this browser.</div></nav>
    <main>${group === 'export' ? exportPanel() : (Sound.solo.size ? '<div class="warn">Solo is on: only soloed triggers will play.</div>' : '') + list.map(trig).join('')}</main></div>`;
    root.querySelector('main').scrollTop = keepScroll;
    for (const id of openIds) updateStats(id);
  }
  async function updateStats(id) { const c = Sound.cfg[id]; if (!c) return; const cur = sel[id] && c.clips.includes(sel[id]) ? sel[id] : c.clips[0]; await Sound.ensure(cur); const el = root.querySelector(`[data-stats="${id}"]`); if (el) el.innerHTML = `${esc(meta(cur).pack)} · ${esc(meta(cur).src)}${/UNCONFIRMED/.test(meta(cur).lic) ? ' <span class="warn">· licence unconfirmed</span>' : ''}<br>${stats(cur)}${BY_ID[id].loop ? '' : ` · at volume ${(+c.vol).toFixed(2)} × master ${(Sound.masterLevel ?? 0.55).toFixed(2)} ≈ ${dB(Math.min(1, Math.pow(10, 0) * c.vol * (Sound.masterLevel ?? 0.55)))} dB headroom`}`; wave(root.querySelector(`[data-wave="${id}"]`), cur, c.off); }
  const exportObj = () => ({ tool: 'bnt-sfx-tune', version: 1, saved: new Date().toISOString(), master: +(Sound.masterLevel ?? 0.55).toFixed(2), general, tuning: Sound.tuneDiff() });
  function exportPanel() { return `<div class="panel"><b>Export</b> — send this to Claude. It lists only what you changed (clips, volume, pitch, gaps, notes).<div class="row"><button data-act="copy">Copy to clipboard</button><button class="g" data-act="download">Download .json</button></div><textarea id="sfxOut" readonly>${esc(JSON.stringify(exportObj(), null, 1))}</textarea>
    <div class="row"><label>General notes <input id="sfxGen" size="60" placeholder="anything else for Claude" value="${esc(general)}"></label></div></div>
    <div class="panel"><b>Import</b> — paste a tuning back in to restore it.<textarea id="sfxIn" placeholder="paste exported JSON"></textarea><div class="row"><button data-act="import">Apply</button><button class="g" data-act="resetall">Reset everything to the game defaults</button></div></div>`; }
  // ---- events
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'sfxMaster') { Sound.setMaster(+t.value); save(); return; }
    if (t.id === 'sfxFilter') { filter = t.value.toLowerCase(); render(); root.querySelector('#sfxFilter').focus(); return; }
    if (t.id === 'sfxGen') { general = t.value; save(); return; }
    if (t.dataset.k) { const c = Sound.cfg[t.dataset.id]; c[t.dataset.k] = +t.value; const v = root.querySelector(`[data-v="${t.dataset.id}:${t.dataset.k}"]`); if (v) v.textContent = (+t.value).toFixed(2); save(); if (t.dataset.k === 'off') updateStats(t.dataset.id); if (loops[t.dataset.id]) { const L = loops[t.dataset.id]; L.gain.gain.value = c.vol * 0.5; L.playbackRate.value = c.rate; } return; }
    if (t.dataset.act === 'q') { pick[t.dataset.id] = t.value; const s = root.querySelector(`[data-pk="${t.dataset.id}"]`); if (s) s.innerHTML = pickOptions(t.dataset.id); return; }
    if (t.dataset.act === 'note') { Sound.cfg[t.dataset.id].note = t.value; save(); }
  });
  root.addEventListener('change', (e) => { const t = e.target; if (t.id === 'sfxShowLog') { showLog = t.checked; logEl.textContent = showLog ? log.join('\n') : ''; } });
  root.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.d) { if (d.open) { openIds.add(d.dataset.d); updateStats(d.dataset.d); } else openIds.delete(d.dataset.d); } }, true);
  root.addEventListener('click', async (e) => {
    const g = e.target.closest('[data-g]'); if (g) { group = g.dataset.g; render(); return; }
    const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id, act = b.dataset.act;
    if (b.tagName === 'BUTTON' || act === 'sel') e.preventDefault();
    if (act === 'synth') { e.stopPropagation(); Sound.init(); Sound.previewSynth(id.slice(6)); return; }
    if (act === 'play') { e.stopPropagation(); playTrig(id); return; }
    if (act === 'pat') { pattern(id); return; }
    if (act === 'aud') { const c = Sound.cfg[id]; await ready([b.dataset.n]); sel[id] = b.dataset.n; Sound.playClip(b.dataset.n, c.vol, c.rate, c.off); updateStats(id); return; }
    if (act === 'sel') { sel[id] = b.dataset.n; render(); return; }
    if (act === 'rm') { const c = Sound.cfg[id]; if (c.clips.length > 1) c.clips = c.clips.filter((n) => n !== b.dataset.n); save(); render(); return; }
    if (act === 'add' || act === 'audpk') { const s = root.querySelector(`[data-pk="${id}"]`); const n = s && s.value; if (!n) return; await ready([n]); const c = Sound.cfg[id]; if (act === 'audpk') { Sound.playClip(n, c.vol, c.rate, c.off); sel[id] = n; updateStats(id); return; } if (BY_ID[id].loop) c.clips = [n]; else if (!c.clips.includes(n)) c.clips.push(n); sel[id] = n; save(); render(); return; }
    if (act === 'on') { const c = Sound.cfg[id]; c.on = !c.on; save(); render(); return; }
    if (act === 'solo') { if (Sound.solo.has(id)) Sound.solo.delete(id); else Sound.solo.add(id); render(); return; }
    if (act === 'reset') { Sound.resetTrigger(id); save(); render(); return; }
    if (act === 'preset') { const k = root.querySelector('#sfxPreset').value; preset = k; for (const t of TRIGGERS) Sound.resetTrigger(t.id); Sound.solo.clear(); Sound.applyTune(PRESETS[k].tune); Sound.init(); const need = new Set(); for (const id in Sound.cfg) for (const n of Sound.cfg[id].clips) need.add(n); await Promise.all([...need].map((n) => Sound.ensure(n))); save(); render(); return; }
    if (act === 'stopall') { stopLoops(); Sound.solo.clear(); render(); return; }
    if (act === 'close') { close(); return; }
    if (act === 'export') { group = 'export'; render(); return; }
    if (act === 'copy') { const txt = JSON.stringify(exportObj(), null, 1); try { await navigator.clipboard.writeText(txt); b.textContent = 'Copied'; } catch { root.querySelector('#sfxOut').select(); document.execCommand('copy'); b.textContent = 'Copied'; } return; }
    if (act === 'download') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(exportObj(), null, 1)], { type: 'application/json' })); a.download = 'bnt-sound-tuning.json'; a.click(); return; }
    if (act === 'import') { try { const o = JSON.parse(root.querySelector('#sfxIn').value); Sound.applyTune(o.tuning || o); if (typeof o.master === 'number') Sound.setMaster(o.master); general = o.general || general; save(); group = 'all'; render(); } catch { b.textContent = 'Not valid JSON'; } return; }
    if (act === 'resetall') { for (const t of TRIGGERS) Sound.resetTrigger(t.id); Sound.solo.clear(); save(); render(); return; }
  });
  // keep keys inside the tool away from the game
  const kd = (e) => { if (!root.classList.contains('on')) return; e.stopPropagation(); if (e.key === 'Escape') close(); };
  addEventListener('keydown', kd, true); addEventListener('keyup', (e) => { if (root.classList.contains('on')) e.stopPropagation(); }, true);
  function open() { Sound.init(); root.classList.add('on'); render(); const tick = () => { if (root.classList.contains('on')) { for (const id of Object.keys(Sound.beds)) {} requestAnimationFrame(tick); } }; tick(); }
  function close() { stopLoops(); root.classList.remove('on'); window.__bntTunerOnClose?.(); }
  const api = { open, close, isOpen: () => root.classList.contains('on') };
  window.__bntTuner = api; return api;
}
