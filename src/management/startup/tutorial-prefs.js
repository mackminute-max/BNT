// Game Preferences (Mack 2026-12-05, item 37): turn the WBNT tutorials on or off, and reset them so every
// broadcast plays again. Reset asks first, in game, never with a browser pop-up.
const OFF = 'bnt.wbnt.off';
export function tutorialControls(doc, dialogs = globalThis.__BNT_DIALOGS__) {
  const box = doc.createElement('div'); box.id = 'bt-tutorial-prefs';
  const label = doc.createElement('label'), on = doc.createElement('input');
  on.type = 'checkbox'; on.id = 'bt-tutorials-on';
  try { on.checked = localStorage.getItem(OFF) !== '1'; } catch { on.checked = true; }
  on.onchange = () => { try { on.checked ? localStorage.removeItem(OFF) : localStorage.setItem(OFF, '1'); } catch {} };
  label.append(on, ' Tutorials on (WBNT broadcasts)');
  const wl = doc.createElement('label'), wo = doc.createElement('input'); wo.type = 'checkbox'; wo.id = 'bt-wrapup-on';
  try { wo.checked = localStorage.getItem('bnt.wrapup.off') !== '1'; } catch { wo.checked = true; }
  wo.onchange = () => { try { wo.checked ? localStorage.removeItem('bnt.wrapup.off') : localStorage.setItem('bnt.wrapup.off', '1'); } catch {} };
  wl.append(wo, ' Race Wrap-up after each race (WBNT)'); wl.style.display = 'block';
  const reset = doc.createElement('button'); reset.type = 'button'; reset.id = 'bt-tutorials-reset'; reset.textContent = 'Reset all tutorials';
  const note = doc.createElement('p'); note.setAttribute('role', 'status');
  reset.onclick = async () => {
    if (!await (dialogs?.confirm('Reset all tutorials? Every WBNT broadcast will play again the next time you visit its screen.') ?? false)) return;
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('bnt.wbnt.') && k !== OFF && !k.includes('.wrapup:')) localStorage.removeItem(k); note.textContent = 'All tutorials reset.'; } catch { note.textContent = 'Tutorials could not be reset.'; }
  };
  box.append(label, wl, reset, note);
  return box;
}
