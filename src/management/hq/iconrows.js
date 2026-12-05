// Item 28 (Mack 2026-12-05): drop-down menus become a row of selectable icons, with the name shown on hover,
// focus and selection. The original <select> stays in the page (hidden) as the source of truth, so every existing
// change handler keeps working, and the controller layer can still drive either one (the icon buttons are plain
// buttons, so D-pad focus and A pick them). Placeholder glyphs: a coloured badge with the option's initials until
// Mack's icon art arrives; per-option art can be set later through ICON_ART[value] (a data: URL or path).
const MAX_OPTIONS = 14;
export const ICON_ART = {};
const CSS = `
.ir-row{display:flex;flex-wrap:wrap;align-items:center;gap:.5em;margin:.2em 0;flex:1}
:is(#hs-content,#homeStable,body) .ir-row .ir-btn{all:unset;box-sizing:border-box;position:relative;cursor:pointer;width:2.4em;height:2.4em;border-radius:50%;display:grid;place-items:center;font:700 1em/1 Bangers,Impact,sans-serif;letter-spacing:.04em;color:#fff3cc;background:var(--ir-bg,#5a0f19);border:.18em solid #3a1208;box-shadow:0 .12em 0 #2a0608;text-shadow:1px 1px 0 #000}
:is(#hs-content,#homeStable,body) .ir-row .ir-btn img{width:100%;height:100%;border-radius:50%;object-fit:cover}
:is(#hs-content,#homeStable,body) .ir-row .ir-btn:hover,:is(#hs-content,#homeStable,body) .ir-row .ir-btn:focus-visible{filter:brightness(1.2);transform:translateY(-1px)}
:is(#hs-content,#homeStable,body) .ir-row .ir-btn:focus-visible{outline:.18em solid #fff;outline-offset:.1em}
:is(#hs-content,#homeStable,body) .ir-row .ir-btn[aria-pressed=true]{border-color:#ffe34d;box-shadow:0 0 0 .14em #ffe34d,0 .12em 0 #2a0608}
:is(#hs-content,#homeStable,body) .ir-row .ir-btn::after{content:attr(data-name);position:absolute;left:50%;bottom:calc(100% + .45em);transform:translateX(-50%);white-space:nowrap;padding:.25em .6em;border-radius:.3em;background:#1b0f08;color:#fff3cc;border:1px solid #ffbc19;font:600 .95em/1.1 Georgia,serif;letter-spacing:0;text-shadow:none;pointer-events:none;opacity:0;z-index:30}
:is(#hs-content,#homeStable,body) .ir-row .ir-btn:hover::after,:is(#hs-content,#homeStable,body) .ir-row .ir-btn:focus-visible::after{opacity:1}
.ir-cap{font:inherit;font-weight:700;color:#2b1a10;margin-left:.2em}
`;
const hue = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; };
const initials = t => { const w = String(t).replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] ?? '?') + (w.length > 1 ? w[1][0] : '')).toUpperCase(); };

export function installIconRows(doc = document) {
  const style = doc.createElement('style'); style.textContent = CSS; doc.head.append(style);
  const eligible = sel => !sel.closest('[data-no-icons],#m2-creation,.m1-slot,dialog') && !sel.dataset.irDone
    && sel.options.length >= 2 && sel.options.length <= MAX_OPTIONS && (sel.closest('#hs-content,.den-rail,#careerRace') || sel.closest('.hq-select'));
  function convert(sel) {
    sel.dataset.irDone = '1';
    const row = doc.createElement('span'); row.className = 'ir-row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', sel.closest('label')?.querySelector('span')?.textContent?.trim() || sel.getAttribute('aria-label') || 'Options');
    const cap = doc.createElement('span'); cap.className = 'ir-cap';
    const paint = () => { for (const b of row.querySelectorAll('.ir-btn')) b.setAttribute('aria-pressed', String(b.dataset.value === sel.value)); cap.textContent = sel.options[sel.selectedIndex]?.textContent ?? ''; };
    for (const o of sel.options) {
      const idx = o.index;
      const b = doc.createElement('button'); b.type = 'button'; b.className = 'ir-btn'; b.dataset.value = o.value; b.dataset.name = o.textContent.trim(); b.setAttribute('aria-label', o.textContent.trim()); b.disabled = o.disabled;
      b.style.setProperty('--ir-bg', `hsl(${(idx * 47 + hue(row.getAttribute('aria-label'))) % 360} 45% 26%)`);
      const art = ICON_ART[o.value]; if (art) { const i = doc.createElement('img'); i.src = art; i.alt = ''; b.append(i); } else b.textContent = initials(o.textContent);
      b.onclick = e => { e.preventDefault(); if (sel.value === o.value) return; sel.value = o.value; sel.dispatchEvent(new Event('input', {bubbles: true})); sel.dispatchEvent(new Event('change', {bubbles: true})); paint(); };
      row.append(b);
    }
    row.append(cap); paint();
    sel.after(row); sel.hidden = true; sel.style.display = 'none'; sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    sel.addEventListener('change', paint);
  }
  const scan = () => { for (const sel of doc.querySelectorAll('select')) if (eligible(sel)) convert(sel); };
  let queued = false;
  const mo = new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; scan(); }); });
  mo.observe(doc.body, {childList: true, subtree: true});
  scan();
  return {scan, stop: () => mo.disconnect()};
}
