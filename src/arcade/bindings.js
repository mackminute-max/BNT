// The arcade control layout: one binding table for the keyboard and the controller.
// Every action can be rebound; nothing is reserved. The player's table is saved in the
// arcade settings (settings.bindings) and read by race.js each frame.
// Contexts: a button only clashes with another action in the same context, so the
// d-pad can steer the menus and also scroll strategies or cycle powers in a race.
export const ACTIONS = [
  { id: 'steerL', ctx: 'race', label: 'Steer left', keys: ['ArrowLeft', 'KeyA'], pad: [], stick: 'Left stick' },
  { id: 'steerR', ctx: 'race', label: 'Steer right', keys: ['ArrowRight', 'KeyD'], pad: [], stick: 'Left stick' },
  { id: 'throttle', ctx: 'race', label: 'Drive', keys: ['ArrowUp', 'KeyW'], pad: [7] },
  { id: 'brake', ctx: 'race', label: 'Rein in', keys: ['ArrowDown', 'KeyS'], pad: [6] },
  { id: 'whip', ctx: 'race', label: 'Whip', keys: ['ShiftLeft', 'ShiftRight', 'Space'], pad: [0] },
  { id: 'wpnL', ctx: 'race', label: 'Weapon left', keys: ['KeyZ'], pad: [2] },
  { id: 'wpnR', ctx: 'race', label: 'Weapon right', keys: ['KeyX'], pad: [1] },
  { id: 'ramL', ctx: 'race', label: 'Ram left', keys: ['KeyQ'], pad: [4] },
  { id: 'ramR', ctx: 'race', label: 'Ram right', keys: ['KeyE'], pad: [5] },
  { id: 'ability', ctx: 'race', label: 'Fire Active Power', keys: ['KeyF'], pad: [3] },
  { id: 'abCycle', ctx: 'race', label: 'Next Active Power', keys: ['KeyG'], pad: [14] },
  { id: 'item', ctx: 'race', label: 'Use consumable', keys: ['KeyH'], pad: [15] },
  { id: 'stratUp', ctx: 'race', label: 'Strategy up', keys: ['Digit2'], pad: [12] },
  { id: 'stratDown', ctx: 'race', label: 'Strategy down', keys: ['Digit1'], pad: [13] },
  { id: 'cam', ctx: 'race', label: 'Camera view', keys: ['KeyC'], pad: [8] },
  { id: 'pic', ctx: 'race', label: 'Picture size', keys: ['KeyP'], pad: [11] },
  { id: 'look', ctx: 'race', label: 'Look', keys: ['KeyT'], pad: [] },
  { id: 'mute', ctx: 'race', label: 'Sound on / off', keys: ['KeyM'], pad: [] },
  { id: 'pause', ctx: 'race', label: 'Pause menu', keys: ['Escape'], pad: [9] },
  { id: 'menuUp', ctx: 'menu', label: 'Menu up', keys: ['ArrowUp', 'KeyW'], pad: [12], stick: 'Left stick' },
  { id: 'menuDown', ctx: 'menu', label: 'Menu down', keys: ['ArrowDown', 'KeyS'], pad: [13], stick: 'Left stick' },
  { id: 'menuLeft', ctx: 'menu', label: 'Menu left', keys: ['ArrowLeft', 'KeyA'], pad: [14], stick: 'Left stick' },
  { id: 'menuRight', ctx: 'menu', label: 'Menu right', keys: ['ArrowRight', 'KeyD'], pad: [15], stick: 'Left stick' },
  { id: 'ok', ctx: 'menu', label: 'Menu select', keys: ['Enter', 'Space'], pad: [0] },
  { id: 'back', ctx: 'menu', label: 'Menu back', keys: ['Backspace'], pad: [1] },
];
export const ACTION = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
export const PAD_BUTTONS = 17; // standard-mapping buttons 0..16

const ESSENTIAL = ['pause', 'ok', 'back', 'menuUp', 'menuDown', 'menuLeft', 'menuRight'];
export function defaultBindings() {
  const key = {}, pad = {};
  for (const a of ACTIONS) { key[a.id] = a.keys.slice(); pad[a.id] = a.pad.slice(); }
  return { key, pad };
}
// A saved table can be old, hand-edited or damaged: keep only known actions and valid codes.
export function sanitizeBindings(saved) {
  const out = defaultBindings();
  if (!saved || typeof saved !== 'object') return out;
  for (const a of ACTIONS) {
    const k = saved.key && saved.key[a.id], p = saved.pad && saved.pad[a.id];
    if (Array.isArray(k)) out.key[a.id] = [...new Set(k.filter((c) => typeof c === 'string' && c.length > 0 && c.length < 24))].slice(0, 4);
    if (Array.isArray(p)) out.pad[a.id] = [...new Set(p.filter((n) => Number.isInteger(n) && n >= 0 && n < PAD_BUTTONS))].slice(0, 4);
  }
  // the pause menu and the menu keys can never end up with nothing bound on both devices
  const d = defaultBindings();
  for (const id of ESSENTIAL) if (!out.key[id].length && !out.pad[id].length) { out.key[id] = d.key[id]; out.pad[id] = d.pad[id]; }
  return out;
}
// Give an action a single new key or button. Any other action in the same context that
// held it loses it; the names of those actions are returned so the screen can say so.
export function assign(table, device, id, code) {
  const ctx = ACTION[id].ctx, taken = [];
  for (const a of ACTIONS) {
    if (a.id === id || a.ctx !== ctx) continue;
    const list = table[device][a.id], at = list.indexOf(code);
    if (at >= 0) { list.splice(at, 1); taken.push(a.label); }
  }
  table[device][id] = [code];
  return taken;
}
export function resetBindings(table, id) {
  const d = defaultBindings();
  if (!id) { table.key = d.key; table.pad = d.pad; return table; }
  table.key[id] = d.key[id]; table.pad[id] = d.pad[id];
  return table;
}
// code -> actions, per device, for the per-frame lookup
export function indexBindings(table, device) {
  const m = {};
  for (const a of ACTIONS) for (const c of table[device][a.id] || []) (m[c] ||= []).push(a.id);
  return m;
}
export const isDefault = (table) => JSON.stringify(table) === JSON.stringify(defaultBindings());

const KEY_NAMES = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Space: 'Space', Enter: 'Enter', Escape: 'Esc', Backspace: 'Backspace', Tab: 'Tab', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'L-Alt', AltRight: 'R-Alt', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };
export function keyLabel(code) {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad/.test(code)) return 'Num ' + code.slice(6);
  return code;
}
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'L-stick click', 'R-stick click', 'D-pad Up', 'D-pad Down', 'D-pad Left', 'D-pad Right', 'Guide'];
export const padLabel = (n) => PAD_NAMES[n] || 'Button ' + n;
export function describe(table, device, id) {
  const a = ACTION[id], list = table[device][id] || [];
  const names = list.map(device === 'key' ? keyLabel : padLabel);
  if (device === 'pad' && a.stick) names.unshift(a.stick);
  return names.length ? names.join(' / ') : 'Not set';
}
