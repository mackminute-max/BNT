// Shared HQ text helpers.
export const NATION_NAME = Object.freeze({N1: 'Northreach Confederation', N2: 'Frosthall Kingdom', N3: 'Greenvale Commonwealth', N4: 'Ironhold Clans', N5: 'Sundaran League', N6: 'Karthen Hordes', N7: 'Velmora Republic', N8: 'Zarashi Dominion'});
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// Ink stamps (bible 4.3): go = available action (green), nav = review/navigation (blue), cond = conditional (ochre),
// off = unavailable (grey), done = completed, noninteractive (red), urgent = urgent or destructive action (red).
export const stamp = (label, kind, attrs = '', disabled = false) => kind === 'done'
  ? `<span class="bt-stamp bt-stamp-done" role="status">${esc(label)}</span>`
  : `<button type="button" class="bt-stamp bt-stamp-${kind}" ${attrs} ${disabled ? 'disabled aria-disabled="true"' : ''}>${esc(label)}</button>`;
export const bar = (have, need) => `<span class="bt-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${have}"><span style="width:${need ? Math.min(100, have / need * 100) : 0}%"></span></span><span class="bt-bar-num">${have} / ${need}</span>`;
