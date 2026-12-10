// Chariot fittings screens (Stage 4c). One shared fit/swap view used by the Workshop (Fittings tab) and Barn
// Assembly (Chariot fittings position): what is fitted, what is in the store, and Stock / Current / Proposed values
// for the chosen part. Presentation only: Fit, Swap, Remove, Sell and Buy use m6.fittingInstall / fittingRemove /
// fittingStock / fittingSell / fittingBuy (free and immediate between Series; only a sale asks to confirm).
import {esc, stamp, kv, empty, gold} from '../town/common.js';
import {fittingsOf, fittingOffers, definitionView, fittingIds, fittingView, chariotFit, installCheck, compareFit} from '../../career/m6/fittings.js';
import {COMPONENT_SLOTS, SLOT_NAMES, TIERS, MOUNT_NAMES} from '../../career/m6/fittings-catalog.js';

export const hasFit = s => !!fittingsOf(s);
const MODEL = {speed: 'Speed model', basic: 'Basic model', combat: 'Combat model'};
const NEW_CAREER = '<p class="hq-muted">Chariot fittings arrive with a new career. This career keeps its older chariot equipment.</p>';

export const fitChariots = c => Object.values(c.v.registries?.chariots ?? {}).filter(x => x.status !== 'Destroyed');
// The chariot being fitted: the picked one, else the Turnout's, else the first owned.
export function fitChariotId(c, preferred = null) {
  const all = fitChariots(c), pick = c.ui.sel.fitChariot;
  return all.find(x => x.id === pick)?.id ?? all.find(x => x.id === preferred)?.id ?? all[0]?.id ?? null;
}
const chariotName = (c, id) => c.v.registries?.chariots?.[id]?.name ?? 'Chariot';
const effectsList = lines => lines.length ? `<ul class="fit-fx">${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '<p class="hq-muted">No change from stock.</p>';
const locked = c => !!c.s.championshipFoundation?.activeId;

// ---- left page: the chariot, its slots and hardware -------------------------------------------------------
export function fitChariotPage(c, cid) {
  const {s} = c;
  if (!hasFit(s)) return `<h2 class="hq-title">Fittings</h2>${NEW_CAREER}`;
  if (!cid) return `<h2 class="hq-title">Fittings</h2>${empty('You own no Chariot to fit.')}<div>${stamp('Find Chariots', 'go', 'data-tw-goto="markets|chariots"')}</div>`;
  const cf = chariotFit(s, cid), pickList = fitChariots(c);
  const slotRow = slot => {
    const id = cf.components[slot], v = id && fittingView(s, id);
    return `<div class="hq-row fit-row"><span><b>${esc(SLOT_NAMES[slot])}</b><br>${v ? `<small>${esc(v.name)}${v.enhancement ? ` · ${esc(v.enhancement.name)}` : ''}${v.combatOnly ? ' · Combat only' : ''}</small>` : '<small class="hq-muted">Stock</small>'}</span>${v ? stamp('Remove', locked(c) ? 'off' : 'nav', `data-tw-fit="m6.fittingRemove|itemId=${esc(id)}"`, locked(c)) : ''}</div>`;
  };
  const hw = cf.hardware.map(id => { const v = fittingView(s, id); return `<div class="hq-row fit-row"><span><b>${esc(v.name)}</b><br><small>${esc(v.slotName)} · ${v.capacity} capacity${v.combatOnly ? ' · Combat only' : ''}</small></span>${stamp('Remove', locked(c) ? 'off' : 'nav', `data-tw-fit="m6.fittingRemove|itemId=${esc(id)}"`, locked(c))}</div>`; }).join('');
  return `<h2 class="hq-title">Fittings · ${esc(chariotName(c, cid))}</h2>
    <label class="hq-select"><span>Chariot</span><select data-tw-fitpick="fitChariot">${pickList.map(x => `<option value="${esc(x.id)}" ${x.id === cid ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    ${kv('Model', esc(MODEL[cf.model]))}${kv('Hardware capacity', `${cf.used} of ${cf.capacity} used · ${cf.free} free`)}
    ${locked(c) ? '<p class="hq-reason">Fittings can only be changed between Series.</p>' : ''}
    <div class="hq-scroll"><h3>Components</h3>${COMPONENT_SLOTS.map(slotRow).join('')}<h3>Hardware</h3>${hw || '<p class="hq-muted">No hardware fitted.</p>'}
    ${cf.combatOnly.length ? `<p class="hq-cond">Combat-only parts are fitted. They cannot enter an Honors Series (see the Racing Grounds).</p>` : ''}
    <div>${stamp('Return to Stock', locked(c) || !(cf.hardware.length || COMPONENT_SLOTS.some(k => cf.components[k])) ? 'off' : 'cond', `data-tw-fit="m6.fittingStock|chariotId=${esc(cid)}"`, locked(c) || !(cf.hardware.length || COMPONENT_SLOTS.some(k => cf.components[k])))}</div></div>`;
}

// ---- right page: the store and the comparison ------------------------------------------------------------
export function fitStorePage(c, cid) {
  const {s} = c;
  if (!hasFit(s)) return `<h2 class="hq-title">Fitting Store</h2>${NEW_CAREER}`;
  const ids = fittingIds(s).filter(id => fittingsOf(s).items[id].chariot !== cid), cur = c.ui.sel.fitItem;
  const selId = ids.includes(cur) ? cur : ids[0] ?? null;
  const rows = ids.map(id => {
    const v = fittingView(s, id), chk = cid ? installCheck(s, id, cid) : {block: 'Choose a chariot', replaces: []}, other = v.chariot ? `On ${v.chariot.name}` : 'In store';
    const label = chk.replaces.length ? 'Swap' : 'Fit';
    return `<div class="hq-row fit-row ${id === selId ? 'hq-sel' : ''}"><span><b>${esc(v.name)}</b>${v.enhancement ? ` · ${esc(v.enhancement.name)}` : ''}<br><small>${esc(v.slotName)} · ${esc(TIERS[v.tier] ?? v.tier)} · ${esc(other)}${v.combatOnly ? ' · Combat only' : ''}</small>${id === selId ? effectsList(v.effects) : ''}${chk.block ? `<br><small class="hq-reason">${esc(chk.block)}</small>` : ''}</span><span>${id === selId ? '' : stamp('Compare', 'nav', `data-tw-sel="fitItem:${esc(id)}"`)}${stamp(label, chk.block ? 'off' : 'go', `data-tw-fit="m6.fittingInstall|itemId=${esc(id)}|chariotId=${esc(cid)}"`, !!chk.block)}${v.chariot ? '' : stamp('Sell', v.saleBlock ? 'off' : 'urgent', `data-tw-act="fitsell:${esc(id)}"`, !!v.saleBlock)}</span></div>`;
  }).join('');
  const cmp = cid ? compareFit(s, cid, selId) : null;
  const col = (title, r) => `<div><h4>${esc(title)}</h4>${r ? effectsList(r.lines) : '<p class="hq-muted">Choose a part.</p>'}</div>`;
  const table = cmp ? `<h3>Stock, current and proposed</h3><div class="fit-cmp">${col('Stock', cmp.stock)}${col('Current', cmp.current)}${col(cmp.proposed ? 'With ' + fittingView(s, selId).name : 'Proposed', cmp.proposed)}</div>
    ${cmp.block ? `<p class="hq-reason">${esc(cmp.block)}</p>` : ''}<p class="hq-muted">Values are the chariot’s race changes, with your Staff’s help included. Percentages are changes from the chariot’s own ratings.</p>` : '';
  return `<h2 class="hq-title">Fitting Store</h2><div class="hq-scroll">${rows || empty('No other fittings owned. Buy some in the Marketplace (Gear).')}
    ${table}<div>${stamp('Find Fittings', 'go', 'data-tw-goto="markets|gear"')}</div></div>`;
}

// Sale confirmation spec (shared by the Workshop, Barn and Marketplace pages).
export function fitSellSpec(c, itemId) {
  const v = fittingView(c.s, itemId); if (!v) return null;
  return {title: 'Confirm Sale', art: '<span class="tw-art tw-glyph tw-glyph-big" aria-hidden="true">&#9881;</span>', name: v.name, sub: `${v.slotName} · ${TIERS[v.tier] ?? v.tier}`, delta: v.saleValue,
    lines: [`${v.name} is sold and cannot be bought back.`, ...(v.enhancement ? ['Its enhancement is lost with it.'] : [])], kind: 'urgent', label: 'Confirm Sale', reason: v.saleBlock,
    act: {t: 'fit', type: 'm6.fittingSell', payload: {itemId}}, receipt: {title: 'Sale Complete', text: `${v.name} has been sold.`}};
}

// ---- Marketplace Gear rows --------------------------------------------------------------------------------
export function marketFitRows(c, mode) {
  const {s} = c;
  if (mode === 'buy') return fittingOffers(s).filter(o => !o.sold).map(o => { const d = definitionView(o.def); return {id: 'fo:' + o.id, fitOffer: o.id, name: o.name, category: 'Chariot fittings', price: o.price, tier: TIERS[d.tier] ?? d.tier, def: d, reason: locked(c) ? 'Fittings can only be bought between Series.' : s.career.treasury < o.price ? 'Not enough Gold.' : ''}; });
  return fittingIds(s).map(id => { const v = fittingView(s, id); return {id: 'fi:' + id, fitItem: id, name: v.name, category: 'Chariot fittings', price: v.saleValue, tier: TIERS[v.tier] ?? v.tier, status: v.chariot ? 'Fitted to ' + v.chariot.name : 'In store', assigned: !!v.chariot, def: {...definitionView(v.def), text: v.effects}, reason: v.chariot ? 'It is fitted to a chariot. Remove it in the Workshop first, then it can be sold.' : v.saleBlock}; });
}
export function marketFitProfile(x) {
  const d = x.def, lines = Array.isArray(d.text) ? d.text : d.text ?? [];
  return `<h3>Effect</h3>${effectsList(lines)}${kv('Fits', esc(d.slotName ?? ''))}${d.kind === 'hardware' ? kv('Hardware capacity', String(d.capacity)) : ''}${d.kind === 'hardware' ? kv('Mount', esc(MOUNT_NAMES[d.slot] ?? '')) : ''}${d.combatOnly ? '<p class="hq-cond">Combat only: cannot enter an Honors Series while fitted.</p>' : ''}
    <p class="hq-muted">Fitted in the Workshop or Barn Assembly. Fitting and removing are free between Series.</p>`;
}
export {gold};
